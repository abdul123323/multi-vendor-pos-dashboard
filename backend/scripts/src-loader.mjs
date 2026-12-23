// Node ESM resolve hook so the seed script can import the frontend's mock-data
// (which uses the "@/" alias and extension-less imports). Used by seed.js only.
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');

function tryResolve(base) {
  for (const c of [base, `${base}.js`, `${base}.jsx`, path.join(base, 'index.js')]) {
    if (existsSync(c) && statSync(c).isFile()) return pathToFileURL(c).href;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  if (specifier.startsWith('@/')) {
    const hit = tryResolve(path.join(SRC, specifier.slice(2)));
    if (hit) return { url: hit, shortCircuit: true };
  } else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith(pathToFileURL(SRC).href)) {
    const hit = tryResolve(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
    if (hit) return { url: hit, shortCircuit: true };
  }
  return next(specifier, context);
}
