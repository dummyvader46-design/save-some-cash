// The sound of our own test calls, for a week. Never a visitor's and never a real shop's: hunt.js decides, this file only keeps it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config, log } from './config.js';
import { toPcm } from './voice/audio.js';

export const TAPES = path.join(config.dataDir, 'recordings');
fs.mkdirSync(TAPES, { recursive: true, mode: 0o700 });
const RATE = 8000, LONGEST = RATE * 600;
const fileOf = (hunt, shop) => path.join(TAPES, `${hunt}_${shop}.wav`);

// Both sides on one clock. Theirs arrives as it is spoken; ours is sent ahead of time and lined up, and what is cut off is never heard.
export function tape(hunt, shop, transport) {
  const began = Date.now(), now = () => Math.round(((Date.now() - began) * RATE) / 1000);
  const them = { end: 0, bits: [] }, us = { end: 0, bits: [] };
  const add = (side, at, b) => at + b.length < LONGEST && (side.bits.push({ at, b }), (side.end = at + b.length));
  return {
    transport: {
      ...transport,
      play: b => (add(us, Math.max(now(), us.end), Buffer.from(b)), transport.play(b)),
      clear: () => {
        const cut = now();
        us.bits = us.bits.filter(x => x.at < cut).map(x => ({ at: x.at, b: x.b.subarray(0, cut - x.at) }));
        us.end = Math.min(us.end, cut);
        transport.clear();
      },
    },
    heard: b => add(them, Math.max(them.end, now() - b.length), Buffer.from(b)),
    async save() {
      const length = Math.min(LONGEST, Math.max(them.end, Math.min(us.end, now())));
      const wav = Buffer.alloc(44 + length * 4);
      wav.write('RIFF', 0), wav.writeUInt32LE(36 + length * 4, 4), wav.write('WAVEfmt ', 8), wav.writeUInt32LE(16, 16), wav.writeUInt16LE(1, 20);
      wav.writeUInt16LE(2, 22), wav.writeUInt32LE(RATE, 24), wav.writeUInt32LE(RATE * 4, 28), wav.writeUInt16LE(4, 32), wav.writeUInt16LE(16, 34);
      wav.write('data', 36), wav.writeUInt32LE(length * 4, 40);
      [them, us].forEach((side, ear) => side.bits.forEach(({ at, b }) => {
        const pcm = toPcm(b);
        for (let i = 0; i < b.length && at + i < length; i++) wav.writeInt16LE(pcm.readInt16LE(i * 2), 44 + (at + i) * 4 + ear * 2);
      }));
      const file = fileOf(hunt, shop);
      await fs.promises.writeFile(file + '.new', wav, { mode: 0o600 });
      await fs.promises.rename(file + '.new', file);
    },
  };
}

// A link that opens one recording for six hours, so a browser or an AI agent can fetch it without being given the code
const secret = crypto.randomBytes(32);
const sign = (name, until) => crypto.createHmac('sha256', secret).update(`${name}|${until}`).digest('base64url');
export function linkTo(hunt, shop, base = '') {
  const file = fileOf(hunt, shop), name = path.basename(file);
  if (!fs.existsSync(file)) return undefined;
  const until = Date.now() + 6 * 36e5;
  return `${base}/recordings/${name}?until=${until}&key=${sign(name, until)}`;
}
export function serveTape(req, res, url, headers) {
  const name = url.pathname.match(/^\/recordings\/([\w-]{12}_[\w-]{1,24}\.wav)$/)?.[1], until = url.searchParams.get('until');
  const given = Buffer.from(String(url.searchParams.get('key'))), right = Buffer.from(sign(name, until));
  const allowed = name && +until > Date.now() && given.length === right.length && crypto.timingSafeEqual(given, right);
  const file = allowed && path.join(TAPES, name);
  if (!file || !['GET', 'HEAD'].includes(req.method) || !fs.existsSync(file)) return res.writeHead(404, headers).end('Not found');
  const size = fs.statSync(file).size, part = String(req.headers.range || '').match(/^bytes=(\d+)-(\d*)$/);
  const from = part ? +part[1] : 0, to = part?.[2] ? Math.min(+part[2], size - 1) : size - 1;
  if (from > to) return res.writeHead(416, { ...headers, 'content-range': `bytes */${size}` }).end();
  res.writeHead(part ? 206 : 200, { ...headers, 'content-type': 'audio/wav', 'content-length': to - from + 1, 'accept-ranges': 'bytes', 'cache-control': 'private, no-store', ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }) });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file, { start: from, end: to }).on('error', e => (log('recording:', e.message), res.destroy())).pipe(res);
}
