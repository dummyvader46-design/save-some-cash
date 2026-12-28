// The voice. say(text, lang, push, signal): audio is pushed as it is made, so the first word plays before the sentence is finished.
import { WebSocket } from 'ws';
import { config, log } from '../config.js';

// Bulbul v4 Flash voices made for conversation in that language; the others use v3's all-round voice
const SPEAKERS = { 'hi-IN': 'ashutosh_hi_conversational', 'en-IN': 'ashutosh_hi_conversational', 'kn-IN': 'chetan_kn_conversation', 'mr-IN': 'nilesh_mr_conversation', 'ta-IN': 'aravind_ta_ads', 'te-IN': 'tarun_te_narration' };
const bulbul = lang => (SPEAKERS[lang] ? { model: 'bulbul:v4-flash', speaker: SPEAKERS[lang] } : { model: 'bulbul:v3', speaker: 'shubh' });

let client;
// Google's library takes seconds to get ready, so the server does it when it starts, not on someone's first call
export const wake = () =>
  (client ||= import('@google-cloud/text-to-speech').then(async m => {
    const c = new (m.default || m).v1.TextToSpeechClient({ apiKey: config.googleTtsKey });
    await c.initialize();
    return c;
  }));
async function googleSay(text, lang, push, signal) {
  const google = await wake();
  return new Promise((resolve, reject) => {
    const st = google.streamingSynthesize();
    const stop = () => (st.destroy(), resolve());
    signal?.addEventListener('abort', stop, { once: true });
    const over = fn => x => (signal?.removeEventListener('abort', stop), fn(x));
    st.on('data', d => d.audioContent?.length && !signal?.aborted && push(Buffer.from(d.audioContent)));
    st.on('error', over(e => (signal?.aborted ? resolve() : reject(e))));
    st.on('end', over(resolve));
    st.write({ streamingConfig: { voice: { languageCode: lang, name: `${lang}-${config.googleVoice}` }, streamingAudioConfig: { audioEncoding: 'MULAW', sampleRateHertz: 8000 } } });
    st.write({ input: { text } });
    st.end();
  });
}

const MORE = { 'bn-IN': 'arnab_bn_conversation', 'gu-IN': 'bhavik_gu_conversation', 'ml-IN': 'sreejith_ml_customer', 'pa-IN': 'anand_pa_conversation' };
// The voice refuses too many requests at once ("429"), so they take turns: sentences for a live call first, lines made ahead of time after
const AT_ONCE = 3;
let busy = 0;
const urgent = [], later = [];
const turn = now => new Promise(go => (busy < AT_ONCE ? (busy++, go()) : (now ? urgent : later).push(go)));
const next = () => {
  const go = urgent.shift() || later.shift();
  go ? go() : busy--;
};
async function streamSay(text, lang, push, signal) {
  await turn(!!signal);
  try {
    if (signal?.aborted) return;
    for (let tries = 0; ; tries++) {
      try {
        return await streamOnce(text, lang, push, signal);
      } catch (e) {
        if (!/^voice 429/.test(e.message) || tries >= 3 || signal?.aborted) throw e;
        await new Promise(r => setTimeout(r, 300 * 2 ** tries));
      }
    }
  } finally {
    next();
  }
}
// A Sarvam voice that streams over plain HTTP: one request per sentence, raw phone-format audio back.
async function streamOnce(text, lang, push, signal) {
  const slow = new AbortController();
  const timer = setTimeout(() => slow.abort(new Error('voice: no audio in 8 s')), 8000);
  try {
    const r = await fetch(`${config.sarvamHttp}/text-to-speech/stream`, {
      method: 'POST',
      signal: AbortSignal.any([slow.signal, ...(signal ? [signal] : [])]),
      headers: { 'api-subscription-key': config.sarvamKey, 'content-type': 'application/json' },
      body: JSON.stringify({ text, language_code: lang, model: config.streamVoice, speaker: SPEAKERS[lang] || MORE[lang], speech_sample_rate: 8000, output_audio_codec: 'mulaw' }),
    });
    if (!r.ok) throw new Error(`voice ${r.status}: ${(await r.text()).replaceAll(config.streamVoice, 'the voice').slice(0, 160)}`);
    for await (const b of r.body) {
      clearTimeout(timer);
      if (signal?.aborted) return;
      push(Buffer.from(b));
    }
  } catch (e) {
    if (!signal?.aborted) throw e;
  } finally {
    clearTimeout(timer);
  }
}

