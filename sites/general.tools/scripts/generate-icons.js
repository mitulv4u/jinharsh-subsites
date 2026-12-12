const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');

// Exact "G" paths extracted from images/gt-logo.svg (viewBox 220x34)
const G_PATH_1 = 'M16.2838 21.4166H22.4589V21.4303H30.7108V15.0562H19.0206L16.2838 21.4166Z';
const G_PATH_2 = 'M20.2584 26.1835C19.4057 26.4033 18.4705 26.527 17.4253 26.527C16.16 26.527 15.0185 26.3072 13.987 25.8813C12.9555 25.4554 12.0478 24.851 11.2913 24.0954C10.5212 23.3399 9.92979 22.4195 9.51719 21.348C9.09084 20.2765 8.88455 19.1088 8.88455 17.8587V17.7625C8.88455 16.5674 9.09084 15.4546 9.51719 14.4106C9.92979 13.3666 10.5074 12.4599 11.2226 11.6769C11.9377 10.9076 12.7904 10.2894 13.7532 9.83605C14.7296 9.38272 15.7749 9.16292 16.9164 9.16292C18.4705 9.16292 19.8321 9.41019 21.0148 9.91847C22.1839 10.4268 23.3254 11.1411 24.4531 12.089L27.6989 4.5609C26.5574 3.7916 25.3471 3.13221 24.0543 2.62393C22.0326 1.81342 19.6395 1.41504 16.8614 1.41504C14.4408 1.41504 12.1991 1.82716 10.1223 2.66514C8.0456 3.50312 6.27144 4.65706 4.7861 6.1407C3.30076 7.62433 2.13174 9.35524 1.27904 11.3334C0.426348 13.3116 0 15.4272 0 17.6938V17.79C0 20.1803 0.426348 22.3645 1.2928 24.3427C2.15925 26.3346 3.35577 28.0381 4.88237 29.4668C6.40898 30.8954 8.21064 32.0082 10.2874 32.8049C12.3641 33.6017 14.6334 33.9864 17.0814 33.9864C19.9558 33.9864 22.5139 33.5193 24.797 32.5989C27.0662 31.6785 29.0329 30.5245 30.7108 29.1508V26.1698H20.2584V26.1835Z';

function buildIconSvg(rx = 92) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none">
  <rect width="512" height="512" rx="${rx}" fill="#0B0F1A"/>
  <g transform="translate(101.52 77.92) scale(10.06)">
    <path d="${G_PATH_1}" fill="#FCE200"/>
    <path d="${G_PATH_2}" fill="#FCE200"/>
  </g>
</svg>
`;
}

function buildIco(pngBuffers) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, buf } of pngBuffers) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size === 256 ? 0 : size, 0);
    entry.writeUInt8(size === 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += buf.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map(p => p.buf)]);
}

async function main() {
  const roundedSvg = buildIconSvg(92);
  const squareSvg = buildIconSvg(0);

  fs.writeFileSync(path.join(ROOT, 'favicon.svg'), roundedSvg, 'utf8');

  const roundedBuf = Buffer.from(roundedSvg);
  const squareBuf = Buffer.from(squareSvg);

  const sizes = [
    { file: 'favicon-16x16.png', size: 16, src: roundedBuf },
    { file: 'favicon-32x32.png', size: 32, src: roundedBuf },
    { file: 'apple-touch-icon.png', size: 180, src: squareBuf },
    { file: 'icon-192.png', size: 192, src: roundedBuf },
    { file: 'icon-512.png', size: 512, src: roundedBuf }
  ];

  for (const item of sizes) {
    await sharp(item.src).resize(item.size, item.size).png().toFile(path.join(ROOT, item.file));
  }

  // Generate multi-size favicon.ico (16, 32, 48)
  const icoSizes = [16, 32, 48];
  const pngFrames = [];
  for (const s of icoSizes) {
    const buf = await sharp(roundedBuf).resize(s, s).png().toBuffer();
    pngFrames.push({ size: s, buf });
  }
  fs.writeFileSync(path.join(ROOT, 'favicon.ico'), buildIco(pngFrames));

  // Generate site.webmanifest
  const manifest = {
    name: 'General Tools',
    short_name: 'General Tools',
    start_url: '/',
    display: 'standalone',
    theme_color: '#0B0F1A',
    background_color: '#0B0F1A',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }
    ]
  };
  fs.writeFileSync(path.join(ROOT, 'site.webmanifest'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  // Generate 1200x630 Open Graph / Twitter banner image using full logo SVG on #0B0F1A
  const logoRaw = fs.readFileSync(path.join(ROOT, 'images', 'gt-logo.svg'), 'utf8');
  const innerLogo = logoRaw.replace(/^<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
  const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#FCE200" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#0B0F1A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0B0F1A"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g transform="translate(215 215) scale(3.5)">
    ${innerLogo}
  </g>
  <text x="600" y="410" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="30" font-weight="700" letter-spacing="1">Industrial Tools &amp; Precision Instruments</text>
  <text x="600" y="458" text-anchor="middle" fill="#CBD5E1" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" font-weight="500">Stanley  •  DeWalt  •  Miranda  •  Groz  •  13,499+ Verified SKUs</text>
</svg>`;
  await sharp(Buffer.from(ogSvg)).png({ compressionLevel: 9 }).toFile(path.join(ROOT, 'og-image.png'));

  console.log('Generated favicons, site.webmanifest, and og-image.png successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
