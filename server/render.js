// Rendering the final MP4 with Remotion on AWS Lambda.
// Needs: REMOTION_AWS_ACCESS_KEY_ID, REMOTION_AWS_SECRET_ACCESS_KEY, REMOTION_REGION,
//        REMOTION_FUNCTION_NAME, REMOTION_SERVE_URL (see render/LAMBDA.md).
// Without them (local development) a render is simulated, so the flow can still be tested.

const hasLambda = (env) =>
  !!(env.REMOTION_AWS_ACCESS_KEY_ID && env.REMOTION_AWS_SECRET_ACCESS_KEY && env.REMOTION_FUNCTION_NAME && env.REMOTION_SERVE_URL);

async function client(env) {
  // The Lambda client reads its credentials from process.env.
  globalThis.process = globalThis.process || { env: {} };
  process.env = process.env || {};
  process.env.REMOTION_AWS_ACCESS_KEY_ID = env.REMOTION_AWS_ACCESS_KEY_ID;
  process.env.REMOTION_AWS_SECRET_ACCESS_KEY = env.REMOTION_AWS_SECRET_ACCESS_KEY;
  return import('./vendor/remotion-lambda-client.js');
}

// Local development: the renderer started by `npm run dev` (scripts/local-render-server.mjs).
const localUrl = (env, local) => env.LOCAL_RENDER_URL || (local ? 'http://localhost:8790' : null);

// Every file the video uses (voice, music, logo, cursor, product photos) as a full URL the renderer can download.
// "/files/..." is our storage; "demo/..." is a file the app serves from public/.
const FILE_KEYS = new Set(['src', 'voice', 'music', 'logo', 'cursor']);
export function absolutise(spec, base) {
  if (!base) return spec;
  const fix = (u) => (typeof u !== 'string' || /^(https?:|data:|blob:)/.test(u) ? u : new URL(u.startsWith('/') ? u : `/${u}`, base).href);
  const walk = (v) => Array.isArray(v) ? v.map(walk)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FILE_KEYS.has(k) ? fix(x) : walk(x)]))
    : v;
  return walk(spec);
}

export async function startRender(env, spec, videoId, { origin, local } = {}) {
  spec = absolutise(spec, env.PUBLIC_URL || origin);
  if (!hasLambda(env)) {
    const base = localUrl(env, local);
    if (base) {
      try {
        const res = await fetch(`${base}/render`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ spec, base: origin }) });
        if (res.ok) return { id: (await res.json()).id, local: base, status: 'rendering', progress: 0, started: Date.now(), name: spec.name };
      } catch { /* not running: fall back to the simulated render below */ }
    }
    return { id: `demo-${Date.now()}`, demo: true, status: 'rendering', progress: 0, started: Date.now() };
  }
  const { renderMediaOnLambda } = await client(env);
  const r = await renderMediaOnLambda({
    region: env.REMOTION_REGION || 'eu-central-1',
    functionName: env.REMOTION_FUNCTION_NAME,
    serveUrl: env.REMOTION_SERVE_URL,
    composition: 'Video',
    inputProps: { spec },
    codec: 'h264',
    crf: 18,
    privacy: 'public',
    downloadBehavior: { type: 'download', fileName: `${(spec.name || 'video').replace(/[^\w\- ]+/g, '')}-${videoId.slice(0, 6)}.mp4` },
    maxRetries: 1,
  });
  return { id: r.renderId, bucket: r.bucketName, status: 'rendering', progress: 0, started: Date.now() };
}

// Returns the updated render state: { status: 'rendering' | 'done' | 'failed', progress, url, error }.
export async function checkRender(env, render) {
  if (!render || render.status !== 'rendering') return render;
  if (render.demo) {
    const p = Math.min(1, (Date.now() - render.started) / 8000);
    return p < 1 ? { ...render, progress: p } : { ...render, status: 'done', progress: 1, url: null };
  }
  if (render.local) {
    const r = await (await fetch(`${render.local}/render/${render.id}`)).json();
    if (r.status === 'failed') return { ...render, status: 'failed', error: r.error || 'Render failed' };
    if (r.status === 'done') return { ...render, status: 'done', progress: 1, url: r.url };
    return { ...render, progress: r.progress || 0 };
  }
  const { getRenderProgress } = await client(env);
  const r = await getRenderProgress({
    renderId: render.id, bucketName: render.bucket,
    functionName: env.REMOTION_FUNCTION_NAME, region: env.REMOTION_REGION || 'eu-central-1',
  });
  if (r.fatalErrorEncountered) return { ...render, status: 'failed', error: r.errors?.[0]?.message || 'Render failed' };
  if (r.done) return { ...render, status: 'done', progress: 1, url: r.outputFile, cost: r.costs?.accruedSoFar };
  return { ...render, progress: r.overallProgress || 0 };
}