// One Voice per call. Sarvam: sockets stay open between sentences, each says one sentence at a time.
export class Voice {
  constructor() {
    this.idle = new Map(); // language -> free sockets
    this.all = new Set();
  }
  warm(lang) {
    if (config.tts !== 'google' && !config.streamVoice) for (let i = 0; i < 2; i++) this.open(lang).then(ws => this.release(lang, ws), () => {});
  }
  open(lang) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`${config.sarvamWs}/text-to-speech/ws?model=${encodeURIComponent(bulbul(lang).model)}&send_completion_event=true`, { headers: { 'api-subscription-key': config.sarvamKey } });
      this.all.add(ws);
      const ping = setInterval(() => ws.readyState === 1 && ws.send('{"type":"ping"}'), 20000);
      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'config', data: { language_code: lang, speaker: bulbul(lang).speaker, speech_sample_rate: '8000', output_audio_codec: 'mulaw', min_buffer_size: 30 } }));
        resolve(ws);
      });
      ws.on('error', reject);
      ws.on('close', () => {
        clearInterval(ping);
        this.all.delete(ws);
        this.idle.set(lang, (this.idle.get(lang) || []).filter(w => w !== ws));
      });
    });
  }
  release(lang, ws) {
    if (this.closed) return ws.terminate();
    this.idle.set(lang, [...(this.idle.get(lang) || []), ws]);
  }
  async say(text, lang, push, signal) {
    if (signal?.aborted) return;
    // Pronounce this brand as a word while leaving the transcript unchanged.
    text = text.replace(/\bSPARX\b/gi, lang === 'hi-IN' ? 'स्पार्क्स' : 'Sparks');
    if (config.tts === 'google') return googleSay(text, lang, push, signal);
    if (config.streamVoice && lang !== 'od-IN') return streamSay(text, lang, push, signal);
    const ws = (this.idle.get(lang) || []).shift() || (await this.open(lang));
    return new Promise((resolve, reject) => {
      const finish = (fn, x, keep) => {
        clearTimeout(timer);
        ws.off('message', onMessage);
        ws.off('close', onClose);
        signal?.removeEventListener('abort', onAbort);
        keep ? this.release(lang, ws) : ws.terminate();
        fn(x);
      };
      let timer = setTimeout(() => finish(reject, new Error('voice: no audio in 3 s')), 3000);
      const onAbort = () => finish(resolve); // a socket can't be told to stop mid-sentence, so it is dropped
      const onClose = () => finish(reject, new Error('voice: socket closed'));
      const onMessage = raw => {
        const m = JSON.parse(raw);
        if (m.type === 'audio') {
          clearTimeout(timer);
          timer = setTimeout(() => finish(resolve), 8000);
          push(Buffer.from(m.data.audio, 'base64'));
        } else if (m.type === 'event' && m.data?.event_type === 'final') finish(resolve, undefined, true);
        else if (m.type === 'error') finish(reject, new Error(`voice: ${JSON.stringify(m.data).slice(0, 160)}`));
      };
      ws.on('message', onMessage);
      ws.on('close', onClose);
      signal?.addEventListener('abort', onAbort, { once: true });
      ws.send(JSON.stringify({ type: 'text', data: { text } }));
      ws.send('{"type":"flush"}');
    });
  }
  close() {
    this.closed = true;
    for (const ws of this.all) ws.terminate();
  }
}

// fixed lines (greeting, "hello?") are made once and kept, so they play with no wait
const kept = new Map();
export function keep(text, lang) {
  const k = `${config.tts}|${config.streamVoice}|${lang}|${text}`;
  if (!kept.has(k)) {
    if (kept.size > 400) kept.delete(kept.keys().next().value);
    const v = new Voice();
    const parts = [];
    const p = v.say(text, lang, b => parts.push(b)).then(() => Buffer.concat(parts)).finally(() => v.close());
    kept.set(k, p);
    p.catch(e => (kept.delete(k), log('voice line not made:', e.message)));
  }
  return kept.get(k);
}
