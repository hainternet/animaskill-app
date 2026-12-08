import React, { useEffect, useState, useCallback } from 'react';
import { api, loadConfig, getConfig, sendMagicLink, onAuthChange, logout, devLogin } from './api.js';
import VideoView, { NewVideo } from './VideoView.jsx';
import { Queue, Brands, Members, Costs } from './Admin.jsx';

export function Logo() {
  return (
    <div className="logo">
      <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true" style={{ color: '#2E4BFF', flex: 'none' }}>
        <rect x="24" y="5" width="35" height="26" rx="10" fill="none" stroke="currentColor" strokeWidth="4" />
        <path d="M48 31 L52 38 L42 31" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        <rect x="5" y="21" width="40" height="30" rx="11" fill="currentColor" />
        <path d="M12 49 L10 59 L22 50 Z" fill="currentColor" />
        <path d="M20 29 L33 36 L20 43 Z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <span>Anima<span style={{ fontWeight: 400 }}>skill</span></span>
    </div>
  );
}

export function BrandMark({ brand, size = 36 }) {
  return (
    <span className="mark" style={{ background: brand.color, color: brand.accent, width: size, height: size }}>
      {brand.initial}
    </span>
  );
}

function useHash() {
  const [hash, setHash] = useState(window.location.hash || '#/');
  useEffect(() => {
    const f = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return hash.replace(/^#/, '');
}

export const go = (path) => (window.location.hash = path);

export default function App() {
  const [config, setConfig] = useState(null);
  const [me, setMe] = useState(undefined); // undefined = loading, null = logged out
  const [err, setErr] = useState('');

  const refreshMe = useCallback(async () => {
    try {
      setMe(await api('/me'));
      setErr('');
    } catch (e) {
      setMe(null);
      if (e.status === 403) setErr(e.message);
    }
  }, []);

  useEffect(() => {
    loadConfig().then((c) => {
      setConfig(c);
      refreshMe();
    });
    return onAuthChange(refreshMe);
  }, [refreshMe]);

  if (!config || me === undefined) return null;
  if (!me) return <Login config={config} err={err} onDone={refreshMe} />;
  return <Shell me={me} refreshMe={refreshMe} onLogout={async () => { await logout(); setMe(null); go('/'); }} />;
}

function Login({ config, err, onDone }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(err);
  return (
    <div className="login">
      <div className="card">
        <Logo />
        <h1 className="display" style={{ margin: '8px 0 0', fontSize: 26 }}>Log in to your studio</h1>
        {config.mode === 'mock' ? (
          <>
            <p className="small" style={{ margin: 0 }}>Local demo mode: no real accounts. Pick who to be.</p>
            <button className="btn dark block" onClick={() => { devLogin('customer'); onDone(); }}>Orens College (customer)</button>
            <button className="btn dark block" onClick={() => { devLogin('paz'); onDone(); }}>Paz Sport (customer)</button>
            <button className="btn ghost block" onClick={() => { devLogin('admin'); onDone(); }}>Animaskill designer (admin)</button>
          </>
        ) : sent ? (
          <p style={{ margin: 0, lineHeight: 1.6 }}>We sent a login link to <strong>{email}</strong>. Open it on this device.</p>
        ) : (
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              try { await sendMagicLink(email); setSent(true); } catch (x) { setError(x.message); }
            }}
          >
            <label className="field">Work email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="btn dark block">Email me a login link</button>
          </form>
        )}
        {error && <div className="err">{error}</div>}
      </div>
    </div>
  );
}

function Shell({ me, refreshMe, onLogout }) {
  const route = useHash();
  const isAdmin = me.role === 'admin';
  const [videos, setVideos] = useState([]);
  const [brands, setBrands] = useState([]);
  const [queue, setQueue] = useState([]);

  const refresh = useCallback(async () => {
    setVideos(await api('/videos'));
    if (isAdmin) {
      setQueue(await api('/admin/queue'));
      setBrands(await api('/admin/brands'));
    } else refreshMe();
  }, [isAdmin, refreshMe]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
  }, [refresh]);

  const [, section, id] = route.split('/');
  let page;
  if (section === 'video' && id) page = <VideoView key={id} id={id} isAdmin={isAdmin} onChange={refresh} />;
  else if (section === 'new') page = <NewVideo isAdmin={isAdmin} brands={brands} me={me} onCreated={(v) => { refresh(); go(`/video/${v.video.id}`); }} />;
  else if (isAdmin && section === 'brands') page = <Brands brands={brands} onChange={refresh} />;
  else if (isAdmin && section === 'members') page = <Members brands={brands} />;
  else if (isAdmin && section === 'costs') page = <Costs />;
  else if (isAdmin) page = <Queue queue={queue} />;
  else if (videos[0]) page = <VideoView key={videos[0].id} id={videos[0].id} isAdmin={false} onChange={refresh} />;
  else page = <NewVideo isAdmin={false} brands={[]} me={me} onCreated={(v) => { refresh(); go(`/video/${v.video.id}`); }} />;

  const brandName = (bid) => brands.find((b) => b.id === bid)?.name || '';

  return (
    <div className="app">
      <aside className="side">
        <Logo />
        {!isAdmin && me.brand && (
          <div className="brandtile">
            <BrandMark brand={me.brand} />
            <div className="meta">
              <span style={{ fontWeight: 600 }}>{me.brand.name}</span>
              <span className="small">Brand style: {me.brand.name.split(' ')[0]} motion</span>
            </div>
          </div>
        )}
        <button className="btn dark block" onClick={() => go('/new')}>New video</button>

        {isAdmin && (
          <nav className="nav">
            <span className="navlabel">Studio</span>
            <button className={`navitem ${!section || section === 'queue' ? 'active' : ''}`} onClick={() => go('/queue')}>
              <span>Review queue</span>{queue.length > 0 && <span className="count">{queue.length}</span>}
            </button>
            <button className={`navitem ${section === 'brands' ? 'active' : ''}`} onClick={() => go('/brands')}><span>Brands</span></button>
            <button className={`navitem ${section === 'members' ? 'active' : ''}`} onClick={() => go('/members')}><span>People</span></button>
            <button className={`navitem ${section === 'costs' ? 'active' : ''}`} onClick={() => go('/costs')}><span>Costs</span></button>
          </nav>
        )}

        <nav className="nav">
          <span className="navlabel">Videos</span>
          {videos.length === 0 && <span className="small" style={{ padding: '0 8px' }}>No videos yet.</span>}
          {videos.map((v, i) => {
            const active = (section === 'video' && id === v.id) || (!isAdmin && !section && i === 0);
            return (
              <button key={v.id} className={`navitem ${active ? 'active' : ''}`} onClick={() => go(`/video/${v.id}`)}>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {v.title}
                  {isAdmin && <span className="tiny" style={{ display: 'block', fontWeight: 400 }}>{brandName(v.brand_id)}</span>}
                </span>
                <span className={`st ${v.status}`}>{v.status}</span>
              </button>
            );
          })}
        </nav>

        <div className="usage">
          {!isAdmin && me.brand ? (
            <>
              <span style={{ fontSize: 14, fontWeight: 600 }}>This month</span>
              <div className="bar"><div style={{ width: `${Math.min(100, (me.brand.used / me.brand.plan_videos) * 100)}%` }} /></div>
              <span className="small" style={{ color: 'var(--ink2)' }}>
                {me.brand.used} of {me.brand.plan_videos} videos used · {me.brand.credits} extra {me.brand.credits === 1 ? 'credit' : 'credits'}
              </span>
            </>
          ) : (
            <span className="small">{me.email} · admin{getConfig().mode === 'mock' ? ' · demo mode' : ''}</span>
          )}
          <button className="linkbtn" onClick={onLogout}>Log out</button>
        </div>
      </aside>
      <main className="main">{page}</main>
    </div>
  );
}
