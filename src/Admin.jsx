import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { go, BrandMark } from './App.jsx';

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

const EMPTY = { name: '', initial: 'A', color: '#16193E', accent: '#F57F20', plan_videos: 4, included_rounds: 2, credits: 0, voice_id: '', skill_md: '', review_required: false };

export function Brands({ brands, onChange }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const save = async () => {
    setError('');
    const body = { ...editing, plan_videos: +editing.plan_videos, included_rounds: +editing.included_rounds, credits: +editing.credits };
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
          <label className="field">ElevenLabs voice ID<input {...f('voice_id')} placeholder="Leave empty to use mock audio" /></label>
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
