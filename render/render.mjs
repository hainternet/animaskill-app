// Renders a scene spec to MP4, plus one still per scene (the storyboard frames).
//   node render.mjs specs/orens-site-manager.json out/
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const specPath = process.argv[2] || 'video/specs/orens-site-manager.json';
const outDir = process.argv[3] || 'render/out';
const only = process.argv[4]; // "stills" to skip the video
mkdirSync(outDir, { recursive: true });
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const browserExecutable = process.env.BROWSER || undefined;

const here = path.dirname(new URL(import.meta.url).pathname);
const serveUrl = await bundle({ entryPoint: path.join(here, '../video/index.jsx'), publicDir: path.join(here, 'public') });
const inputProps = { spec };
const composition = await selectComposition({ serveUrl, id: 'Video', inputProps, browserExecutable });

for (const [i, s] of spec.scenes.entries()) {
  const frame = Math.round((s.end - 0.15) * spec.fps) - 1;
  await renderStill({ composition, serveUrl, inputProps, frame, output: `${outDir}/frame-${i + 1}.png`, browserExecutable });
}
console.log('stills done');
if (only !== 'stills') {
  const t0 = Date.now();
  await renderMedia({ composition, serveUrl, codec: 'h264', inputProps, outputLocation: `${outDir}/video.mp4`, browserExecutable, crf: 18, concurrency: Number(process.env.CONCURRENCY) || undefined,
    onProgress: ({ progress }) => process.stdout.write(`\r${Math.round(progress * 100)}%`) });
  console.log(`\nrendered in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
