import React, { useEffect, useState, useCallback } from 'react';
import { api, loadConfig, getConfig, sendMagicLink, onAuthChange, logout, devLogin } from './api.js';
import VideoView, { NewVideo } from './VideoView.jsx';
import { t, tServer, getLang, setLang, brandLabel } from './i18n.js';
import { Queue, Brands, Members, Costs } from './Admin.jsx';

export function Logo() {
  // Mubbo: an ease-in-out curve with its two handles on a blue tile (36px; the favicon keeps the simple curve), next to the Sora wordmark.
  // Always left to right, also in the Hebrew interface.
  return (
    <div className="logo" dir="ltr">
      <svg width="36" height="36" viewBox="0 0 120 120" aria-hidden="true" style={{ flex: 'none' }}>
        <rect width="120" height="120" rx="28" fill="#2E4BFF" />
        <path d="M26 92 L60 92 M94 28 L60 28" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M26 92 C60 92 60 28 94 28" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
        <circle cx="60" cy="92" r="6" fill="#fff" />
        <circle cx="60" cy="28" r="6" fill="#fff" />
      </svg>
      <span>Mubbo</span>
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
        <h1 className="display" style={{ margin: '8px 0 0', fontSize: 26 }}>{t('Log in to your studio')}</h1>
        {config.mode === 'mock' ? (
          <>
            <p className="small" style={{ margin: 0 }}>{t('Local demo mode: no real accounts. Pick who to be.')}</p>
            <button className="btn dark block" onClick={() => { devLogin('customer'); onDone(); }}>{t('Orens College (customer)')}</button>
            <button className="btn dark block" onClick={() => { devLogin('paz'); onDone(); }}>{t('Paz Sport (customer)')}</button>
            <button className="btn ghost block" onClick={() => { devLogin('admin'); onDone(); }}>{t('Mubbo designer (admin)')}</button>
          </>
        ) : sent ? (
          <p style={{ margin: 0, lineHeight: 1.6 }}>{t('We sent a login link to {email}. Open it on this device.', { email })}</p>
        ) : (
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={async (e) => {
              e.preventDefault();
              try { await sendMagicLink(email); setSent(true); } catch (x) { setError(x.message); }
            }}
          >
            <label className="field">{t('Work email')}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="btn dark block">{t('Email me a login link')}</button>
          </form>
        )}
        {error && <div className="err">{tServer(error)}</div>}
        <LangSwitch />
      </div>
    </div>
  );
}

// Hebrew / English. The page reloads in the other language.
export function LangSwitch() {
  const other = getLang() === 'he' ? 'en' : 'he';
  return <button className="linkbtn langswitch" onClick={() => setLang(other)}>{other === 'en' ? 'English' : 'עברית'}</button>;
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

  const [menuOpen, setMenuOpen] = useState(false);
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

  const brandName = (bid) => brandLabel(brands.find((b) => b.id === bid));

  return (
    <div className={`app ${menuOpen ? 'menu-open' : ''}`}>
      <header className="mobilebar">
        <button className="menubtn" aria-label={t('Menu')} onClick={() => setMenuOpen(true)}><span /><span /><span /></button>
        <Logo />
      </header>
      <div className="scrim" onClick={() => setMenuOpen(false)} />
      <aside className="side" onClick={(e) => { if (e.target.closest('button')) setMenuOpen(false); }}>
        <Logo />
        {!isAdmin && me.brand && (
          <div className="brandtile">
            <BrandMark brand={me.brand} />
            <div className="meta">
              <span style={{ fontWeight: 600 }}>{brandLabel(me.brand)}</span>
            </div>
          </div>
        )}
        <button className="btn dark block" onClick={() => go('/new')}>{t('New video')}</button>

        {isAdmin && (
          <nav className="nav">
            <span className="navlabel">{t('Studio')}</span>
            <button className={`navitem ${!section || section === 'queue' ? 'active' : ''}`} onClick={() => go('/queue')}>
              <span>{t('Review queue')}</span>{queue.length > 0 && <span className="count">{queue.length}</span>}
            </button>
            <button className={`navitem ${section === 'brands' ? 'active' : ''}`} onClick={() => go('/brands')}><span>{t('Brands')}</span></button>
            <button className={`navitem ${section === 'members' ? 'active' : ''}`} onClick={() => go('/members')}><span>{t('People')}</span></button>
            <button className={`navitem ${section === 'costs' ? 'active' : ''}`} onClick={() => go('/costs')}><span>{t('Costs')}</span></button>
          </nav>
        )}

        <nav className="nav">
          <span className="navlabel">{t('Videos')}</span>
          {videos.length === 0 && <span className="small" style={{ padding: '0 8px' }}>{t('No videos yet.')}</span>}
          {videos.map((v, i) => {
            const active = (section === 'video' && id === v.id) || (!isAdmin && !section && i === 0);
            return (
              <button key={v.id} className={`navitem ${active ? 'active' : ''}`} onClick={() => go(`/video/${v.id}`)}>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <bdi>{v.title}</bdi>
                  {isAdmin && <span className="tiny" style={{ display: 'block', fontWeight: 400 }}>{brandName(v.brand_id)}</span>}
                </span>
                <span className={`st st-${v.status.replace(/\s+/g, '-').toLowerCase()}`}>{tServer(v.status)}</span>
              </button>
            );
          })}
        </nav>

        <div className="usage">
          {!isAdmin && me.brand ? (
            <>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{t('This month')}</span>
              <span style={{ fontSize: 14 }}>
                {(() => {
                  const left = Math.max(0, me.brand.plan_videos - me.brand.used);
                  return left === 0 ? t('No videos left this month') : t(left === 1 ? '1 video left' : '{n} videos left', { n: left });
                })()}
                <span className="small"> {t('of {plan}', { plan: me.brand.plan_videos })}</span>
              </span>
              <div className="bar" title={t('{used} of {plan} videos used', { used: me.brand.used, plan: me.brand.plan_videos })}><div style={{ width: `${Math.min(100, (me.brand.used / me.brand.plan_videos) * 100)}%` }} /></div>
              {me.brand.credits > 0 && <span className="small">{t(me.brand.credits === 1 ? '+1 extra credit' : '+{n} extra credits', { n: me.brand.credits })}</span>}
            </>
          ) : (
            <span className="small" style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <bdi dir="ltr" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me.email}</bdi>
              <span>{t('admin')}{getConfig().mode === 'mock' ? ` · ${t('demo mode')}` : ''}</span>
            </span>
          )}
          <span style={{ display: 'flex', gap: 14 }}><button className="linkbtn" onClick={onLogout}>{t('Log out')}</button><LangSwitch /></span>
        </div>
      </aside>
      <main className="main">{page}</main>
    </div>
  );
}
