// Orens College pack: the ס ring, stamps, icon discs, check chips, the scaffold and the lead form.
import React from 'react';
import { prog, land, gravity, move, clamp01, lerp } from '../../motion.js';
import { segmenter } from '../../core.jsx';

// ---------- The ס ring framing a number ----------
export function Ring({ el, t, brand }) {
  const s = el.size || 260;
  const p = prog(t, el.at, 0.7);
  const sw = s * 0.15;
  const r = (s - sw) / 2;
  const c = 2 * Math.PI * r;
  const draw = prog(t, el.at, 0.8);
  const np = prog(t, el.at + 0.12, 0.5);
  const idle = Math.sin((t - el.at) * 1.3) * 3 * clamp01(t - el.at - 0.8);
  return (
    <div style={{ width: s, height: s, position: 'relative', transform: `scale(${lerp(0.55, 1, p)}) rotate(${lerp(-40, 0, p)}deg) translateY(${idle}px)`, opacity: clamp01(p * 3) }}>
      <svg width={s} height={s} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="ringg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={brand.ringFrom} /><stop offset="1" stopColor={brand.ringTo} />
          </linearGradient>
        </defs>
        <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="url(#ringg)" strokeWidth={sw}
          strokeDasharray={c} strokeDashoffset={c * (1 - draw)} transform={`rotate(-90 ${s / 2} ${s / 2})`} strokeLinecap="round" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: brand.font, fontWeight: 900, fontSize: s * 0.55, color: brand.text, opacity: np, transform: `scale(${lerp(1.3, 1, np)})`, filter: `blur(${(1 - np) * 8}px)` }}>{el.text}</div>
    </div>
  );
}

// ---------- Stamp: a sticker that slams down (optionally counting up) ----------
export function Stamp({ el, t, brand }) {
  const d = t - el.at;
  if (d < 0) return null;
  const tilt = el.tilt ?? -9;
  const rest = el.angle ?? -3;
  let sc, rot;
  if (d < 0.16) { const q = (d / 0.16) ** 2.2; sc = lerp(1.75, 0.94, q); rot = lerp(tilt, rest, q); }
  else if (d < 0.3) { const q = land((d - 0.16) / 0.14); sc = lerp(0.94, 1.02, q); rot = rest; }
  else { const q = land(clamp01((d - 0.3) / 0.3)); sc = lerp(1.02, 1, q); rot = rest; }
  let text = el.text;
  if (el.count) {
    const q = prog(t, el.at, el.count.dur ?? 0.8, land);
    text = `${Math.round(lerp(el.count.from ?? 0, el.count.to, q))}${el.count.suffix || ''}`;
  }
  return (
    <div style={{ transform: `scale(${sc}) rotate(${rot}deg)`, background: el.bg || brand.accent, color: el.color || brand.bg, fontFamily: brand.font, fontWeight: 900, fontSize: el.size || 200, lineHeight: 1, padding: '0.12em 0.22em 0.16em', borderRadius: 18, boxShadow: '0 30px 60px rgba(9,9,19,0.35)', direction: 'ltr', whiteSpace: 'nowrap' }}>
      <span style={{ display: 'inline-block', minWidth: el.minWidth || undefined, textAlign: 'center' }}>{text}</span>
    </div>
  );
}

