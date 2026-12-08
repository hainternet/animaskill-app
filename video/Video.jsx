import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, useCurrentFrame, useVideoConfig, delayRender, continueRender, interpolate } from 'remotion';
import '@fontsource/noto-sans-hebrew/400.css';
import '@fontsource/noto-sans-hebrew/500.css';
import '@fontsource/noto-sans-hebrew/700.css';
import '@fontsource/noto-sans-hebrew/800.css';
import '@fontsource/noto-sans-hebrew/900.css';
import { ELEMENTS, Place } from './elements.jsx';
import { prog, exitEase, clamp01, lerp, asset } from './motion.js';

const T_BLUR = 0.45;
const T_RING = 0.8;

function useFonts() {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([400, 500, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px "Noto Sans Hebrew"`, 'אב'))).then(() => continueRender(h));
  }, [h]);
}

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

function Elements({ list, t, brand }) {
  return list.map((el, i) => {
    if (t < el.at - 0.001) return null;
    if (el.out != null && t > el.out + 0.4) return null;
    const C = ELEMENTS[el.type];
    if (!C) return null;
    return <Place key={i} el={el} t={t}><C el={el} t={t} brand={brand} /></Place>;
  });
}

function Scene({ scene, next, t, brand }) {
  const { width: W, height: H } = useVideoConfig();
  const len = scene.end - scene.start;
  // camera: slow push, plus a decaying jolt after each stamp lands
  const push = lerp(1, 1.03, clamp01((t - scene.start) / len));
  let jolt = 0;
  for (const el of scene.elements) {
    if (el.type !== 'stamp') continue;
    const dt = t - (el.at + 0.16);
    if (dt > 0 && dt < 0.6) jolt += 16 * Math.exp(-dt * 11) * Math.sin(dt * 48);
  }
  let style = { transform: `scale(${push}) translateY(${jolt}px)` };

  // incoming
  const tin = scene.transitionIn || 'blur';
  if (tin === 'blur' && t < scene.start + T_BLUR) {
    const p = prog(t, scene.start, T_BLUR);
    style = { ...style, opacity: p, filter: `blur(${(1 - p) * 18}px)`, transform: `scale(${push * lerp(1.06, 1, p)}) translateY(${jolt}px)` };
  }
  // outgoing (blur dissolve into the next scene)
  const nextTin = next?.transitionIn || 'blur';
  if (next && t > scene.end && nextTin === 'blur') {
    const p = prog(t, scene.end, T_BLUR, exitEase);
    style = { ...style, opacity: 1 - p, filter: `blur(${p * 22}px)`, transform: `scale(${push * lerp(1, 1.12, p)})` };
  }
  let content = <AbsoluteFill style={style}><Elements list={scene.elements} t={t} brand={brand} /></AbsoluteFill>;

  if (tin === 'ring' && t < scene.start + T_RING + 0.2) {
    const p = prog(t, scene.start, T_RING);
    const r = lerp(0, Math.hypot(W, H) * 1.2, p);
    const cy = H + 130;
    content = (
      <>
        <AbsoluteFill style={{ clipPath: `circle(${r}px at ${W / 2}px ${cy}px)` }}>
          <Background t={t} brand={brand} />
          {content}
        </AbsoluteFill>
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={brand.ringFrom} /><stop offset="1" stopColor={brand.ringTo} /></linearGradient></defs>
          <circle cx={W / 2} cy={cy} r={Math.max(0, r)} fill="none" stroke="url(#rg)" strokeWidth={lerp(70, 40, p)} opacity={1 - clamp01((p - 0.85) / 0.15)} />
        </svg>
      </>
    );
  }
  return content;
}

export const Video = ({ spec }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const brand = spec.brand;
  const total = durationInFrames / fps;
  const scenes = spec.scenes;
  return (
    <AbsoluteFill style={{ background: brand.bg, overflow: 'hidden' }}>
      <Background t={t} brand={brand} />
      {scenes.map((s, i) => {
        const next = scenes[i + 1];
        const nextT = next?.transitionIn === 'ring' ? T_RING : T_BLUR;
        const visible = t >= s.start && (next ? t < s.end + nextT : true);
        return visible ? <Scene key={s.id || i} scene={s} next={next} t={t} brand={brand} /> : null;
      })}
      <Elements list={spec.overlays || []} t={t} brand={brand} />
      {spec.voice && <Audio src={asset(spec.voice)} volume={spec.voiceVolume ?? 1} />}
      {spec.music && (
        <Audio src={asset(spec.music)} volume={(f) => interpolate(f / fps, [0, 0.4, total - 1.6, total], [0, spec.musicVolume ?? 0.16, spec.musicVolume ?? 0.16, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      )}
    </AbsoluteFill>
  );
};
