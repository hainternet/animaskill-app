// Local renderer for development: turns a scene spec into an MP4 on this computer, the same way
// Remotion on AWS Lambda does in production. `npm run dev` starts it next to the app (port 8790).
//
//   POST /render        { spec, base }  -> { id }
//   GET  /render/:id    -> { status: 'rendering' | 'done' | 'failed', progress, url, error }
//   GET  /files/:id.mp4 (?download=1 to save it as a file)

import http from 'node:http';
import { createReadStream, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const PORT = Number(process.env.RENDER_PORT) || 8790;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const outDir = path.join(root, 'render', 'out', 'local');
mkdirSync(outDir, { recursive: true });
const browserExecutable = process.env.BROWSER || undefined;

let serveUrl = null;
const jobs = new Map();
let queue = Promise.resolve();

async function getBundle() {
  if (!serveUrl) {
    console.log('[render] preparing the renderer (first time only)…');
    serveUrl = await bundle({ entryPoint: path.join(root, 'video', 'index.jsx'), publicDir: path.join(root, 'render', 'public') });
  }
  return serveUrl;
}

// Relative asset paths (/api/files/...) belong to the app, so make them full URLs.
// The app makes every file a full URL before sending the spec; this catches anything still relative.
const FILE_KEYS = new Set(['src', 'voice', 'music', 'logo', 'cursor']);
function absolutise(spec, base) {
  const fix = (u) => (typeof u !== 'string' || /^(https?:|data:|blob:)/.test(u) ? u : new URL(u.startsWith('/') ? u : `/${u}`, base).href);
  const walk = (v) => Array.isArray(v) ? v.map(walk)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FILE_KEYS.has(k) ? fix(x) : walk(x)]))
    : v;
  return walk(spec);
}

async function run(id, spec) {
  const job = jobs.get(id);
  try {
    const url = await getBundle();
    const inputProps = { spec };
    const composition = await selectComposition({ serveUrl: url, id: 'Video', inputProps, browserExecutable });
    const t0 = Date.now();
    await renderMedia({
      composition, serveUrl: url, codec: 'h264', crf: 18, inputProps, browserExecutable,
      outputLocation: path.join(outDir, `${id}.mp4`),
      onProgress: ({ progress }) => { job.progress = progress; },
    });
    job.status = 'done';
    job.progress = 1;
    console.log(`[render] ${id} done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } catch (e) {
    job.status = 'failed';
    job.error = e.message;
    console.error(`[render] ${id} failed:`, e.message);
  }
}

const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(body));
};

http.createServer(async (req, res) => {
  try { await handle(req, res); }
  catch (e) {
    console.error('[render] request failed:', e.message);
    if (!res.headersSent) { res.writeHead(500, { 'content-type': 'text/plain' }); }
    res.end('Something went wrong.');
  }
}).listen(PORT, () => console.log(`[render] local renderer ready on http://localhost:${PORT}`));

// Never let one bad request take the renderer down.
process.on('uncaughtException', (e) => console.error('[render] error:', e.message));
process.on('unhandledRejection', (e) => console.error('[render] error:', e?.message || e));

async function handle(req, res) {
  const u = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'POST' && u.pathname === '/render') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body;
    try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'Bad JSON' }); }
    const id = randomUUID();
    jobs.set(id, { status: 'rendering', progress: 0 });
    const spec = absolutise(body.spec, body.base || 'http://localhost:8788');
    queue = queue.then(() => run(id, spec)); // one render at a time
    return send(res, 200, { id });
  }
  const m = u.pathname.match(/^\/render\/([\w-]+)$/);
  if (req.method === 'GET' && m) {
    const job = jobs.get(m[1]);
    if (!job) return send(res, 404, { error: 'Unknown render' });
    return send(res, 200, { ...job, url: job.status === 'done' ? `http://localhost:${PORT}/files/${m[1]}.mp4` : null });
  }
  const f = u.pathname.match(/^\/files\/([\w-]+)\.mp4$/);
  if (req.method === 'GET' && f) {
    const file = path.join(outDir, `${f[1]}.mp4`);
    let size;
    try { size = statSync(file).size; } catch { res.writeHead(404); return res.end(); }
    const headers = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'access-control-allow-origin': '*' };
    if (u.searchParams.get('download')) {
      // Headers only take plain ASCII, so Hebrew names go in the encoded filename* form, with an ASCII fallback.
      const name = `${u.searchParams.get('name') || 'video'}.mp4`;
      const ascii = name.replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '').trim() || 'video.mp4';
      headers['content-disposition'] = `attachment; filename="${ascii === '.mp4' ? 'video.mp4' : ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
    }
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (range) {
      const start = range[1] ? +range[1] : 0;
      const end = range[2] ? Math.min(+range[2], size - 1) : size - 1;
      res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
      return createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, 'content-length': size });
    return createReadStream(file).pipe(res);
  }
  send(res, 404, { error: 'Not found' });
}