// ---------- Icon disc (orange, white line icon) ----------
const ICONS = {
  clipboard: (c) => (<g fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"><rect x="30" y="26" width="40" height="50" rx="6" /><path d="M42 26v-4h16v4" /><path d="M40 52l7 7 13-14" /></g>),
  check: (c) => (<path d="M32 51l12 12 24-26" fill="none" stroke={c} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />),
};
export function Icon({ el, t, brand }) {
  const p = prog(t, el.at, 0.45);
  const s = el.size || 96;
  return (
    <svg width={s} height={s} viewBox="0 0 100 100" style={{ transform: `scale(${lerp(0.3, 1, p)})`, opacity: clamp01(p * 2.5) }}>
      <circle cx="50" cy="50" r="50" fill={el.bg || brand.accent} />
      {ICONS[el.icon || 'clipboard'](el.color || brand.text)}
    </svg>
  );
}

// ---------- Chip: white label with an orange check, enters from the right ----------
export function Chip({ el, t, brand }) {
  const p = prog(t, el.at, 0.55);
  const blur = (1 - p) * 14;
  const cp = prog(t, el.at + 0.25, 0.35);
  return (
    <div dir="rtl" style={{ display: 'flex', alignItems: 'center', gap: 18, background: '#FFFFFF', color: brand.bg, borderRadius: 8, padding: '20px 30px', width: el.width || 520, boxSizing: 'border-box', boxShadow: '0 16px 40px rgba(9,9,19,0.3)', fontFamily: brand.font, fontWeight: 800, fontSize: el.size || 56, transform: `translateX(${(1 - p) * 520}px) skewX(${(1 - p) * -8}deg)`, opacity: clamp01(p * 3), filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
      <svg width="56" height="56" viewBox="0 0 100 100" style={{ flex: 'none', transform: `scale(${lerp(0.3, 1, cp)})`, opacity: cp }}>
        <circle cx="50" cy="50" r="50" fill={brand.accent} />{ICONS.check(brand.text)}
      </svg>
      <span>{el.text}</span>
    </div>
  );
}

// ---------- Scaffold: levels built with the house Drop ----------
// levels: [{ label, at }] from the bottom up; the top level is the accent bar.
export function Scaffold({ el, t, brand }) {
  const w = el.width || 600;
  const gap = el.gap || 120;
  const n = el.levels.length;
  const h = gap * n + 40;
  const posts = [0, 0.48, 1].map((f) => f * (w - 24));
  // Posts grow upward in steps, ahead of each level.
  const postH = el.levels.reduce((acc, lv, i) => acc + gap * prog(t, lv.at - 0.12, 0.3, move), 0) + 30 * prog(t, el.at, 0.3);
  return (
    <div style={{ width: w, height: h, position: 'relative' }}>
      <div style={{ position: 'absolute', left: -30, right: -30, bottom: 0, height: 12, borderRadius: 6, background: brand.bg2, opacity: prog(t, el.at, 0.4) }} />
      {posts.map((x, i) => (
        <div key={i} style={{ position: 'absolute', left: x, bottom: 10, width: 14, height: Math.min(postH, h - 10), borderRadius: 7, background: brand.muted, opacity: 0.85 }} />
      ))}
      {el.levels.map((lv, i) => {
        const d = t - lv.at;
        const top = i === n - 1;
        let dy = -100, op = 0;
        if (d >= 0) {
          const f = clamp01(d / 0.33);
          dy = lerp(-100, 0, gravity(f));
          op = clamp01(f * 4);
          if (d > 0.33) dy = -6 * Math.sin(Math.PI * clamp01((d - 0.33) / 0.2));
        }
        const lp = prog(t, lv.at + 0.33, 0.35);
        const blur = d > 0 && d < 0.33 ? Math.min(5, (d / 0.33) * 5) : 0;
        return (
          <div key={i} style={{ position: 'absolute', left: -6, right: -6, bottom: 10 + gap * (i + 1) - 14, height: 16, opacity: op, transform: `translateY(${dy}px)`, filter: blur ? `blur(0 ${blur}px)` : undefined }}>
            <div style={{ height: 16, borderRadius: 8, background: top ? brand.accent : '#FFFFFF' }} />
            {lv.label && (
              <span dir="rtl" style={{ position: 'absolute', top: 28, left: `${[14, 58, 14][i % 3]}%`, transform: `translateX(-50%) scale(${lerp(0.3, 1, lp)})`, opacity: lp, background: top ? brand.accent : brand.bg2, color: '#FFFFFF', fontFamily: brand.font, fontWeight: 700, fontSize: 30, padding: '4px 18px', borderRadius: 999, whiteSpace: 'nowrap' }}>{lv.label}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Lead form card with typing and a CTA click ----------
export function FormCard({ el, t, brand }) {
  const p = prog(t, el.at, 0.6);
  const field = (label, value, start, i) => {
    const typed = [...segmenter.segment(value)].map((s) => s.segment);
    const k = Math.floor(clamp01((t - start) / (typed.length * 0.045)) * typed.length);
    return (
      <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 30, fontWeight: 700, color: brand.bg }}>{label}</span>
        <div style={{ background: '#EDEDED', borderRadius: 12, height: 76, display: 'flex', alignItems: 'center', padding: '0 24px', fontSize: 36, color: '#212121', justifyContent: 'flex-start' }}>
          <span dir={/[0-9]/.test(value) ? 'ltr' : 'rtl'}>{typed.slice(0, k).join('')}</span>
        </div>
      </div>
    );
  };
  const click = el.clickAt ?? Infinity;
  const press = t >= click ? (t - click < 0.12 ? lerp(1, 0.9, (t - click) / 0.12) : lerp(0.9, 1, land(clamp01((t - click - 0.12) / 0.2)))) : 1;
  const done = t >= click + 0.1;
  return (
    <div dir="rtl" style={{ width: el.width || 760, background: '#FFFFFF', borderRadius: 24, padding: 44, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 30, fontFamily: brand.font, boxShadow: '0 40px 80px rgba(9,9,19,0.4)', transform: `translateY(${(1 - p) * 80}px) scale(${lerp(0.94, 1, p)})`, opacity: clamp01(p * 2) }}>
      {el.fields.map((f, i) => field(f.label, f.value, f.typeAt, i))}
      <div style={{ alignSelf: 'stretch', background: brand.accent, color: brand.bg, borderRadius: 999, padding: '24px 0', textAlign: 'center', fontWeight: 800, fontSize: 42, transform: `scale(${press})`, display: 'flex', justifyContent: 'center', gap: 16, alignItems: 'center' }}>
        <span>{el.cta}</span><span style={{ fontWeight: 900 }}>{done ? '✓' : '‹'}</span>
      </div>
    </div>
  );
}

