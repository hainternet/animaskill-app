import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { go, BrandMark } from './App.jsx';
import { usd } from './VideoView.jsx';

const KIND = { script: 'Script', voiceover: 'Voiceover takes', frames: 'Storyboard frames' };
const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

export function Queue({ queue }) {
  return (
    <div className="page">
      <h1 className="display" style={{ margin: 0, fontSize: 28 }}>Review queue</h1>
      <p className="small" style={{ margin: 0 }}>Drafts from brands you’ve set to review. Self-serve brands never appear here.</p>
      {queue.length === 0 ? (
        <div className="card"><span className="small">Nothing to review right now.</span></div>
      ) : (
        <div className="card" style={{ padding: 8 }}>
          <table>
            <thead><tr><th>Video</th><th>Brand</th><th>Draft</th><th>Waiting</th><th /></tr></thead>
            <tbody>
              {queue.map((q) => (
                <tr key={q.item_id}>
                  <td style={{ fontWeight: 600 }}>{q.video.title}</td>
                  <td>{q.brand.name}</td>
                  <td>{KIND[q.kind]}</td>
                  <td className="small">{ago(q.created_at)}</td>
                  <td style={{ textAlign: 'right' }}><button className="btn sm" onClick={() => go(`/video/${q.video.id}`)}>Review</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const EMPTY = { name: '', initial: 'A', color: '#16193E', accent: '#F57F20', plan_videos: 4, included_rounds: 2, credits: 0, voice_id: '', skill_md: '', review_required: false, music: [], pack: 'orens' };

export function Brands({ brands, onChange }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [packs, setPacks] = useState([]);
  useEffect(() => { api('/config').then((c) => setPacks(c.packs || [])).catch(() => {}); }, []);
  const save = async () => {
    setError('');
    let tokens = editing.tokens || null;
    if (editing._tokens !== undefined) {
      try { tokens = editing._tokens.trim() ? JSON.parse(editing._tokens) : null; } catch { setError('The design tokens are not valid JSON.'); return; }
    }
    const { _tokens, ...rest } = editing;
    const body = { ...rest, tokens, music_volume: +(editing.music_volume ?? 0.14), plan_videos: +editing.plan_videos, included_rounds: +editing.included_rounds, credits: +editing.credits };
    try {
      if (editing.id) await api(`/admin/brands/${editing.id}`, { method: 'PATCH', body });
      else await api('/admin/brands', { method: 'POST', body });
      setEditing(null);
      onChange();
    } catch (e) { setError(e.message); }
  };
  const f = (k) => ({ value: editing[k] ?? '', onChange: (e) => setEditing({ ...editing, [k]: e.target.value }) });

  if (editing) {
    return (
      <div className="page">
        <h1 className="display" style={{ margin: 0, fontSize: 28 }}>{editing.id ? editing.name : 'New brand'}</h1>
        <div className="card">
          <div className="row">
            <label className="field">Name<input {...f('name')} /></label>
            <label className="field" style={{ maxWidth: 120 }}>Letter<input {...f('initial')} maxLength={2} /></label>
            <label className="field" style={{ maxWidth: 140 }}>Tile colour<input type="color" {...f('color')} style={{ height: 44, padding: 4 }} /></label>
            <label className="field" style={{ maxWidth: 140 }}>Letter colour<input type="color" {...f('accent')} style={{ height: 44, padding: 4 }} /></label>
          </div>
          <div className="row">
            <label className="field">Videos a month<input type="number" min="0" {...f('plan_videos')} /></label>
            <label className="field">Free change rounds per step<input type="number" min="0" {...f('included_rounds')} /></label>
            <label className="field">Extra credits<input type="number" min="0" {...f('credits')} /></label>
          </div>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14 }}>
            <input type="checkbox" checked={!!editing.review_required} onChange={(e) => setEditing({ ...editing, review_required: e.target.checked })} />
            Check this brand’s drafts before the customer sees them (off = fully self-serve)
          </label>
          <label className="field">Website (product photos, names and prices are pulled from it)
            <input value={editing.site_url || ''} placeholder="https://www.example.co.il" onChange={(e) => setEditing({ ...editing, site_url: e.target.value })} />
          </label>
          <label className="field">Element pack (the brand's own scenes, elements and transitions in the renderer)
            <select value={editing.pack || 'orens'} onChange={(e) => setEditing({ ...editing, pack: e.target.value })}>
              {packs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <BrandMedia editing={editing} setEditing={setEditing} />
          <label className="field">Design tokens for the renderer (JSON, optional: overrides the pack's colours, e.g. accent)
            <textarea rows={4} value={editing._tokens ?? (editing.tokens ? JSON.stringify(editing.tokens) : '')} onChange={(e) => setEditing({ ...editing, _tokens: e.target.value })} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} placeholder='{"bg":"#16193E","accent":"#F57F20"}' />
          </label>
          <label className="field">ElevenLabs voice ID<input {...f('voice_id')} placeholder="Leave empty to use mock audio" /></label>
          <label className="field">More voices customers can choose from (up to 2 more ElevenLabs voice IDs, comma separated)
            <input key={editing.id || 'new'} defaultValue={(editing.voice_options || []).join(', ')} placeholder="Optional" onBlur={(e) => setEditing({ ...editing, voice_options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 2) })} />
          </label>
          <label className="field">Brand motion skill (markdown)
            <textarea rows={16} {...f('skill_md')} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} placeholder="Paste the brand's SKILL.md here" />
          </label>
          {error && <div className="err">{error}</div>}
          <div className="actions">
            <button className="btn" onClick={save}>Save brand</button>
            <button className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 className="display" style={{ margin: 0, fontSize: 28 }}>Brands</h1>
        <button className="btn dark" onClick={() => setEditing(EMPTY)}>Add brand</button>
      </div>
      <div className="card" style={{ padding: 8 }}>
        <table>
          <thead><tr><th>Brand</th><th>This month</th><th>Rounds / step</th><th>Credits</th><th>Skill</th><th /></tr></thead>
          <tbody>
            {brands.map((b) => (
              <tr key={b.id}>
                <td><span className="brandtile" style={{ background: 'none', padding: 0 }}><BrandMark brand={b} size={28} /><strong>{b.name}</strong></span></td>
                <td>{b.used} of {b.plan_videos}</td>
                <td>{b.included_rounds}</td>
                <td>{b.credits}</td>
                <td className="small">{b.skill_md ? `${Math.round(b.skill_md.length / 1000)}k chars` : 'missing'}{b.voice_id ? ' · voice set' : ''}</td>
                <td style={{ textAlign: 'right' }}><button className="btn ghost sm" onClick={() => setEditing(b)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function Members({ brands }) {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ email: '', role: 'customer', brand_id: '' });
  const [error, setError] = useState('');
  const load = async () => setMembers(await api('/admin/members'));
  useEffect(() => { load(); }, []);
  return (
    <div className="page">
      <h1 className="display" style={{ margin: 0, fontSize: 28 }}>People</h1>
      <p className="small" style={{ margin: 0 }}>Add a customer’s email here, then they can log in with a link sent to that address.</p>
      <div className="card">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label className="field" style={{ maxWidth: 160 }}>Role
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="customer">Customer</option><option value="admin">Admin</option></select>
          </label>
          {form.role === 'customer' && (
            <label className="field">Brand
              <select value={form.brand_id} onChange={(e) => setForm({ ...form, brand_id: e.target.value })}>
                <option value="">Choose…</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          )}
          <button className="btn" style={{ flex: 'none' }} disabled={!form.email || (form.role === 'customer' && !form.brand_id)}
            onClick={async () => {
              try { await api('/admin/members', { method: 'POST', body: form }); setForm({ email: '', role: 'customer', brand_id: '' }); setError(''); load(); }
              catch (e) { setError(e.message); }
            }}>Add</button>
        </div>
        {error && <div className="err">{error}</div>}
      </div>
      <div className="card" style={{ padding: 8 }}>
        <table>
          <thead><tr><th>Email</th><th>Role</th><th>Brand</th></tr></thead>
          <tbody>{members.map((m) => <tr key={m.email}><td>{m.email}</td><td>{m.role}</td><td>{brands.find((b) => b.id === m.brand_id)?.name || '-'}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function BrandMedia({ editing, setEditing }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  if (!editing.id) return <span className="small">Save the brand first, then upload its logo and music.</span>;
  const upload = (kind) => async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setBusy(kind); setErr('');
    try {
      const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(file); });
      const b = await api(`/admin/brands/${editing.id}/upload`, { method: 'POST', body: { kind, name: file.name, contentType: file.type, data } });
      setEditing({ ...editing, logo_url: b.logo_url, music: b.music });
    } catch (x) { setErr(x.message); } finally { setBusy(''); }
  };
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <label className="field">Logo (transparent PNG or SVG)
        {editing.logo_url && <img src={editing.logo_url} alt="" style={{ maxWidth: 200, maxHeight: 80, background: editing.tokens?.bg || editing.color, padding: 8, borderRadius: 8 }} />}
        <input type="file" accept="image/png,image/svg+xml" onChange={upload('logo')} disabled={!!busy} />
      </label>
      <div className="field" style={{ flex: 2 }}>Music library (each video picks its own track)
        {(editing.music || []).map((m) => (
          <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400 }}>
            <span style={{ minWidth: 120 }}>{m.name}</span>
            <audio src={m.url} controls preload="none" style={{ height: 32, flex: 1 }} />
            <button className="linkbtn" onClick={() => setEditing({ ...editing, music: editing.music.filter((x) => x.id !== m.id) })}>Remove</button>
          </div>
        ))}
        <label className="btn ghost sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
          + Add a track
          <input type="file" accept="audio/*" onChange={upload('music')} disabled={!!busy} style={{ display: 'none' }} />
        </label>
        <span className="tiny" style={{ fontWeight: 400 }}>Only tracks licensed for commercial client work on every platform. Removing a track takes effect when you save.</span>
      </div>
      <label className="field" style={{ maxWidth: 160 }}>Music volume (0-1)
        <input type="number" step="0.02" min="0" max="1" value={editing.music_volume ?? 0.14} onChange={(e) => setEditing({ ...editing, music_volume: e.target.value })} />
      </label>
      {busy && <span className="small">Uploading…</span>}
      {err && <div className="err">{err}</div>}
    </div>
  );
}

export function Costs() {
  const [data, setData] = useState(null);
  useEffect(() => { api('/admin/costs').then(setData); }, []);
  if (!data) return null;
  const done = data.rows.filter((r) => r.stage === 'done' || r.stage === 'animation');
  const billed = data.rows.filter((r) => r.all > 0);
  const avg = (rows) => (rows.length ? rows.reduce((a, r) => a + r.all, 0) / rows.length : 0);
  const total = data.rows.reduce((a, r) => a + r.all, 0);
  const p = data.prices;
  return (
    <div className="page">
      <h1 className="display" style={{ margin: 0, fontSize: 28 }}>Costs</h1>
      <p className="small" style={{ margin: 0 }}>What each video cost in AI services: Claude for the script, frames and changes, ElevenLabs for the voice, and AWS for the render.</p>
      <div className="row">
        <div className="card"><span className="small">Total so far</span><span className="display" style={{ fontSize: 28 }}>{usd(total)}</span></div>
        <div className="card"><span className="small">Average per finished video</span><span className="display" style={{ fontSize: 28 }}>{done.length ? usd(avg(done.filter((r) => r.all > 0))) : '-'}</span></div>
        <div className="card"><span className="small">Videos with billed AI</span><span className="display" style={{ fontSize: 28 }}>{billed.length}</span></div>
      </div>
      <div className="card" style={{ padding: 8 }}>
        <table>
          <thead><tr><th>Video</th><th>Brand</th><th>Changes</th><th>Claude</th><th>Voice</th><th>Render</th><th>Total</th></tr></thead>
          <tbody>
            {data.rows.length === 0 && <tr><td colSpan={7} className="small">No videos yet.</td></tr>}
            {data.rows.map((r) => (
              <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => go(`/video/${r.id}`)}>
                <td style={{ fontWeight: 600 }}>{r.title}</td><td>{r.brand}</td><td>{r.changes}</td>
                <td>{usd(r.claude)}</td><td>{usd(r.voice)}</td><td>{r.render ? usd(r.render) : '-'}</td><td style={{ fontWeight: 700 }}>{usd(r.all)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span className="tiny">Prices used: Claude ${p.input} / ${p.output} per million tokens in / out (cache reads ${p.cacheRead}), voice ${p.voicePer1k} per 1,000 characters. To change them, set CLAUDE_PRICE_INPUT, CLAUDE_PRICE_OUTPUT and ELEVENLABS_PRICE_PER_1K in the app settings. Demo output (no API keys) costs nothing and isn't counted.</span>
    </div>
  );
}
