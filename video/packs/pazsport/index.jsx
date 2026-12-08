// Paz Sport pack for the renderer: arena (dark, red glow) and store (white) looks, the slanted band wipe, its elements.
import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import '@fontsource/assistant/500.css';
import '@fontsource/assistant/600.css';
import '@fontsource/assistant/700.css';
import '@fontsource/assistant/800.css';
import '@fontsource/barlow-condensed/800-italic.css';
import { prog, move, lerp } from '../../motion.js';
import { Streaks, Band, Product, Card, Site, Badge, Price, Trust, Cursor, PazLogo } from './elements.jsx';
import { pazsport } from './docs.js';

function Background({ t, brand }) {
  const { width: W, height: H } = useVideoConfig();
  const a = Math.sin(t * 0.3), b = Math.cos(t * 0.22);
  const k = Math.max(W / 1080, H / 1920);
  if (brand.look === 'arena') {
    return (
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, #050505 0%, #0E0E0E 45%, #1A0B07 100%)' }}>
        <div style={{ position: 'absolute', width: 1500 * k, height: 1100 * k, borderRadius: '50%', left: W / 2 - 750 * k + a * 80, top: H - 520 * k + b * 40, background: `radial-gradient(closest-side, ${brand.accent}88 0%, ${brand.accentDeep}33 45%, ${brand.accent}00 100%)` }} />
        <div style={{ position: 'absolute', width: 900 * k, height: 900 * k, borderRadius: '50%', left: -300 * k - b * 60, top: -260 * k, background: 'radial-gradient(closest-side, #2A2A2A88, #2A2A2A00)' }} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #F9F9F9 60%, #F4F1F0 100%)' }}>
      <div style={{ position: 'absolute', width: 1100 * k, height: 1100 * k, borderRadius: '50%', left: -380 * k + a * 70, top: -200 * k + b * 60, background: 'radial-gradient(closest-side, #EFEFEFcc, #EFEFEF00)' }} />
      <div style={{ position: 'absolute', width: 1200 * k, height: 1000 * k, borderRadius: '50%', left: W - 700 * k - b * 60, top: H - 600 * k, background: `radial-gradient(closest-side, ${brand.accent}14, ${brand.accent}00)` }} />
    </AbsoluteFill>
  );
}

// A slanted black band (with a red leading edge) sweeps up across the frame; the new scene is behind it.
const ANGLE = Math.tan((12 * Math.PI) / 180);
function BandIn({ t, scene, brand, Background: Bg, children }) {
  const { width: W, height: H } = useVideoConfig();
  const p = prog(t, scene.start, 0.55, move);
  const bandH = H * 0.28;
  const rise = W * ANGLE; // the band's edges rise this much across the frame
  // c is the band's centre line height at x = 0; it travels from below the frame to above it
  const c = lerp(H + rise + bandH, -bandH, p);
  const yAt = (x, off) => c - x * ANGLE + off;
  const poly = (o1, o2) => `${0},${yAt(0, o1)} ${W},${yAt(W, o1)} ${W},${yAt(W, o2)} ${0},${yAt(0, o2)}`;
  const big = H * 3;
  return (
    <>
      <AbsoluteFill style={{ clipPath: `polygon(0px ${yAt(0, 0)}px, ${W}px ${yAt(W, 0)}px, ${W}px ${big}px, 0px ${big}px)` }}>
        <Bg t={t} brand={brand} />
        {children}
      </AbsoluteFill>
      {p < 1 && (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <polygon points={poly(-bandH / 2, bandH / 2)} fill={brand.black || '#000'} />
          <polygon points={poly(-bandH / 2 - 16, -bandH / 2)} fill={brand.accent} />
        </svg>
      )}
    </>
  );
}

export default {
  ...pazsport,
  fonts: [
    { family: 'Assistant', weights: [500, 600, 700, 800] },
    { family: 'Barlow Condensed', weights: [800], italic: true, sample: 'SALE' },
  ],
  Background,
  transitionsIn: { band: { dur: 0.55, In: BandIn } },
  jolt: ['badge'],
  elements: { streaks: Streaks, band: Band, product: Product, card: Card, site: Site, badge: Badge, price: Price, trust: Trust, cursor: Cursor, logo: PazLogo },
};
