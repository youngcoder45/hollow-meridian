import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PORTRAITS, SPRITE_SHEETS } from '../js/sprite-manifest.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const destination = resolve(process.argv[2] || 'dist');
mkdirSync(destination, { recursive: true });
for (const entry of ['index.html', 'css', 'js']) {
  cpSync(join(root, entry), join(destination, entry), { recursive: true });
}
for (const file of [...Object.values(PORTRAITS), ...Object.values(SPRITE_SHEETS).map(sheet => sheet.url)]) {
  const target = join(destination, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, file), target);
}
