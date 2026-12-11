import { listVoices } from './voices.js';
// Calls to Claude (script and frames) and ElevenLabs (voiceover).
// Each falls back to canned output when its API key is missing, so the whole flow runs locally.

import { mockScript, mockWords, mockWav } from './mock.js';
import { productBrief, markCards } from './products.js';
import { elementDocs, exampleSpec, cleanSpec, fullSpec, retimedExample, packOf } from './spec.js';
import { FORMATS, formatOf } from './formats.js';

const CLAUDE_URL = 'https://api.anthropic.com/v1/messages';

// An error from Claude or ElevenLabs: customers see a plain message, the full detail goes to the server log.
// The customer's interface language (the X-Lang header): Claude writes its notes to them in it.
export const noteLang = (env) => (env.UI_LANG === 'en' ? 'English' : 'Hebrew');

export class ServiceError extends Error {
  constructor(service, status, detail) {
    super(friendly(service, status, detail));
    this.status = 502;
    this.detail = `${service} ${status}: ${detail}`;
  }
}
function friendly(service, status, detail) {
  if (status === 429 || /rate.?limit|overloaded|quota/i.test(detail)) return 'We’re very busy right now. Please try again in a minute.';
  if (service === 'ElevenLabs') return 'We couldn’t record the voiceover just now. Please try again in a minute. If it keeps happening, contact the studio.';
  return 'Something went wrong while preparing this step. Please try again in a minute. If it keeps happening, contact the studio.';
}

