// The one composition every brand uses. Everything brand-specific (background, transitions, elements,
// fonts, looks) comes from the brand's pack, chosen by spec.pack.
import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, useCurrentFrame, useVideoConfig, delayRender, continueRender, interpolate } from 'remotion';
import { Place, Sweep, Small, Logo } from './core.jsx';
import { PACKS, packOf } from './packs/index.js';
import { prog, exitEase, clamp01, lerp, asset } from './motion.js';

const T_BLUR = 0.45;
const CORE = { text: Sweep, small: Small, logo: Logo };

function useFonts(fonts) {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const loads = fonts.flatMap((f) => f.weights.map((w) => document.fonts.load(`${f.italic ? 'italic ' : ''}${w} 40px "${f.family}"`, f.sample || 'אבAB')));
    Promise.all(loads).catch(() => {}).then(() => continueRender(h));
  }, [h]);
}

// The brand as a scene sees it: the pack's look (light or dark colours) on top of the brand tokens.
const lookBrand = (pack, brand, look) => {
  const id = look || pack.looks?.[0]?.id;
  const l = pack.looks?.find((x) => x.id === id);
  return l ? { ...brand, ...l.tokens, ...(brand.looks?.[id] || {}), look: id } : brand;
};

// Two passes: first every element's backdrop (an element can have an Under part, like the disc behind a
// product, which must sit behind all the scene's elements), then the elements themselves in list order.
function Elements({ list, t, brand, pack }) {
  const live = (el) => t >= el.at - 0.12 && !(el.out != null && t > el.out + 0.4);
  const comp = (el) => pack.elements[el.type] || CORE[el.type];
  const under = list.map((el, i) => {
    const U = comp(el)?.Under;
    return U && live(el) ? <Place key={`u${i}`} el={el} t={t}><U el={el} t={t} brand={brand} /></Place> : null;
  });
  const main = list.map((el, i) => {
    if (t < el.at - 0.001 || !live(el)) return null;
    const C = comp(el);
    return C ? <Place key={i} el={el} t={t}><C el={el} t={t} brand={brand} /></Place> : null;
  });
  return [...under, ...main];
}

const inDur = (pack, scene) => (pack.transitionsIn[scene?.transitionIn]?.dur ?? T_BLUR);

function Scene({ scene, next, t, brand, pack }) {
  const len = scene.end - scene.start;
  // camera: slow push, plus a decaying jolt after each stamp lands
  const push = lerp(1, 1.03, clamp01((t - scene.start) / len));
  let jolt = 0;
  for (const el of scene.elements) {
    if (!pack.jolt.includes(el.type)) continue;
    const dt = t - (el.at + 0.16);
    if (dt > 0 && dt < 0.6) jolt += 16 * Math.exp(-dt * 11) * Math.sin(dt * 48);
  }
  let style = { transform: `scale(${push}) translateY(${jolt}px)` };

  const tin = scene.transitionIn || 'blur';
  if (tin === 'blur' && t < scene.start + T_BLUR) {
    const p = prog(t, scene.start, T_BLUR);
    style = { ...style, opacity: p, filter: `blur(${(1 - p) * 18}px)`, transform: `scale(${push * lerp(1.06, 1, p)}) translateY(${jolt}px)` };
  }
  // outgoing: a blur dissolve into the next scene; other transitions cover this scene instead
  if (next && t > scene.end && (next.transitionIn || 'blur') === 'blur') {
    const p = prog(t, scene.end, T_BLUR, exitEase);
    style = { ...style, opacity: 1 - p, filter: `blur(${p * 22}px)`, transform: `scale(${push * lerp(1, 1.12, p)})` };
  }
  const content = <AbsoluteFill style={style}><Elements list={scene.elements} t={t} brand={brand} pack={pack} /></AbsoluteFill>;
  const tr = pack.transitionsIn[tin];
  if (tr && t < scene.start + tr.dur + 0.2) {
    return <tr.In t={t} scene={scene} brand={brand} Background={pack.Background}>{content}</tr.In>;
  }
  return content;
}

export const Video = ({ spec }) => {
  const pack = packOf(spec.pack);
  useFonts(pack.fonts);
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const total = durationInFrames / fps;
  const scenes = spec.scenes;
  // The background follows the scene on screen; a wipe-style transition brings its own background with it,
  // so the frame keeps the previous scene's background until the wipe is done.
  const current = [...scenes].reverse().find((s) => t >= s.start + (pack.transitionsIn[s.transitionIn]?.dur || 0)) || scenes[0];
  const cb = lookBrand(pack, spec.brand, current?.look);
  return (
    <AbsoluteFill style={{ background: cb.bg, overflow: 'hidden' }}>
      <pack.Background t={t} brand={cb} />
      {scenes.map((s, i) => {
        const next = scenes[i + 1];
        const visible = t >= s.start && (next ? t < s.end + inDur(pack, next) + 0.05 : true);
        return visible ? <Scene key={s.id || i} scene={s} next={next} t={t} brand={lookBrand(pack, spec.brand, s.look)} pack={pack} /> : null;
      })}
      <Elements list={spec.overlays || []} t={t} brand={cb} pack={pack} />
      {spec.voice && <Audio src={asset(spec.voice)} volume={spec.voiceVolume ?? 1} />}
      {spec.music && (
        <Audio src={asset(spec.music)} volume={(f) => interpolate(f / fps, [0, 0.4, total - 1.6, total], [0, spec.musicVolume ?? 0.16, spec.musicVolume ?? 0.16, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      )}
    </AbsoluteFill>
  );
};

export { PACKS };
