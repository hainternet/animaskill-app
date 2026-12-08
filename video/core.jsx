// Core elements shared by every brand pack. Every element in a scene spec has a `type`, a centre position (x, y in the
// frame, default the horizontal middle), an entry time `at` (seconds, absolute), and optional `moves` (state changes)
// and `out` (exit time). Brand colours come from spec.brand, so the same library serves any client.

import React from 'react';
import { Img, useVideoConfig } from 'remotion';
import { prog, land, gravity, move, clamp01, lerp, mix, exitStyle, asset } from './motion.js';

export const segmenter = new Intl.Segmenter('he', { granularity: 'grapheme' });

// Split text into sweep units: one per Hebrew letter or symbol, but runs of digits/Latin
// (like 75% or CNC) stay together so the bidi order stays right.
export function units(text) {
  const out = [];
  const g = [...segmenter.segment(text)].map((s) => s.segment);
  let run = '';
  const flush = () => { if (run) { out.push({ s: run, ltr: true }); run = ''; } };
  for (const c of g) {
    if (/[0-9A-Za-z%]/.test(c) || (run && /[.,:\-/]/.test(c))) run += c;
    else { flush(); out.push({ s: c, ltr: false }); }
  }
  flush();
  return out;
}

// ---------- Positioning wrapper ----------
export function Place({ el, t, children, style }) {
  const { width } = useVideoConfig();
  let x = el.x ?? width / 2;
  let y = el.y ?? 960;
  let scale = el.scale ?? 1;
  let opacity = 1;
  let gray = 0;
  for (const m of el.moves || []) {
    const p = prog(t, m.at, m.dur ?? 0.6, move);
    if (m.x != null) x = lerp(x, m.x, p);
    if (m.y != null) y = lerp(y, m.y, p);
    if (m.scale != null) scale = lerp(scale, m.scale, p);
    if (m.opacity != null) opacity = lerp(opacity, m.opacity, p);
    if (m.gray != null) gray = lerp(gray, m.gray, p);
  }
  const ex = exitStyle(t, el.out);
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${scale})`, opacity, filter: gray ? `grayscale(${gray})` : undefined, ...style }}>
      <div style={ex || undefined}>{children}</div>
    </div>
  );
}

// ---------- Text: one smooth right-to-left sweep with a soft 3-unit edge ----------
export function Sweep({ el, t, brand }) {
  const lines = el.text.split('\n');
  const all = lines.map(units);
  const n = all.reduce((a, l) => a + l.length, 0);
  const W = 3;
  const dur = el.dur ?? Math.min(1.1, Math.max(0.45, n * 0.032));
  const p = ((t - el.at) / dur) * (n + W);
  const base = el.color || brand.text;
  // highlight: a substring of the text (or [from, to) unit indices) that takes the accent colour
  let hl = Array.isArray(el.highlight) ? el.highlight : [];
  if (typeof el.highlight === 'string' && el.highlight) {
    const flat = all.flat().map((u) => u.s);
    for (let a = 0; a < flat.length && !hl.length; a++) {
      let acc = '';
      for (let b = a; b < flat.length; b++) {
        acc += flat[b];
        if (acc === el.highlight) { hl = [a, b + 1]; break; }
        if (!el.highlight.startsWith(acc)) break;
      }
    }
  }
  const tint = el.tint || brand.accent;
  let i = 0;
  return (
    <div dir="rtl" style={{ fontFamily: brand.font, fontSize: el.size || 120, fontWeight: el.weight || 800, lineHeight: el.lineHeight || 1.12, textAlign: el.align || 'center', whiteSpace: 'nowrap', letterSpacing: el.tracking ?? -1, color: base }}>
      {all.map((line, li) => (
        <div key={li}>
          {line.map((u, k) => {
            const idx = i++;
            const local = land(clamp01((p - idx) / W));
            const settled = clamp01((p - idx - W) / (W * 2.5));
            const final = idx >= hl[0] && idx < hl[1] ? brand.accent : base;
            const color = mix(tint, final, settled);
            return (
              <span key={k} dir={u.ltr ? 'ltr' : undefined} style={{
                display: 'inline-block', whiteSpace: 'pre', opacity: local, color,
                transform: `translateY(${14 * (1 - local)}px)`, filter: local < 1 ? `blur(${7 * (1 - local)}px)` : undefined,
              }}>{u.s}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ---------- Small print (disclaimers) ----------
export function Small({ el, t, brand }) {
  const p = prog(t, el.at, 0.6);
  return (
    <div dir="rtl" style={{ fontFamily: brand.font, fontSize: el.size || 30, lineHeight: 1.4, color: brand.small, textAlign: 'center', whiteSpace: 'pre', opacity: p, filter: `blur(${(1 - p) * 6}px)` }}>{el.text}</div>
  );
}

// ---------- Logo (as one piece, PNG kept at native size or smaller) ----------
export function Logo({ el, t, brand }) {
  const p = prog(t, el.at, 0.8);
  const hold = clamp01((t - el.at) / (el.hold || 2.5));
  const src = el.src || brand.logo;
  if (!src && brand.name) {
    // No logo uploaded yet: a plain placeholder with the brand name, never a redrawn logo.
    return <div style={{ fontFamily: brand.font, fontWeight: 800, fontSize: 64, color: brand.text, border: `3px dashed ${brand.muted}`, borderRadius: 16, padding: '24px 40px', opacity: p }}>{brand.name} logo</div>;
  }
  return (
    <Img src={asset(src || 'logo.png')} style={{ width: el.width || 480, opacity: p, filter: `blur(${(1 - p) * 12}px)`, transform: `scale(${lerp(0.96, 1, p) * lerp(1, 1.06, hold)})` }} />
  );
}

