// Generates the AETHER PWA icons (no dependencies).
import zlib from "node:zlib";
import fs from "node:fs";

const table = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function seg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function render(size, scale) {
  const bg = [18, 17, 16];
  const accent = [209, 163, 111];
  const ring = [58, 52, 45];
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const SS = 3;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          // unit coords, scaled around the centre (for maskable safe zone)
          const u = (0.5 + ((x + (sx + 0.5) / SS) / size - 0.5) / scale);
          const v = (0.5 + ((y + (sy + 0.5) / SS) / size - 0.5) / scale);
          let c = bg;
          const dr = Math.abs(Math.hypot(u - 0.5, v - 0.5) - 0.38);
          if (dr < 0.012) c = ring;
          const hw = 0.043;
          const d = Math.min(
            seg(u, v, 0.5, 0.25, 0.31, 0.74),
            seg(u, v, 0.5, 0.25, 0.69, 0.74),
            seg(u, v, 0.395, 0.58, 0.605, 0.58)
          );
          if (d < hw) c = accent;
          r += c[0]; g += c[1]; b += c[2];
        }
      const n = SS * SS;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r / n; raw[o + 1] = g / n; raw[o + 2] = b / n; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

fs.mkdirSync("public/icons", { recursive: true });
fs.writeFileSync("public/icons/icon-192.png", render(192, 1));
fs.writeFileSync("public/icons/icon-512.png", render(512, 1));
fs.writeFileSync("public/icons/maskable-512.png", render(512, 1.35));
fs.writeFileSync("public/icons/apple-touch-icon.png", render(180, 1.1));
console.log("icons written");
