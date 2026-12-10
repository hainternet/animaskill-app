// Product photos on white: remove the white background in the browser, at render time, so the product sits on
// any background. A flood fill from the photo's edges clears near-white pixels connected to the border; white
// parts inside the product (a white sole, laces) are kept because the darker outline separates them. Photos that
// already have transparency are left alone. If anything fails (e.g. the image can't be read), the original is used.
import { useEffect, useState } from 'react';
import { delayRender, continueRender } from 'remotion';

const cache = new Map(); // src -> processed URL (or src itself)
const pending = new Map(); // src -> Promise

function process(src) {
  if (pending.has(src)) return pending.get(src);
  const job = (async () => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const im = ctx.getImageData(0, 0, w, h);
    const d = im.data;
    // Already cut out? (a good share of the border is transparent)
    let clear = 0, border = 0;
    for (let x = 0; x < w; x += 4) { border += 2; if (d[(x) * 4 + 3] < 30) clear++; if (d[((h - 1) * w + x) * 4 + 3] < 30) clear++; }
    if (clear / border > 0.3) return src;
    // Near-white, and (while spreading) almost the same brightness as the pixel it spreads from: a smooth white
    // background passes, the faint edge of a white toe cap or sole stops it. Tuned on Paz Sport's product photos.
    const near = (p) => {
      const r = d[p], g = d[p + 1], b = d[p + 2];
      return r > 244 && g > 244 && b > 244 && Math.max(r, g, b) - Math.min(r, g, b) < 16;
    };
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const seen = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    const push = (j, from) => {
      if (!seen[j] && near(j * 4) && (from < 0 || Math.abs(L[j] - L[from]) <= 1.2)) { seen[j] = 1; queue[tail++] = j; }
    };
    for (let x = 0; x < w; x++) { push(x, -1); push((h - 1) * w + x, -1); }
    for (let y = 0; y < h; y++) { push(y * w, -1); push(y * w + w - 1, -1); }
    while (head < tail) {
      const i = queue[head++];
      const x = i % w;
      if (x > 0) push(i - 1, i);
      if (x < w - 1) push(i + 1, i);
      if (i >= w) push(i - w, i);
      if (i < w * (h - 1)) push(i + w, i);
    }
    if (tail < w * h * 0.05) return src; // hardly any white background: leave it
    for (let i = 0; i < w * h; i++) if (seen[i]) d[i * 4 + 3] = 0;
    // Soften the edge: light pixels touching the cleared area fade with their whiteness.
    for (let i = 0; i < w * h; i++) {
      if (seen[i]) continue;
      const x = i % w;
      const edge = (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (i >= w && seen[i - w]) || (i < w * (h - 1) && seen[i + w]);
      if (!edge) continue;
      const p = i * 4;
      const white = Math.min(d[p], d[p + 1], d[p + 2]);
      if (white > 200) d[p + 3] = Math.round(255 * (1 - (white - 200) / 55) * 0.9 + 25);
    }
    ctx.putImageData(im, 0, 0);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    return URL.createObjectURL(blob);
  })().catch(() => src).then((url) => { cache.set(src, url); return url; });
  pending.set(src, job);
  return job;
}

// The URL to show for a product photo: the cut-out version once it's ready (the render waits for it).
export function useCutout(src, enabled = true) {
  const [url, setUrl] = useState(() => (!enabled ? src : cache.get(src) || null));
  useEffect(() => {
    if (!enabled || !src) { setUrl(src); return undefined; }
    if (cache.has(src)) { setUrl(cache.get(src)); return undefined; }
    const handle = delayRender(`cutout ${src}`);
    let live = true;
    process(src).then((u) => { if (live) setUrl(u); continueRender(handle); });
    return () => { live = false; };
  }, [src, enabled]);
  return url;
}