async function claudeJson(env, system, user) {
  const res = await fetch(CLAUDE_URL, {
    method: 'POST',
    headers: {
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 16000,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!res.ok) throw new ServiceError('Claude', res.status, await res.text());
  const data = await res.json();
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const result = extractJson(text);
  if (!result) throw new ServiceError('Claude', 200, `reply had no readable JSON: ${text.slice(0, 400)}`);
  return { result, usage: data.usage };
}

// The first JSON object in a reply that parses: skips code fences and any prose or stray braces around it.
export function extractJson(text) {
  // A Hebrew abbreviation typed with a plain quote (ע"ב, ש"ח) breaks JSON: a quote between two Hebrew letters
  // can never be a string boundary, so it becomes the Hebrew gershayim (״).
  const clean = text.replace(/```(?:json)?/gi, '').replace(/([\u05D0-\u05EA][\u0591-\u05C7]*)"(?=[\u05D0-\u05EA])/g, '$1״');
  for (let start = clean.indexOf('{'); start !== -1; start = clean.indexOf('{', start + 1)) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < clean.length; i++) {
      const c = clean[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { return JSON.parse(clean.slice(start, i + 1)); } catch { break; }
      }
    }
  }
  return null;
}

const brandSystem = (brand, task) => `You are the motion studio assistant for Animaskill, working for the brand "${brand.name}".
Follow this brand's motion skill. It was written for the studio's After Effects workflow; use its brand layer
(voice, claims rules, colours, type, motifs, layout, safe zones, frame rules) and ignore tool-specific steps.

<brand_skill>
${brand.skill_md}
</brand_skill>

${task}

Notes for the customer: the customer is ${brand.name_he ? `${brand.name_he} (${brand.name})` : brand.name}, and you speak to them as their studio.
Never mention the brand skill, documents, files, prompts or anything about how you work; just say what you did and why.

Reply with one JSON object only, no prose around it.`;

// ---------- Script ----------
export async function writeScript(env, brand, { brief, previous, feedback, format }) {
  const f = FORMATS[formatOf(format)];
  if (!env.ANTHROPIC_API_KEY) return { ...mockScript(brief, feedback, previous), mock: true };
  const task = `Task: write the voiceover script for a short ${f.label.toLowerCase()} video (${format || '9:16'}, for ${f.use}; about 15 seconds unless the brief says otherwise),
in the brand's language. Keep it speakable: short lines, one idea per line, every claim allowed by the skill's claims rules.
Write it twice:
- "text" is the script as the customer reads it: one idea per line, never a period at the end of a line (keep question
  marks, exclamation marks and commas only where needed), numbers and symbols as digits (75%, 3).
- "voice" is exactly the same words as the narrator should read them: one flowing paragraph, punctuated for natural
  speech (a period only where a sentence really ends, commas for breaths, no break where a line continues the same
  sentence), with numbers, percentages, phone numbers and symbols written out as spoken words.
If the brief seems to be about a different business than ${brand.name_he || brand.name} (another brand's name, products or
services), still write it as a ${brand.name_he || brand.name} video, and say so plainly in the notes: name what in the brief
looks like another business and ask them to confirm this video is for ${brand.name_he || brand.name}.
JSON shape: {"title": short internal title in English, "text": "...", "voice": "...", "notes": one or two sentences in ${noteLang(env)} for the customer about the choices}`;
  const user = previous
    ? `Brief: ${brief}\n\nCurrent script:\n${previous}\n\nRequested changes: ${feedback}\nRevise the script.`
    : `Brief or draft from the customer:\n${brief}`;
  const { result, usage } = await claudeJson(env, brandSystem(brand, task), user);
  const text = cleanScript(result.text || '');
  return { ...result, text, voice: (result.voice || '').trim() || voiceText(text), usage };
}

// Lines never end with a period on screen (an ellipsis stays).
export function cleanScript(text) {
  return text
    .split('\n')
    .map((l) => l.replace(/\s+$/, '').replace(/(?<!\.)\.$/, ''))
    .join('\n')
    .trim();
}

// Fallback narration when there's no separate voice text: the lines joined into one paragraph.
// No periods are added, because many lines continue the same sentence.
// The narration: the script's lines joined into one paragraph, with the customer's chosen readings for numbers
// ("30%" -> "שְׁלוֹשִׁים אָחוּז"). The script itself keeps "30%", so the screen still shows the number.
export function voiceText(text, say = []) {
  let out = text.split('\n').map((l) => l.trim()).filter(Boolean).join(' ');
  for (const { text: t, say: s } of say || []) if (t && s) out = out.split(t).join(s);
  return out;
}


// Niqqud is for the voice (ElevenLabs reads it), never for the screen.
export const stripNikud = (s) => (typeof s === 'string' ? s.replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g, '') : s);

// Niqqud for one selected word, read in its sentence: up to three readings, most likely first.
// A number ("30%", "₪199", "3") gets spelled-out readings instead, in words with niqqud.
export async function addNikud(env, { text, word }) {
  if (!env.ANTHROPIC_API_KEY) throw new ServiceError('Claude', 0, 'Adding niqqud needs the Claude API key.');
  const isNumber = /\d/.test(word);
  const system = isNumber
    ? `A Hebrew text-to-speech voice will read a number from a script. Spell it out in Hebrew words, fully vocalised
with niqqud, the way a native speaker would say it in this sentence. Give up to three readings, the most natural first,
covering real alternatives (for "30%": "שְׁלוֹשִׁים אָחוּז" and "שְׁלוֹשִׁים אֲחוּזִים"; for prices, with or without "שְׁקָלִים";
masculine/feminine where the noun decides). Each with a 1-4 word Hebrew hint. Reply with JSON only:
{"options": [{"nikud": "...", "hint": "..."}]}`
    : `You add Hebrew niqqud (vowel points) to a single word so a text-to-speech voice pronounces it right.
Read the word in its sentence to pick the meaning. Return up to three readings, the most likely first, each fully
vocalised (the word only, same letters, no extra characters), with a 1-4 word Hebrew hint of the meaning or
pronunciation. Reply with JSON only: {"options": [{"nikud": "...", "hint": "..."}]}`;
  const { result, usage } = await claudeJson(env, system, `Sentence:\n${text}\n\n${isNumber ? 'Number' : 'Word'}: ${word}`);
  const bare = stripNikud(word);
  const options = (result.options || [])
    .filter((o) => o && typeof o.nikud === 'string' && o.nikud.trim())
    .filter((o) => isNumber ? /[\u05D0-\u05EA]/.test(o.nikud) && !/\d/.test(o.nikud) : stripNikud(o.nikud).replace(/\s/g, '') === bare.replace(/\s/g, ''))
    .slice(0, 3);
  return { options, usage, kind: isNumber ? 'say' : 'nikud' };
}

// ---------- Voiceover change requests ----------
// Turns the customer's note into a revised narration and voice settings for ElevenLabs.
const clampNum = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : undefined);
function cleanSettings(x = {}) {
  const out = { speed: clampNum(x.speed, 0.7, 1.2), stability: clampNum(x.stability, 0, 1), style: clampNum(x.style, 0, 1) };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

export async function reviseVoice(env, brand, { narration, script, feedback, settings = {} }) {
  if (!env.ANTHROPIC_API_KEY) {
    const speed = /slow|איטי|לאט/i.test(feedback) ? 0.9 : /fast|quick|מהר|זריז/i.test(feedback) ? 1.1 : undefined;
    return {
      voice: narration, settings: cleanSettings({ ...settings, speed: speed ?? settings.speed }),
      notes: `Demo mode: without a Claude key only the pace can change${speed ? ` (now ${speed}x)` : ''}.`, mock: true,
    };
  }
  const task = `Task: the customer listened to the voiceover takes and asked for a change. Turn their note into a new recording.
You control:
- "voice": the narration text the voice reads (one flowing paragraph). Rewrite words for pronunciation (in Hebrew, add
  niqqud to a word that is mispronounced, or spell it out phonetically), change punctuation to move pauses (commas for a
  short breath, a period for a full stop, "..." for a longer pause), or change wording when the note asks for it.
- "settings": ElevenLabs voice settings: "speed" 0.7 to 1.2 (1 is normal; slower means lower), "stability" 0 to 1
  (lower is more expressive and varied, higher is steadier and calmer), "style" 0 to 1 (higher is more emphatic).
  Include only the settings the note calls for; the current ones are kept otherwise.
- "script": only if the wording changed, the on-screen script with the same words (one idea per line, no period at the
  end of a line, numbers as digits). Otherwise null.
JSON shape: {"voice": "...", "settings": {...}, "script": null | "...", "notes": one sentence in ${noteLang(env)} for the customer saying what you changed}`;
  const user = `On-screen script:\n${script}\n\nCurrent narration:\n${narration}\n\nCurrent voice settings: ${JSON.stringify(settings)}\n\nThe customer's note:\n${feedback}`;
  const { result, usage } = await claudeJson(env, brandSystem(brand, task), user);
  return {
    voice: (result.voice || narration).trim(),
    settings: cleanSettings({ ...settings, ...(result.settings || {}) }),
    script: result.script ? cleanScript(result.script) : null,
    notes: result.notes || '',
    usage,
  };
}

// ---------- Voiceover ----------
// Two takes from ElevenLabs with character timings, turned into word timings for the storyboard.
// settings: ElevenLabs voice settings from a change request ({ speed, stability, style }).
export async function voiceTakes(env, db, brand, videoId, text, settings = {}) {
  const takes = [];
  // The picked voice's name, so each take says which voice it is.
  let voiceName = brand.voice_name || '';
  if (!voiceName && brand.voice_id) {
    try { voiceName = (await listVoices(env, brand)).find((v) => v.id === brand.voice_id)?.name || ''; } catch { /* keep empty */ }
  }
  // Start from the voice's own default settings and change only what the note asked for.
  let voiceSettings = null;
  if (Object.keys(settings).length && env.ELEVENLABS_API_KEY && brand.voice_id) {
    const r = await fetch(`https://api.elevenlabs.io/v1/voices/${brand.voice_id}/settings`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } });
    const defaults = r.ok ? await r.json() : {};
    voiceSettings = { ...defaults, ...settings };
  }
  for (let i = 0; i < 2; i++) {
    if (!env.ELEVENLABS_API_KEY || !brand.voice_id) {
      const seconds = Math.max(8, Math.min(20, text.split(/\s+/).length * 0.55));
      const url = await db.putAudio(`${videoId}/take-${Date.now()}-${i + 1}.wav`, mockWav(seconds, 330 + i * 60), 'audio/wav');
      takes.push({ url, duration: +seconds.toFixed(1), words: mockWords(text, seconds), voice: 'Mock voice', mock: true });
      continue;
    }
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${brand.voice_id}/with-timestamps?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
        // A fresh seed every time: the same text and seed would give back exactly the same audio.
        body: JSON.stringify({
          text, model_id: env.ELEVENLABS_MODEL || 'eleven_v4', seed: Math.floor(Math.random() * 4294967295),
          ...(voiceSettings ? { voice_settings: voiceSettings } : {}),
        }),
      },
    );
    if (!res.ok) throw new ServiceError('ElevenLabs', res.status, await res.text());
    const data = await res.json();
    const bytes = Uint8Array.from(atob(data.audio_base64), (c) => c.charCodeAt(0));
    const url = await db.putAudio(`${videoId}/take-${Date.now()}-${i + 1}.mp3`, bytes, 'audio/mpeg');
    const words = wordsFromAlignment(data.alignment || data.normalized_alignment);
    takes.push({ url, duration: words.length ? words[words.length - 1].end : 0, words, voice: voiceName || 'Brand voice', chars: text.length });
  }
  return takes;
}

