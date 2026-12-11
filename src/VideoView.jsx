import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { api, getConfig } from './api.js';
import { BrandMark } from './App.jsx';
import { Thumbnail, Player } from '@remotion/player';
import { prefetch } from 'remotion';
import confetti from 'canvas-confetti';
import { Video } from '../video/Video.jsx';
import { t, tServer, getLang, brandLabel } from './i18n.js';

const STAGES = ['script', 'voiceover', 'frames', 'animation'];
// Shape helpers for the chosen video size.
const ratio = (spec) => `${spec.width} / ${spec.height}`;
const landscape = (spec) => spec.width > spec.height;
const playerWidth = (spec) => (landscape(spec) ? 480 : spec.width === spec.height ? 360 : 300);
export const formatLabel = (key) => {
  const f = getConfig()?.formats?.[key];
  // numbers kept left-to-right inside Hebrew text (\u2066 … \u2069), so 1080×1920 doesn't flip
  return f ? `${t(f.label)} \u2066${key}\u2069 · \u2066${f.width}×${f.height}\u2069` : key;
};
const STAGE_LABEL = { script: 'Script', voiceover: 'Voiceover', frames: 'Frames', animation: 'Video' };
const stageLabel = (s) => t(STAGE_LABEL[s]);
const AI = ['script', 'voiceover', 'frames', 'animation'];
const hasHebrew = (s) => /[֐-׿]/.test(s || '');
const dirOf = (s) => (hasHebrew(s) ? 'rtl' : 'ltr');
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export default function VideoView({ id, isAdmin, onChange }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [frameNotes, setFrameNotes] = useState({});
  const [take, setTake] = useState(null);
  const [openFrame, setOpenFrame] = useState(null);
  const [showCost, setShowCost] = useState(false);
  const endRef = useRef(null);
  const lastCount = useRef(0);

  const [gone, setGone] = useState(false);
  const load = useCallback(async () => {
    try { setData(await api(`/videos/${id}`)); } catch (e) {
      // The video doesn't exist (in local dev, demo data starts fresh each time the app restarts): stop checking.
      if (e.status === 404) { setGone(true); setData(null); return; }
      setError(e.message);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  // When the stage changes (e.g. the render finishes), refresh the sidebar status straight away.
  const stageNow = data?.video.stage;
  useEffect(() => { if (stageNow) onChange?.(); }, [stageNow]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (gone || (!data?.waiting && data?.video.stage !== 'animation')) return;
    const t = setInterval(load, data?.video.stage === 'animation' ? 3000 : 5000);
    return () => clearInterval(t);
  }, [data, load, gone]);
  useEffect(() => {
    if (data && data.items.length !== lastCount.current) {
      lastCount.current = data.items.length;
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [data]);
  // As soon as something starts working, bring the "working on it" indicator into view.
  useEffect(() => {
    if (busy) requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
  }, [busy]);

  if (gone) return <div className="page"><div className="err">{t('This video isn’t here anymore. In local testing the demo videos start fresh every time the app restarts, so pick a video from the list or start a new one.')}</div></div>;
  if (!data) return error ? <div className="page"><div className="err">{tServer(error)}</div></div> : null;
  const { video, brand, items, waiting } = data;
  const stage = video.stage;
  const kind = stage; // output kind matches stage name for AI stages
  const latest = [...items].reverse().find((i) => i.kind === kind && i.status !== 'superseded');
  const canAct = AI.includes(stage) && latest?.status === 'published';

  async function act(label, path, body) {
    setBusy(label);
    setError('');
    try {
      setData(await api(path, { method: 'POST', body }));
      onChange?.();
      return true;
    } catch (e) {
      setError(e.code === 'no_credits' ? `${e.message} ${t('Contact the studio to add credits.')}` : e.message);
      return false;
    } finally {
      setBusy('');
    }
  }

  async function sendChanges() {
    const notes = Object.fromEntries(Object.entries(frameNotes).filter(([, v]) => v.trim()));
    if (!text.trim() && !Object.keys(notes).length) return;
    if (isAdmin && latest?.status === 'pending') {
      if (await act('regen', `/items/${latest.id}/regenerate`, { instruction: text })) setText('');
      return;
    }
    if (await act('changes', `/videos/${id}/changes`, { text, frameNotes: notes })) {
      setText('');
      setFrameNotes({});
    }
  }

  const used = video.rounds?.[stage] || 0;
  const stageIdx = STAGES.indexOf(stage === 'done' ? 'animation' : stage);

  let footnote = '';
  if (isAdmin) {
    footnote = latest?.status === 'pending'
      ? t('Your message regenerates the draft. The customer sees nothing until you publish.')
      : t('You’re viewing the customer’s video. Changes you request here don’t use their rounds.');
  } else if (AI.includes(stage)) {
    const left = brand.included_rounds - used;
    footnote = left > 0
      ? t('{step}: {used} of {included} included change rounds used.', { step: stageLabel(stage), used, included: brand.included_rounds })
      : t('The included rounds for this step are used. Another change uses 1 credit ({n} left).', { n: brand.credits });
  }

  return (
    <>
      <div className="top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isAdmin && <div className="brandtile" style={{ padding: 0, background: 'none' }}><BrandMark brand={brand} size={32} /></div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="display" dir="auto" style={{ fontSize: 20 }}>{video.title}</span>
            <span className="small">{isAdmin ? `${brandLabel(brand)} · ` : ''}{formatLabel(video.format)}</span>
          </div>
        </div>
        {isAdmin && data.costs && (
          <button className="costpill" onClick={() => setShowCost(!showCost)} title={t('What this video cost in AI services')}>
            {t('AI cost')} {usd(data.costs.totals.all)} {showCost ? '▴' : '▾'}
          </button>
        )}
        <ol className="steps" aria-label={t('Steps')}>
          {STAGES.map((s, i) => {
            const done = video.stage === 'done' || i < stageIdx;
            const now = !done && i === stageIdx;
            return (
              <li key={s} className={done ? 'done' : now ? 'now' : ''} aria-current={now ? 'step' : undefined}>
                <span className="stepdot">{done ? '✓' : i + 1}</span>
                <span className="steplabel">{stageLabel(s)}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="thread">
        {isAdmin && showCost && data.costs && <CostPanel costs={data.costs} />}
        {items.map((it) => (
          <Item
            key={it.id} it={it} isAdmin={isAdmin} isLatest={it.id === latest?.id} canAct={canAct && it.id === latest?.id}
            busy={busy} act={act} take={take} setTake={setTake}
            frameNotes={frameNotes} setOpenFrame={setOpenFrame}
            rounds={{ used, included: brand.included_rounds, credits: brand.credits }}
            brand={brand} video={video}
          />
        ))}
        {waiting && !isAdmin && (
          <div className="wait"><span className="dots"><span /><span /><span /></span>
            {busy ? t('Working on it…') : t('This step is being checked. You’ll see it here as soon as it’s ready.')}
          </div>
        )}
        {busy && (isAdmin || !waiting) && (
          <div className="wait"><span className="dots"><span /><span /><span /></span>{t(BUSY_TEXT[busy] || 'Working on it…')}</div>
        )}
        {stage === 'animation' && <RenderStatus render={video.render} isAdmin={isAdmin} busy={busy} onRetry={() => act('render', `/videos/${id}/render`)} />}
        {stage === 'animation' && isAdmin && video.render?.status === 'failed' && <Deliver busy={busy} onDeliver={(url, note) => act('deliver', `/videos/${id}/deliver`, { url, note })} />}
        {error && <div className="err">{tServer(error)}</div>}
        <div ref={endRef} style={{ scrollMarginBottom: 140 }} />
      </div>

      {AI.includes(stage) && !video.render && (
        <div className="composer-wrap">
          <div className="composer">
            <textarea
              rows={1} value={text} dir="auto"
              placeholder={t(isAdmin && latest?.status === 'pending' ? 'Tell the AI what to change in this draft' : stage === 'frames' ? 'Describe a change, or click a frame to note one' : stage === 'animation' ? 'Describe a change in the motion, e.g. hold the 75% a little longer' : 'Describe a change')}
              disabled={!!busy || (!canAct && !(isAdmin && latest?.status === 'pending'))}
              onChange={(e) => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChanges(); } }}
            />
            <button className="send" aria-label={t('Send')} disabled={!!busy} onClick={sendChanges}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" /></svg>
            </button>
          </div>
          <p className="foot">{footnote}</p>
        </div>
      )}

      {openFrame && (
        <FrameModal
          open={openFrame} editable={!isAdmin && canAct}
          note={openFrame.scene ? frameNotes[openFrame.scene.id] || '' : ''}
          onSave={(n) => { setFrameNotes({ ...frameNotes, [openFrame.scene.id]: n }); setOpenFrame(null); }}
          onClose={() => setOpenFrame(null)}
        />
      )}
    </>
  );
}

const BUSY_TEXT = {
  approve: 'Approved. Preparing the next step (this can take up to a minute)…',
  changes: 'Working on your changes…',
  regen: 'Regenerating the draft…',
  publish: 'Publishing…',
  deliver: 'Delivering…',
  render: 'Starting the render…',
  music: 'Updating the music…',
};

const LICENSE_KEYS = { cc0: 'CC0', pdm: 'Public domain', by: 'CC BY: credit needed' };
const licenseLabel = (l) => (LICENSE_KEYS[l] ? t(LICENSE_KEYS[l]) : l);
const fmtDur = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

function MusicCredit({ music }) {
  const [copied, setCopied] = useState(false);
  if (!music?.credit) return null;
  return (
    <div className="note" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span><strong>{t('Music credit.')}</strong> {t('This track is free to use as long as you credit the artist. Paste this line into the post’s description:')}</span>
      <code style={{ background: '#fff', padding: '8px 10px', borderRadius: 8, fontSize: 13 }}>{music.credit}</code>
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => { navigator.clipboard?.writeText(music.credit); setCopied(true); }}>{copied ? t('Copied') : t('Copy credit')}</button>
    </div>
  );
}

function MusicChoice({ p, brand, canPick, busy, onPick }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (canPick) searchMusicCached(MUSIC_CATEGORIES[0][1]).catch(() => {}); }, [canPick]);
  const m = p.music_meta;
  const label = m ? `${m.title}${m.creator ? ` · ${m.creator}` : ''}${m.license ? ` (${licenseLabel(m.license)})` : ''}` : t('No music');
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: 'var(--bg)', borderRadius: 12, padding: '12px 14px' }}>
        <span style={{ fontSize: 22 }} aria-hidden="true">♪</span>
        <span style={{ fontSize: 14, flex: 1, minWidth: 0 }}><span className="small" style={{ display: 'block' }}>{t('Background music')}</span><strong>{label}</strong></span>
        {canPick && <button className="btn ghost sm" disabled={!!busy} onClick={() => setOpen(true)}>{m ? t('Change music') : t('Choose music')}</button>}
        {canPick && <VolumeSlider value={p.spec.musicVolume ?? 0.14} busy={busy} disabled={!p.spec.music} onCommit={(v) => onPick({ volume: v })} />}
      </div>
      {open && <MusicModal brand={brand} current={p.music_id} onClose={() => setOpen(false)} onPick={async (body) => { setOpen(false); await onPick(body); }} />}
    </>
  );
}

