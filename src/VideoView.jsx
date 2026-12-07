import React, { useEffect, useRef, useState, useCallback } from 'react';
import { api } from './api.js';
import { BrandMark } from './App.jsx';

const STAGES = ['script', 'voiceover', 'frames', 'animation'];
const STAGE_LABEL = { script: 'Script', voiceover: 'Voiceover', frames: 'Frames', animation: 'Video' };
const AI = ['script', 'voiceover', 'frames'];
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
  const endRef = useRef(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    try { setData(await api(`/videos/${id}`)); } catch (e) { setError(e.message); }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!data?.waiting && data?.video.stage !== 'animation') return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [data, load]);
  useEffect(() => {
    if (data && data.items.length !== lastCount.current) {
      lastCount.current = data.items.length;
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [data]);

  if (!data) return error ? <div className="page"><div className="err">{error}</div></div> : null;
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
      setError(e.code === 'no_credits' ? `${e.message} Contact the studio to add credits.` : e.message);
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
      ? 'Your message regenerates the draft. The customer sees nothing until you publish.'
      : 'Changes you request here don’t use the customer’s rounds.';
  } else if (AI.includes(stage)) {
    const left = brand.included_rounds - used;
    footnote = left > 0
      ? `${STAGE_LABEL[stage]}: ${used} of ${brand.included_rounds} included change rounds used. A designer checks every step before it reaches you.`
      : `The included rounds for this step are used. Another change uses 1 credit (${brand.credits} left).`;
  }

  return (
    <>
      <div className="top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isAdmin && <div className="brandtile" style={{ padding: 0, background: 'none' }}><BrandMark brand={brand} size={32} /></div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="display" style={{ fontSize: 20 }}>{video.title}</span>
            <span className="small">{isAdmin ? `${brand.name} · ` : ''}Vertical 1080×1920</span>
          </div>
        </div>
        <ol className="pills">
          {STAGES.map((s, i) => (
            <li key={s} className={video.stage === 'done' || i < stageIdx ? 'done' : i === stageIdx ? 'now' : ''}>
              {STAGE_LABEL[s]}{video.stage === 'done' || i < stageIdx ? ' ✓' : ''}
            </li>
          ))}
        </ol>
      </div>

      <div className="thread">
        {items.map((it) => (
          <Item
            key={it.id} it={it} isAdmin={isAdmin} isLatest={it.id === latest?.id} canAct={canAct && it.id === latest?.id}
            busy={busy} act={act} take={take} setTake={setTake}
            frameNotes={frameNotes} setOpenFrame={setOpenFrame}
          />
        ))}
        {waiting && !isAdmin && (
          <div className="wait"><span className="dots"><span /><span /><span /></span>
            {busy ? 'Working on it…' : 'Your designer is checking this step. You’ll see it here as soon as it’s ready.'}
          </div>
        )}
        {busy && (isAdmin || !waiting) && (
          <div className="wait"><span className="dots"><span /><span /><span /></span>{BUSY_TEXT[busy] || 'Working on it…'}</div>
        )}
        {stage === 'animation' && !isAdmin && (
          <div className="wait">Your designer is animating the approved frames. The finished video will appear here.</div>
        )}
        {stage === 'animation' && isAdmin && <Deliver busy={busy} onDeliver={(url, note) => act('deliver', `/videos/${id}/deliver`, { url, note })} />}
        {error && <div className="err">{error}</div>}
        <div ref={endRef} />
      </div>

      {AI.includes(stage) && (
        <div className="composer-wrap">
          <div className="composer">
            <textarea
              rows={1} value={text} dir="auto"
              placeholder={isAdmin && latest?.status === 'pending' ? 'Tell the AI what to change in this draft' : stage === 'frames' ? 'Describe a change, or click a frame to note one' : 'Describe a change'}
              disabled={!!busy || (!canAct && !(isAdmin && latest?.status === 'pending'))}
              onChange={(e) => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChanges(); } }}
            />
            <button className="send" aria-label="Send" disabled={!!busy} onClick={sendChanges}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" /></svg>
            </button>
          </div>
          <p className="foot">{footnote}</p>
        </div>
      )}

      {openFrame && (
        <FrameModal
          frame={openFrame.frame} index={openFrame.index} editable={!isAdmin && canAct}
          note={frameNotes[openFrame.frame.id] || ''}
          onSave={(n) => { setFrameNotes({ ...frameNotes, [openFrame.frame.id]: n }); setOpenFrame(null); }}
          onClose={() => setOpenFrame(null)}
        />
      )}
    </>
  );
}