function wordsFromAlignment(a) {
  if (!a) return [];
  const words = [];
  let cur = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push(cur);
      cur = null;
      return;
    }
    if (!cur) cur = { w: '', start: a.character_start_times_seconds[i], end: 0 };
    cur.w += ch;
    cur.end = a.character_end_times_seconds[i];
  });
  if (cur) words.push(cur);
  return words.map((w) => ({ ...w, start: +w.start.toFixed(2), end: +w.end.toFixed(2) }));
}

// ---------- Storyboard frames (scene spec) ----------
// Music volume notes at the animation step ("lower the music") only change the volume.
function mockMusicVolume(feedback, current) {
  if (!/music|מוזיק/i.test(feedback || '')) return null;
  if (/lower|quiet|softer|down|less|הנמך|הורד|שקט|חלש|נמוך/i.test(feedback)) return +(current * 0.6).toFixed(3);
  if (/louder|up|more|raise|הגבר|חזק|הרם/i.test(feedback)) return +Math.min(0.5, current * 1.5).toFixed(3);
  return null;
}

// Demo mode (no Claude key): put the pulled products into the example's product slots, in order.
function withProducts(spec, products) {
  if (!products?.length) return spec;
  let i = 0;
  const map = new Map();
  const swap = (el) => {
    if (!el.src || !/demo\/paz\//.test(el.src)) return el;
    if (!map.has(el.src)) map.set(el.src, products[i++ % products.length]);
    const p = map.get(el.src);
    return { ...el, src: p.src, ...(el.name ? { name: p.name } : {}) };
  };
  return { ...spec, scenes: spec.scenes.map((s) => ({ ...s, elements: s.elements.map(swap) })) };
}

export async function designFrames(env, brand, { script, words, voice, voiceEnd, previous, feedback, motionOnly, format, products, productSource }) {
  format = formatOf(format || previous?.format);
  const pack = packOf(brand);
  if (!env.ANTHROPIC_API_KEY) {
    const scenes = previous ? { scenes: previous.scenes, overlays: previous.overlays } : withProducts(retimedExample(voiceEnd, format, pack), products);
    const vol = motionOnly ? mockMusicVolume(feedback, previous?.musicVolume ?? 0.14) : null;
    return { spec: markCards(fullSpec(brand, cleanSpec(scenes, pack), { voice, voiceEnd, format }), products), musicVolume: vol, musicOnly: vol != null, mock: true };
  }
  const task = `Task: design this video as a scene spec. The spec is both the storyboard the customer approves
(one still per scene) and the animation that gets rendered, so design real frames, timed to the approved voiceover:
every element enters on the word it belongs to (use the word timings).

${elementDocs(format, pack)}

Here is a finished, approved video for reference, to show the level of detail and timing expected. It is for another
brief and is vertical (1080x1920): reuse the element types and the craft, not its content or layout, lay this video out
for its own size, and make it look clearly different.
<example>
${JSON.stringify(exampleSpec(pack))}
</example>

JSON shape: {"scenes": [...], "overlays": [...], "notes": one sentence in ${noteLang(env)} for the customer on the idea}`;
  const timing = words.map((w) => `${w.w}@${w.start}-${w.end}`).join(' ');
  let user = `Approved script:\n${script}\n\nWord timings (word@start-end seconds):\n${timing}\n\nThe voice ends at ${voiceEnd}s.${productBrief(products, productSource)}`;
  if (previous) {
    user += `\n\nCurrent spec:\n${JSON.stringify({ scenes: previous.scenes, overlays: previous.overlays })}\n\nRequested changes:\n${feedback}\nRevise only what the changes ask for; keep everything else exactly as it is.`;
    if (motionOnly) {
      user += `\nThe frames are already approved: these are notes on the motion. Change timing, holds, entrance order, transitions, moves and exits only. Keep every frame's design (texts, layout, colours, sizes) as it is unless a note asks otherwise.`;
      user += `\nThe background music is chosen separately and is never removed here. If a note asks for the music to be louder or quieter, add "musicVolume" to your JSON (the current volume is ${previous.musicVolume ?? 0.14}, allowed range 0 to 0.5; "a bit quieter" is about 30% less). If the notes are only about the music volume, also add "musicOnly": true and return the scenes unchanged.`;
    }
  }
  const { result, usage } = await claudeJson(env, brandSystem(brand, task), user);
  const musicVolume = Number.isFinite(+result.musicVolume) ? Math.min(0.5, Math.max(0, +result.musicVolume)) : null;
  return { spec: markCards(fullSpec(brand, cleanSpec(result, pack), { voice, voiceEnd, format }), products), notes: result.notes, musicVolume, musicOnly: !!result.musicOnly && musicVolume != null, usage };
}
