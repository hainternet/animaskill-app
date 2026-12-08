// Orens College pack for the renderer: navy drifting background, the ring transition, its elements.
import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import '@fontsource/noto-sans-hebrew/400.css';
import '@fontsource/noto-sans-hebrew/500.css';
import '@fontsource/noto-sans-hebrew/700.css';
import '@fontsource/noto-sans-hebrew/800.css';
import '@fontsource/noto-sans-hebrew/900.css';
import { prog, clamp01, lerp } from '../../motion.js';
import { Ring, Stamp, Icon, Chip, Scaffold, FormCard } from './elements.jsx';
import { orens } from './docs.js';

function Background({ t, brand }) {
  const { width: W, height: H } = useVideoConfig();
  const a = Math.sin(t * 0.35), b = Math.cos(t * 0.27);
  const kx = W / 1080, ky = H / 1920, k = Math.max(kx, ky);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${brand.bgTop} 0%, ${brand.bg} 55%, ${brand.bgDeep} 100%)` }}>
      <div style={{ position: 'absolute', width: 1100 * k, height: 1100 * k, borderRadius: '50%', left: (-320 + a * 90) * kx, top: (120 + b * 120) * ky, background: `radial-gradient(circle, ${brand.bg2}cc 0%, ${brand.bg2}00 70%)` }} />
      <div style={{ position: 'absolute', width: 1300 * k, height: 1300 * k, borderRadius: '50%', left: (300 - b * 110) * kx, top: (900 + a * 100) * ky, background: `radial-gradient(circle, ${brand.glow}26 0%, ${brand.glow}00 68%)` }} />
    </AbsoluteFill>
  );
}

// The scene appears inside the brand ring growing up from below the frame.
function RingIn({ t, scene, brand, children }) {
  const { width: W, height: H } = useVideoConfig();
  const p = prog(t, scene.start, 0.8);
  const r = lerp(0, Math.hypot(W, H) * 1.2, p);
  const cy = H + 130;
  return (
    <>
      <AbsoluteFill style={{ clipPath: `circle(${r}px at ${W / 2}px ${cy}px)` }}>
        <Background t={t} brand={brand} />
        {children}
      </AbsoluteFill>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={brand.ringFrom} /><stop offset="1" stopColor={brand.ringTo} /></linearGradient></defs>
        <circle cx={W / 2} cy={cy} r={Math.max(0, r)} fill="none" stroke="url(#rg)" strokeWidth={lerp(70, 40, p)} opacity={1 - clamp01((p - 0.85) / 0.15)} />
      </svg>
    </>
  );
}

export default {
  ...orens,
  fonts: [{ family: 'Noto Sans Hebrew', weights: [400, 500, 700, 800, 900] }],
  Background,
  transitionsIn: { ring: { dur: 0.8, In: RingIn } },
  jolt: ['stamp'],
  elements: { ring: Ring, stamp: Stamp, icon: Icon, chip: Chip, scaffold: Scaffold, form: FormCard },
};
