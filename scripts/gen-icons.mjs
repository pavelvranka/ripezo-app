// Vygeneruje PNG ikony z public/icons/icon.svg pomocí knihovny sharp.
// Spuštění: node scripts/gen-icons.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url));
const targets = [
  { size: 192, file: 'icon-192.png' },
  { size: 512, file: 'icon-512.png' },
  { size: 180, file: 'apple-touch-icon.png' },
];

for (const t of targets) {
  const out = new URL(`../public/icons/${t.file}`, import.meta.url);
  await sharp(svg).resize(t.size, t.size).png().toFile(out.pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  console.log(`vytvořeno ${t.file} (${t.size}×${t.size})`);
}
