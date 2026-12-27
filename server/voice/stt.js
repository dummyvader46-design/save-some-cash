// The ears: Saaras over Sarvam's realtime socket, told which language the call is in and told again when that changes. Left to guess,
// it called everything English, so the call never knew when to switch. It is not given the product's name as a hint: on a cough or half a word it would "hear" the whole name.
// Hindi and English arrive in Roman letters, where our price reader knows the number words; the others in their own script, with
// prices as digits. Emits start / partial / end / final.
import { EventEmitter } from 'node:events';
import { WebSocket } from 'ws';
import { config, log } from '../config.js';

// Saaras's realtime socket calls Odia or-IN; everything else at Sarvam calls it od-IN
const hearing = lang => ({ language_code: lang === 'od-IN' ? 'or-IN' : lang, mode: ['hi-IN', 'en-IN'].includes(lang) ? 'translit' : 'codemix' });

export class Ears extends EventEmitter {
  constructor(lang = 'hi-IN') {
    super();
    this.queue = [];
    this.frames = [];
    this.tries = 0;
    this.lang = lang;
    this.connect();
  }
  connect() {
    const opened = this.lang;
    const q = new URLSearchParams({
      model: config.sttModel, ...hearing(this.lang), stream_type: 'fast', endpointing: 'vad',
      encoding: 'linear16', sample_rate: '8000', silence_duration_ms: '250', min_speech_duration_ms: '150',
    });
    const ws = (this.ws = new WebSocket(`${config.sarvamWs}/speech-to-text-realtime/ws?${q}`, { headers: { 'api-subscription-key': config.sarvamKey } }));
    ws.on('open', () => {
      this.queue.splice(0).forEach(m => ws.send(m));
      if (this.lang !== opened) this.setLang(this.lang); // it changed while the line was opening
      this.ping = setInterval(() => ws.readyState === 1 && ws.send('{"event":"ping"}'), 20000);
    });
    ws.on('message', raw => {
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      const type = m.type || m.event;
      if (type === 'session.begin') this.tries = 0;
      if (type === 'vad.speech_start') this.emit('start');
      else if (type === 'vad.speech_end') this.emit('end');
      else if (type === 'transcript.partial') this.emit('partial', String(m.text || '').trim());
      else if (type === 'transcript.final') this.emit('final', { text: String(m.text || '').trim(), lang: m.language || '', sure: m.language_confidence ?? 0 });
      else if (type === 'error') log('stt error', m.code, String(m.message).slice(0, 120));
    });
    ws.on('error', e => log('stt socket', e.message));
    ws.on('close', code => {
      clearInterval(this.ping);
      if (this.closed) return;
      if (++this.tries > 3 || code === 1003) return this.emit('dead', code);
      setTimeout(() => !this.closed && this.connect(), 250 * this.tries);
    });
  }
  // from their next sentence on
  setLang(lang) {
    this.lang = lang;
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ event: 'config.update', ...hearing(lang) }));
  }
  // 20 ms of 16-bit PCM at a time; sent 100 ms at a time
  hear(pcm) {
    this.frames.push(pcm);
    if (this.frames.length < 5) return;
    const m = JSON.stringify({ event: 'audio_input', audio: Buffer.concat(this.frames.splice(0)).toString('base64') });
    if (this.ws.readyState === 1) this.ws.send(m);
    else if (this.queue.length < 50) this.queue.push(m);
  }
  close() {
    this.closed = true;
    clearInterval(this.ping);
    if (this.ws.readyState === 1) this.ws.send('{"event":"end"}');
    this.ws.close();
  }
}
