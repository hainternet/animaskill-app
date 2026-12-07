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

export async function startRender(env, spec, videoId) {
  if (!hasLambda(env)) {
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
  const { getRenderProgress } = await client(env);
  const r = await getRenderProgress({
    renderId: render.id, bucketName: render.bucket,
    functionName: env.REMOTION_FUNCTION_NAME, region: env.REMOTION_REGION || 'eu-central-1',
  });
  if (r.fatalErrorEncountered) return { ...render, status: 'failed', error: r.errors?.[0]?.message || 'Render failed' };
  if (r.done) return { ...render, status: 'done', progress: 1, url: r.outputFile, cost: r.costs?.accruedSoFar };
  return { ...render, progress: r.overallProgress || 0 };
}
