// Starts the local cut-out service if it has been set up (npm run cutout-setup); otherwise explains and exits.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const py = path.join(root, '.venv-cutout', 'bin', 'python');
if (!existsSync(py)) {
  console.log('[cutout] off: product photos keep their white background. To turn cut-outs on, run: npm run cutout-setup');
  process.exit(0);
}
const child = spawn(py, [path.join(root, 'scripts', 'cutout-server.py'), '8791'], { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
