import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(RAIZ, 'instalador');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Genera un PNG RGBA de 256x256 con 3 burbujas brillantes tipo semáforo (rojo, amarillo, verde)
const SIZE = 256;
const pixels = Buffer.alloc(SIZE * SIZE * 4, 0);

function blendPixel(x, y, r, g, b, a) {
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE || a <= 0) return;
  const idx = (y * SIZE + x) * 4;
  const sa = a / 255;
  const da = pixels[idx + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  pixels[idx] = Math.round((r * sa + pixels[idx] * da * (1 - sa)) / outA);
  pixels[idx + 1] = Math.round((g * sa + pixels[idx + 1] * da * (1 - sa)) / outA);
  pixels[idx + 2] = Math.round((b * sa + pixels[idx + 2] * da * (1 - sa)) / outA);
  pixels[idx + 3] = Math.round(outA * 255);
}

function drawBubble(cx, cy, radius, cLight, cMid, cDark) {
  const minX = Math.max(0, Math.floor(cx - radius - 8));
  const maxX = Math.min(SIZE - 1, Math.ceil(cx + radius + 8));
  const minY = Math.max(0, Math.floor(cy - radius - 8));
  const maxY = Math.min(SIZE - 1, Math.ceil(cy + radius + 8));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      // Sombra suave debajo
      const sdx = x - cx;
      const sdy = y - (cy + 8);
      const sdist = Math.hypot(sdx, sdy);
      if (sdist < radius + 4) {
        const sa = Math.max(0, 1 - sdist / (radius + 4)) * 75;
        blendPixel(x, y, 10, 15, 30, sa);
      }

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 1) continue;

      const edgeAlpha = dist > radius - 1 ? Math.max(0, (radius + 1 - dist) / 2) : 1;

      // Degradado radial desde arriba-izquierda
      const gx = (dx + radius * 0.32) / (radius * 1.35);
      const gy = (dy + radius * 0.35) / (radius * 1.35);
      const t = Math.min(1, Math.hypot(gx, gy));

      let r, g, b;
      if (t < 0.55) {
        const k = t / 0.55;
        r = cLight[0] + (cMid[0] - cLight[0]) * k;
        g = cLight[1] + (cMid[1] - cLight[1]) * k;
        b = cLight[2] + (cMid[2] - cLight[2]) * k;
      } else {
        const k = (t - 0.55) / 0.45;
        r = cMid[0] + (cDark[0] - cMid[0]) * k;
        g = cMid[1] + (cDark[1] - cMid[1]) * k;
        b = cMid[2] + (cDark[2] - cMid[2]) * k;
      }

      // Borde brillante sutil
      if (dist > radius - 4) {
        r = Math.min(255, r + 45);
        g = Math.min(255, g + 45);
        b = Math.min(255, b + 45);
      }

      blendPixel(x, y, r, g, b, Math.round(edgeAlpha * 250));

      // Brillo especular blanco arriba-izquierda
      const hx = (dx + radius * 0.36) / (radius * 0.34);
      const hy = (dy + radius * 0.42) / (radius * 0.2);
      const hdist = Math.hypot(hx, hy);
      if (hdist < 1) {
        const ha = Math.pow(1 - hdist, 1.6) * 200 * edgeAlpha;
        blendPixel(x, y, 255, 255, 255, ha);
      }
    }
  }
}

// Fondo circular oscuro sutil tipo badge moderno
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const dist = Math.hypot(x - 128, y - 128);
    if (dist <= 122) {
      const a = dist > 120 ? (122 - dist) / 2 : 1;
      blendPixel(x, y, 15, 23, 42, Math.round(a * 238));
    }
  }
}

// 3 burbujas semáforo
drawBubble(92, 92, 54, [255, 130, 130], [239, 68, 68], [185, 28, 28]);    // Roja
drawBubble(166, 114, 50, [254, 240, 138], [245, 158, 11], [180, 83, 9]);  // Amarilla
drawBubble(112, 174, 52, [110, 231, 183], [16, 185, 129], [4, 120, 87]);  // Verde

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function wrapPNGAsICO(pngBuf) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(1, 4); // 1 image

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 256px
  entry[1] = 0; // 256px
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset = 6 + 16

  return Buffer.concat([header, entry, pngBuf]);
}

const png = encodePNG(SIZE, SIZE, pixels);
const ico = wrapPNGAsICO(png);
fs.writeFileSync(path.join(OUT_DIR, 'burbujas.png'), png);
fs.writeFileSync(path.join(OUT_DIR, 'burbujas.ico'), ico);
console.log('Íconos creados:', path.join(OUT_DIR, 'burbujas.ico'));
