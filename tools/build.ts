import { rm, cp, mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const PUBLIC = join(ROOT, 'public');

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

// Use Bun HTML static bundler (https://bun.com/docs/bundler/html-static)
const proc = Bun.spawnSync(
  [
    process.execPath,
    'build',
    './src/index.html',
    '--outdir=./dist',
    '--minify',
    '--public-path=/ddon-media/',
  ],
  { cwd: ROOT, stdout: 'inherit', stderr: 'inherit' },
);

if (proc.exitCode !== 0) {
  console.error('Bun HTML build failed');
  process.exit(proc.exitCode || 1);
}

// Copy public/ (data/, media/, img/) into dist/
await cp(PUBLIC, DIST, { recursive: true });
// SPA fallback for GitHub Pages
await copyFile(join(DIST, 'index.html'), join(DIST, '404.html'));

console.log('ddon-media static build complete -> dist/');
