// The phone line (VoiceLink): place a call, and connect its sound to a Call.
// The line speaks A-law in 20 ms frames, quietly; the rest of the app speaks mu-law.
import crypto from 'node:crypto';
import { config, log } from './config.js';
import { mulawToAlaw, alawToMulaw } from './voice/audio.js';

export const goodKey = k => {
  const a = Buffer.from(String(k || '')), b = Buffer.from(config.streamKey);
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
};
export async function dial(to, callId) {
  const { base, token, from } = config.voicelink;
  const r = await fetch(`${base}/v1/add_lead`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      did_number: from.replace(/\D/g, ''), customer_number: to.replace(/\D/g, '').slice(-10), country_code: '91',
      websocket_url: `wss://${config.publicHost}/phone/audio?key=${config.streamKey}`,
      custom_parameters: JSON.stringify({ call: callId }),
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.status === false) throw new Error(`the phone line refused: ${r.status} ${String(j.message || '').slice(0, 140)}`);
}

const FRAME = 160; // 20 ms
const LEAD_MS = 300; // stay this far ahead of real time, to ride out a slow link
export class Pacer {
  constructor(send) {
    this.send = send;
    this.clear();
  }
  clear() {
    clearInterval(this.timer);
    this.timer = null;
    this.left = Buffer.alloc(0);
  }
  play(b) {
    this.left = Buffer.concat([this.left, b]);
    if (this.timer) return;
    // a new stretch of speech starts a new clock; audio that just ran dry carries on with the old one
    if (!this.t0 || Date.now() > this.t0 + this.sent) (this.t0 = Date.now()), (this.sent = 0);
    this.timer = setInterval(() => this.tick(), 20);
    this.tick();
  }
  tick() {
    while (this.left.length >= FRAME && this.sent < Date.now() - this.t0 + LEAD_MS) {
      this.send(this.left.subarray(0, FRAME));
      this.left = this.left.subarray(FRAME);
      this.sent += 20;
    }
    if (this.left.length < FRAME) clearInterval(this.timer), (this.timer = null);
  }
}

// a line's socket (its key already checked) -> onStart(callId, transport) once, then sound both ways
export function attach(ws, onStart) {
  let call, streamSid;
  const send = o => ws.readyState === 1 && ws.send(JSON.stringify({ ...o, streamSid }));
  const out = new Pacer(f => send({ event: 'media', media: { payload: mulawToAlaw(f).toString('base64') } }));
  const timer = setTimeout(() => !call && ws.close(), 10000);
  ws.on('message', raw => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.event === 'start' && !call) {
      const s = m.start || m;
      let p = s.customParameters || s.custom_parameters || {};
      if (typeof p === 'string') {
        try {
          p = JSON.parse(p);
        } catch {
          p = {};
        }
      }
      streamSid = m.streamSid || s.streamSid;
      call = onStart(String(p.call || ''), {
        play: b => out.play(b),
        clear: () => (out.clear(), send({ event: 'clear' })),
        hangup: () => (out.clear(), setTimeout(() => ws.close(), 250)),
      });
      if (!call) ws.close();
    } else if (m.event === 'media' && m.media?.payload) call?.hear(alawToMulaw(Buffer.from(m.media.payload, 'base64')));
    else if (m.event === 'stop') call?.end('they hung up');
  });
  ws.on('close', () => (clearTimeout(timer), out.clear(), call?.end('they hung up')));
  ws.on('error', e => log('phone socket', e.message));
}
