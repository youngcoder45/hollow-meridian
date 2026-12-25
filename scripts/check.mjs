#!/usr/bin/env node
/**
 * Static project checks. No third-party packages required.
 * Run: node scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const ok = [];

function read(rel){
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

// 1. JavaScript syntax check.
const jsFiles = fs.readdirSync(path.join(ROOT, 'js'))
  .filter(f => f.endsWith('.js'))
  .map(f => `js/${f}`);
for (const rel of jsFiles){
  const res = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
  if (res.status !== 0){
    errors.push(`Syntax error in ${rel}:\n${(res.stderr || res.stdout).trim()}`);
  }
}
ok.push(`Checked syntax of ${jsFiles.length} JS modules`);

// 1b. Named imports from local modules must exist as exports.
const exportNames = (rel) => {
  const src = read(rel);
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop();
      if (name) names.add(name);
    }
  }
  return names;
};
const exportsCache = new Map();
for (const rel of jsFiles){
  const src = read(rel);
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"](\.\/[^'"]+)['"]/g)){
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[2]));
    if (!fs.existsSync(path.join(ROOT, target))) { errors.push(`${rel} imports missing module ${m[2]}`); continue; }
    if (!exportsCache.has(target)) exportsCache.set(target, exportNames(target));
    const available = exportsCache.get(target);
    for (const part of m[1].split(',')){
      const name = part.trim().split(/\s+as\s+/)[0].trim();
      if (name && !available.has(name)) errors.push(`${rel} imports missing export ${name} from ${m[2]}`);
    }
  }
}
ok.push('Checked local ES module imports against exports');

// 2. DOM IDs used by JS must exist in index.html.
const html = read('index.html');
const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
for (const rel of jsFiles){
  const src = read(rel);
  for (const m of src.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)){
    if (!htmlIds.has(m[1])) errors.push(`${rel} uses missing DOM id #${m[1]}`);
  }
}
ok.push(`Checked ${htmlIds.size} HTML ids against JS lookups`);

// 3. Manifest and asset paths.
const manifest = await import(pathToFileURL(path.join(ROOT, 'js/sprite-manifest.js')).href + `?t=${Date.now()}`);
const sheets = manifest.SPRITE_SHEETS || {};
for (const [name, def] of Object.entries(sheets)){
  const file = path.join(ROOT, def.url);
  if (!fs.existsSync(file)) errors.push(`Missing sprite sheet for ${name}: ${def.url}`);
  if (!(def.frames > 0 && def.fw > 0 && def.fh > 0)) errors.push(`Invalid manifest entry for ${name}`);
}
for (const [name, url] of Object.entries(manifest.PORTRAITS || {})){
  if (!fs.existsSync(path.join(ROOT, url))) errors.push(`Missing portrait ${name}: ${url}`);
}
ok.push(`Checked ${Object.keys(sheets).length} sprite sheets and ${Object.keys(manifest.PORTRAITS || {}).length} portraits`);

const sourceFiles = [...jsFiles, 'index.html', 'css/style.css'];
const missingAssets = new Set();
for (const rel of sourceFiles){
  const src = read(rel);
  for (const m of src.matchAll(/assets\/[A-Za-z0-9_./-]+\.(?:png|webp|jpg|jpeg|gif|svg|wav|ogg|mp3)/g)){
    const asset = m[0];
    if (!fs.existsSync(path.join(ROOT, asset))) missingAssets.add(`${rel}: ${asset}`);
  }
}
for (const item of missingAssets) errors.push(`Missing referenced asset: ${item}`);

// 4. Every audio helper called from simulation/main must exist.
const audioSrc = read('js/audio.js');
const audioDefs = new Set([...audioSrc.matchAll(/^ {2}(?:async )?([A-Za-z0-9_]+)\([^)]*\)\{/gm)].map(m => m[1]));
for (const rel of ['js/main.js', 'js/world.js']){
  const src = read(rel);
  for (const m of src.matchAll(/\baudio\.([A-Za-z0-9_]+)\(/g)){
    if (!audioDefs.has(m[1])) errors.push(`${rel} calls missing audio helper audio.${m[1]}()`);
  }
}
for (const m of read('js/main.js').matchAll(/\bAudio\.([A-Za-z0-9_]+)\(/g)){
  if (!audioDefs.has(m[1])) errors.push(`js/main.js calls missing audio helper Audio.${m[1]}()`);
}
ok.push(`Checked ${audioDefs.size} audio helper definitions`);

// 5. Runtime code must not request the huge source PNGs.
for (const rel of jsFiles){
  const src = read(rel);
  if (/assets\/(hero\.idle|hero_walk|villain_idle|villain_attack)\.png/.test(src)){
    errors.push(`${rel} references a large source PNG; use assets/sprites via the manifest`);
  }
}
ok.push('Checked that runtime code does not load large source strips');

if (errors.length){
  console.error(`FAIL (${errors.length})`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
for (const line of ok) console.log('ok - ' + line);
console.log('All static checks passed.');
