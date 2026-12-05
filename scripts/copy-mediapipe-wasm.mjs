// Copies the MediaPipe Tasks WASM runtime into /public so it is served locally
// (no CDN round-trip for the runtime; only the small .task model is fetched remotely).
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const dest = resolve(root, 'public/mediapipe/wasm');

if (!existsSync(src)) {
  console.warn('[air-pet] @mediapipe/tasks-vision not installed yet, skipping wasm copy');
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log('[air-pet] MediaPipe wasm copied to public/mediapipe/wasm');
