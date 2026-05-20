const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, '..', 'build', 'icon.svg');
const pngPath = path.join(__dirname, '..', 'build', 'icon.png');

async function main() {
  const svg = fs.readFileSync(svgPath);
  await sharp(svg).resize(256, 256).png().toFile(pngPath);
  console.log('Icon generated:', pngPath);
}

main().catch(err => {
  console.error('Failed to generate icon:', err.message);
  process.exit(1);
});
