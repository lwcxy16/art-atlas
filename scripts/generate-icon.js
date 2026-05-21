const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, '..', 'build', 'icon.svg');
const pngPath = path.join(__dirname, '..', 'build', 'icon.png');
const icoPath = path.join(__dirname, '..', 'build', 'icon.ico');

const SIZES = [16, 32, 48, 256];

function packIco(images) {
  // ICO header: reserved(2) + type(2=1 for ICO) + count(2)
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(count, 4); // image count

  // Directory: 16 bytes per entry
  let offset = 6 + count * 16;
  const entries = [];
  for (const { width, height, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(width >= 256 ? 0 : width, 0);
    entry.writeUInt8(height >= 256 ? 0 : height, 1);
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(data.length, 8); // size
    entry.writeUInt32LE(offset, 12); // offset
    entries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...entries, ...images.map(i => i.data)]);
}

async function main() {
  const svg = fs.readFileSync(svgPath);

  // Generate 256x256 PNG for NSIS installer icons
  await sharp(svg).resize(256, 256).png().toFile(pngPath);
  console.log('Icon PNG generated:', pngPath);

  // Generate ICO with multiple sizes
  const images = [];
  for (const size of SIZES) {
    const pngBuf = await sharp(svg).resize(size, size).png().toBuffer();
    images.push({ width: size, height: size, data: pngBuf });
  }
  const icoBuf = packIco(images);
  fs.writeFileSync(icoPath, icoBuf);
  console.log('Icon ICO generated:', icoPath);
}

main().catch(err => {
  console.error('Failed to generate icon:', err.message);
  process.exit(1);
});
