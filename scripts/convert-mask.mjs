import potrace from 'potrace';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const png = readFileSync(join(root, 'public/land_mask.png'));

potrace.trace(png, { turdSize: 2, optTolerance: 0.4 }, (err, svg) => {
  if (err) { console.error(err); process.exit(1); }
  // Extract just the path data
  const pathMatch = svg.match(/<path[^>]*d="([^"]*)"/g);
  if (pathMatch) {
    const paths = pathMatch.map(p => {
      const d = p.match(/d="([^"]*)"/)[1];
      return d;
    });
    writeFileSync(join(root, 'scripts/mask-paths.json'), JSON.stringify(paths, null, 2));
    console.log(`Extracted ${paths.length} path(s)`);
  }
  // Also save full SVG for reference
  writeFileSync(join(root, 'scripts/land_mask_vector.svg'), svg);
  console.log('Saved full SVG to scripts/land_mask_vector.svg');
});
