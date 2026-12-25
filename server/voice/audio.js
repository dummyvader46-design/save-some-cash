// 8 kHz mu-law, the phone network's format: 1 byte = 1 sample, 8 bytes = 1 ms
const TABLE = Int16Array.from({ length: 256 }, (_, i) => {
  const u = ~i & 0xff;
  const t = (((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4);
  return u & 0x80 ? 0x84 - t : t - 0x84;
});
export function toPcm(mu) {
  const out = Buffer.alloc(mu.length * 2);
  for (let i = 0; i < mu.length; i++) out.writeInt16LE(TABLE[mu[i]], i * 2);
  return out;
}
export const msOf = bytes => bytes / 8;
