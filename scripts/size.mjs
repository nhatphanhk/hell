import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { evaluateBudgets, LIMITS } from './size-budget.mjs';

const RASTER = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.bmp', '.ico']);
const root = 'dist';

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const measured = { jsGzipBytes: 0, fontBytes: 0, rasterFiles: [] };
for (const file of walk(root)) {
  const ext = extname(file).toLowerCase();
  if (ext === '.js') measured.jsGzipBytes += gzipSync(readFileSync(file)).length;
  else if (ext === '.woff2') measured.fontBytes += statSync(file).size;
  else if (RASTER.has(ext)) measured.rasterFiles.push(file);
}

const { ok, breaches } = evaluateBudgets(measured, LIMITS);
console.log(`JS gzip: ${measured.jsGzipBytes} B / ${LIMITS.jsGzipBytes} B`);
console.log(`Fonts: ${measured.fontBytes} B / ${LIMITS.fontBytes} B`);
console.log(`Raster files: ${measured.rasterFiles.length}`);
for (const b of breaches) console.error(`FAIL: ${b}`);
process.exit(ok ? 0 : 1);