function VolumeSlider({ value, busy, disabled, onCommit }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (Math.abs(v - value) > 0.001) onCommit(v); };
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', fontSize: 13, color: 'var(--ink2)' }}>
      {t('Music volume')}
      <input type="range" min="0" max="0.4" step="0.01" value={v} disabled={!!busy || disabled} style={{ flex: 1 }}
        onChange={(e) => setV(+e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
      <span style={{ width: disabled ? 'auto' : 36, textAlign: 'end' }}>{disabled ? t('choose a track first') : `${Math.round((v / 0.4) * 100)}%`}</span>
    </label>
  );
}

// Single words: Openverse matches every word, so two-word searches return far fewer tracks.
const MUSIC_CATEGORIES = [
  ['Upbeat', 'upbeat'], ['Corporate', 'corporate'], ['Inspiring', 'inspiring'], ['Calm', 'calm'],
  ['Happy', 'happy'], ['Energetic', 'energetic'], ['Cinematic', 'cinematic'], ['Electronic', 'electronic'],
  ['Acoustic', 'acoustic'], ['Piano', 'piano'], ['Hip hop', 'hip hop'], ['Lo-fi', 'lofi'],
];

// Search results are kept for 10 minutes, so categories you've opened come back instantly.
const musicCache = new Map();
function searchMusicCached(query, page = 1) {
  const key = `${query}|${page}`;
  const hit = musicCache.get(key);
  if (hit && Date.now() - hit.t < 600000) return hit.p;
  const p = api(`/music/search?q=${encodeURIComponent(query)}&page=${page}`);
  musicCache.set(key, { t: Date.now(), p });
  p.catch(() => musicCache.delete(key));
  return p;
}

