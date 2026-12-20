import sharp from 'sharp';
import { mkdir } from 'fs/promises';

await mkdir('public/crm-icons', { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0a0a0a"/>
  <text x="50%" y="58%" text-anchor="middle"
        font-family="system-ui, -apple-system, sans-serif"
        font-weight="800" font-size="320" fill="#3b82f6">R</text>
</svg>`;

const svgMaskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="120" fill="#0a0a0a"/>
  <text x="50%" y="60%" text-anchor="middle"
        font-family="system-ui, -apple-system, sans-serif"
        font-weight="800" font-size="280" fill="#3b82f6">R</text>
</svg>`;

await Promise.all([
  sharp(Buffer.from(svg)).resize(96, 96).png().toFile('public/crm-icons/icon-96.png'),
  sharp(Buffer.from(svg)).resize(192, 192).png().toFile('public/crm-icons/icon-192.png'),
  sharp(Buffer.from(svg)).resize(512, 512).png().toFile('public/crm-icons/icon-512.png'),
  sharp(Buffer.from(svg)).resize(180, 180).png().toFile('public/crm-icons/apple-touch-icon.png'),
  sharp(Buffer.from(svgMaskable)).resize(192, 192).png().toFile('public/crm-icons/icon-192-maskable.png'),
  sharp(Buffer.from(svgMaskable)).resize(512, 512).png().toFile('public/crm-icons/icon-512-maskable.png'),
]);

console.log('✅ Icons generated');