import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const svg = readFileSync(join(root, 'scripts/land_mask_vector.svg'), 'utf8');
const pathMatch = svg.match(/d="([^"]+)"/);
if (!pathMatch) { console.error('No path found'); process.exit(1); }

const pathData = pathMatch[1];
const output = `// Auto-generated from land_mask.png via potrace — do not edit
export const LAND_PATH = ${JSON.stringify(pathData)};
`;

writeFileSync(join(root, 'src/data/landPath.ts'), output, 'utf8');
console.log('Written src/data/landPath.ts');
console.log('Path data length:', pathData.length, 'chars');