function MusicModal({ brand, current, onClose, onPick }) {
  const library = brand?.music || [];
  const [tab, setTab] = useState(library.length ? 'library' : 'search');
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [cat, setCat] = useState('');
  const search = async (nextPage = 1, query = q) => {
    setLoading(true); setErr('');
    try {
      const r = await searchMusicCached(query, nextPage);
      setRes(nextPage === 1 ? r : { ...r, results: [...(res?.results || []), ...r.results.filter((t) => !res?.results.some((x) => x.id === t.id))] });
      setPage(r.nextPage || nextPage + 1);
    } catch (e) { setErr(e.message); } finally { setLoading(false); }
  };
  useEffect(() => {
    if (tab === 'search' && !res && !loading) { setCat(MUSIC_CATEGORIES[0][0]); setQ(MUSIC_CATEGORIES[0][1]); search(1, MUSIC_CATEGORIES[0][1]); }
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const row = (key, title, sub, src, badge, onUse, active) => (
    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        <div className="tiny">{sub}{badge && <span style={{ marginInlineStart: 8, background: badge.startsWith('CC BY') ? 'var(--amber-soft)' : 'var(--green-soft)', color: badge.startsWith('CC BY') ? 'var(--amber)' : 'var(--green)', padding: '1px 8px', borderRadius: 999, fontWeight: 600 }}>{badge}</span>}</div>
      </div>
      {src && <audio src={src} controls preload="none" style={{ height: 32, width: 220 }} />}
      <button className={`btn sm ${active ? '' : 'ghost'}`} onClick={onUse} disabled={active}>{active ? t('Chosen') : t('Use this')}</button>
    </div>
  );
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ flexDirection: 'column', gap: 14, maxWidth: 760, overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="display" style={{ fontSize: 22 }}>{t('Choose music')}</span>
          <button className="linkbtn" onClick={onClose}>{t('Close')}</button>
        </div>
        <div className="actions">
          {library.length > 0 && <button className={`btn sm ${tab === 'library' ? 'dark' : 'ghost'}`} onClick={() => setTab('library')}>{t('{brand} music', { brand: brand.name })}</button>}
          <button className={`btn sm ${tab === 'search' ? 'dark' : 'ghost'}`} onClick={() => setTab('search')}>{t('Search free music')}</button>
          <button className="btn sm ghost" onClick={() => onPick({ track_id: null })} disabled={!current}>{t('No music')}</button>
        </div>
        {tab === 'library' && <div>{library.map((tr) => row(tr.id, tr.name, t('From your brand’s library'), tr.url, null, () => onPick({ track_id: tr.id }), current === tr.id))}</div>}
        {tab === 'search' && (
          <>
            <div className="cats">
              {MUSIC_CATEGORIES.map(([label, query]) => (
                <button key={label} type="button" className={`cat ${cat === label ? 'on' : ''}`} disabled={loading}
                  onClick={() => { setCat(label); setQ(query); search(1, query); }}>{t(label)}</button>
              ))}
            </div>
            <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); setCat(''); search(1, q); }}>
              <label className="field">{t('Or describe the mood or style (in English)')}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('e.g. upbeat corporate, calm piano, energetic electronic')} dir="ltr" /></label>
              <button className="btn" style={{ flex: 'none' }} disabled={loading}>{loading ? t('Searching…') : t('Search')}</button>
            </form>
            <span className="tiny">{t('Free music from Openverse, showing only tracks whose licence allows use in a business video. Tracks marked “CC BY” need a credit in the post, and you’ll get the line to paste with your finished video.')}</span>
            {err && <div className="err">{tServer(err)}</div>}
            {loading && !res?.results?.length && <div className="wait" style={{ alignSelf: 'stretch' }}><span className="dots"><span /><span /><span /></span>{t('Finding music…')}</div>}
            {!loading && res && res.results.length === 0 && <span className="small">{t('No tracks found. Try another word.')}</span>}
            <div>{res?.results.map((tr) => row(tr.id, tr.title, `${tr.creator || t('Unknown artist')} · ${fmtDur(tr.duration)} · ${tr.source}`, tr.url, licenseLabel(tr.license), () => onPick({ openverse_id: tr.id }), current === `ov:${tr.id}`))}</div>
            {res?.more && <button className="btn ghost sm" style={{ alignSelf: 'center' }} disabled={loading} onClick={() => search(page, q)}>{t('More results')}</button>}
          </>
        )}
      </div>
    </div>
  );
}

const fileName = (t) => (t || 'video').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, ' ') || 'video';
function downloadUrl(url, title) {
  if (!url) return null;
  if (url.includes('localhost:8790/files/')) return `${url}?download=1&name=${encodeURIComponent(fileName(title))}`;
  return url; // AWS renders are already set to download
}

// The finished video: player, a clear Download button, and the music credit when one is needed.
// A celebration the first time a finished video is seen (once per video, per browser).
function celebrate(key, colors) {
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* storage off: still celebrate */ }
  const opts = { colors, disableForReducedMotion: true, zIndex: 50 };
  confetti({ ...opts, particleCount: 120, spread: 80, startVelocity: 45, origin: { x: 0.5, y: 0.55 } });
  setTimeout(() => {
    confetti({ ...opts, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } });
    confetti({ ...opts, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } });
  }, 250);
}

function Delivered({ p, title, id, brand }) {
  const spec = p.spec;
  useEffect(() => {
    const colors = ['#2E4BFF', '#FFFFFF', brand?.accent, brand?.color, '#A9B4FF'].filter(Boolean);
    const t = setTimeout(() => celebrate(`celebrated:${id}`, colors), 400);
    return () => clearTimeout(t);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = spec ? playerWidth(spec) : 300;
  const dl = downloadUrl(p.url, title);
  return (
    <div className="card">
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ width: w, aspectRatio: spec ? ratio(spec) : '9 / 16', borderRadius: 14, overflow: 'hidden', background: '#000', flex: 'none' }}>
          {p.url
            ? <video src={`${p.url}#t=1.5`} controls preload="metadata" style={{ width: '100%', height: '100%', display: 'block' }} />
            : spec && <PreviewPlayer spec={spec} />}
        </div>
        <div style={{ flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <span className="display" style={{ fontSize: 22 }}>{t('Your video is ready 🎬')}</span>
          {dl ? (
            <a href={dl} download={`${fileName(title)}.mp4`} className="btn" style={{ alignSelf: 'flex-start', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '13px 22px', fontSize: 15 }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2v9M4 7.5 8 11.5 12 7.5M2.5 14h11" /></svg>
              {t('Download MP4')}
            </a>
          ) : (
            <span className="small" style={{ lineHeight: 1.5 }}>{t('No video file in this setup: nothing renders the MP4 here, so the animation plays in the browser instead.')}</span>
          )}
          {spec && <span className="small">{formatLabel(spec.format || '9:16')}</span>}
          {p.note && <span className="small">{tServer(p.note)}</span>}
          <MusicCredit music={p.music} />
        </div>
      </div>
    </div>
  );
}

export const usd = (n) => (n >= 0.995 ? `$${n.toFixed(2)}` : n >= 0.0095 ? `$${n.toFixed(3).replace(/0$/, '')}` : n > 0 ? '<$0.01' : '$0');
const k = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

function CostPanel({ costs }) {
  const { lines, totals, prices } = costs;
  return (
    <div className="card" style={{ gap: 10 }}>
      <span style={{ fontWeight: 600 }}>{t('What this video cost in AI services')}</span>
      {lines.length === 0 ? <span className="small">{t('Nothing billed yet. Demo output (no API keys) costs nothing.')}</span> : (
        <table>
          <thead><tr><th>{t('Step')}</th><th>{t('Call')}</th><th>{t('Claude tokens in / out')}</th><th>Claude</th><th>{t('Voice chars')}</th><th>{t('Voice')}</th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}><td>{l.step}</td><td className="small">{l.label}</td><td className="small">{l.tokensIn ? `${k(l.tokensIn)} / ${k(l.tokensOut)}` : '-'}</td><td>{l.claude ? usd(l.claude) : '-'}</td><td className="small">{l.chars || '-'}</td><td>{l.voice ? usd(l.voice) : '-'}</td></tr>
            ))}
            {totals.render > 0 && <tr><td>{t('Render')}</td><td className="small">AWS Lambda</td><td /><td /><td /><td>{usd(totals.render)}</td></tr>}
            <tr style={{ fontWeight: 700 }}><td>{t('Total')}</td><td /><td className="small">{k(totals.tokensIn)} / {k(totals.tokensOut)}</td><td>{usd(totals.claude)}</td><td className="small">{totals.chars}</td><td>{usd(totals.voice + totals.render)}</td></tr>
          </tbody>
        </table>
      )}
      <span className="tiny">{t('All in: {total}. Prices used: Claude ${input} / ${output} per million tokens in / out, voice ${voice} per 1,000 characters. Change them in the app settings if your prices or plan change.', { total: usd(totals.all), input: prices.input, output: prices.output, voice: prices.voicePer1k })}</span>
    </div>
  );
}

