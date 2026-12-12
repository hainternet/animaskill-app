// The Mubbo API. Every request goes through handle().
//
// The flow for one video: script -> voiceover -> frames -> animation (manual) -> done.
// At each AI stage the output goes straight to the customer, who approves it or asks for changes.
// A brand can be set to review_required: then each output starts as 'pending' and an admin publishes it first.
// Each stage includes brand.included_rounds free change rounds; further rounds use a credit.
// Changes an admin makes while reviewing never count.

import { makeDb, mockFile } from './db.js';
import { currentUser } from './auth.js';
import { writeScript, voiceTakes, designFrames, cleanScript, voiceText, reviseVoice, addNikud, stripNikud } from './ai.js';
import { startRender, checkRender } from './render.js';
import { searchMusic, importTrack } from './music.js';
import { randomProducts, switchProduct } from './products.js';
import { listVoices, voiceOptions, voiceSample } from './voices.js';
import { packOf } from './spec.js';
import { FORMATS, formatOf } from './formats.js';
import { videoCosts } from './costs.js';
import { packList } from './spec.js';

// The animation step is the frames in motion: the customer approves it before the MP4 is rendered.
const AI_STAGES = ['script', 'voiceover', 'frames', 'animation'];
const KIND_FOR = { script: 'script', voiceover: 'voiceover', frames: 'frames', animation: 'animation' };
const NEXT = { script: 'voiceover', voiceover: 'frames', frames: 'animation', animation: 'animation' };

