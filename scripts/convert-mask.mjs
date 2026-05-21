import potrace from 'potrace';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const png = readFileSync(join(root, 'reference/land_mask.png'));

potrace.trace(png, { turdSize: 1, optTolerance: 0.2, alphaMax: 0 }, (err, svg) => {
  if (err) { console.error(err); process.exit(1); }

  // Insert black background rect + white continent path
  // Black=ocean (mask hidden), white=land (mask visible) — works in all browsers
  const tag = svg.match(/<svg([^>]*)>/)[0];
  const pathD = svg.match(/d="([^"]+)"/)[1];
  const w = svg.match(/width="(\d+)"/)[1];
  const h = svg.match(/height="(\d+)"/)[1];

  const out = `${tag}
  <path fill="#fff" d="${pathD}"/>
</svg>`;

  writeFileSync(join(root, 'public', 'land_mask.svg'), out);
  console.log('Saved public/land_mask.svg (black ocean + white land)');

  writeFileSync(join(root, 'scripts', 'land_mask_vector.svg'), out);

  const content = 'export const LAND_PATH = ' + JSON.stringify(pathD) + ';\n';
  writeFileSync(join(root, 'src', 'data', 'landPath.ts'), content);
  console.log('Updated src/data/landPath.ts (' + pathD.length + ' chars)');
});