const BUSY_TEXT = {
  approve: 'Approved. Preparing the next step…',
  changes: 'Sending your changes…',
  regen: 'Regenerating the draft…',
  publish: 'Publishing…',
  deliver: 'Delivering…',
};

function Item({ it, isAdmin, isLatest, canAct, busy, act, take, setTake, frameNotes, setOpenFrame }) {
  const [showOld, setShowOld] = useState(false);
  const p = it.payload;

  if (it.kind === 'system') return <div className="sys">{p.text}</div>;

  if (it.kind === 'message') {
    const notes = Object.entries(p.frameNotes || {});
    const fromAdmin = it.author === 'admin';
    return (
      <div className={`bubble ${fromAdmin ? 'admin' : ''}`} dir={dirOf(p.text)}>
        {p.text}
        {notes.map(([fid, n]) => <div key={fid} style={{ marginTop: 6 }}><strong>Frame {fid.replace('f', '')}:</strong> {n}</div>)}
        {p.round && (
          <span className="tag" dir="ltr">
            {fromAdmin ? 'Designer revision' : p.extra ? `Extra round · 1 credit` : `Change round ${p.round}`}
          </span>
        )}
      </div>
    );
  }

  if (it.kind === 'delivery') {
    return (
      <div className="card">
        <span style={{ fontWeight: 600 }}>Your video is ready 🎬</span>
        {/\.(mp4|webm|mov)(\?|$)/i.test(p.url)
          ? <video src={p.url} controls style={{ width: 280, borderRadius: 12, background: '#000' }} />
          : <a href={p.url} target="_blank" rel="noreferrer" className="btn" style={{ alignSelf: 'flex-start', textDecoration: 'none' }}>Open the video</a>}
        {p.note && <span className="small">{p.note}</span>}
      </div>
    );
  }

  if (it.status === 'superseded') {
    return (
      <div className="card old">
        <button className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={() => setShowOld(!showOld)}>
          {showOld ? 'Hide' : 'Show'} earlier {it.kind} {isAdmin && !p.published_at ? '(draft, never published)' : ''}
        </button>
        {showOld && <Output it={it} />}
      </div>
    );
  }

  const pending = it.status === 'pending';
  return (
    <div className={`card ${pending ? 'draft' : ''}`}>
      {pending && isAdmin && <DraftBar it={it} busy={busy} act={act} />}
      <Output it={it} interactive={canAct} take={take} setTake={setTake} frameNotes={frameNotes} setOpenFrame={setOpenFrame} />
      {it.status === 'approved' && <span className="small" style={{ color: 'var(--green)', fontWeight: 600 }}>Approved ✓</span>}
      {canAct && !isAdmin && <Approve it={it} busy={busy} act={act} take={take} frameNotes={frameNotes} />}
      {isLatest && it.status === 'published' && isAdmin && <span className="small">Published. Waiting for the customer to approve or ask for changes.</span>}
    </div>
  );
}

