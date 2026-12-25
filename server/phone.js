// The phone line (Vobiz): place a call, connect its sound to a Call, hang up.
import crypto from 'node:crypto';
import { config, log } from './config.js';

const api = async (method, path, body) => {
  const { id, token, base } = config.vobiz;
  const r = await fetch(`${base}/Account/${encodeURIComponent(id)}/${path}`, {
    method, signal: AbortSignal.timeout(15000),
    headers: { 'X-Auth-ID': id, 'X-Auth-Token': token, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`The phone carrier refused: ${r.status} ${(await r.text()).slice(0, 140)}`);
  return r.json().catch(() => ({}));
};
export const goodKey = k => {
  const a = Buffer.from(String(k || '')), b = Buffer.from(config.streamKey);
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
};
export async function dial(to, callId) {
  const q = new URLSearchParams({ key: config.streamKey, call: callId });
  const at = `https://${config.publicHost}/phone`;
  await api('POST', 'Call/', { from: config.vobiz.from, to, answer_url: `${at}/answer?${q}`, answer_method: 'POST', hangup_url: `${at}/hangup?${q}`, hangup_method: 'POST' });
}
export const answerXml = callId =>
  `<?xml version="1.0" encoding="UTF-8"?><Response><Stream bidirectional="true" keepCallAlive="true" contentType="audio/x-mulaw;rate=8000" extraHeaders="key=${config.streamKey},call=${callId}">wss://${config.publicHost}/phone/audio</Stream></Response>`;

// a carrier socket -> onStart(callId, transport) once, then sound
export function attach(ws, onStart) {
  let call, streamId, sid;
  const send = o => ws.readyState === 1 && ws.send(JSON.stringify(o));
  const timer = setTimeout(() => !call && ws.close(), 10000);
  ws.on('message', raw => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.event === 'start' && !call) {
      const h = {};
      const eh = typeof m.extra_headers === 'object' ? JSON.stringify(m.extra_headers) : String(m.extra_headers || '');
      for (const x of eh.replace(/["{}]/g, '').matchAll(/([\w-]+)\s*[:=]\s*([^,]+)/g)) h[x[1].replace(/^X-VH-/i, '').toLowerCase()] = x[2].trim();
      if (!goodKey(h.key)) return log('phone: a stream without our key was closed'), ws.close();
      ({ streamId, callId: sid } = m.start);
      call = onStart(h.call, {
        play: b => send({ event: 'playAudio', streamId, media: { contentType: 'audio/x-mulaw', sampleRate: 8000, payload: b.toString('base64') } }),
        clear: () => send({ event: 'clearAudio', streamId }),
        hangup: () => {
          api('DELETE', `Call/${encodeURIComponent(sid)}/`).catch(e => log('hang up:', e.message));
          setTimeout(() => ws.close(), 500);
        },
      });
      if (!call) ws.close();
    } else if (m.event === 'media') call?.hear(Buffer.from(m.media.payload, 'base64'));
  });
  ws.on('close', () => (clearTimeout(timer), call?.end('they hung up')));
  ws.on('error', e => log('phone socket', e.message));
}
