// Scene specs: what Claude writes in the frames step, what the app shows as the storyboard,
// and what the renderer turns into the MP4. One file, three uses.

import EXAMPLE from '../video/specs/orens-site-manager.json';
import { FORMATS, formatOf } from './formats.js';

export const elementDocs = (fmt) => `Scene spec format (JSON). The frame is ${FORMATS[fmt].width}x${FORMATS[fmt].height} (${fmt}, ${FORMATS[fmt].label.toLowerCase()}) at 30 fps; x and y are the element's CENTRE in px
(x defaults to the middle). Every time is in seconds from the start of the video. Elements appear at "at" and stay until their
scene ends, or until "out" (a short exit). "moves" are state changes: [{ "at", "dur", "x", "y", "scale", "opacity", "gray" }].

{
  "scenes": [ { "id": "short-slug", "start": 0, "end": 2.5, "transitionIn": "blur" | "ring", "elements": [ ... ] } ],
  "overlays": [ ...elements that carry across scenes (a match cut), with their own moves and out... ]
}
Scenes run back to back: the first starts at 0 and each starts where the previous ended. Cut on the voice's pauses.
The default transition is a soft blur dissolve; "ring" reveals the scene inside the growing brand ring (use once at most).

Element types (only these exist):
- text: { "type": "text", "at", "y", "text", "size" (px), "weight" (400-900, default 800), "highlight" (a substring of
  "text" to colour in the accent, optional, one per line at most), "color" (optional, e.g. the muted colour for small
  lead-in lines), "dur" (sweep length, 0.3-0.7) }. Swept in right to left on its spoken word. Use "\\n" for two lines.
- ring: { "type": "ring", "at", "y", "size", "text" } the brand ring framing a key number.
- stamp: { "type": "stamp", "at", "y", "size", "text", "count": { "from", "to", "suffix", "dur" } (optional count-up),
  "minWidth": "2.75em" (with count, keeps the width steady) } a sticker that slams down. For one big number or word.
- icon: { "type": "icon", "at", "y", "size", "icon": "clipboard" | "check" } an accent disc with a white line icon.
- chip: { "type": "chip", "at", "y", "text", "width" } a white label with an accent check, for listed items.
- scaffold: { "type": "scaffold", "at", "y", "width", "gap", "levels": [ { "label", "at" } ] } levels dropping in,
  bottom first (years, steps, building something up).
- small: { "type": "small", "at", "y", "text", "size" } small print such as a legal disclaimer.
- form: { "type": "form", "at", "y", "width", "cta", "clickAt", "fields": [ { "label", "value", "typeAt" } ] } a lead form
  that types itself in and gets its button clicked.
- logo: { "type": "logo", "at", "y", "width" (at most 480), "hold" } the brand logo as one piece.

Layout rules for this size: ${FORMATS[fmt].safe}.
One focal element per scene. Every line must be readable and still for about 1 s before its scene ends.
End on the logo alone, centred slightly above the middle, held for about 2.4 s after the voice ends.`;

export const EXAMPLE_SPEC = { scenes: EXAMPLE.scenes, overlays: EXAMPLE.overlays };

const TYPES = new Set(['text', 'ring', 'stamp', 'icon', 'chip', 'scaffold', 'small', 'form', 'logo']);
const num = (v, d) => (Number.isFinite(+v) ? +v : d);

// Make Claude's output safe to render: known element types only, sane numbers, scenes back to back.
export function cleanSpec(raw) {
  const scenes = (raw.scenes || []).slice(0, 12).map((s, i) => ({
    id: String(s.id || `s${i + 1}`).slice(0, 40),
    start: num(s.start, 0),
    end: num(s.end, 0),
    transitionIn: s.transitionIn === 'ring' ? 'ring' : 'blur',
    elements: (s.elements || []).filter((e) => TYPES.has(e.type)).slice(0, 14),
  }));
  scenes.sort((a, b) => a.start - b.start);
  scenes.forEach((s, i) => {
    s.start = i === 0 ? 0 : scenes[i - 1].end;
    if (s.end <= s.start + 0.5) s.end = s.start + 0.5;
  });
  if (scenes[0]) scenes[0].transitionIn = 'blur';
  const overlays = (raw.overlays || []).filter((e) => TYPES.has(e.type)).slice(0, 6);
  return { scenes, overlays };
}

// Wrap scenes with the brand and the approved voiceover into a full renderable spec.
export function fullSpec(brand, scenes, { voice, voiceEnd, format }) {
  const f = FORMATS[formatOf(format)];
  const last = scenes.scenes[scenes.scenes.length - 1];
  const duration = Math.max(last ? last.end : 0, (voiceEnd || 0) + 2);
  return {
    name: brand.name,
    fps: 30, width: f.width, height: f.height, format: formatOf(format),
    duration: +duration.toFixed(2),
    voice, music: null, musicVolume: num(brand.music_volume, 0.14), // music is picked per video at the animation step
    brand: { ...brandTokens(brand), name: brand.name, logo: brand.logo_url || null },
    ...scenes,
  };
}

export function brandTokens(brand) {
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
export function retimedExample(voiceEnd, format) {
  const tf = (voiceEnd || 13.4) / 13.4;
  const walk = (o) => {
    if (Array.isArray(o)) return o.map(walk);
    if (o && typeof o === 'object') {
      const r = {};
      for (const [k, v] of Object.entries(o)) r[k] = TIME_KEYS.includes(k) && typeof v === 'number' ? +(v * tf).toFixed(2) : walk(v);
      return r;
    }
    return o;
  };
  const timed = walk(EXAMPLE_SPEC);
  const f = FORMATS[formatOf(format)];
  if (f.width === 1080 && f.height === 1920) return timed;
  // Demo mode only: squeeze the vertical example into the chosen size.
  const sx = f.width / 1080, sy = f.height / 1920, k = Math.min(sx, sy);
  const scaleEl = (e) => {
    const o = { ...e };
    if (o.x != null) o.x = Math.round(o.x * sx); else o.x = Math.round(f.width / 2);
    if (o.y != null) o.y = Math.round(o.y * sy);
    for (const key of ['size', 'width', 'gap']) if (typeof o[key] === 'number') o[key] = Math.round(o[key] * k);
    if (o.moves) o.moves = o.moves.map((m) => ({ ...m, ...(m.y != null ? { y: Math.round(m.y * sy) } : {}), ...(m.x != null ? { x: Math.round(m.x * sx) } : {}) }));
    return o;
  };
  return { scenes: timed.scenes.map((sc) => ({ ...sc, elements: sc.elements.map(scaleEl) })), overlays: timed.overlays.map(scaleEl) };
}

// Stills for the storyboard: one per scene, shortly before it ends.
export const stillTime = (s) => Math.max(s.start, s.end - 0.15);
