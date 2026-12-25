// The phone line: place a call, and connect its sound to a Call. Two carriers, chosen by PHONE_LINE.
// VoiceLink speaks A-law in 20 ms frames, quietly. Vobiz speaks mu-law, like the rest of the app, and also takes calls to our number.
import crypto from 'node:crypto';
import { config, log } from './config.js';
import { mulawToAlaw, alawToMulaw } from './voice/audio.js';

// a carrier's error can repeat the number we rang: that stays out of the log
const noNumbers = s => String(s || '').replace(/\+?\d[\d\s-]{6,}\d/g, '(number)').slice(0, 140);
export const goodKey = k => {
  const a = Buffer.from(String(k || '')), b = Buffer.from(config.streamKey);
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
};
// -> the carrier's own id for the call, where it gives one
export const dial = (to, callId) => (config.phoneLine === 'vobiz' ? dialVobiz : dialVoicelink)(to, callId);
async function dialVoicelink(to, callId) {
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
  if (!r.ok || j.status === false) throw new Error(`the phone line refused: ${r.status} ${noNumbers(j.message)}`);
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
export function attach(ws, onStart, carrier = voicelink) {
  let call;
  const side = carrier(o => ws.readyState === 1 && ws.send(JSON.stringify(o)));
  const hangup = () => (side.hangup(), setTimeout(() => ws.close(), 250));
  const timer = setTimeout(() => !call && ws.close(), 10000);
  const over = () => (clearTimeout(timer), side.over(), call?.end('they hung up'));
  ws.on('message', raw => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m?.event === 'start' && !call) {
      call = onStart(side.start(m), { play: side.play, clear: side.clear, hangup });
      call ? side.live?.(call) : hangup();
    } else if (m?.event === 'media' && m.media?.payload) call?.hear(side.sound(Buffer.from(m.media.payload, 'base64')));
    else if (m?.event === 'stop') over();
  });
  ws.on('close', over);
  ws.on('error', e => log('phone socket', e.message));
}
function voicelink(send) {
  let streamSid;
  const out = new Pacer(f => send({ event: 'media', media: { payload: mulawToAlaw(f).toString('base64') }, streamSid }));
  return {
    start(m) {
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
      return String(p.call || '');
    },
    sound: alawToMulaw,
    play: b => out.play(b),
    clear: () => (out.clear(), send({ event: 'clear', streamSid })),
    hangup: () => out.clear(),
    over: () => out.clear(),
  };
}

// ---- Vobiz: https://www.vobiz.ai/docs ----
// We ask it to ring; when they pick up it asks us what to do, and we tell it to open a socket for the sound. It asks the same when
// someone rings our number. Every address we give it carries our key.
const talking = new Map(); // Vobiz's call id -> Call
const e164 = n => '+91' + n.replace(/\D/g, '').slice(-10);
export async function vobiz(method, what, body) {
  const { base, id, token } = config.vobiz;
  const r = await fetch(`${base}/Account/${encodeURIComponent(id)}/${what}`, {
    method, signal: AbortSignal.timeout(15000),
    headers: { 'x-auth-id': id, 'x-auth-token': token, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`the phone line refused: ${r.status} ${noNumbers(j?.message || j?.error)}`), { status: r.status });
  return j || {};
}
export const vobizUrl = (what, call = '') => `https://${config.publicHost}/phone/vobiz/${what}?key=${encodeURIComponent(config.streamKey)}${call && `&call=${call}`}`;
async function dialVobiz(to, callId) {
  const j = await vobiz('POST', 'Call/', {
    from: e164(config.vobiz.from), to: e164(to),
    answer_url: vobizUrl('answer', callId), answer_method: 'POST', hangup_url: vobizUrl('hangup', callId), hangup_method: 'POST',
    ring_timeout: Math.ceil(config.ringMs / 1000), time_limit: Math.ceil(config.maxCallMs / 1000) + 30,
  });
  return j.request_uuid;
}
// ends a call that is ringing or talking
export async function hangUp(uuid, again = true) {
  if (!uuid || config.phoneLine !== 'vobiz') return;
  try {
    await vobiz('DELETE', `Call/${encodeURIComponent(uuid)}/`);
  } catch (e) {
    if (e.status === 404) return; // already over
    log('hanging up:', e.message);
    if (again) setTimeout(() => hangUp(uuid, false), 2000).unref();
  }
}
const xml = inside => `<?xml version="1.0" encoding="UTF-8"?><Response>${inside}</Response>`;
const connect = callId => // if our side ever fails to hang up, the stream's own time limit does
  xml(`<Stream bidirectional="true" keepCallAlive="true" contentType="audio/x-mulaw;rate=8000" streamTimeout="${Math.ceil(config.maxCallMs / 1000) + 30}">wss://${config.publicHost}/phone/vobiz/${callId}?key=${encodeURIComponent(config.streamKey)}</Stream><Hangup/>`);
const SORRY = xml('<Speak language="hi-IN">नमस्ते! इस नंबर पर अभी बात नहीं हो सकती। फ़ोन करने के लिए धन्यवाद।</Speak><Speak language="en-IN">Sorry, this number cannot take calls right now. Thank you for calling.</Speak><Hangup/>');
// Vobiz asks or tells us something (key already checked) -> the XML to answer with
export function vobizSays(what, callId, text, { expected, incoming, missed }) {
  let f = {};
  try {
    f = (text.trim().startsWith('{') ? JSON.parse(text) : Object.fromEntries(new URLSearchParams(text))) || {};
  } catch {}
  const uuid = String(f.CallUUID || '');
  if (what === 'answer') return expected(callId) ? connect(callId) : xml('<Hangup/>');
  if (what === 'incoming') {
    const r = incoming(String(f.From || ''), uuid);
    return r.callId ? connect(r.callId) : r.refuse ? xml(`<Hangup reason="${r.refuse}"/>`) : SORRY;
  }
  talking.get(uuid)?.end('they hung up');
  missed(callId, uuid);
  return xml('');
}
export const vobizSound = callId => send => {
  let streamId, uuid;
  const tell = (event, more) => send({ event, streamId, ...more });
  return {
    start: m => (({ streamId, callId: uuid } = m.start || {}), callId),
    live: call => uuid && talking.set(uuid, call),
    sound: b => b,
    play: b => tell('playAudio', { media: { contentType: 'audio/x-mulaw', sampleRate: 8000, payload: b.toString('base64') } }),
    clear: () => tell('clearAudio'),
    hangup: () => (tell('stop'), hangUp(uuid)),
    over: () => talking.delete(uuid),
  };
};