function Output({ it, interactive, take, setTake, frameNotes = {}, setOpenFrame }) {
  const p = it.payload;
  if (it.kind === 'script') {
    return (
      <>
        <span style={{ lineHeight: 1.5 }}>{p.notes || 'Here’s the script.'}</span>
        <div className="script" dir={dirOf(p.text)}>{p.text}</div>
      </>
    );
  }
  if (it.kind === 'voiceover') {
    const picked = it.status === 'approved' ? p.picked : take;
    return (
      <>
        <span style={{ lineHeight: 1.5 }}>
          {it.status === 'approved' ? `You picked take ${p.picked + 1}.` : 'Two takes of the voiceover. Listen to both and pick one.'}
        </span>
        {p.takes.map((t, i) => (
          (it.status !== 'approved' || i === p.picked) && (
            <label key={t.url} className={`take ${interactive && picked === i ? 'on' : ''}`} onClick={() => interactive && setTake(i)}>
              {interactive && <input type="radio" name={`take-${it.id}`} checked={picked === i} onChange={() => setTake(i)} />}
              <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>Take {i + 1} · {t.voice}</span>
              <audio src={t.url} controls preload="metadata" />
              <span className="small">{fmt(t.duration)}</span>
            </label>
          )
        ))}
      </>
    );
  }
  if (it.kind === 'frames') {
    const noted = Object.entries(frameNotes).filter(([, v]) => v.trim());
    return (
      <>
        <span style={{ lineHeight: 1.5 }}>
          Storyboard: {p.frames.length} frames timed to the voiceover.{interactive ? ' Click a frame to mark a change.' : ''}
        </span>
        <div className="frames">
          {p.frames.map((f, i) => (
            <div className="frame" key={f.id}>
              <FrameThumb frame={f} noted={interactive && !!frameNotes[f.id]?.trim()} onClick={() => setOpenFrame?.({ frame: f, index: i })} />
              <span className="tiny" style={interactive && frameNotes[f.id]?.trim() ? { color: 'var(--amber)', fontWeight: 600 } : null}>
                {String(i + 1).padStart(2, '0')} · {interactive && frameNotes[f.id]?.trim() ? 'change noted' : `${f.start} to ${f.end} s`}
              </span>
            </div>
          ))}
        </div>
        {interactive && noted.map(([fid, n]) => (
          <div className="note" key={fid}><strong>Your note on frame {fid.replace('f', '').padStart(2, '0')}:</strong> {n}</div>
        ))}
      </>
    );
  }
  return null;
}

const FONT_LINK = '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Hebrew:wght@400;500;700;900&family=Heebo:wght@400;700;900&family=Rubik:wght@400;700;900&family=Assistant:wght@400;700;800&family=Inter:wght@400;700;900&display=swap" rel="stylesheet">';
const frameDoc = (html) => `<!doctype html><html><head><meta charset="utf-8">${FONT_LINK}<style>html,body{margin:0;width:1080px;height:1920px;overflow:hidden}</style></head><body>${html}</body></html>`;

function FrameThumb({ frame, noted, onClick, className = 'thumb' }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(0.13);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / 1080));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={`${className} ${noted ? 'noted' : ''}`} onClick={onClick}>
      <iframe title={frame.line} sandbox="" srcDoc={frameDoc(frame.html)} style={{ transform: `scale(${scale})` }} />
    </div>
  );
}

