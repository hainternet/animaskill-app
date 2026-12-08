// What every pack's documentation starts with: the scene spec format and the core elements.
// Plain JS (no JSX), so the server can import it too.

export const CORE_TYPES = ['text', 'small', 'logo'];

export function specFormatDoc(f, fmt, { transitions, looks }) {
  return `Scene spec format (JSON). The frame is ${f.width}x${f.height} (${fmt}, ${f.label.toLowerCase()}) at 30 fps; x and y are the element's CENTRE in px
(x defaults to the middle). Every time is in seconds from the start of the video. Elements appear at "at" and stay until their
scene ends, or until "out" (a short exit). "moves" are state changes: [{ "at", "dur", "x", "y", "scale", "opacity", "gray" }].
Elements are drawn in list order, so put background elements first.

{
  "scenes": [ { "id": "short-slug", "start": 0, "end": 2.5, "transitionIn": ${transitions.map((t) => `"${t.id}"`).join(' | ')}${looks ? `, "look": ${looks.map((l) => `"${l.id}"`).join(' | ')}` : ''}, "elements": [ ... ] } ],
  "overlays": [ ...elements that carry across scenes (a match cut), with their own moves and out... ]
}
Scenes run back to back: the first starts at 0 and each starts where the previous ended. Cut on the voice's pauses.
Transitions: ${transitions.map((t) => `"${t.id}": ${t.doc}`).join(' ')}
${looks ? `Looks (the scene's background and text colours): ${looks.map((l) => `"${l.id}": ${l.doc}`).join(' ')}\n` : ''}`;
}

export const coreElementDocs = `- text: { "type": "text", "at", "y", "text", "size" (px), "weight" (400-900, default 800), "highlight" (a substring of
  "text" to colour in the accent, optional, one per line at most), "color" (optional, e.g. the muted colour for small
  lead-in lines), "dur" (sweep length, 0.3-0.7) }. Swept in right to left on its spoken word. Use "\\n" for two lines.
- small: { "type": "small", "at", "y", "text", "size" } small print such as a legal disclaimer.
- logo: { "type": "logo", "at", "y", "width", "hold" } the brand logo as one piece.`;