class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export async function handle(request, env) {
  try {
    // The customer's interface language: Claude's notes to them are written in it.
    env = { ...env, UI_LANG: request.headers.get('x-lang') === 'en' ? 'en' : 'he' };
    return await route(request, env);
  } catch (e) {
    if (e.detail) console.error(`[${new Date().toISOString()}] ${e.detail}`);
    else if (!(e instanceof HttpError)) console.error(e);
    // Unexpected errors never show their raw text to the customer.
    const message = e instanceof HttpError || e.detail ? e.message : 'Something went wrong. Please try again, and contact the studio if it keeps happening.';
    return json({ error: message, code: e.code }, e.status || 500);
  }
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  const method = request.method;
  // Accept the Supabase address with or without a pasted /rest/v1/ (or /auth/v1/) ending.
  if (env.SUPABASE_URL) env = { ...env, SUPABASE_URL: env.SUPABASE_URL.trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '') };
  const db = makeDb(env);
  env = { ...env, __origin: url.origin };
  costEnv = env;

  // Local audio (mock storage)
  if (path.startsWith('/files/') && db.kind === 'mock') {
    const a = mockFile(decodeURIComponent(path.slice('/files/'.length)));
    if (!a) return new Response('Not found', { status: 404 });
    // Players fetch audio in ranges so they can seek; without 206 replies the preview can't play the voice.
    const size = a.bytes.length;
    const m = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
    const base = { 'content-type': a.contentType, 'accept-ranges': 'bytes', 'access-control-allow-origin': '*' };
    if (!m) return new Response(a.bytes, { headers: { ...base, 'content-length': String(size) } });
    let start = m[1] ? +m[1] : size - +m[2];
    let end = m[1] && m[2] ? +m[2] : size - 1;
    if (start >= size || start < 0) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    end = Math.min(end, size - 1);
    return new Response(a.bytes.slice(start, end + 1), {
      status: 206, headers: { ...base, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) },
    });
  }

  if (path === '/config') {
    return json({
      formats: FORMATS,
      packs: packList(),
      mode: db.kind,
      supabaseUrl: env.SUPABASE_URL || null,
      supabaseAnonKey: env.SUPABASE_ANON_KEY || null,
      ai: { claude: !!env.ANTHROPIC_API_KEY, elevenlabs: !!env.ELEVENLABS_API_KEY },
    });
  }

  const user = await currentUser(request, env, db);
  if (!user) throw new HttpError(401, 'Please log in.');
  if (user.role === 'none') throw new HttpError(403, `${user.email} isn't set up for Mubbo yet.`);
  const isAdmin = user.role === 'admin';
  const body = method === 'GET' ? {} : await request.json().catch(() => ({}));
  const seg = path.split('/').filter(Boolean);

  // ---- who am I ----
  if (path === '/me') {
    const brand = user.brand_id ? await db.get('brands', { id: user.brand_id }) : null;
    return json({ email: user.email, role: user.role, brand: brand && (await brandSummary(db, brand)) });
  }

  // ---- free music search (Openverse), for the animation step ----
  if (path === '/music/search' && method === 'GET') {
    return json(await searchMusic(env, (url.searchParams.get('q') || '').slice(0, 100), Number(url.searchParams.get('page')) || 1));
  }

  // ---- videos ----
  if (path === '/videos' && method === 'GET') {
    const brandId = isAdmin ? url.searchParams.get('brand') : user.brand_id;
    const videos = await db.select('videos', brandId ? { brand_id: brandId } : {}, { order: 'created_at', desc: true });
    const out = [];
    for (const v of videos) out.push(await videoSummary(db, v, isAdmin));
    return json(out);
  }

  if (path === '/videos' && method === 'POST') {
    const brandId = isAdmin ? body.brand_id : user.brand_id;
    const brand = await db.get('brands', { id: brandId });
    if (!brand) throw new HttpError(400, 'Choose a brand.');
    const brief = (body.brief || '').trim();
    if (!brief) throw new HttpError(400, 'Write a brief or paste a script.');
    if (!isAdmin) {
      const s = await brandSummary(db, brand);
      if (s.used >= s.plan_videos) throw new HttpError(402, 'All videos in this month’s plan are used.', 'plan_full');
    }
    const format = FORMATS[body.format] ? body.format : '9:16';
    const draft = await writeScript(env, brand, { brief, format });
    const video = await db.insert('videos', { brand_id: brand.id, title: (body.title || draft.title || 'New video').slice(0, 80), format });
    await db.insert('items', { video_id: video.id, kind: 'message', stage: 'script', author: isAdmin ? 'admin' : 'customer', payload: { text: brief } });
    await db.insert('items', { video_id: video.id, kind: 'script', stage: 'script', status: outputStatus(brand), payload: outputPayload(brand, draft) });
    return json(await videoDetail(db, video.id, isAdmin));
  }

  if (seg[0] === 'videos' && seg[1]) {
    const video = await db.get('videos', { id: seg[1] });
    if (!video || (!isAdmin && video.brand_id !== user.brand_id)) throw new HttpError(404, 'Video not found.');
    const brandRow = await db.get('brands', { id: video.brand_id });
    // The voice the customer picked for this video (one of the brand's options) replaces the brand's default.
    const brand = { ...brandRow, voice_id: video.voice_id || brandRow.voice_id };

    if (seg[2] === 'voices' && seg[3] && seg[4] === 'sample' && method === 'POST') {
      if (!voiceOptions(brandRow).includes(seg[3])) throw new HttpError(400, 'That voice isn’t one of this brand’s options.');
      const script = (await latestOutput(db, video.id, 'script'))?.payload.text || brandRow.name;
      try { return json({ url: await voiceSample(env, db, seg[3], script) }); }
      catch (e) { throw new HttpError(502, e.message); }
    }

    if (seg[2] === 'voices' && method === 'GET') {
      return json({ voices: await listVoices(env, brandRow), picked: video.voice_id || brandRow.voice_id || null });
    }

    if (!seg[2] && method === 'GET') {
      if (video.stage === 'animation') await advanceRender(env, db, video);
      return json(await videoDetail(db, video.id, isAdmin));
    }

    // Pick the background music for this video, at the animation step. Not a change round.
    // Switch a product between its cut-out and the original photo (free, any time before the render).
    if (seg[2] === 'products' && method === 'POST') {
      if (!['frames', 'animation'].includes(video.stage)) throw new HttpError(409, 'Products can be changed at the frames and animation steps.');
      const out = await latestOutput(db, video.id, video.stage);
      if (!out || out.status === 'approved') throw new HttpError(409, 'This step is already approved.');
      const products = [...(out.payload.products || [])];
      const i = Number(body.index);
      const p = products[i];
      if (!p) throw new HttpError(400, 'No such product.');
      const useCutout = !!body.cutout;
      if (!p.cutoutSrc || !p.original) throw new HttpError(400, 'This photo has no cut-out to switch with.');
      products[i] = { ...p, src: useCutout ? p.cutoutSrc : p.original, cutout: useCutout };
      await db.update('items', { id: out.id }, { payload: { ...out.payload, products, spec: switchProduct(out.payload.spec, p, useCutout) } });
      return json(await videoDetail(db, video.id, isAdmin));
    }

    if (seg[2] === 'music' && method === 'POST') {
      if (video.stage !== 'animation') throw new HttpError(409, 'Music is chosen at the animation step.');
      const out = await latestOutput(db, video.id, 'animation');
      if (!out || out.status === 'approved') throw new HttpError(409, 'The animation is already approved.');
      if (body.volume !== undefined && !body.openverse_id && body.track_id === undefined) {
        const v = Math.min(0.5, Math.max(0, Number(body.volume) || 0));
        await db.update('items', { id: out.id }, { payload: { ...out.payload, spec: { ...out.payload.spec, musicVolume: v } } });
        return json(await videoDetail(db, video.id, isAdmin));
      }
      let music = null, meta = null, musicId = null;
      if (body.openverse_id) {
        try { ({ url: music, meta } = await importTrack(env, db, video.id, String(body.openverse_id))); }
        catch (e) { throw new HttpError(400, e.message); }
        musicId = `ov:${body.openverse_id}`;
      } else if (body.track_id) {
        const track = (brand.music || []).find((m) => m.id === body.track_id);
        if (!track) throw new HttpError(400, 'That track isn’t in this brand’s library.');
        music = track.url; musicId = track.id; meta = { source: 'library', title: track.name };
      }
      const spec = { ...out.payload.spec, music, musicVolume: out.payload.spec.musicVolume ?? brand.music_volume ?? 0.14 };
      await db.update('items', { id: out.id }, { payload: { ...out.payload, spec, music_id: musicId, music_meta: meta } });
      return json(await videoDetail(db, video.id, isAdmin));
    }

    if (seg[2] === 'render' && method === 'POST') {
      if (!isAdmin) throw new HttpError(403, 'Admins only.');
      if (video.stage !== 'animation') throw new HttpError(409, 'This video isn’t waiting for a render.');
      const anim = await approvedOutput(db, video.id, 'animation');
      if (!anim) throw new HttpError(409, 'The animation isn’t approved yet.');
      await kickRender(env, db, video.id, anim.payload.spec);
      return json(await videoDetail(db, video.id, true));
    }

    if (seg[2] === 'approve' && method === 'POST') {
      const stage = video.stage;
      if (!AI_STAGES.includes(stage)) throw new HttpError(400, 'Nothing to approve right now.');
      const out = await latestOutput(db, video.id, stage);
      if (out?.status === 'approved') throw new HttpError(409, 'This step is already approved.');
      if (!out || out.status !== 'published') throw new HttpError(409, 'Your designer is still reviewing this step.');
      const payload = { ...out.payload };
      if (stage === 'script' && body.voice_id) {
        if (!voiceOptions(brandRow).includes(body.voice_id)) throw new HttpError(400, 'That voice isn’t one of this brand’s options.');
        await db.update('videos', { id: video.id }, { voice_id: body.voice_id });
        brand.voice_id = body.voice_id;
      }
      if (stage === 'voiceover') {
        const take = Number(body.take);
        if (!payload.takes?.[take]) throw new HttpError(400, 'Pick a take first.');
        payload.picked = take;
      }
      // Generate the next stage before changing anything, so a failure leaves the video as it was.
      const next = NEXT[stage];
      let nextPayload = null;
      if (next === 'voiceover') {
        const spoken = payload.say?.length ? voiceText(payload.text, payload.say) : payload.voice || voiceText(payload.text);
        nextPayload = { text: spoken, takes: await voiceTakes(env, db, brand, video.id, spoken) };
      }
      if (next === 'frames') {
        const script = stripNikud((await approvedOutput(db, video.id, 'script')).payload.text);
        const take = payload.takes[payload.picked];
        const voiceEnd = take.duration || take.words.at(-1)?.end || 0;
        // Brands that sell products (their pack has product elements) get a few random products from their site;
        // Claude shows them only if the script is about the store.
        const pull = packOf(brand).types.includes('product') ? await randomProducts(env, db, brand, video.id) : { products: [] };
        const products = pull.products, productSource = pull.source;
        nextPayload = { ...(await designFrames(env, brand, { script, words: take.words, voice: take.url, voiceEnd, format: formatOf(video.format), products, productSource })), script, words: take.words, voice: take.url, voiceEnd, products, productSource };
        if (pull.problem) {
          console.warn('products:', pull.problem);
          // Customers get a plain sentence; the technical reason stays in the log and on the admin's view.
          nextPayload.products_problem = pull.problem;
          const he = env.UI_LANG === 'he';
          const msg = productSource === 'demo'
            ? (he ? 'הפעם לא הצלחנו לקרוא מוצרים מהאתר שלכם, ולכן בפריימים יש מוצרים לדוגמה. בקשו תיקון למטה כדי לנסות שוב.'
                  : 'We couldn’t read products from your website this time, so these frames show sample products. Ask for a change below to try again.')
            : (he ? 'הפעם לא הצלחנו לקרוא מוצרים מהאתר שלכם. בקשו תיקון למטה כדי לנסות שוב.'
                  : 'We couldn’t read products from your website this time. Ask for a change below to try again.');
          nextPayload.notes = `${nextPayload.notes || ''}\n\n${msg}`.trim();
        }
      }
      if (stage === 'frames') nextPayload = { spec: payload.spec, script: payload.script, words: payload.words, voice: payload.voice, voiceEnd: payload.voiceEnd, products: payload.products, productSource: payload.productSource };
      await db.update('items', { id: out.id }, { status: 'approved', payload });
      await db.insert('items', { video_id: video.id, kind: 'system', stage, author: 'system', payload: { text: approvedText(stage, payload) } });
      await db.update('videos', { id: video.id }, { stage: next });
      if (stage === 'animation') await kickRender(env, db, video.id, payload.spec);
      if (nextPayload) await db.insert('items', { video_id: video.id, kind: KIND_FOR[next], stage: next, status: outputStatus(brand), payload: outputPayload(brand, nextPayload) });
      return json(await videoDetail(db, video.id, isAdmin));
    }

    // Go back one step (e.g. to fix the script after approving it). The current step's work is set aside, and the
    // previous step comes back as a fresh copy at the end of the thread, ready to edit and approve again. Free.
    if (seg[2] === 'back' && method === 'POST') {
      const PREV = { voiceover: 'script', frames: 'voiceover', animation: 'frames' };
      const stage = video.stage;
      const prev = PREV[stage];
      if (!prev) throw new HttpError(409, 'There is no earlier step to go back to.');
      const cur = await latestOutput(db, video.id, stage);
      if (cur?.status === 'approved') throw new HttpError(409, 'This step is already approved.');
      const before = await approvedOutput(db, video.id, prev);
      if (!before) throw new HttpError(409, 'The earlier step isn’t there anymore.');
      // Back to the script means the voiceover will be recorded again (ElevenLabs costs), so it uses a change round of
      // the voiceover step, or a credit once the included rounds are used. Admins go back for free.
      let charge = null;
      if (prev === 'script' && !isAdmin) {
        const used = video.rounds?.voiceover || 0;
        const extra = used >= brand.included_rounds;
        if (extra && brand.credits <= 0) throw new HttpError(402, `The ${brand.included_rounds} included rounds for the voiceover are used, and there are no credits left.`, 'no_credits');
        charge = { round: used + 1, extra };
        await db.update('videos', { id: video.id }, { rounds: { ...video.rounds, voiceover: used + 1 } });
        if (extra) await db.update('brands', { id: brand.id }, { credits: brand.credits - 1 });
      }
      for (const it of await db.select('items', { video_id: video.id, kind: KIND_FOR[stage] })) {
        if (it.status !== 'superseded') await db.update('items', { id: it.id }, { status: 'superseded' });
      }
      await db.update('items', { id: before.id }, { status: 'superseded' });
      const LABEL = { script: 'the script', voiceover: 'the voiceover', frames: 'the frames' };
      if (charge) await db.insert('items', { video_id: video.id, kind: 'message', stage: 'voiceover', author: 'customer', status: 'published', payload: { text: 'Back to the script to edit it (the voiceover will be recorded again).', round: charge.round, extra: charge.extra } });
      await db.insert('items', { video_id: video.id, kind: 'system', stage: prev, author: 'system', payload: { text: `Back to ${LABEL[prev]}.` } });
      const { picked, ...rest } = before.payload;
      await db.insert('items', {
        video_id: video.id, kind: KIND_FOR[prev], stage: prev, status: 'published', author: before.author,
        payload: { ...(prev === 'voiceover' ? before.payload : rest), reopened: true, published_at: new Date().toISOString() },
      });
      await db.update('videos', { id: video.id }, { stage: prev });
      return json(await videoDetail(db, video.id, isAdmin));
    }

    // The customer edits the script text themselves. Free (not a change round); approving it is what makes it final.
    if (seg[2] === 'script' && method === 'POST') {
      if (video.stage !== 'script') throw new HttpError(409, 'The script is already approved.');
      const out = await latestOutput(db, video.id, 'script');
      if (!out || out.status !== 'published') throw new HttpError(409, 'Your designer is still reviewing this step.');
      const text = cleanScript(String(body.text || ''));
      if (!text) throw new HttpError(400, 'The script is empty.');
      // How the voice reads numbers ("30%" -> "שְׁלוֹשִׁים אָחוּז"): kept only for numbers still in the text.
      const say = (Array.isArray(body.say) ? body.say : out.payload.say || [])
        .filter((x) => x && typeof x.text === 'string' && typeof x.say === 'string' && x.say.trim() && text.includes(x.text))
        .map((x) => ({ text: x.text, say: x.say.trim() }));
      if (text === out.payload.text && JSON.stringify(say) === JSON.stringify(out.payload.say || [])) return json(await videoDetail(db, video.id, isAdmin));
      await db.update('items', { id: out.id }, { status: 'superseded' });
      await db.insert('items', {
        video_id: video.id, kind: 'script', stage: 'script', status: 'published', author: isAdmin ? 'admin' : 'customer',
        payload: { ...out.payload, text, say, voice: voiceText(text, say), notes: 'Your edited script. Approve it when it’s ready.', edited: true, usage: null, published_at: new Date().toISOString() },
      });
      return json(await videoDetail(db, video.id, isAdmin));
    }

    // Niqqud suggestions for a selected word (for the voice's pronunciation).
    if (seg[2] === 'nikud' && method === 'POST') {
      const word = String(body.word || '').trim();
      if (!word || word.length > 40 || !/[\u05D0-\u05EA\d]/.test(word)) throw new HttpError(400, 'Select a Hebrew word or a number.');
      if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, 'Adding niqqud needs the Claude API key in .dev.vars.');
      return json(await addNikud(env, { text: String(body.text || '').slice(0, 2000), word }));
    }

    if (seg[2] === 'changes' && method === 'POST') {
      const stage = video.stage;
      if (!AI_STAGES.includes(stage)) throw new HttpError(400, 'Changes are closed for this video.');
      const out = await latestOutput(db, video.id, stage);
      if (out?.status === 'approved') throw new HttpError(409, 'This step is already approved.');
      if (!out || out.status !== 'published') throw new HttpError(409, 'Your designer is still reviewing this step.');
      const text = (body.text || '').trim();
      const frameNotes = body.frameNotes || {};
      if (!text && !Object.keys(frameNotes).length) throw new HttpError(400, 'Describe the change you want.');

      const used = video.rounds?.[stage] || 0;
      let extra = !isAdmin && used >= brand.included_rounds;
      const feedback = describeFeedback(text, frameNotes, out.payload);
      const looksLikeMusic = stage === 'animation' && /music|מוזיק/i.test(feedback);
      if (extra && brand.credits <= 0 && !looksLikeMusic) {
        throw new HttpError(402, `The ${brand.included_rounds} included rounds for this step are used, and there are no credits left.`, 'no_credits');
      }

      const payload = await regenerate(env, db, brand, video, stage, out.payload, feedback);
      if (payload.musicOnly) extra = false;
      else if (extra && brand.credits <= 0) {
        throw new HttpError(402, `The ${brand.included_rounds} included rounds for this step are used, and there are no credits left.`, 'no_credits');
      }

      await db.update('items', { id: out.id }, { status: 'superseded' });
      await db.insert('items', {
        video_id: video.id, kind: 'message', stage, author: isAdmin ? 'admin' : 'customer',
        payload: { text, frameNotes, round: payload.musicOnly ? null : used + 1, extra, free: !!payload.musicOnly },
      });
      const free = !!payload.musicOnly;
      delete payload.musicOnly;
      await db.insert('items', { video_id: video.id, kind: KIND_FOR[stage], stage, status: outputStatus(brand), payload: outputPayload(brand, payload) });
      if (!isAdmin && !free) {
        await db.update('videos', { id: video.id }, { rounds: { ...video.rounds, [stage]: used + 1 } });
        if (extra) await db.update('brands', { id: brand.id }, { credits: brand.credits - 1 });
      }
      return json(await videoDetail(db, video.id, isAdmin));
    }

    if (seg[2] === 'deliver' && method === 'POST') {
      if (!isAdmin) throw new HttpError(403, 'Admins only.');
      if (!body.url) throw new HttpError(400, 'Add the video link.');
      await db.insert('items', { video_id: video.id, kind: 'delivery', stage: 'done', author: 'admin', payload: { url: body.url, note: body.note || '' } });
      await db.update('videos', { id: video.id }, { stage: 'done' });
      return json(await videoDetail(db, video.id, isAdmin));
    }
  }

  // ---- admin: review queue ----
  if (!isAdmin) throw new HttpError(404, 'Not found.');

  if (path === '/admin/queue') {
    const pending = await db.select('items', { status: 'pending' }, { order: 'created_at' });
    const out = [];
    for (const it of pending) {
      const v = await db.get('videos', { id: it.video_id });
      if (!v) continue;
      const b = await db.get('brands', { id: v.brand_id });
      out.push({ item_id: it.id, kind: it.kind, created_at: it.created_at, video: { id: v.id, title: v.title }, brand: { id: b.id, name: b.name, name_he: b.name_he || '' } });
    }
    return json(out);
  }

  if (seg[0] === 'items' && seg[1]) {
    const item = await db.get('items', { id: seg[1] });
    if (!item) throw new HttpError(404, 'Item not found.');
    const video = await db.get('videos', { id: item.video_id });
    const brandRow = await db.get('brands', { id: video.brand_id });
    const brand = video.voice_id ? { ...brandRow, voice_id: video.voice_id } : brandRow;

    if (seg[2] === 'publish' && method === 'POST') {
      if (item.status !== 'pending') throw new HttpError(409, 'Already published.');
      const payload = { ...item.payload, ...(body.payload || {}), published_at: new Date().toISOString() };
      if (item.kind === 'script' && body.payload?.text !== undefined) {
        // The admin edited the script: the narration follows the edited lines.
        payload.text = cleanScript(payload.text);
        payload.voice = voiceText(payload.text, payload.say);
      }
      await db.update('items', { id: item.id }, { status: 'published', payload });
      return json(await videoDetail(db, video.id, true));
    }

    if (seg[2] === 'regenerate' && method === 'POST') {
      if (item.status !== 'pending') throw new HttpError(409, 'Only items still in review can be regenerated.');
      const payload = await regenerate(env, db, brand, video, item.stage, item.payload, body.instruction || 'Try a different version.', body.text);
      await db.update('items', { id: item.id }, { status: 'superseded' });
      await db.insert('items', { video_id: video.id, kind: item.kind, stage: item.stage, status: 'pending', payload: { ...payload, admin_note: body.instruction || '' } });
      return json(await videoDetail(db, video.id, true));
    }
  }

  // ---- admin: brands and members ----
  if (path === '/admin/brands' && method === 'GET') {
    const brands = await db.select('brands', {}, { order: 'created_at' });
    const out = [];
    for (const b of brands) out.push({ ...(await brandSummary(db, b)), skill_md: b.skill_md, voice_id: b.voice_id, voice_options: b.voice_options || [], site_url: b.site_url || '', review_required: !!b.review_required, tokens: b.tokens || null, logo_url: b.logo_url || null, music: b.music || [], music_volume: b.music_volume ?? 0.14, pack: b.pack || 'orens' });
    return json(out);
  }
  if (path === '/admin/brands' && method === 'POST') {
    if (!body.name) throw new HttpError(400, 'Brand name is required.');
    const b = await db.insert('brands', pick(body, BRAND_FIELDS));
    return json(b);
  }
  if (seg[0] === 'admin' && seg[1] === 'brands' && seg[2] && method === 'PATCH') {
    const [b] = await db.update('brands', { id: seg[2] }, pick(body, BRAND_FIELDS));
    return json(b);
  }
  if (seg[0] === 'admin' && seg[1] === 'brands' && seg[2] && seg[3] === 'upload' && method === 'POST') {
    if (!['logo', 'music'].includes(body.kind) || !body.data) throw new HttpError(400, 'Choose a logo or music file.');
    const bytes = Uint8Array.from(atob(body.data), (c) => c.charCodeAt(0));
    const ext = (body.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const url = await db.putFile('assets', `${seg[2]}/${body.kind}-${Date.now()}.${ext}`, bytes, body.contentType || 'application/octet-stream');
    if (body.kind === 'logo') {
      const [b] = await db.update('brands', { id: seg[2] }, { logo_url: url });
      return json(b);
    }
    // Music goes into the brand's library; each video picks its own track.
    const brand = await db.get('brands', { id: seg[2] });
    const name = (body.name || 'Track').replace(/\.[a-z0-9]+$/i, '').slice(0, 80);
    const music = [...(brand.music || []), { id: crypto.randomUUID().slice(0, 8), name, url }];
    const [b] = await db.update('brands', { id: seg[2] }, { music });
    return json(b);
  }
  if (path === '/admin/costs' && method === 'GET') {
    const videos = await db.select('videos', {}, { order: 'created_at', desc: true });
    const brands = Object.fromEntries((await db.select('brands')).map((b) => [b.id, (env.UI_LANG === 'he' && b.name_he) || b.name]));
    const rows = [];
    for (const v of videos) {
      const items = await db.select('items', { video_id: v.id }, { order: 'created_at' });
      const c = videoCosts(env, items, v);
      const changes = items.filter((i) => i.kind === 'message' && i.payload?.round).length;
      rows.push({ id: v.id, title: v.title, brand: brands[v.brand_id] || '', created_at: v.created_at, stage: v.stage, changes, ...c.totals });
    }
    return json({ rows, prices: videoCosts(env, [], null).prices });
  }
  if (path === '/admin/members' && method === 'GET') return json(await db.select('members', {}, { order: 'created_at' }));
  if (path === '/admin/members' && method === 'POST') {
    const email = (body.email || '').trim().toLowerCase();
    if (!email || !['admin', 'customer'].includes(body.role)) throw new HttpError(400, 'Email and role are required.');
    const existing = await db.get('members', { email });
    if (existing) {
      await db.update('members', { email }, { role: body.role, brand_id: body.brand_id || null });
      return json({ email, role: body.role, brand_id: body.brand_id || null });
    }
    return json(await db.insert('members', { email, role: body.role, brand_id: body.brand_id || null }));
  }

  throw new HttpError(404, 'Not found.');
}

