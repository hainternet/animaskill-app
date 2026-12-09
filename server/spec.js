// Scene specs: what Claude writes in the frames step, what the app shows as the storyboard,
// and what the renderer turns into the MP4. One file, three uses.

import { orens } from '../video/packs/orens/docs.js';
import { pazsport } from '../video/packs/pazsport/docs.js';
import { FORMATS, formatOf } from './formats.js';

// Each brand has a pack: its own elements, transitions, looks and example. Plain-JS descriptions of
// the renderer's packs (video/packs/<id>), so Claude is told exactly what that brand's renderer can draw.
export const PACKS = { orens, pazsport };
export const packOf = (brand) => PACKS[brand?.pack] || PACKS.orens;
export const packList = () => Object.values(PACKS).map((p) => ({ id: p.id, name: p.name }));

export const elementDocs = (fmt, pack = PACKS.orens) => pack.docs(FORMATS[fmt], fmt);
export const exampleSpec = (pack = PACKS.orens) => pack.example;

const num = (v, d) => (Number.isFinite(+v) ? +v : d);

// Make Claude's output safe to render: known element types only, sane numbers, scenes back to back.
// No niqqud on screen (it's only there for the voice): strip it from every string in an element.
const NIKUD = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;
const bare = (v) => (typeof v === 'string' ? v.replace(NIKUD, '') : Array.isArray(v) ? v.map(bare) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'src' ? x : bare(x)])) : v);

export function cleanSpec(raw, pack = PACKS.orens) {
  const TYPES = new Set(pack.types);
  const trans = new Set(pack.transitions.map((t) => t.id));
  const looks = pack.looks ? pack.looks.map((l) => l.id) : null;
  const scenes = (raw.scenes || []).slice(0, 12).map((s, i) => ({
    id: String(s.id || `s${i + 1}`).slice(0, 40),
    start: num(s.start, 0),
    end: num(s.end, 0),
    transitionIn: trans.has(s.transitionIn) ? s.transitionIn : 'blur',
    ...(looks ? { look: looks.includes(s.look) ? s.look : looks[0] } : {}),
    elements: (s.elements || []).filter((e) => TYPES.has(e.type)).slice(0, 14).map(bare),
  }));
  scenes.sort((a, b) => a.start - b.start);
  scenes.forEach((s, i) => {
    s.start = i === 0 ? 0 : scenes[i - 1].end;
    if (s.end <= s.start + 0.5) s.end = s.start + 0.5;
  });
  if (scenes[0]) scenes[0].transitionIn = 'blur';
  const overlays = (raw.overlays || []).filter((e) => TYPES.has(e.type)).slice(0, 6).map(bare);
  return { scenes, overlays };
}

// Wrap scenes with the brand and the approved voiceover into a full renderable spec.
export function fullSpec(brand, scenes, { voice, voiceEnd, format }) {
  const pack = packOf(brand);
  const f = FORMATS[formatOf(format)];
  const last = scenes.scenes[scenes.scenes.length - 1];
  const duration = Math.max(last ? last.end : 0, (voiceEnd || 0) + 2);
  return {
    name: brand.name,
    pack: pack.id,
    fps: 30, width: f.width, height: f.height, format: formatOf(format),
    duration: +duration.toFixed(2),
    voice, music: null, musicVolume: num(brand.music_volume, 0.14), // music is picked per video at the animation step
    brand: { ...brandTokens(brand), name: brand.name, logo: brand.logo_url || null },
    ...scenes,
  };
}

export function brandTokens(brand) {
  const pack = packOf(brand);
  if (pack.id !== 'orens') {
    const { looks, ...rest } = brand.tokens || {};
    return { ...pack.tokens, ...rest, ...(looks ? { looks } : {}) };
  }
  const t = brand.tokens || {};
  return {
    font: t.font || 'Noto Sans Hebrew',
    bg: t.bg || brand.color || '#16193E', bgTop: t.bgTop || t.bg || brand.color || '#1D2160', bgDeep: t.bgDeep || '#11132C',
    bg2: t.bg2 || '#292C57', accent: t.accent || brand.accent || '#F57F20', glow: t.glow || '#FFBC7D',
    text: t.text || '#FFFFFF', muted: t.muted || '#999BAE', small: t.small || '#8A8CA4',
    ringFrom: t.ringFrom || t.accent || '#F99D1B', ringTo: t.ringTo || t.accent || '#F26621',
  };
}

// Mock mode: the Orens example, retimed to the length of the voiceover.
const TIME_KEYS = ['at', 'start', 'end', 'typeAt', 'clickAt', 'out'];
export function retimedExample(voiceEnd, format, pack = PACKS.orens) {
  const base = pack.exampleVoiceEnd || 13.4;
  const tf = (voiceEnd || base) / base;
  const walk = (o) => {
    if (Array.isArray(o)) return o.map(walk);
    if (o && typeof o === 'object') {
      const r = {};
      for (const [k, v] of Object.entries(o)) r[k] = TIME_KEYS.includes(k) && typeof v === 'number' ? +(v * tf).toFixed(2) : walk(v);
      return r;
    }
    return o;
  };
  const timed = walk(pack.example);
  const f = FORMATS[formatOf(format)];
  if (f.width === 1080 && f.height === 1920) return timed;
  // Demo mode only: squeeze the vertical example into the chosen size.
  const sx = f.width / 1080, sy = f.height / 1920, k = Math.min(sx, sy);
  const scaleEl = (e) => {
    const o = { ...e };
    if (o.x != null) o.x = Math.round(o.x * sx); else o.x = Math.round(f.width / 2);
    if (o.y != null) o.y = Math.round(o.y * sy);
    for (const key of ['size', 'width', 'gap', 'fromX', 'fromY']) if (typeof o[key] === 'number') o[key] = Math.round(o[key] * k);
    if (o.moves) o.moves = o.moves.map((m) => ({ ...m, ...(m.y != null ? { y: Math.round(m.y * sy) } : {}), ...(m.x != null ? { x: Math.round(m.x * sx) } : {}) }));
    return o;
  };
  return { scenes: timed.scenes.map((sc) => ({ ...sc, elements: sc.elements.map(scaleEl) })), overlays: timed.overlays.map(scaleEl) };
}

// Stills for the storyboard: one per scene, shortly before it ends.
export const stillTime = (s) => Math.max(s.start, s.end - 0.15);
