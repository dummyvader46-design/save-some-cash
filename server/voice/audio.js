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

const fromA = b => {
  b ^= 0x55;
  const e = (b >> 4) & 7, m = b & 15;
  const v = e ? ((m << 4) + 0x108) << (e - 1) : (m << 4) + 8;
  return b & 0x80 ? v : -v;
};
const toA = v => {
  const sign = v >= 0 ? 0x80 : 0;
  v = Math.min(32767, v < 0 ? -v - 1 : v);
  let e = 7;
  for (let m = 0x4000; !(v & m) && e > 0; m >>= 1) e--;
  return (sign | (e << 4) | ((v >> (e ? e + 3 : 4)) & 15)) ^ 0x55;
};
const toMu = v => {
  const sign = v < 0 ? 0x80 : 0;
  v = Math.min(32635, Math.abs(v)) + 0x84;
  let e = 7;
  for (let m = 0x4000; !(v & m) && e > 0; m >>= 1) e--;
  return ~(sign | (e << 4) | ((v >> (e + 3)) & 15)) & 0xff;
};
const GAIN = 5; // the phone line arrives quiet; speech recognition does better with it louder
const MU_A = Uint8Array.from({ length: 256 }, (_, i) => toA(TABLE[i]));
const A_MU = Uint8Array.from({ length: 256 }, (_, i) => toMu(Math.max(-32768, Math.min(32767, fromA(i) * GAIN))));
export const mulawToAlaw = b => Buffer.from(b).map(x => MU_A[x]);
export const alawToMulaw = b => Buffer.from(b).map(x => A_MU[x]);