function FrameModal({ frame, index, editable, note, onSave, onClose }) {
  const [val, setVal] = useState(note);
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="big"><FrameThumb frame={frame} className="thumb" /></div>
        <div className="modal-side">
          <span className="display" style={{ fontSize: 20 }}>Frame {String(index + 1).padStart(2, '0')}</span>
          <span className="small">{frame.start} to {frame.end} s</span>
          <div className="script" dir={dirOf(frame.line)} style={{ fontSize: 15 }}>{frame.line}</div>
          {frame.description && <span className="small" style={{ lineHeight: 1.5 }}>{frame.description}</span>}
          {editable && (
            <>
              <label className="field">What should change in this frame?
                <textarea rows={4} dir="auto" value={val} onChange={(e) => setVal(e.target.value)} placeholder="For example: make the 75% bigger and add “up to” above it" />
              </label>
              <div className="actions">
                <button className="btn" onClick={() => onSave(val)}>Save note</button>
                {note && <button className="btn ghost" onClick={() => onSave('')}>Remove note</button>}
              </div>
              <span className="tiny">Notes on several frames go out together as one round when you press Send changes.</span>
            </>
          )}
          <button className="linkbtn" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function Approve({ it, busy, act, take, frameNotes }) {
  const vid = it.video_id;
  const notes = Object.values(frameNotes).filter((v) => v.trim()).length;
  if (it.kind === 'script') return <div className="actions"><button className="btn" disabled={!!busy} onClick={() => act('approve', `/videos/${vid}/approve`)}>Approve script</button><span className="small">or type a change below</span></div>;
  if (it.kind === 'voiceover') return <div className="actions"><button className="btn" disabled={!!busy || take === null} onClick={() => act('approve', `/videos/${vid}/approve`, { take })}>{take === null ? 'Pick a take to approve' : `Approve take ${take + 1}`}</button><span className="small">or ask for changes below</span></div>;
  if (it.kind === 'frames') {
    return (
      <div className="actions">
        {notes > 0 && <button className="btn ghost" disabled={!!busy} onClick={() => document.querySelector('.composer .send')?.click()}>Send changes ({notes})</button>}
        <button className="btn" disabled={!!busy || notes > 0} onClick={() => act('approve', `/videos/${vid}/approve`)}>Approve and animate</button>
      </div>
    );
  }
  return null;
}

function DraftBar({ it, busy, act }) {
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(it.kind === 'voiceover' ? it.payload.text : it.payload.text || '');
  const p = it.payload;
  return (
    <>
      <div className="draftbar">
        <span>Draft · only you can see this{p.mock ? ' · mock output (no API key)' : ''}{p.usage ? ` · ${p.usage.input_tokens + p.usage.output_tokens} tokens` : ''}</span>
        <span className="actions">
          {(it.kind === 'script' || it.kind === 'voiceover') && (
            <button className="btn ghost sm" disabled={!!busy} onClick={() => setEdit(!edit)}>{edit ? 'Cancel' : it.kind === 'script' ? 'Edit text' : 'Fix the voice text'}</button>
          )}
          <button className="btn sm" disabled={!!busy || edit} onClick={() => act('publish', `/items/${it.id}/publish`)}>Publish to customer</button>
        </span>
      </div>
      {p.admin_note && <span className="small">Regenerated with: “{p.admin_note}”</span>}
      {p.feedback && it.kind === 'voiceover' && <span className="small">Customer asked: “{p.feedback}”</span>}
      {edit && (
        <>
          <textarea className="script" dir="auto" value={val} onChange={(e) => setVal(e.target.value)} />
          <div className="actions">
            {it.kind === 'script'
              ? <button className="btn sm" disabled={!!busy} onClick={() => act('publish', `/items/${it.id}/publish`, { payload: { text: val } })}>Publish edited script</button>
              : <button className="btn sm" disabled={!!busy} onClick={() => act('regen', `/items/${it.id}/regenerate`, { instruction: 'Voice text edited by the designer', text: val })}>Generate new takes from this text</button>}
            <span className="tiny">{it.kind === 'voiceover' ? 'Use this for pronunciation fixes, e.g. add niqqud to a word.' : ''}</span>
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
      <div className="draftbar"><span>Animation stage · deliver when the render is ready</span></div>
      <label className="field">Link to the final video (MP4 or a share link)<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></label>
      <label className="field">Note for the customer (optional)<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={!!busy || !url} onClick={() => onDeliver(url, note)}>Deliver to customer</button>
    </div>
  );
}

export function NewVideo({ isAdmin, brands, me, onCreated }) {
  const [brief, setBrief] = useState('');
  const [title, setTitle] = useState('');
  const [brandId, setBrandId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const full = !isAdmin && me.brand && me.brand.used >= me.brand.plan_videos;
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <h1 className="display" style={{ margin: 0, fontSize: 28 }}>New video</h1>
      <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
        Paste your script, or describe the video you need. We’ll write the script in your brand’s voice, then record the voiceover,
        design the frames and animate it, with your approval at every step.
      </p>
      {isAdmin && (
        <label className="field">Brand
          <select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
            <option value="">Choose a brand</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      )}
      <label className="field">Video name (optional)<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Site manager course" /></label>
      <label className="field">Script or brief
        <textarea rows={7} dir="auto" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="קורס מנהל עבודה במכללת אורנ'ס. 3 שנים בשלד אצל קבלן רשום? …" />
      </label>
      {full && <div className="err">All {me.brand.plan_videos} videos in this month’s plan are used.</div>}
      {error && <div className="err">{error}</div>}
      <button
        className="btn dark" style={{ alignSelf: 'flex-start' }} disabled={busy || !brief.trim() || full || (isAdmin && !brandId)}
        onClick={async () => {
          setBusy(true); setError('');
          try { onCreated(await api('/videos', { method: 'POST', body: { brief, title, brand_id: brandId } })); }
          catch (e) { setError(e.message); setBusy(false); }
        }}
      >{busy ? 'Writing the script…' : 'Start the video'}</button>
    </div>
  );
}