// New AI output goes straight to the customer, unless the brand is set to designer review.
const outputStatus = (brand) => (brand.review_required ? 'pending' : 'published');
const outputPayload = (brand, payload) => (brand.review_required ? payload : { ...payload, published_at: new Date().toISOString() });

let costEnv = {}; // prices for cost figures (set per request)

const BRAND_FIELDS = ['name', 'name_he', 'example_brief', 'initial', 'color', 'accent', 'skill_md', 'voice_id', 'plan_videos', 'included_rounds', 'credits', 'review_required', 'tokens', 'logo_url', 'music', 'music_volume', 'pack', 'site_url', 'voice_options'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

// ---- helpers ----

async function kickRender(env, db, videoId, spec) {
  let render;
  try { render = await startRender(env, spec, videoId, { origin: env.__origin, local: db.kind === 'mock' }); }
  catch (e) { console.error(e); render = { status: 'failed', error: e.message }; }
  await db.update('videos', { id: videoId }, { render });
}

// Called while someone is looking at a video in the animation stage: checks the render,
// and delivers the MP4 to the customer as soon as it's done.
async function advanceRender(env, db, video) {
  if (video.render?.status !== 'rendering') return;
  let render;
  try { render = await checkRender(env, video.render); }
  catch (e) { console.error(e); return; }
  await db.update('videos', { id: video.id }, { render });
  if (render.status === 'done') {
    const anim = await approvedOutput(db, video.id, 'animation');
    await db.insert('items', { video_id: video.id, kind: 'delivery', stage: 'done', author: 'system', payload: { url: render.url, spec: anim?.payload.spec, demo: !!render.demo, music: anim?.payload.music_meta || null } });
    await db.update('videos', { id: video.id }, { stage: 'done' });
  }
}

async function regenerate(env, db, brand, video, stage, current, feedback, overrideText) {
  if (stage === 'script') {
    const brief = (await db.select('items', { video_id: video.id, kind: 'message' }, { order: 'created_at', limit: 1 }))[0]?.payload.text || '';
    return writeScript(env, brand, { brief, previous: current.text, feedback, format: formatOf(video.format) });
  }
  if (stage === 'voiceover') {
    const settings = current.settings || {};
    if (overrideText) {
      // The admin fixed the narration text by hand.
      return { text: overrideText, settings, takes: await voiceTakes(env, db, brand, video.id, overrideText, settings), feedback };
    }
    const scriptItem = await approvedOutput(db, video.id, 'script');
    const r = await reviseVoice(env, brand, { narration: current.text, script: scriptItem?.payload.text || '', feedback, settings });
    const takes = await voiceTakes(env, db, brand, video.id, r.voice, r.settings);
    if (r.script && scriptItem) {
      // The wording changed: keep the approved script in step, so the frames show the same words.
      await db.update('items', { id: scriptItem.id }, { payload: { ...scriptItem.payload, text: r.script, voice: r.voice } });
    }
    return { text: r.voice, settings: r.settings, takes, feedback, notes: r.notes, usage: r.usage };
  }
  if (stage === 'frames') {
    const r = await designFrames(env, brand, { script: current.script, words: current.words, voice: current.voice, voiceEnd: current.voiceEnd, previous: current.spec, feedback, format: formatOf(video.format), products: current.products, productSource: current.productSource });
    return { ...current, ...r };
  }
  if (stage === 'animation') {
    const prev = current.spec;
    const r = await designFrames(env, brand, { script: current.script, words: current.words, voice: current.voice, voiceEnd: current.voiceEnd, previous: prev, feedback, motionOnly: true, products: current.products, productSource: current.productSource });
    const musicVolume = r.musicVolume ?? prev.musicVolume;
    // The chosen music always carries over; only its volume can change here.
    const spec = r.musicOnly ? { ...prev, musicVolume } : { ...r.spec, music: prev.music, musicVolume };
    const notes = r.musicOnly ? `Music volume ${musicVolume < (prev.musicVolume ?? 0.14) ? 'lowered' : 'raised'}.` : r.notes;
    return { ...current, spec, notes, usage: r.usage, musicOnly: !!r.musicOnly };
  }
  throw new HttpError(400, 'Nothing to regenerate.');
}

function describeFeedback(text, frameNotes, payload) {
  const parts = [];
  if (text) parts.push(text);
  const scenes = payload.spec?.scenes || [];
  for (const [id, note] of Object.entries(frameNotes)) {
    const idx = scenes.findIndex((f) => f.id === id);
    if (note) parts.push(`Scene ${idx + 1} ("${id}", ${scenes[idx]?.start}-${scenes[idx]?.end}s): ${note}`);
  }
  return parts.join('\n');
}

function approvedText(stage, payload) {
  if (stage === 'script') return 'Script approved.';
  if (stage === 'voiceover') return `Voiceover approved: take ${payload.picked + 1}.`;
  if (stage === 'frames') return 'Frames approved.';
  return 'Animation approved. Rendering your video now.';
}

async function latestOutput(db, videoId, stage) {
  const items = await db.select('items', { video_id: videoId, kind: KIND_FOR[stage] }, { order: 'created_at', desc: true });
  return items.find((i) => i.status !== 'superseded') || null;
}

async function approvedOutput(db, videoId, stage) {
  return db.get('items', { video_id: videoId, kind: KIND_FOR[stage], status: 'approved' });
}

const monthStart = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};

