// Orens College: what Claude may use, and the defaults. Plain JS so the server can import it.
import EXAMPLE from './example.json';
import { CORE_TYPES, coreElementDocs, specFormatDoc } from '../shared-docs.js';

export const orens = {
  id: 'orens',
  name: 'Orens College',
  types: [...CORE_TYPES, 'ring', 'stamp', 'icon', 'chip', 'scaffold', 'form'],
  transitions: [
    { id: 'blur', doc: 'a soft blur dissolve (the default).' },
    { id: 'ring', doc: 'reveals the scene inside the growing brand ring (use once at most).' },
  ],
  looks: null,
  tokens: { font: 'Noto Sans Hebrew', bg: '#16193E', bgTop: '#1D2160', bgDeep: '#11132C', bg2: '#292C57', accent: '#F57F20', glow: '#FFBC7D', text: '#FFFFFF', muted: '#999BAE', small: '#8A8CA4', ringFrom: '#F99D1B', ringTo: '#F26621' },
  example: { scenes: EXAMPLE.scenes, overlays: EXAMPLE.overlays },
  exampleVoiceEnd: 13.4,
  docs(f, fmt) {
    return `${specFormatDoc(f, fmt, this)}
Element types (only these exist):
${coreElementDocs} Logo width at most 480.
- ring: { "type": "ring", "at", "y", "size", "text" } the brand ring framing a key number.
- stamp: { "type": "stamp", "at", "y", "size", "text", "count": { "from", "to", "suffix", "dur" } (optional count-up),
  "minWidth": "2.75em" (with count, keeps the width steady) } a sticker that slams down. For one big number or word.
- icon: { "type": "icon", "at", "y", "size", "icon": "clipboard" | "check" } an accent disc with a white line icon.
- chip: { "type": "chip", "at", "y", "text", "width" } a white label with an accent check, for listed items.
- scaffold: { "type": "scaffold", "at", "y", "width", "gap", "levels": [ { "label", "at" } ] } levels dropping in,
  bottom first (years, steps, building something up).
- form: { "type": "form", "at", "y", "width", "cta", "clickAt", "fields": [ { "label", "value", "typeAt" } ] } a lead form
  that types itself in and gets its button clicked.

Layout rules for this size: ${f.safe}.
One focal element per scene. Every line must be readable and still for about 1 s before its scene ends.
End on the logo alone, centred slightly above the middle, held for about 2.4 s after the voice ends.`;
  },
};
