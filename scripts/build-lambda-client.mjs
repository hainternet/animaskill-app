// Pre-bundles @remotion/lambda-client for Cloudflare Workers (see server/render.js).
import { build } from 'esbuild';
await build({
  entryPoints: ['node_modules/@remotion/lambda-client/dist/esm/index.mjs'],
  bundle: true, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'warning',
  outfile: 'server/vendor/remotion-lambda-client.js',
  define: { 'import.meta.url': '"file:///worker/index.js"' },
  alias: { http2: './server/vendor/http2-stub.js', 'node:http2': './server/vendor/http2-stub.js' },
});
console.log('lambda client bundled');
