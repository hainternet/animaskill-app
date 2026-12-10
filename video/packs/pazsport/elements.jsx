// Paz Sport pack elements: speed streaks, the slanted band, the product hero, shop cards, the site window,
// deal badges, prices, the trust row, the house cursor and the logo on its card.
import React from 'react';
import { Img, useVideoConfig } from 'remotion';
import { prog, land, gravity, move, clamp01, lerp, asset } from '../../motion.js';
import { Sweep } from '../../core.jsx';

// Product photos are cut out on import (BEN3). A photo that still has its background is shown on a white photo
// card instead ("card": true, set by the server).
function Photo({ el, style }) {
  return <Img src={asset(el.src)} style={style} />;
}

const isLatin = (s) => !/[֐-׿]/.test(s || '');
const shadow = '0 24px 60px rgba(0,0,0,0.18)';

// ---------- Speed streaks: thin red neon lines shooting across on the diagonal ----------
export function Streaks({ el, t, brand }) {
  const { width: W } = useVideoConfig();
  const n = Math.max(1, Math.min(5, el.count || 3));
  const L = W * 2.2;
  // fixed, varied offsets so every render looks the same
  const rows = [-230, -60, 140, 310, 450].slice(0, n);
  const lens = [0.55, 0.4, 0.62, 0.45, 0.5];
  const offs = [-0.22, 0.18, -0.02, 0.26, -0.3]; // where each line rests, across the frame
  return (
    <div style={{ width: L, height: 900, position: 'relative', transform: `rotate(${el.angle ?? -20}deg)` }}>
      {rows.map((dy, i) => {
        const p = prog(t, el.at + i * 0.07, 0.55, move);
        const len = lens[i] * W;
        const drift = Math.max(0, t - el.at) * 22;
        const rest = L / 2 - len / 2 + offs[i] * W;
        const x = lerp(L, rest, p) - drift;
        const flick = 0.85 + 0.15 * Math.sin((t + i) * 9);
        return (
          <div key={i} style={{
            position: 'absolute', top: 450 + dy, left: x, width: len, height: i % 2 ? 4 : 6, borderRadius: 4,
            background: `linear-gradient(90deg, ${brand.accent}00 0%, ${brand.accent} 25%, #FF7A5C 55%, ${brand.accent} 80%, ${brand.accent}00 100%)`,
            boxShadow: `0 0 18px 4px ${brand.accent}99, 0 0 50px 10px ${brand.accent}44`, opacity: clamp01(p * 2) * flick,
          }} />
        );
      })}
    </div>
  );
}

// ---------- The slanted band: a label in the logo's tilted black banner ----------
export function Band({ el, t, brand }) {
  const p = prog(t, el.at, 0.45, move);
  const tp = prog(t, el.at + 0.15, 0.4);
  const latin = isLatin(el.text);
  const size = el.size || 64;
  // a quick overshoot as it lands, like a sticker
  const pop = t - el.at < 0.45 ? 1 : lerp(1.04, 1, land(clamp01((t - el.at - 0.45) / 0.25)));
  return (
    <div style={{ transform: `rotate(${el.angle ?? -12}deg) scale(${pop})` }}>
      <div style={{
        background: el.red ? brand.accent : brand.black, padding: `${size * 0.16}px ${size * 0.42}px ${size * 0.2}px`,
        clipPath: `inset(0 0 0 ${(1 - p) * 100}%)`, boxShadow: el.red ? 'none' : '0 18px 40px rgba(0,0,0,0.25)',
      }}>
        <div dir={latin ? 'ltr' : 'rtl'} style={{
          color: '#FFFFFF', whiteSpace: 'nowrap', lineHeight: 1, fontSize: size,
          fontFamily: latin ? brand.latinFont : brand.font, fontWeight: 800, fontStyle: latin ? 'italic' : 'normal',
          textTransform: latin ? 'uppercase' : 'none', letterSpacing: latin ? 1 : 0,
          opacity: tp, transform: `translateX(${(1 - tp) * 40}px)`,
        }}>{el.text}</div>
      </div>
    </div>
  );
}