async function brandSummary(db, brand) {
  const videos = await db.select('videos', { brand_id: brand.id });
  const used = videos.filter((v) => v.created_at >= monthStart()).length;
  return {
    id: brand.id, name: brand.name, name_he: brand.name_he || '', example_brief: brand.example_brief || '', initial: brand.initial, color: brand.color, accent: brand.accent,
    plan_videos: brand.plan_videos, included_rounds: brand.included_rounds, credits: brand.credits, used,
    music: (brand.music || []).map(({ id, name, url }) => ({ id, name, url })),
  };
}

async function videoSummary(db, v, isAdmin) {
  const items = await db.select('items', { video_id: v.id });
  const pending = items.some((i) => i.status === 'pending');
  let status;
  if (v.stage === 'done') status = 'Done';
  else if (v.render?.status === 'rendering') status = 'Rendering';
  else if (v.render?.status === 'failed') status = isAdmin ? 'Render failed' : 'Rendering';
  else if (pending) status = isAdmin ? 'To review' : 'In review';
  else status = isAdmin ? 'With customer' : 'Your turn';
  return { id: v.id, title: v.title, stage: v.stage, status, brand_id: v.brand_id, created_at: v.created_at };
}

async function videoDetail(db, videoId, isAdmin) {
  const video = await db.get('videos', { id: videoId });
  const brand = await db.get('brands', { id: video.brand_id });
  let items = await db.select('items', { video_id: videoId }, { order: 'created_at' });
  const allItems = items;
  const waiting = items.some((i) => i.status === 'pending');
  if (!isAdmin) {
    // Customers never see drafts, or drafts that were replaced before publishing.
    items = items.filter((i) => i.status === 'published' || i.status === 'approved' || (i.status === 'superseded' && i.payload.published_at) || !['script', 'voiceover', 'frames', 'animation'].includes(i.kind));
    items = items.map(({ payload, ...rest }) => ({ ...rest, payload: stripInternal(payload) }));
  }
  return {
    costs: isAdmin ? videoCosts(costEnv, allItems, video) : undefined,
    video: { ...video, format: formatOf(video.format), status: (await videoSummary(db, video, isAdmin)).status },
    brand: { ...(await brandSummary(db, brand)), review_required: !!brand.review_required },
    items,
    waiting,
  };
}

function stripInternal(p) {
  const { usage, admin_note, mock, products_problem, ...rest } = p || {};
  return rest;
}
