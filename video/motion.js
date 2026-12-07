// House motion curves and small helpers. All times are in seconds.
import { Easing, interpolate, interpolateColors, staticFile } from 'remotion';

// "Land": AE influence out 10, in 92. Starts briskly, settles very softly.
export const land = Easing.bezier(0.1, 0, 0.08, 1);
// Exits: short and accelerating away.
export const exitEase = Easing.bezier(0.6, 0, 0.9, 0.4);
// State change: asymmetric ease-in-out that keeps the object's identity.
export const move = Easing.bezier(0.55, 0, 0.15, 1);
// Drop: gravity, slow at first and speeding up.
export const gravity = Easing.bezier(0.7, 0, 0.92, 1);

export const clamp01 = (x) => Math.max(0, Math.min(1, x));

// 0..1 progress of t through [start, start + dur], eased.
export const prog = (t, start, dur, ease = land) => ease(clamp01((t - start) / Math.max(dur, 1e-6)));

export const lerp = (a, b, p) => a + (b - a) * p;
export const mix = (a, b, p) => interpolateColors(clamp01(p), [0, 1], [a, b]);

// Piecewise keyframes: keys = [[time, value], ...], eased between keys.
export function keys(t, ks, ease = land) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1];
      const [t1, v1] = ks[i];
      const e = ks[i][2] || ease;
      return interpolate(t, [t0, t1], [v0, v1], { easing: e, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    }
  }
  return ks[ks.length - 1][1];
}

// A short exit (opacity down, slight lift, blur), used when an element leaves inside a scene.
export function exitStyle(t, out) {
  if (out == null || t < out) return null;
  const p = prog(t, out, 0.35, exitEase);
  return { opacity: 1 - p, transform: `translateY(${-24 * p}px)`, filter: `blur(${10 * p}px)` };
}

// Assets can be full URLs (the app, a render service) or names in the renderer's public folder.
export const asset = (src) => (/^(https?:|data:|blob:|\/)/.test(src) ? src : staticFile(src));