// ---------- The product hero: diagonal entry with motion blur, a short settle, then a slow float ----------
export function Product({ el, t, brand }) {
  const { width: W } = useVideoConfig();
  const w = el.width || 760;
  const d = t - el.at;
  const p = prog(t, el.at, 0.6);
  const from = el.from || 'right';
  const dx = from === 'left' ? -W : from === 'right' ? W : 0;
  const dy = from === 'below' ? 1100 : 260;
  const speed = 1 - p;
  const tilt = el.tilt ?? -6;
  // land with a small rotational overshoot, then float
  const settle = d > 0.6 ? Math.sin(clamp01((d - 0.6) / 0.35) * Math.PI) * -2.5 : 0;
  const life = Math.max(0, d - 0.9);
  const floatY = Math.sin(life * 1.7) * 12 * clamp01(life * 2);
  const turn = Math.sin(life * 1.1) * 1.6 * clamp01(life * 2);
  return (
    <div style={{ width: w, height: w * 0.72, position: 'relative' }}>
      {!el.card && (
        <div style={{ position: 'absolute', left: '50%', bottom: w * 0.02, width: w * 0.7, height: w * 0.08, borderRadius: '50%', background: 'rgba(0,0,0,0.35)', filter: 'blur(18px)', transform: `translateX(-50%) scaleX(${lerp(0.4, 1, p)}) translateY(${floatY * 0.3}px)`, opacity: p * (brand.look === 'arena' ? 0.8 : 0.5) }} />
      )}
      <div style={{
        position: 'absolute', inset: 0, boxSizing: 'border-box',
        ...(el.card ? {
          background: '#FFFFFF', borderRadius: w * 0.06, padding: w * 0.04,
          boxShadow: brand.look === 'arena' ? `0 30px 80px rgba(0,0,0,0.55), 0 0 60px ${brand.accent}33` : '0 26px 60px rgba(0,0,0,0.14)',
        } : {}),
        transform: `translate(${dx * speed}px, ${dy * speed + floatY}px) rotate(${lerp(tilt - 14 * Math.sign(dx || 1), tilt, p) + settle + turn}deg)`,
        filter: speed > 0.02 ? `blur(${speed * 16}px)` : undefined, opacity: clamp01(p * 4),
      }}>
        <Photo el={el} style={{ width: '100%', height: '100%', objectFit: 'contain', transform: `scaleX(${el.flip ? -1 : 1})` }} />
      </div>
    </div>
  );
}

// The product's disc or glow sits behind everything else in the scene (the other shoes included).
Product.Under = function ProductUnder({ el, t, brand }) {
  const w = el.width || 760;
  const discP = prog(t, el.at - 0.08, 0.5);
  return (
    <div style={{ width: w, height: w * 0.72, position: 'relative' }}>
      {el.disc && (
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: w * 0.86, height: w * 0.86, borderRadius: '50%', background: brand.light, transform: `translate(-50%, -50%) scale(${lerp(0.4, 1, discP)})`, opacity: discP }} />
      )}
      {el.glow && (
        <div style={{ position: 'absolute', left: '50%', top: '55%', width: w * 1.2, height: w * 0.9, borderRadius: '50%', background: `radial-gradient(closest-side, ${brand.accent}66, ${brand.accent}00)`, transform: 'translate(-50%, -50%)', opacity: discP }} />
      )}
    </div>
  );
};

