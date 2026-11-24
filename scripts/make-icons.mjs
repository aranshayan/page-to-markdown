// Generates simple PNG icons (no image dependencies). Run once: node scripts/make-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const t = Buffer.from(type); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, c]); };

function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const r = size * 0.22; // corner radius
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const dx = Math.max(r - x - 0.5, 0, x + 0.5 - (size - r)), dy = Math.max(r - y - 0.5, 0, y + 0.5 - (size - r));
      const inside = Math.hypot(dx, dy) <= r;
      // white "M↓" mark: a down arrow in the middle
      const cx = size / 2, rel = (x + 0.5 - cx) / size, ry = (y + 0.5) / size;
      const shaft = Math.abs(rel) < 0.07 && ry > 0.22 && ry < 0.58;
      const head = ry >= 0.5 && ry < 0.76 && Math.abs(rel) < (0.76 - ry) * 0.9;
      const bar = ry > 0.8 && ry < 0.88 && Math.abs(rel) < 0.3;
      const mark = shaft || head || bar;
      const [R, G, B] = mark ? [255, 255, 255] : [79, 70, 229];
      raw.set(inside ? [R, G, B, 255] : [0, 0, 0, 0], o);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
for (const s of [16, 48, 128]) writeFileSync(fileURLToPath(new URL(`../icons/icon${s}.png`, import.meta.url)), png(s));
console.log("icons written");