function RenderStatus({ render, isAdmin, busy, onRetry }) {
  if (!render) return null;
  if (render.status === 'failed') {
    return isAdmin
      ? <div className="card draft"><div className="draftbar"><span>{t('The render failed:')} {render.error}</span><button className="btn sm" disabled={!!busy} onClick={onRetry}>{t('Try again')}</button></div></div>
      : <div className="wait">{t('We hit a problem rendering your video. We’re on it, and you’ll find it here as soon as it’s ready.')}</div>;
  }
  const pct = Math.round((render.progress || 0) * 100);
  return (
    <div className="card" style={{ alignSelf: 'stretch' }}>
      <span style={{ fontWeight: 600 }}>{t('Rendering your video… {pct}%', { pct })}</span>
      <div className="bar"><div style={{ width: `${Math.max(4, pct)}%`, transition: 'width 0.5s' }} /></div>
      <span className="small">{t('This usually takes a minute or two. You can leave this page; the video will be here when it’s done.')}</span>
    </div>
  );
}

// Back one step, e.g. to fix the script after approving it. Says what will be set aside before doing it.
const BACK = {
  voiceover: { link: 'Back to the script', ask: 'Go back to the script?', lose: 'These voiceover takes will be set aside and the voiceover is recorded again after you approve the script, so this uses one change round of the voiceover step.' },
  frames: { link: 'Back to the voiceover', ask: 'Go back to the voiceover?', lose: 'This storyboard will be set aside and designed again after you approve the voiceover.' },
  animation: { link: 'Back to the frames', ask: 'Go back to the frames?', lose: 'The animation and any music you picked will be set aside; it is made again from the frames.' },
};
function BackLink({ it, busy, act, rounds, isAdmin }) {
  const b = BACK[it.kind];
  if (!b) return null;
  // Going back to the script costs a voiceover round (or a credit once they're used): say which before confirming.
  const cost = it.kind === 'voiceover' && !isAdmin && rounds
    ? (rounds.used < rounds.included ? `\n\n${t('This will be change round {n} of {included}.', { n: rounds.used + 1, included: rounds.included })}` : rounds.credits > 0 ? `\n\n${t('The included rounds are used, so this costs 1 credit ({n} left).', { n: rounds.credits })}` : null)
    : '';
  if (cost === null) return <span className="tiny">{t('Going back to the script needs a change round: the included rounds and credits are used up.')}</span>;
  return (
    <button className="linkbtn" style={{ alignSelf: 'flex-start' }} disabled={!!busy}
      onClick={() => { if (window.confirm(`${t(b.ask)}\n\n${t(b.lose)}${cost}`)) act('back', `/videos/${it.video_id}/back`); }}>
      <span className="backarrow" aria-hidden="true">←</span> {t(b.link)}
    </button>
  );
}

function Item({ it, isAdmin, isLatest, canAct, busy, act, take, setTake, frameNotes, setOpenFrame, rounds, brand, video }) {
  const [showOld, setShowOld] = useState(false);
  const p = it.payload;

  if (it.kind === 'system') return <div className="sys">{tServer(p.text)}</div>;

  if (it.kind === 'message') {
    const notes = Object.entries(p.frameNotes || {});
    const fromAdmin = it.author === 'admin';
    return (
      <div className={`bubble ${fromAdmin ? 'admin' : ''}`} dir={dirOf(p.text)}>
        {tServer(p.text)}
        {notes.map(([fid, n]) => <div key={fid} style={{ marginTop: 6 }}><strong>{t('Frame “{id}”:', { id: fid })}</strong> {n}</div>)}
        {p.free && <span className="tag">{t('Music volume only, no change round used')}</span>}
        {p.round && (
          <span className="tag">
            {fromAdmin ? t('Designer revision') : p.extra ? t('Extra round · 1 credit') : t('Change round {n}', { n: p.round })}
          </span>
        )}
      </div>
    );
  }

  if (it.kind === 'delivery') return <Delivered p={p} title={video?.title} id={it.id} brand={brand} />;

  if (it.status === 'superseded') {
    return (
      <div className="card old">
        <button className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={() => setShowOld(!showOld)}>
          {t(showOld ? `Hide earlier ${it.kind}` : `Show earlier ${it.kind}`)} {isAdmin && !p.published_at ? t('(draft, never published)') : ''}
        </button>
        {showOld && <Output it={it} />}
      </div>
    );
  }

  const pending = it.status === 'pending';
  return (
    <div className={`card ${pending ? 'draft' : ''}`}>
      {pending && isAdmin && <DraftBar it={it} busy={busy} act={act} />}
      {(() => {
        const actions = (
          <>
            {it.status === 'approved' && <span className="small" style={{ color: 'var(--green)', fontWeight: 600 }}>{t('Approved ✓')}</span>}
            {canAct && !isAdmin && <Approve it={it} busy={busy} act={act} take={take} frameNotes={frameNotes} />}
            {canAct && !isAdmin && <RoundsMeter {...rounds} />}
            {canAct && it.status !== 'approved' && <BackLink it={it} busy={busy} act={act} rounds={rounds} isAdmin={isAdmin} />}
          </>
        );
        const props = { it, isAdmin, interactive: canAct, take, setTake, frameNotes, setOpenFrame, brand, act, busy, canPickMusic: (canAct || isAdmin) && it.status !== 'approved' && isLatest };
        // The animation card lays its actions out beside the player; other steps put them below.
        return it.kind === 'animation' ? <Output {...props}>{actions}</Output> : <><Output {...props} />{actions}</>;
      })()}
      {isLatest && it.status === 'published' && isAdmin && <span className="small">{t('With the customer: waiting for them to approve or ask for changes.')}</span>}
    </div>
  );
}

