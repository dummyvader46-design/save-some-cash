// The talk button: a live conversation with a Sarvam Voice Agent that finds out what they want and where. It never phones anyone:
// what was said goes to the shopping helper, which finds the shops and shows the usual "Call" button.
// The browser talks to us and we talk to Sarvam, so the key never leaves the server.
import crypto from 'node:crypto';
import { WebSocket } from 'ws';
import { config, log } from './config.js';
import { toPcm, toMu } from './voice/audio.js';

export const deskReady = () => { const v = config.voiceAgent; return !!(v.key && v.org && v.workspace && v.app); };

// 16 kHz samples -> the 8 kHz mu-law our player takes. An odd byte or sample waits for the next piece
export function halver() {
  let left = Buffer.alloc(0);
  return b => {
    b = Buffer.concat([left, b]);
    const n = Math.floor(b.length / 4), out = Buffer.alloc(n);
    for (let i = 0; i < n; i++) out[i] = toMu((b.readInt16LE(i * 4) + b.readInt16LE(i * 4 + 2)) >> 1);
    left = b.subarray(n * 4);
    return out;
  };
}
// and the other way: our 8 kHz mu-law -> 16 kHz samples. Sarvam lists 8000 too, but answers it with a 500
export function doubler() {
  let last = 0;
  return b => {
    const pcm = toPcm(b), n = pcm.length / 2, out = Buffer.alloc(n * 4);
    for (let i = 0; i < n; i++) {
      const v = pcm.readInt16LE(i * 2);
      out.writeInt16LE((last + v) >> 1, i * 4);
      out.writeInt16LE((last = v), i * 4 + 2);
    }
    return out;
  };
}
async function address() {
  const { key, org, workspace, app, http } = config.voiceAgent;
  const r = await fetch(`${http}/orgs/${encodeURIComponent(org)}/workspaces/${encodeURIComponent(workspace)}/apps/${encodeURIComponent(app)}/url?interaction_type=call`, { headers: { 'X-API-Key': key }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('voice desk ' + r.status);
  const { url } = await r.json(); // signed: add to it, never rewrite it
  return url + (url.includes('?') ? '&' : '?') + new URLSearchParams({ user_identifier: 'web-' + crypto.randomUUID(), user_identifier_type: 'custom', interaction_type: 'call', input_sample_rate: 16000, output_sample_rate: 16000 });
}

// ws: the browser. minute(): takes one minute from the day's allowance, or throws
export async function voiceDesk(ws, { minute, maxMs = 3 * 60e3, minuteMs = 60e3 }) {
  const say = o => ws.readyState === 1 && ws.send(JSON.stringify(o)), heard = [], halve = halver(), double = doubler();
  let up = null, over = false;
  const end = why => {
    if (over) return;
    over = true;
    clearInterval(clock);
    clearTimeout(limit);
    up?.close();
    say({ type: 'end', why, heard: heard.join(' ').slice(0, 900) });
    setTimeout(() => ws.close(), 500).unref();
  };
  const clock = setInterval(() => { try { minute(); } catch { end('time'); } }, minuteMs), limit = setTimeout(() => end('time'), maxMs);
  ws.on('close', () => { over = true; clearInterval(clock); clearTimeout(limit); up?.close(); });
  ws.on('message', (d, binary) => {
    if (!binary) return d.toString() === 'finish' && end('they stopped');
    if (up?.readyState === 1) up.send(JSON.stringify({ type: 'client.media.audio_chunk', origin: 'client', timestamp: Date.now() / 1000, audio_base64: double(d).toString('base64'), format: 'audio/wav', sample_rate: 16000 }));
  });
  try {
    const url = await address();
    if (over) return;
    up = new WebSocket(url);
  } catch (e) {
    log(e.message);
    return end('off');
  }
  up.on('open', () => (over ? up.close() : up.send(JSON.stringify({ type: 'client.action.interaction_start', origin: 'client', timestamp: Date.now() / 1000 }))));
  up.on('error', e => (log('voice desk:', e.message.slice(0, 120)), end('off')));
  up.on('close', () => end('done'));
  up.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'server.system.ping') up.send(JSON.stringify({ type: 'client.system.pong', origin: 'client', timestamp: Date.now() / 1000, event_id: m.event_id }));
    if (m.type === 'server.action.interaction_connected') say({ type: 'ready' });
    if (m.type === 'server.media.audio_chunk' && m.audio_base64 && ws.readyState === 1) ws.send(halve(Buffer.from(m.audio_base64, 'base64')));
    if (m.type === 'server.event.user_interrupt') say({ type: 'clear' });
    if (m.type === 'server.event.transcription' && String(m.content || '').trim()) {
      const line = { who: m.role === 'user' ? 'them' : 'us', text: String(m.content).trim().slice(0, 400) };
      if (line.who === 'them') heard.push(line.text);
      say({ type: 'line', ...line });
    }
    if (m.type === 'server.action.interaction_end') end('done');
  });
}
