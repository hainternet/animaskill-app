// Paz Sport: what Claude may use, and the defaults. Plain JS so the server can import it.
import EXAMPLE from './example.json';
import { CORE_TYPES, coreElementDocs, specFormatDoc } from '../shared-docs.js';

export const pazsport = {
  id: 'pazsport',
  name: 'Paz Sport',
  types: [...CORE_TYPES, 'streaks', 'band', 'product', 'card', 'site', 'badge', 'price', 'trust', 'cursor'],
  transitions: [
    { id: 'blur', doc: 'a soft blur dissolve (the default, between scenes of the same look).' },
    { id: 'band', doc: 'a slanted black band sweeps up across the frame and leaves the new scene behind it. Use it whenever the look changes, and for energy on a beat.' },
  ],
  looks: [
    { id: 'arena', doc: 'near-black with a red glow, white type (deals, launches, energy). Add streaks.', tokens: { bg: '#0E0E0E', panel: '#1A1A1A', text: '#FFFFFF', muted: '#9A9A9A', small: '#9A9A9A' } },
    { id: 'store', doc: 'white and light grey, black type (the shop, service, product grids).', tokens: { bg: '#FFFFFF', panel: '#F2F2F2', text: '#000000', muted: '#3E3E3E', small: '#9A9A9A' } },
  ],
  tokens: { font: 'Assistant', latinFont: 'Barlow Condensed', accent: '#D93A1E', accentDeep: '#B82E16', black: '#000000', grey: '#3E3E3E', light: '#F2F2F2', cursor: null },
  example: { scenes: EXAMPLE.scenes, overlays: EXAMPLE.overlays },
  exampleVoiceEnd: EXAMPLE.voiceEnd,
  docs(f, fmt) {
    return `${specFormatDoc(f, fmt, this)}
Element types (only these exist):
${coreElementDocs} The logo file is small: width 120-200, never larger. Add "url": "pazsport.co.il" under it on the end frame.
  On arena scenes it sits on a white card by itself.
- streaks: { "type": "streaks", "at", "y", "count" (2-4), "angle" (default -20) } diagonal red neon light lines shooting
  across behind the subject. Background only: list them first in the scene, never across text.
- band: { "type": "band", "at", "y", "text", "size" (default 64), "red" (true for a red band) } a label in the slanted black
  band of the logo (about 12 degrees rising to the right), white type. Model names ("SAMBA OG"), "SALE", short titles.
  A label, not a strip behind running text.
- product: { "type": "product", "at", "y", "src", "width" (default 760), "from": "right" | "left" | "below", "disc" (a light
  grey disc behind, for store scenes), "glow" (a red glow behind, for arena scenes), "tilt" (resting angle, default -6),
  "flip" (mirror it so the toe points the other way) } the product hero: flies in on a diagonal, lands, then floats.
  "src" must be one of the product images listed in the brief. Never invent one. White photo backgrounds are removed
  automatically; "keepBackground": true shows the photo as it is (only if the customer asks for the original photo).
- card: { "type": "card", "at", "y", "src", "name", "price", "oldPrice", "width" (default 420), "cta" (default "הוסף לעגלה") }
  the shop's product card, drops in. Build grids from several cards (stagger "at" by about 0.15 s).
- site: { "type": "site", "at", "y", "width" (default 640), "url" (default "pazsport.co.il"), "src", "name" } a browser
  window with one product card in it: "our site".
- badge: { "type": "badge", "at", "y", "text", "size" (default 80), "arrow" (adds ←), "tag" (a slanted SALE tag instead of a
  pill), "angle" } a red deal badge that stamps in. "לכל המבצעים ←", "30%-", "SALE".
- price: { "type": "price", "at", "y", "price", "oldPrice", "size" (default 170) } the new price in red, the old one struck
  through in grey. Only prices from the brief.
- trust: { "type": "trust", "at", "y", "width", "items": [ { "label", "icon": "truck" | "support" | "star" | "lock", "at" } ] }
  the store's promises, each switching on with a small red icon on its spoken word.
- cursor: { "type": "cursor", "at", "x", "y", "fromX", "fromY", "clickAt" } the house mouse cursor gliding in and clicking
  (for example on a card's button). x, y is the tip of the pointer.

Layout rules for this size: ${f.safe}.
One focal element per scene; the product is the star. Red covers under about 15% of a frame. Every line must be readable
and still for about 1 s before its scene ends. End on the logo (on a store scene) with the url, held about 2 s after the
voice ends.`;
  },
};