function Output({ it, isAdmin, interactive, take, setTake, frameNotes = {}, setOpenFrame, brand, act, busy, canPickMusic, children }) {
  const p = it.payload;
  if (it.kind === 'script') {
    return (
      <>
        <span style={{ lineHeight: 1.5 }}>{p.reopened ? t('Back to the script: edit it, then approve it again.') : tServer(p.notes) || t('Here’s the script.')}</span>
        {interactive
          ? <ScriptEditor it={it} act={act} busy={busy} />
          : <div className="script" dir={dirOf(p.text)}>{p.text}</div>}
      </>
    );
  }
  if (it.kind === 'voiceover') {
    const picked = it.status === 'approved' ? p.picked : take;
    return (
      <>
        <span style={{ lineHeight: 1.5 }}>
          {it.status === 'approved' ? t('You picked take {n}.', { n: p.picked + 1 }) : t('Two takes of the voiceover. Listen to both and pick one.')}
        </span>
        {p.notes && it.status !== 'approved' && <span className="note" style={{ fontSize: 14 }}><strong>{t('What changed:')}</strong> {tServer(p.notes)}</span>}
        {p.takes.map((tk, i) => (
          (it.status !== 'approved' || i === p.picked) && (
            <label key={tk.url} className={`take ${interactive && picked === i ? 'on' : ''}`} onClick={() => interactive && setTake(i)}>
              {interactive && <input type="radio" name={`take-${it.id}`} checked={picked === i} onChange={() => setTake(i)} />}
              <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>{t('Take {n}', { n: i + 1 })} · {tServer(tk.voice)}</span>
              <audio src={tk.url} controls preload="metadata" />
              <span className="small">{fmt(tk.duration)}</span>
            </label>
          )
        ))}
      </>
    );
  }
  if (it.kind === 'animation') {
    // Player on the left, everything to act on beside it, so it all fits on one screen.
    return (
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div key={p.spec.music || 'none'} style={{ width: playerWidth(p.spec), flex: 'none', aspectRatio: ratio(p.spec), borderRadius: 14, overflow: 'hidden', background: '#000' }}>
          <PreviewPlayer spec={p.spec} initialFrame={Math.round((p.spec.scenes[0]?.end ?? 2) * p.spec.fps) - 6} />
        </div>
        <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span style={{ lineHeight: 1.5 }}>
            {it.status === 'approved' ? t('The approved animation.') : t('Here are your approved frames in motion. Watch it with the sound on, then approve it to get the final video file, or describe what to change in the movement.')}
          </span>
          <MusicChoice p={p} brand={brand} canPick={canPickMusic} busy={busy}
            onPick={(body) => act('music', `/videos/${it.video_id}/music`, body)} />
          {children}
        </div>
      </div>
    );
  }
  if (it.kind === 'frames') {
    const spec = p.spec;
    const noted = Object.entries(frameNotes).filter(([, v]) => v.trim());
    const sceneLabel = (id) => String(spec.scenes.findIndex((x) => x.id === id) + 1).padStart(2, '0');
    return (
      <>
        {p.notes && <span className="itemnote">{tServer(p.notes)}</span>}
        {isAdmin && p.products_problem && <span className="tiny">{t('Products (only you see this):')} {p.products_problem}</span>}
        <span className="small" style={{ color: 'var(--ink2)' }}>
          {t('Storyboard: {n} frames timed to the voiceover.', { n: spec.scenes.length })}{interactive ? ` ${t('Click a frame to mark a change.')}` : ''}
        </span>
        <div className="frames" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${landscape(spec) ? 230 : spec.width === spec.height ? 170 : 140}px, 1fr))` }}>
          {spec.scenes.map((sc, i) => (
            <div className="frame" key={sc.id}>
              <SceneThumb spec={spec} scene={sc} noted={interactive && !!frameNotes[sc.id]?.trim()} onClick={() => setOpenFrame?.({ spec, scene: sc, index: i })} />
              <span className="tiny" style={interactive && frameNotes[sc.id]?.trim() ? { color: 'var(--amber)', fontWeight: 600 } : null}>
                {String(i + 1).padStart(2, '0')} · {interactive && frameNotes[sc.id]?.trim() ? t('change noted') : t('{from} to {to} s', { from: sc.start, to: sc.end })}
              </span>
            </div>
          ))}
        </div>
        {interactive && noted.map(([sid, n]) => (
          <div className="note" key={sid}><strong>{t('Your note on frame {n}:', { n: sceneLabel(sid) })}</strong> {n}</div>
        ))}
        {interactive && <ProductPicks it={it} interactive={interactive} act={act} busy={busy} />}
      </>
    );
  }
  return null;
}

// The store products in this video: each can show its cut-out (floating) or the original photo (on a white card).
const fileUrl = (u) => (!u || /^(https?:|\/)/.test(u) ? u : `/${u}`);
function ProductPicks({ it, interactive, act, busy }) {
  const products = it.payload.products || [];
  if (!products.length) return null;
  const set = (i, cutout) => act('product', `/videos/${it.video_id}/products`, { index: i, cutout });
  return (
    <div className="productpicks">
      <span className="small" style={{ fontWeight: 600 }}>{t('Products from the store')}{it.payload.productSource === 'demo' ? ` ${t('(samples)')}` : ''}</span>
      <div className="productgrid">
        {products.map((p, i) => (
          <div className="productpick" key={i}>
            <div className={`productthumb ${p.cutout ? 'cut' : ''}`}><img src={fileUrl(p.src)} alt="" /></div>
            <div className="tiny" dir="rtl" style={{ fontWeight: 600, color: 'var(--ink)', lineHeight: 1.3 }}>{p.name}</div>
            {p.price ? <div className="tiny" dir="ltr">₪{p.price}{p.oldPrice ? <s style={{ marginInlineStart: 6 }}>₪{p.oldPrice}</s> : null}</div> : null}
            {p.cutoutSrc && p.original ? (
              <div className="seg">
                <button className={p.cutout ? 'on' : ''} disabled={!interactive || !!busy || p.cutout} onClick={() => set(i, true)}>{t('Cut-out')}</button>
                <button className={!p.cutout ? 'on' : ''} disabled={!interactive || !!busy || !p.cutout} onClick={() => set(i, false)}>{t('Original photo')}</button>
              </div>
            ) : (
              <span className="tiny">{p.cutout ? t('Already cut out on the site') : t('Original photo (no cut-out)')}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const stillFrame = (spec, sc) => Math.max(0, Math.round((sc.end - 0.15) * spec.fps) - 1);
const playerProps = (spec) => ({
  component: Video, inputProps: { spec }, compositionWidth: spec.width, compositionHeight: spec.height, acknowledgeRemotionLicense: true,
  fps: spec.fps, durationInFrames: Math.round(spec.duration * spec.fps),
});

// Loads the voice and music before the preview can play, with an indication while it does.
function PreviewPlayer({ spec, ...rest }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    const srcs = [spec.voice, spec.music].filter(Boolean);
    const jobs = srcs.map((src) => prefetch(src, { method: 'blob-url' }));
    let live = true;
    Promise.allSettled(jobs.map((j) => j.waitUntilDone())).then(() => live && setReady(true));
    return () => { live = false; jobs.forEach((j) => j.free()); };
  }, [spec.voice, spec.music]);
  return (
    // dir="ltr": the Remotion player places itself from the left edge, so in the Hebrew (RTL) page it would
    // land outside its box. The video itself sets its own text direction.
    <div dir="ltr" style={{ position: 'relative', width: '100%', height: '100%' }}>
      {ready
        ? <Player {...playerProps(spec)} controls {...rest} style={{ width: '100%', height: '100%' }} />
        : <Thumbnail {...playerProps(spec)} frameToDisplay={rest.initialFrame || 0} style={{ width: '100%', height: '100%' }} />}
      {!ready && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, background: 'rgba(20,21,26,0.55)', color: '#fff', fontSize: 15, fontWeight: 600 }}>
          <span className="dots"><span style={{ background: '#fff' }} /><span style={{ background: '#fff' }} /><span style={{ background: '#fff' }} /></span>
          {t('Loading the sound…')}
        </div>
      )}
    </div>
  );
}

function SceneThumb({ spec, scene, noted, onClick, big }) {
  return (
    <div dir="ltr" className={`thumb ${noted ? 'noted' : ''}`} onClick={onClick} style={{ aspectRatio: ratio(spec), ...(big ? { height: '100%', cursor: 'default' } : {}) }}>
      <Thumbnail {...playerProps(spec)} frameToDisplay={stillFrame(spec, scene)} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

function FrameModal({ open, editable, note, onSave, onClose }) {
  const [val, setVal] = useState(note);
  const { spec, scene, index } = open;
  const lines = scene.elements.filter((e) => e.type === 'text' || e.type === 'stamp' || e.type === 'chip').map((e) => e.text).join(' · ');
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="big" style={{ aspectRatio: ratio(spec), ...(landscape(spec) ? { height: 'auto', width: 'min(60vw, 720px)' } : {}) }}><SceneThumb spec={spec} scene={scene} big /></div>
        <div className="modal-side">
          <span className="display" style={{ fontSize: 20 }}>{t('Frame {n}', { n: String(index + 1).padStart(2, '0') })}</span>
          <span className="small">{t('{from} to {to} s', { from: scene.start, to: scene.end })}</span>
          {lines && <div className="script" dir={dirOf(lines)} style={{ fontSize: 15 }}>{lines}</div>}
          {editable && (
            <>
              <label className="field">{t('What should change in this frame?')}
                <textarea rows={4} dir="auto" value={val} onChange={(e) => setVal(e.target.value)} placeholder={t('For example: make the 75% bigger and add “up to” above it')} />
              </label>
              <div className="actions">
                <button className="btn" onClick={() => onSave(val)}>{t('Save note')}</button>
                {note && <button className="btn ghost" onClick={() => onSave('')}>{t('Remove note')}</button>}
              </div>
              <span className="tiny">{t('Notes on several frames go out together as one round when you press Send changes.')}</span>
            </>
          )}
          <button className="linkbtn" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={onClose}>{t('Close')}</button>
        </div>
      </div>
    </div>
  );
}

function RoundsMeter({ used, included, credits }) {
  const left = included - used;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--ink2)', borderTop: '1px solid var(--line)', paddingTop: 12 }}>
      <span style={{ display: 'inline-flex', gap: 5 }}>
        {Array.from({ length: included }, (_, i) => (
          <span key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: i < used ? 'var(--blue)' : 'transparent', border: '2px solid var(--blue)' }} />
        ))}
      </span>
      <span>
        {left > 0
          ? t('Changes for this step: {used} of {included} included rounds used', { used, included })
          : t('Included rounds used. Another change uses 1 credit ({n} left)', { n: credits })}
      </span>
    </div>
  );
}

function Approve({ it, busy, act, take, frameNotes }) {
  const vid = it.video_id;
  const notes = Object.values(frameNotes).filter((v) => v.trim()).length;
  if (it.kind === 'script') return null; // the script editor has its own approve button
  if (it.kind === 'voiceover') return <div className="actions"><button className="btn" disabled={!!busy || take === null} onClick={() => act('approve', `/videos/${vid}/approve`, { take })}>{take === null ? t('Pick a take to approve') : t('Approve take {n}', { n: take + 1 })}</button><span className="small">{t('or ask for changes below')}</span></div>;
  if (it.kind === 'frames') {
    return (
      <div className="actions">
        {notes > 0 && <button className="btn ghost" disabled={!!busy} onClick={() => document.querySelector('.composer .send')?.click()}>{t('Send changes ({n})', { n: notes })}</button>}
        <button className="btn" disabled={!!busy || notes > 0} onClick={() => act('approve', `/videos/${vid}/approve`)}>{t('Approve frames')}</button>
      </div>
    );
  }
  if (it.kind === 'animation') return <div className="actions"><button className="btn" disabled={!!busy} onClick={() => act('approve', `/videos/${vid}/approve`)}>{t('Approve and render')}</button><span className="small">{t('or describe a change in the motion below')}</span></div>;
  return null;
}

// The customer's script: read it, edit it (free), add niqqud to a word, then approve. Approval is what makes it final.
function ScriptEditor({ it, act, busy }) {
  const p = it.payload;
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(p.text);
  const [say, setSay] = useState(p.say || []);
  useEffect(() => { setVal(p.text); setSay(p.say || []); setEdit(false); }, [it.id]);
  const vid = it.video_id;
  const [voice, setVoice] = useState(null);
  const sameSay = JSON.stringify(say.filter((x) => val.includes(x.text))) === JSON.stringify(p.say || []);
  const changed = val.trim() !== p.text.trim() || !sameSay;
  const save = (s = say) => act('save', `/videos/${vid}/script`, { text: val, say: s });
  const approve = () => act('approve', `/videos/${vid}/approve`, voice ? { voice_id: voice } : {});
  const saveAndApprove = async () => { if (!changed || (await save())) await approve(); };
  const setReading = (text, reading) => {
    const next = [...say.filter((x) => x.text !== text), ...(reading ? [{ text, say: reading }] : [])];
    setSay(next);
    if (!edit) save(next); // outside the editor a reading is saved right away
  };
  const picker = <VoicePicker videoId={vid} value={voice} onChange={setVoice} />;
  const numbers = <NumberReadings videoId={vid} text={edit ? val : p.text} say={say} onSet={setReading} disabled={!!busy} />;
  if (!edit) {
    return (
      <>
        <div className="script" dir={dirOf(p.text)}>{p.text}</div>
        {numbers}
        {picker}
        <div className="actions">
          <button className="btn" disabled={!!busy} onClick={approve}>{t('Approve script')}</button>
          <button className="btn ghost" disabled={!!busy} onClick={() => setEdit(true)}>{t('Edit the text')}</button>
          <span className="small">{t('or ask for a change below')}</span>
        </div>
      </>
    );
  }
  return (
    <>
      <NikudTextarea videoId={vid} value={val} onChange={setVal} onReading={setReading} autoFocus />
      {numbers}
      {picker}
      <span className="tiny">{t('Editing is free. Select a word to add niqqud (vowel points) so the voice pronounces it right. Niqqud is only used by the voice; it won’t show in the video.')}</span>
      <div className="actions">
        <button className="btn" disabled={!!busy || !val.trim()} onClick={saveAndApprove}>{changed ? t('Save and approve') : t('Approve script')}</button>
        <button className="btn ghost" disabled={!!busy || !changed} onClick={async () => { if (await save()) setEdit(false); }}>{t('Save, approve later')}</button>
        <button className="btn ghost" disabled={!!busy} onClick={() => { setVal(p.text); setSay(p.say || []); setEdit(false); }}>{t('Cancel')}</button>
      </div>
    </>
  );
}

// Numbers can be read more than one way ("30%": "שלושים אחוז" or "שלושים אחוזים"). Each number in the script gets a
// chip: pick how the voice says it. The script (and the screen) keep the number as written.
const NUMBER_RE = /[₪$]?\d[\d,.]*\s?(?:%|₪)?/g;
function NumberReadings({ videoId, text, say, onSet, disabled }) {
  const tokens = [...new Set((text.match(NUMBER_RE) || []).map((x) => x.trim()).filter(Boolean))];
  const [open, setOpen] = useState(null); // { token, options, loading, error }
  if (!tokens.length) return null;
  const choose = async (token) => {
    if (open?.token === token) { setOpen(null); return; }
    setOpen({ token, loading: true });
    try {
      const r = await api(`/videos/${videoId}/nikud`, { method: 'POST', body: { text, word: token } });
      setOpen({ token, options: r.options });
    } catch (e) { setOpen({ token, error: e.message }); }
  };
  return (
    <div className="numreads">
      <span className="small" style={{ fontWeight: 600 }}>{t('How the voice reads the numbers')}</span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {tokens.map((tok) => {
          const r = say.find((x) => x.text === tok);
          return (
            <button key={tok} className={`numchip ${r ? 'set' : ''}`} disabled={disabled} onClick={() => choose(tok)}>
              <span dir="ltr" style={{ fontWeight: 700 }}>{tok}</span>
              <span dir={r ? 'rtl' : undefined}>{r ? r.say : t('choose a reading')}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <div className="numopts">
          {open.loading && <span className="tiny">{t('Reading the sentence…')}</span>}
          {open.error && <span className="tiny" style={{ color: 'var(--red)' }}>{tServer(open.error)}</span>}
          {open.options?.map((o, i) => (
            <button key={i} onClick={() => { onSet(open.token, o.nikud); setOpen(null); }} dir="rtl"><span className="nikudopt">{o.nikud}</span> <span className="tiny">{o.hint}</span></button>
          ))}
          {say.some((x) => x.text === open.token) && <button onClick={() => { onSet(open.token, null); setOpen(null); }}>{t('Let the voice decide')}</button>}
        </div>
      )}
    </div>
  );
}

// Choose the voice before the voiceover is recorded: the brand's options, each with a free preview sample.
function VoicePicker({ videoId, value, onChange }) {
  const [voices, setVoices] = useState(null);
  const [playing, setPlaying] = useState(null);
  const audio = useRef(null);
  const [loading, setLoading] = useState(null);
  const [err, setErr] = useState('');
  const urls = useRef({});
  useEffect(() => {
    api(`/videos/${videoId}/voices`).then((r) => { setVoices(r.voices); if (!value && r.picked) onChange(r.picked); }).catch(() => setVoices([]));
    return () => audio.current?.pause();
  }, [videoId]);
  if (!voices || voices.length < 2) return null;
  // ElevenLabs' preview clip if the voice has one; otherwise we record a short sample of the script's first words.
  const play = async (v) => {
    audio.current?.pause();
    setErr('');
    if (playing === v.id) { setPlaying(null); return; }
    let src = v.preview || urls.current[v.id];
    if (!src) {
      setLoading(v.id);
      try { src = urls.current[v.id] = (await api(`/videos/${videoId}/voices/${v.id}/sample`, { method: 'POST', body: {} })).url; }
      catch (e) { setErr(e.message); setLoading(null); return; }
      setLoading(null);
    }
    audio.current = new Audio(src);
    audio.current.onended = () => setPlaying(null);
    audio.current.play().catch(() => setPlaying(null));
    setPlaying(v.id);
  };
  return (
    <div className="voicepick">
      <span className="small" style={{ fontWeight: 600 }}>{t('Voice for the voiceover')}</span>
      <div className="voicegrid">
        {voices.map((v) => (
          <div key={v.id} className={`voiceopt ${value === v.id ? 'on' : ''}`} onClick={() => onChange(v.id)}>
            <button className="playbtn" disabled={loading === v.id} title={t('Hear a sample')} onClick={(e) => { e.stopPropagation(); play(v); }}>{loading === v.id ? '…' : playing === v.id ? '■' : '▶'}</button>
            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <strong style={{ fontSize: 14 }}>{/^Voice \d+$/.test(v.name) ? t('Voice {n}', { n: v.name.split(' ')[1] }) : v.name}</strong>
              <span className="tiny" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(v.labels || []).map((l) => String(l).replace(/_/g, ' ')).join(' · ') || (v.preview ? t('Sample') : t('Hear it read your script'))}</span>
            </span>
          </div>
        ))}
      </div>
      {err && <span className="tiny" style={{ color: 'var(--red)' }}>{tServer(err)}</span>}
      <span className="tiny">{t('Press ▶ to hear each voice. Your script is recorded in the voice you pick.')}</span>
    </div>
  );
}

// A textarea with a small menu on a selected Hebrew word: niqqud readings to pick from, or remove niqqud.
const NIKUD_RE = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;
function NikudTextarea({ videoId, value, onChange, onReading, autoFocus }) {
  const ref = useRef(null);
  // Grow with the text, so the box stays the size of the script it replaces (no inner scrollbar).
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight + 3}px`;
  }, [value]);
  const [menu, setMenu] = useState(null); // { x, y, start, end, word, options, loading, error }
  const open = (e) => {
    const ta = ref.current;
    let { selectionStart: a, selectionEnd: b } = ta;
    // a click without a selection on contextmenu: take the word under the caret
    if (a === b && e.type === 'contextmenu') {
      while (a > 0 && /[\u0590-\u05FF"'׳״\d%₪.,]/.test(value[a - 1])) a--;
      while (b < value.length && /[\u0590-\u05FF"'׳״\d%₪.,]/.test(value[b])) b++;
    }
    const word = value.slice(a, b).trim();
    if (!word || word.length > 40 || /\s/.test(word) || !/[\u05D0-\u05EA\d]/.test(word)) { if (e.type !== 'contextmenu') setMenu(null); return; }
    if (e.type === 'contextmenu') e.preventDefault();
    const box = ta.parentElement.getBoundingClientRect();
    setMenu({ x: e.clientX - box.left, y: e.clientY - box.top + 14, start: a, end: b, word, options: null, loading: false });
  };
  const suggest = async () => {
    setMenu((m) => ({ ...m, loading: true, error: '' }));
    try {
      const r = await api(`/videos/${videoId}/nikud`, { method: 'POST', body: { text: value, word: menu.word } });
      setMenu((m) => m && ({ ...m, loading: false, options: r.options }));
    } catch (e) { setMenu((m) => m && ({ ...m, loading: false, error: e.message })); }
  };
  const isNumber = menu && /\d/.test(menu.word);
  const put = (w) => {
    if (isNumber && onReading) { onReading(menu.word, w); setMenu(null); return; } // numbers: a reading, the text stays
    const next = value.slice(0, menu.start) + w + value.slice(menu.end);
    onChange(next);
    setMenu(null);
    requestAnimationFrame(() => { const ta = ref.current; ta.focus(); ta.setSelectionRange(menu.start, menu.start + w.length); });
  };
  const hasNikud = menu && NIKUD_RE.test(menu.word);
  NIKUD_RE.lastIndex = 0;
  return (
    <div style={{ position: 'relative' }}>
      <textarea ref={ref} className="script" dir="auto" value={value} autoFocus={autoFocus}
        onChange={(e) => { onChange(e.target.value); setMenu(null); }}
        onMouseUp={open} onContextMenu={open} onKeyUp={(e) => { if (e.shiftKey) open(e); }} />
      {menu && (
        <div className="nikudmenu" style={{ left: Math.max(0, menu.x - 90), top: menu.y }} onMouseDown={(e) => e.preventDefault()}>
          <div className="nikudword" dir="rtl">{menu.word}</div>
          {!menu.options && !menu.loading && <button onClick={suggest}>{isNumber ? t('How should the voice read it?') : t('Add niqqud')}</button>}
          {menu.loading && <span className="tiny">{t('Reading the sentence…')}</span>}
          {menu.error && <span className="tiny" style={{ color: 'var(--red)' }}>{tServer(menu.error)}</span>}
          {menu.options?.length === 0 && <span className="tiny">{t('No reading found.')}</span>}
          {menu.options?.map((o, i) => (
            <button key={i} onClick={() => put(o.nikud)} dir="rtl"><span className="nikudopt">{o.nikud}</span> <span className="tiny">{o.hint}</span></button>
          ))}
          {hasNikud && <button onClick={() => put(menu.word.replace(NIKUD_RE, ''))}>{t('Remove niqqud')}</button>}
          <button className="tiny" onClick={() => setMenu(null)}>{t('Close')}</button>
        </div>
      )}
    </div>
  );
}

function DraftBar({ it, busy, act }) {
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(it.kind === 'voiceover' ? it.payload.text : it.payload.text || '');
  const p = it.payload;
  return (
    <>
      <div className="draftbar">
        <span>{t('Draft · only you can see this')}{p.mock ? ` · ${t('mock output (no API key)')}` : ''}{p.usage ? ` · ${t('{n} tokens', { n: p.usage.input_tokens + p.usage.output_tokens })}` : ''}</span>
        <span className="actions">
          {(it.kind === 'script' || it.kind === 'voiceover') && (
            <button className="btn ghost sm" disabled={!!busy} onClick={() => setEdit(!edit)}>{edit ? t('Cancel') : it.kind === 'script' ? t('Edit text') : t('Fix the voice text')}</button>
          )}
          <button className="btn sm" disabled={!!busy || edit} onClick={() => act('publish', `/items/${it.id}/publish`)}>{t('Publish to customer')}</button>
        </span>
      </div>
      {p.admin_note && <span className="small">{t('Regenerated with: “{note}”', { note: p.admin_note })}</span>}
      {p.feedback && it.kind === 'voiceover' && <span className="small">{t('Customer asked: “{note}”', { note: p.feedback })}</span>}
      {edit && (
        <>
          <NikudTextarea videoId={it.video_id} value={val} onChange={setVal} />
          <div className="actions">
            {it.kind === 'script'
              ? <button className="btn sm" disabled={!!busy} onClick={() => act('publish', `/items/${it.id}/publish`, { payload: { text: val } })}>{t('Publish edited script')}</button>
              : <button className="btn sm" disabled={!!busy} onClick={() => act('regen', `/items/${it.id}/regenerate`, { instruction: 'Voice text edited by the designer', text: val })}>{t('Generate new takes from this text')}</button>}
            <span className="tiny">{it.kind === 'voiceover' ? t('Use this for pronunciation fixes, e.g. add niqqud to a word.') : ''}</span>
          </div>
        </>
      )}
    </>
  );
}

function Deliver({ busy, onDeliver }) {
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  return (
    <div className="card draft">
      <div className="draftbar"><span>{t('Animation stage · deliver when the render is ready')}</span></div>
      <label className="field">{t('Link to the final video (MP4 or a share link)')}<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></label>
      <label className="field">{t('Note for the customer (optional)')}<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={!!busy || !url} onClick={() => onDeliver(url, note)}>{t('Deliver to customer')}</button>
    </div>
  );
}

export function NewVideo({ isAdmin, brands, me, onCreated }) {
  const [brief, setBrief] = useState('');
  const [title, setTitle] = useState('');
  const [brandId, setBrandId] = useState('');
  const [format, setFormat] = useState('9:16');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const full = !isAdmin && me.brand && me.brand.used >= me.brand.plan_videos;
  const brand = isAdmin ? brands.find((b) => b.id === brandId) : me.brand;
  const example = brand?.example_brief || t('For example: a 20-second video about our new offer, with the dates and a link …');
  const missing = !brief.trim() ? t('Write a script or a short description to start.') : isAdmin && !brandId ? t('Choose a brand to start.') : '';
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <h1 className="display" style={{ margin: 0, fontSize: 28 }}>{t('New video')}</h1>
      <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
        {t('Paste your script, or describe the video you need. We’ll write the script in your brand’s voice, then record the voiceover, design the frames and animate it, with your approval at every step.')}
      </p>
      {isAdmin && (
        <label className="field">{t('Brand')}
          <select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
            <option value="">{t('Choose a brand')}</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{brandLabel(b)}</option>)}
          </select>
        </label>
      )}
      <div className="field">{t('Video size')}
        <div className="sizes">
          {Object.entries(getConfig().formats || {}).map(([key, f]) => (
            <button key={key} type="button" className={`size ${format === key ? 'on' : ''}`} onClick={() => setFormat(key)}>
              <span className="shape"><span style={{ aspectRatio: `${f.width} / ${f.height}`, ...(f.width >= f.height ? { width: 44 } : { height: 44 }) }} /></span>
              <strong>{t(f.label)} {key}</strong>
              <span className="tiny">{t(f.use)}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="field">{t('Video name (optional)')}<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('e.g. End of season sale')} dir="auto" /></label>
      <label className="field">{t('Script or brief')}
        <textarea rows={7} dir="auto" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder={example} />
      </label>
      {full && <div className="err">{t('All {n} videos in this month’s plan are used.', { n: me.brand.plan_videos })}</div>}
      {error && <div className="err">{tServer(error)}</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <button
        className="btn dark" disabled={busy || !!missing || full}
        onClick={async () => {
          setBusy(true); setError('');
          try { onCreated(await api('/videos', { method: 'POST', body: { brief, title, brand_id: brandId, format } })); }
          catch (e) { setError(e.message); setBusy(false); }
        }}
      >{busy ? t('Writing the script…') : t('Start the video')}</button>
      {missing && !busy && !full && <span className="small">{missing}</span>}
      </div>
    </div>
  );
}