// ---------- The shop's product card, dropping in ----------
function CardBody({ el, brand, w, press = 1 }) {
  return (
    <div dir="rtl" style={{ width: w, background: '#FFFFFF', borderRadius: 16, padding: w * 0.05, boxSizing: 'border-box', boxShadow: shadow, fontFamily: brand.font }}>
      <div style={{ background: '#FFFFFF', border: `1px solid ${brand.light}`, borderRadius: 10, height: w * 0.62, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {el.src && <Photo el={el} style={{ width: '88%', height: '88%', objectFit: 'contain' }} />}
      </div>
      <div style={{ fontWeight: 700, fontSize: w * 0.058, color: '#000', marginTop: w * 0.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{el.name}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: w * 0.035 }}>
        <div style={{ display: 'flex', gap: w * 0.025, alignItems: 'baseline', direction: 'ltr' }}>
          {el.oldPrice != null && <span style={{ fontSize: w * 0.05, color: '#9A9A9A', textDecoration: 'line-through' }}>₪{el.oldPrice}</span>}
          {el.price != null && <span style={{ fontWeight: 800, fontSize: w * 0.066, color: el.oldPrice != null ? brand.accent : '#000' }}>₪{el.price}</span>}
        </div>
        <div style={{ background: '#000', color: '#FFF', borderRadius: 10, fontWeight: 700, fontSize: w * 0.045, padding: `${w * 0.02}px ${w * 0.045}px`, transform: `scale(${press})` }}>{el.cta || 'הוסף לעגלה'}</div>
      </div>
    </div>
  );
}

const pressAt = (t, at) => (at == null || t < at ? 1 : t - at < 0.1 ? lerp(1, 0.88, (t - at) / 0.1) : lerp(0.88, 1, land(clamp01((t - at - 0.1) / 0.2))));

export function Card({ el, t, brand }) {
  const d = t - el.at;
  const w = el.width || 420;
  let dy = -140, op = 0;
  if (d >= 0) {
    const f = clamp01(d / 0.32);
    dy = lerp(-140, 0, gravity(f));
    op = clamp01(f * 4);
    if (d > 0.32) dy = -8 * Math.sin(Math.PI * clamp01((d - 0.32) / 0.22));
  }
  return (
    <div style={{ transform: `translateY(${dy}px)`, opacity: op }}>
      <CardBody el={el} brand={brand} w={w} press={pressAt(t, el.clickAt)} />
    </div>
  );
}

// ---------- The site: a browser window with one product card ----------
export function Site({ el, t, brand }) {
  const w = el.width || 640;
  const p = prog(t, el.at, 0.6);
  const cp = prog(t, el.at + 0.25, 0.5);
  return (
    <div style={{ width: w, borderRadius: 18, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 40px 90px rgba(0,0,0,0.45)', transform: `translateY(${(1 - p) * 160}px) scale(${lerp(0.9, 1, p)})`, opacity: clamp01(p * 2.5) }}>
      <div style={{ height: w * 0.075, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${w * 0.03}px` }}>
        <div style={{ display: 'flex', gap: w * 0.012 }}>
          {['#3E3E3E', '#3E3E3E', brand.accent].map((c, i) => <div key={i} style={{ width: w * 0.016, height: w * 0.016, borderRadius: '50%', background: c }} />)}
        </div>
        <div style={{ background: '#1A1A1A', color: '#FFF', fontFamily: brand.font, fontWeight: 600, fontSize: w * 0.026, borderRadius: 999, padding: `${w * 0.006}px ${w * 0.03}px` }}>{el.url || 'pazsport.co.il'}</div>
      </div>
      <div style={{ padding: w * 0.04, background: '#FFFFFF', opacity: cp, transform: `translateY(${(1 - cp) * 30}px)` }}>
        <CardBody el={{ ...el, width: undefined }} brand={brand} w={w * 0.92} />
      </div>
    </div>
  );
}

// ---------- Deal badge: a red pill (or a slanted SALE tag) that stamps in ----------
export function Badge({ el, t, brand }) {
  const d = t - el.at;
  if (d < 0) return null;
  const rest = el.angle ?? (el.tag ? -10 : -4);
  let sc, rot;
  if (d < 0.16) { const q = (d / 0.16) ** 2.2; sc = lerp(1.8, 0.94, q); rot = lerp(rest - 8, rest, q); }
  else if (d < 0.3) { sc = lerp(0.94, 1.03, land((d - 0.16) / 0.14)); rot = rest; }
  else { sc = lerp(1.03, 1, land(clamp01((d - 0.3) / 0.3))); rot = rest; }
  const size = el.size || 80;
  const latin = isLatin(el.text);
  return (
    <div dir={latin ? 'ltr' : 'rtl'} style={{
      transform: `scale(${sc}) rotate(${rot}deg)`, background: brand.accent, color: '#FFFFFF', whiteSpace: 'nowrap',
      fontFamily: latin && el.tag ? brand.latinFont : brand.font, fontStyle: latin && el.tag ? 'italic' : 'normal',
      fontWeight: 800, fontSize: size, lineHeight: 1, padding: el.tag ? '0.1em 0.3em 0.14em' : '0.18em 0.6em 0.24em',
      borderRadius: el.tag ? 6 : 999, boxShadow: `0 20px 50px ${brand.accentDeep}66`, textTransform: latin ? 'uppercase' : 'none',
    }}>{el.text}{el.arrow ? ' ←' : ''}</div>
  );
}

// ---------- Price: new price in red, the old one struck through ----------
export function Price({ el, t, brand }) {
  const size = el.size || 170;
  const p = prog(t, el.at, 0.5);
  const op = prog(t, el.at + 0.2, 0.4);
  const strike = prog(t, el.at + 0.45, 0.35, move);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.25, direction: 'ltr', fontFamily: brand.font, fontWeight: 800 }}>
      {el.oldPrice != null && (
        <div style={{ position: 'relative', fontSize: size * 0.45, color: '#9A9A9A', opacity: op }}>
          ₪{el.oldPrice}
          <div style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: size * 0.04, background: '#9A9A9A', transformOrigin: 'right', transform: `scaleX(${strike}) rotate(-8deg)` }} />
        </div>
      )}
      <div style={{ fontSize: size, lineHeight: 1, color: brand.accent, transform: `scale(${lerp(1.3, 1, p)})`, opacity: p, filter: `blur(${(1 - p) * 10}px)` }}>₪{el.price}</div>
    </div>
  );
}

// ---------- Trust row: the store's promises switching on one by one ----------
const TRUST = {
  truck: <g fill="none" stroke="#fff" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round"><path d="M18 34h38v30H18zM56 44h14l10 12v8H56z" /><circle cx="32" cy="68" r="6" fill="#D93A1E" /><circle cx="70" cy="68" r="6" fill="#D93A1E" /></g>,
  support: <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round"><path d="M24 54v-6a26 26 0 0152 0v6" /><rect x="20" y="52" width="12" height="18" rx="4" /><rect x="68" y="52" width="12" height="18" rx="4" /><path d="M74 70c0 8-8 12-18 12" /></g>,
  star: <path d="M50 18l9.5 20.5 22.5 2.6-16.7 15.3 4.6 22.1L50 67.3 30.1 78.5l4.6-22.1L18 41.1l22.5-2.6z" fill="#fff" />,
  lock: <g fill="none" stroke="#fff" strokeWidth="6" strokeLinejoin="round"><rect x="26" y="46" width="48" height="34" rx="6" /><path d="M36 46v-8a14 14 0 0128 0v8" /></g>,
};
export function Trust({ el, t, brand }) {
  const w = el.width || 900;
  const items = el.items || [];
  const cols = items.length > 2 ? 2 : 1;
  return (
    <div dir="rtl" style={{ width: w, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 36 }}>
      {items.map((it, i) => {
        const at = it.at ?? el.at + i * 0.3;
        const p = prog(t, at, 0.45);
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, background: brand.look === 'arena' ? '#1A1A1A' : '#F2F2F2', borderRadius: 18, padding: '22px 26px', opacity: clamp01(p * 2), transform: `translateY(${(1 - p) * 30}px)` }}>
            <svg width="84" height="84" viewBox="0 0 100 100" style={{ flex: 'none', transform: `scale(${lerp(0.3, 1, p)})` }}>
              <circle cx="50" cy="50" r="50" fill={brand.accent} />{TRUST[it.icon] || TRUST.star}
            </svg>
            <Sweep el={{ text: it.label, at, size: el.size || 46, weight: 700, align: 'right', tracking: 0 }} t={t} brand={brand} />
          </div>
        );
      })}
    </div>
  );
}

// ---------- The house cursor: glides in and clicks; x, y is the pointer's tip ----------
export function Cursor({ el, t, brand }) {
  const src = el.src || brand.cursor;
  if (!src) return null;
  const p = prog(t, el.at, 0.7, move);
  const fx = (el.fromX ?? (el.x ?? 540) + 260) - (el.x ?? 540);
  const fy = (el.fromY ?? (el.y ?? 960) + 320) - (el.y ?? 960);
  const press = pressAt(t, el.clickAt);
  const size = el.size || 90;
  // Place centres the element on x, y: shift so the tip (top-left of the image) sits there instead.
  return (
    <div style={{ width: 0, height: 0, transform: `translate(${fx * (1 - p)}px, ${fy * (1 - p)}px)`, opacity: clamp01(p * 3) }}>
      <Img src={asset(src)} style={{ width: size, transform: `scale(${press})`, transformOrigin: 'top left', filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.3))' }} />
    </div>
  );
}

// ---------- Logo: one piece, small (the file is small), on a white card on dark scenes, with the url ----------
export function PazLogo({ el, t, brand }) {
  const p = prog(t, el.at, 0.8);
  const up = prog(t, el.at + 0.35, 0.6);
  const w = Math.min(el.width || 170, 200);
  const src = el.src || brand.logo;
  const plate = brand.look === 'arena' || el.plate;
  const img = src
    ? <Img src={asset(src)} style={{ width: w, display: 'block' }} />
    : <div style={{ fontFamily: brand.font, fontWeight: 800, fontSize: 48, color: '#000', border: '3px dashed #9A9A9A', borderRadius: 14, padding: '18px 28px' }}>{brand.name} logo</div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, opacity: p, filter: `blur(${(1 - p) * 10}px)`, transform: `scale(${lerp(0.94, 1, p)})` }}>
      <div style={plate ? { background: '#FFFFFF', borderRadius: 24, padding: 28 } : undefined}>{img}</div>
      {el.url && <div style={{ fontFamily: brand.font, fontWeight: 700, fontSize: el.urlSize || 44, color: brand.text, opacity: up, transform: `translateY(${(1 - up) * 14}px)` }}>{el.url}</div>}
    </div>
  );
}
