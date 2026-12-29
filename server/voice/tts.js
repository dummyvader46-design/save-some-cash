// The voice. say(text, lang, push, signal): audio is pushed as it is made, so the first word plays before the sentence is finished.
import { WebSocket } from 'ws';
import { config, log } from '../config.js';

// One voice on every call, whatever the language, so it stays the same person when the language changes mid-call
const SPEAKER = 'ishita_hi_ads_informal';
const BULBUL = 'bulbul:v4-flash'; // speaks all 11 languages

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

// A feeling for one line, as a cue the main voice acts on and never reads out: gently pleading when she asks for less, warm when she
// says hello or thank you. Most lines get none, so it never sounds put on. The backup voice has no such cues, so it gets the plain words.
const CUES = { coax: '<sad>', warm: '<happy>' };
const acted = (text, mood, model) => (model !== BULBUL && CUES[mood] ? CUES[mood] + text : text);

// The main voice can stop working: its access can end, or it can have a bad minute. Then Bulbul v4 Flash says the line instead,
// in the same speaker's voice, and keeps the job for five minutes before the main voice is tried again.
let backupUntil = 0;
const voiceNow = () => (!config.streamVoice || Date.now() < backupUntil ? BULBUL : config.streamVoice);
export const mainVoiceBack = () => (backupUntil = 0);
const useBackup = why => {
  if (Date.now() >= backupUntil) log('voice: using the backup,', why.replaceAll(config.streamVoice || '-', 'the voice'));
  backupUntil = Date.now() + 5 * 60e3;
};

// The voice refuses too many requests at once ("429"), so they take turns: sentences for a live call first, lines made ahead of time after
const AT_ONCE = 3;
let busy = 0;
const urgent = [], later = [];
const turn = now => new Promise(go => (busy < AT_ONCE ? (busy++, go()) : (now ? urgent : later).push(go)));
const next = () => {
  const go = urgent.shift() || later.shift();
  go ? go() : busy--;
};
async function streamSay(text, lang, push, signal, mood) {
  await turn(!!signal);
  try {
    if (signal?.aborted) return;
    let begun = false;
    const out = b => ((begun = true), push(b));
    for (let tries = 0; ; tries++) {
      const model = voiceNow();
      try {
        return await streamOnce(acted(text, mood, model), lang, out, signal, model);
      } catch (e) {
        if (signal?.aborted) throw e;
        const full = /^voice 429/.test(e.message);
        if (full && tries < 3) await new Promise(r => setTimeout(r, 300 * 2 ** tries));
        else if (model !== BULBUL) {
          useBackup(e.message);
          if (begun) throw e; // half the line is out already, so it isn't said twice. The next line uses the backup
        } else throw e;
      }
    }
  } finally {
    next();
  }
}
// A Sarvam voice that streams over plain HTTP: one request per sentence, raw phone-format audio back.
async function streamOnce(text, lang, push, signal, model) {
  const slow = new AbortController();
  const timer = setTimeout(() => slow.abort(new Error('voice: no audio in 8 s')), 8000);
  try {
    const r = await fetch(`${config.sarvamHttp}/text-to-speech/stream`, {
      method: 'POST',
      signal: AbortSignal.any([slow.signal, ...(signal ? [signal] : [])]),
      headers: { 'api-subscription-key': config.sarvamKey, 'content-type': 'application/json' },
      body: JSON.stringify({ text, language_code: lang, model, speaker: SPEAKER, speech_sample_rate: 8000, output_audio_codec: 'mulaw' }),
    });
    if (!r.ok) throw new Error(`voice ${r.status}: ${(await r.text()).replaceAll(model, 'the voice').slice(0, 160)}`);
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

// A streamed WAV says "length unknown", and some browsers then won't play it or never say it ended. We have it all, so fill the length in
export function wholeWav(b) {
  const data = b.indexOf('data', 12, 'latin1');
  if (b.toString('latin1', 0, 4) !== 'RIFF' || data < 0 || data > 200) return b;
  b.writeUInt32LE(b.length - 8, 4);
  b.writeUInt32LE(b.length - data - 8, data + 4);
  return b;
}
// the chat's voice, in full quality for a browser. It waits its turn behind live calls
export async function speech(text, lang) {
  await turn(false);
  try {
    const make = async model => {
      const r = await fetch(`${config.sarvamHttp}/text-to-speech/stream`, {
        method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'api-subscription-key': config.sarvamKey, 'content-type': 'application/json' },
        body: JSON.stringify({ text, language_code: lang, model, speaker: SPEAKER, speech_sample_rate: 24000, output_audio_codec: 'wav' }),
      });
      if (!r.ok) throw Object.assign(new Error(`voice ${r.status}`), { code: 'VOICE' });
      return wholeWav(Buffer.from(await r.arrayBuffer()));
    };
    const model = voiceNow();
    try {
      return await make(model);
    } catch (e) {
      if (model === BULBUL) throw e;
      useBackup(e.message);
      return await make(BULBUL);
    }
  } finally {
    next();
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
      const ws = new WebSocket(`${config.sarvamWs}/text-to-speech/ws?model=${encodeURIComponent(BULBUL)}&send_completion_event=true`, { headers: { 'api-subscription-key': config.sarvamKey } });
      this.all.add(ws);
      const ping = setInterval(() => ws.readyState === 1 && ws.send('{"type":"ping"}'), 20000);
      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'config', data: { language_code: lang, speaker: SPEAKER, speech_sample_rate: '8000', output_audio_codec: 'mulaw', min_buffer_size: 30 } }));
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
  async say(text, lang, push, signal, mood) {
    if (signal?.aborted) return;
    // Pronounce this brand as a word while leaving the transcript unchanged.
    text = text.replace(/\bSPARX\b/gi, lang === 'hi-IN' ? 'स्पार्क्स' : 'Sparks');
    if (config.tts === 'google') return googleSay(text, lang, push, signal);
    if (config.streamVoice) return streamSay(text, lang, push, signal, mood);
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
export function keep(text, lang, mood = '') {
  const k = `${config.tts}|${config.streamVoice}|${lang}|${mood}|${text}`;
  if (!kept.has(k)) {
    if (kept.size > 400) kept.delete(kept.keys().next().value);
    const v = new Voice();
    const parts = [];
    const p = v.say(text, lang, b => parts.push(b), undefined, mood).then(() => Buffer.concat(parts)).finally(() => v.close());
    kept.set(k, p);
    p.catch(e => (kept.delete(k), log('voice line not made:', e.message)));
  }
  return kept.get(k);
}
