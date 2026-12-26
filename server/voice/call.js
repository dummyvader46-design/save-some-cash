// One live conversation. The transport (a phone line or a browser) gives us sound and plays ours:
//   { play(mulaw), clear(), hangup() }
// How a reply gets out fast: the reply is drafted and voiced the moment their words arrive, and held back until we are sure they
// have finished. If they carry on, the draft is thrown away unheard and a new one starts with everything they said.
import { EventEmitter } from 'node:events';
import { config, log } from '../config.js';
import { LANGS, line, handover } from '../languages.js';
import { reply, decide } from '../sarvam.js';
import { denied, quoteContext } from '../quotes.js';
import { prices, unclearPrice } from '../money.js';
import { systemPrompt, turnNote, honest, offTopic } from '../bargain.js';
import { Ears } from './stt.js';
import { Voice, keep } from './tts.js';
import { toPcm, msOf, keyTone } from './audio.js';
import { judge, pauseFor, takesFloor, isListening, wordCount } from './turns.js';
import { lineKind, whoIs, menuKey } from './who.js';

const SENTENCE = /^([\s\S]*?(?:[?!।…]+|\.(?!\d))(?=\s|$))/;

export class Call extends EventEmitter {
  constructor({ transport, facts, lang, langs, ears, voice }) {
    super();
    Object.assign(this, { transport, facts, lang, langs: langs || [...new Set([lang, 'hi-IN', 'en-IN'])] });
    this.voice = voice || new Voice();
    this.ears = ears || new Ears(facts.product);
    this.lines = [];
    this.quotes = [...(facts.earlierQuote ? [facts.earlierQuote] : [])];
    this.offers = [];
    this.heard = ''; // what they said that we haven't answered yet
    this.playEnd = 0; // when the sound we sent will have finished playing
    this.playing = []; // [{text, from, to}] sentences on their way to their ear
    this.turn = 0;
    this.nudges = 0;
    this.checks = 0; // how often we have asked who is speaking
    this.asked = {}; // what we have said to screeners and bots
    this.heardLines = new Set();
    this.latency = [];
    this.startedAt = Date.now();
    this.ears.on('start', () => this.onStart());
    this.ears.on('partial', t => this.onPartial(t));
    this.ears.on('end', () => this.onEnd());
    this.ears.on('final', f => this.onFinal(f));
    this.ears.on('dead', () => this.end('speech recognition stopped'));
    this.voice.warm(lang);
    this.limit = setTimeout(() => this.end('time limit'), config.maxCallMs);
    // they usually say hello first; if they don't, we do
    this.pickup = setTimeout(() => this.greet(), 1300);
  }
  hear(mulaw) {
    if (!this.over) this.ears.hear(toPcm(mulaw));
  }
  get speaking() {
    return Date.now() < this.playEnd;
  }
  push(who, text, extra) {
    const l = { who, text, at: Date.now() - this.startedAt, ...extra };
    this.lines.push(l);
    this.emit('line', l);
    return l;
  }
  async greet() {
    if (this.greeted || this.over) return;
    this.greeted = true;
    clearTimeout(this.pickup);
    this.heard = '';
    await this.fixed(this.facts.greeting || line(this.lang, 'hello', this.facts.product));
  }
  // a line made ahead of time
  async fixed(text, lang = this.lang) {
    const turn = ++this.turn;
    this.dropDraft();
    const audio = await keep(text, lang).catch(() => null);
    if (!audio || turn !== this.turn || this.over) return;
    this.push('us', text);
    this.sound(audio, this.playing[this.playing.push({ text, from: 0, to: 0 }) - 1]);
    this.watchSilence();
  }
  sound(audio, sentence) {
    const now = Date.now();
    this.playEnd = Math.max(now, this.playEnd);
    sentence.from ||= this.playEnd;
    this.playEnd += msOf(audio.length);
    sentence.to = this.playEnd;
    this.transport.play(audio);
  }

  // ---- hearing them ----
  onStart() {
    this.theyTalk = true;
    this.startAt = Date.now();
    clearTimeout(this.quiet);
    clearTimeout(this.gate);
    if (!this.greeted) clearTimeout(this.pickup);
    // a cough or a horn starts "speech" that never turns into words: carry on as if it had not happened
    clearTimeout(this.noise);
    this.noise = setTimeout(() => {
      this.theyTalk = false;
      this.afterSound();
    }, 2500);
  }
  onPartial(t) {
    if (this.speaking && this.greeted && takesFloor(t, Date.now() - this.startAt)) this.stopTalking(t);
  }
  onEnd() {
    this.theyTalk = false;
    this.endAt = Date.now();
    clearTimeout(this.noise);
    this.noise = setTimeout(() => this.afterSound(), 700); // no words came with that sound
  }
  afterSound() {
    if (!this.greeted) this.greet();
    else if (this.draft && !this.draft.started) this.openGate(200);
    else this.watchSilence();
  }
  onFinal({ text, lang, sure }) {
    if (text?.trim()) this.emit('activity', { service: config.sttModel, result: 'Speech transcribed', lang: lang || this.lang });
    clearTimeout(this.noise);
    if (this.over) return;
    if (!text) return this.afterSound();
    if (!isListening(text)) clearTimeout(this.ending); // "wait, wait, take it for 21": the call isn't over after all
    const again = wordCount(text) >= 6 && this.heardLines.has(text); // people don't repeat a long sentence word for word; recordings do
    this.heardLines.add(text);
    const kind = lineKind(text) || (again ? 'queue' : '');
    if (kind) return this.notAPerson(kind, text);
    if (this.waiting || (!this.greeted && wordCount(text) > 6)) return this.checkPerson(text);
    this.follow(lang, sure, text);
    this.nudges = 0;
    if (!this.greeted) {
      this.push('shop', text);
      return this.greet();
    }
    if (this.speaking) {
      const now = this.playing.find(s => Date.now() < s.to);
      const nearlyDone = this.playEnd - Date.now() < 500;
      if (!takesFloor(text, 0) && !(nearlyDone && /\?\s*$/.test(now?.text || ''))) {
        this.push('shop', text, { aside: true });
        return;
      }
      if (!nearlyDone) this.stopTalking(text);
    }
    this.sure = this.quotes.length;
    const said = denied(text) ? [] : prices(text, Math.max(100, (this.facts.onlinePrice || 0) * 0.3));
    this.quotes.push(...said.filter(n => !this.facts.onlinePrice || n < this.facts.onlinePrice * 3));
    const incomplete = !said.length && prices(text, 1).some(n => n >= 20 && n < 100);
    this.unsure = incomplete || unclearPrice(text) || (said.length > 0 && this.quotes.length === this.sure);
    if (this.quotes.length > this.sure) this.emit('quote', this.quotes.at(-1));
    this.push('shop', text);
    this.heard = (this.heard + ' ' + text).trim();
    this.answer();
  }
  // ---- something other than a shopkeeper ----
  // A recording is never bargained with. We stay quiet, ask once for a person where something can hear us, press a key in a menu,
  // and start afresh when someone real comes on.
  notAPerson(kind, text) {
    if (text) this.push('auto', text, { aside: true });
    this.stopTalking(kind);
    this.turn++;
    this.dropDraft();
    this.heard = '';
    this.greeted = true;
    this.onHold = false;
    clearTimeout(this.pickup);
    clearTimeout(this.quiet);
    log('not a person:', kind);
    this.emit('auto', kind);
    if (kind === 'gone' || kind === 'voicemail') return this.end(kind);
    if (!this.waiting) this.patience = setTimeout(() => this.end('nobody came on'), config.maxWaitMs);
    this.waiting = kind;
    if (kind === 'menu') {
      this.menu = `${this.menu || ''} ${text || ''}`;
      clearTimeout(this.menuTimer);
      this.menuTimer = setTimeout(() => this.press(), 1500); // the last option is often the right one: hear them all
    } else if (kind === 'screener' || kind === 'bot') {
      this.asked[kind] = (this.asked[kind] || 0) + 1;
      if (this.asked[kind] === 1 || (kind === 'bot' && this.asked.bot === 2)) this.fixed(...handover(this.lang, kind, this.facts.product));
      else if (kind === 'bot') this.end('only a bot');
    }
  }
  press() {
    const key = menuKey(this.menu, LANGS[this.lang].name);
    this.menu = '';
    if (!key || this.over) return;
    if ((this.presses = (this.presses || 0) + 1) > 3) return this.end('nobody came on');
    this.push('us', `(pressed ${key})`, { aside: true });
    this.sound(keyTone(key), { text: '' });
  }
  async checkPerson(text) {
    const before = this.lines.findLast(l => l.who === 'auto')?.text || '';
    const kind = await whoIs(text, before);
    if (this.over) return;
    if (kind) return this.notAPerson(kind, text);
    clearTimeout(this.patience);
    clearTimeout(this.menuTimer);
    const waited = this.waiting;
    this.waiting = null;
    this.push('shop', text);
    if (!waited) return this.greet();
    this.emit('person');
    this.heard = '';
    this.fixed(this.facts.greeting || line(this.lang, 'hello', this.facts.product));
  }
  // They switched language: so do we, once it is clear. Saaras can listen for one language or for all, not for a few, so the
  // short list is kept here: a word mislabelled as anything outside it never moves the call.
  follow(lang, sure, text) {
    const l = /-/.test(lang) ? lang : lang && `${lang}-IN`;
    if (!this.langs.includes(l)) return;
    if (l === this.lang) return (this.other = null);
    if (sure < 0.85 || wordCount(text) < 4) return;
    if (this.other === l || wordCount(text) >= 6) {
      this.lang = l;
      this.other = null;
      this.voice.warm(l);
      this.emit('lang', l);
    } else this.other = l;
  }
  stopTalking(why) {
    if (!this.speaking) return;
    const now = Date.now();
    this.transport.clear();
    this.playEnd = 0;
    this.turn++;
    this.dropDraft();
    // remember only what reached their ear
    const cut = this.playing.filter(s => s.from < now);
    const last = cut.at(-1);
    const whole = cut.filter(s => s.to <= now).map(s => s.text);
    if (last && last.to > now) {
      const words = last.text.split(' ');
      whole.push(words.slice(0, Math.max(1, Math.round((words.length * (now - last.from)) / (last.to - last.from)))).join(' ') + '...');
    }
    const l = this.lines.findLast(l => l.who === 'us');
    if (l && whole.length) l.text = whole.join(' ');
    this.playing = [];
    this.emit('cut', l);
    log('interrupted by:', why.slice(0, 60));
  }

  // ---- answering ----
  dropDraft() {
    this.draft?.stop.abort();
    this.draft = null;
    clearTimeout(this.gate);
    clearTimeout(this.filler);
  }
  messages() {
    const m = [{ role: 'system', content: systemPrompt(this.facts, this.lang) }];
    for (const l of this.lines) {
      if (l.aside) continue;
      const role = l.who === 'us' ? 'assistant' : 'user';
      if (m.at(-1).role === role) m.at(-1).content += ' ' + l.text;
      else m.push({ role, content: l.text });
    }
    if (m[1]?.role === 'assistant') m.splice(1, 0, { role: 'user', content: '(the shop picks up)' });
    const context = quoteContext(this.lines, this.facts);
    if (context.stop) {
      m.push({ role: 'system', content: context.instruction + ' Speak without any price or amount. This takes precedence over the usual closing checklist.' });
      return { m, offer: null, noPrice: true, closeHindi: context.closeHindi, askHindi: context.askHindi };
    }
    const { note, offer } = turnNote(this.facts, this.quotes, this.offers, this.lang, this.unsure);
    const competitor = this.facts.rival?.price;
    const listed = this.facts.onlinePrice;
    const source = this.facts.source;
    const quote = this.quotes.at(-1);
    if (this.lang === 'hi-IN' && !this.offers.length && offer && offer < quote &&
        listed > 0 && quote >= listed * 0.95 && (!competitor || competitor >= listed) &&
        ['Amazon', 'Flipkart'].includes(source)) {
      m.push({ role: 'system', content: 'The listed rate is close. Use only the verified listing, once, in spoken Hindi: ' + source + ' पर ' + listed + ' रुपये में मिल रहा है। आपको इसलिए फोन किया कि शायद आपके यहाँ थोड़ा सस्ता मिल जाए। Then ask for exactly ' + offer + ' rupees. Keep it brief.' });
    }
    if (this.lang === 'hi-IN' && offer && !this.offers.length && competitor && competitor < this.quotes.at(-1) && offer < competitor && this.facts.rival.practice) {
      return { m, offer, comparison: competitor };
    }
    if (m.at(-1).role === 'user') m.at(-1).content += `\n${note}`;
    return { m, offer };
  }
  async answer() {
    this.dropDraft();
    const turn = ++this.turn;
    const d = (this.draft = { stop: new AbortController(), sentences: [], open: false, turn });
    this.write(d);
    const ours = this.lines.findLast(l => l.who === 'us')?.text || '';
    const checkedAt = Date.now();
    const inspect = async (...args) => {
      const decision = await decide(...args);
      this.emit('activity', { service: config.judgeModel, result: decision ? 'Pause assessed' : 'Used local pause rules', lang: this.lang, ms: Date.now() - checkedAt });
      return decision;
    };
    const ending = quoteContext(this.lines, this.facts).closeHindi;
    const v = ending ? { done: 1 } : await judge(ours, this.heard, inspect, this.checks++ < 4);
    if (this.draft !== d) return;
    // A frustrated customer correcting the product is still the same human.
    const continuing = this.lines.some(l => l.who === 'us' && !l.aside && l.text && l.text !== this.facts.greeting) &&
      /(?:repeat|galat|wrong product|galti|kis cheez|kyon|kyun|kya bol|बात कर|गलत|बार बार|क्यों|what do you mean)/iu.test(this.heard);
    if (v.who && !continuing) {
      const l = this.lines.findLast(l => l.who === 'shop');
      Object.assign(l, { who: 'auto', aside: true });
      this.quotes.length = this.sure; // a price read out by a machine is not an offer
      return this.notAPerson(v.who);
    }
    if (v.hold && !quoteContext(this.lines, this.facts).stop) {
      if (this.onHold) {
        this.dropDraft();
        this.heard = '';
        return this.watchSilence();
      }
      this.heard = '';
      this.onHold = true;
      return this.fixed(line(this.lang, 'hold'));
    }
    this.onHold = false;
    const grace = /^(haan|ha|yes|ji|हाँ|जी|matlab|मतलब)[.!। ]*$/i.test(this.heard.trim()) ? 1150 : /(?:lekin|magar|aur|toh|but|and|लेकिन|और|तो)[,.। ]*$/iu.test(this.heard.trim()) ? 1100 : 150;
    this.openGate(Math.max(grace, pauseFor(v.done)) - (Date.now() - (this.endAt || Date.now())));
  }
  openGate(ms) {
    clearTimeout(this.gate);
    const d = this.draft;
    if (!d) return;
    this.gate = setTimeout(() => {
      if (this.draft !== d || this.theyTalk) return; // still talking: the next words start a new draft
      d.open = true;
      this.heard = '';
      // thinking out loud beats dead air, but only when the wait is real
      this.filler = setTimeout(async () => {
        const a = !d.started && this.draft === d && (await keep(line(this.lang, 'think'), this.lang).catch(() => null));
        if (a && !d.started && this.draft === d && !this.theyTalk) this.sound(a, { text: '' });
      }, 900);
      this.deliver(d);
    }, Math.max(0, ms));
  }
  async write(d) {
    const { m, offer, noPrice, closeHindi, comparison, askHindi } = this.messages();
    d.offer = offer;
    let buf = '';
    const add = text => {
      const t = text.replace(/\[[^\]]*\]|[*_#`]/g, '').replace(/\s+/g, ' ').trim();
      if (!t) return;
      if (noPrice && prices(t).length) return;
      if (!honest(t, this.facts, this.quotes)) return log('not spoken, price is not real:', t);
      if (offTopic(t, this.facts, this.lines)) return log('not spoken, off topic:', t);
      const s = { text: t, parts: [], done: false };
      d.sentences.push(s);
      const voiceStart = Date.now();
      const language = this.lang;
      this.voice
        .say(t, language, b => {
          if (!s.parts.length) this.emit('activity', {
            service: config.tts === 'google' ? 'Google TTS' : config.streamVoice && language !== 'od-IN' ? config.streamVoice : 'Bulbul',
            result: 'First audio received', lang: language, ms: Date.now() - voiceStart
          });
          s.parts.push(b);
          this.deliver(d);
        }, d.stop.signal)
        .catch(e => log('voice:', e.message))
        .finally(() => ((s.done = true), this.deliver(d)));
    };
    try {
      if (closeHindi && (this.lang === 'hi-IN' || /End this call now/.test(m.at(-1)?.content || ''))) {
        d.end = true;
        add(this.lang === 'hi-IN' ? closeHindi : line(this.lang, 'bye'));
        d.written = true;
        return this.deliver(d);
      }
      if (askHindi && this.lang === 'hi-IN') {
        add(askHindi);
        d.written = true;
        return this.deliver(d);
      }
      if (comparison) {
        add('एक और दुकान पर ' + comparison.toLocaleString('en-IN') + ' रुपये में मिल रहा है।');
        add(offer.toLocaleString('en-IN') + ' में कर देंगे क्या?');
        d.written = true;
        return this.deliver(d);
      }
      const requested = Date.now();
      let firstToken = true;
      for await (const t of reply(m, d.stop.signal)) {
        if (firstToken && t) {
          firstToken = false;
          this.emit('activity', { service: config.replyModel, result: 'First reply text received', lang: this.lang, ms: Date.now() - requested });
        }
        buf += t;
        for (let x; (x = buf.match(SENTENCE)); buf = buf.slice(x[0].length)) {
          if (/\[END\]?/i.test(x[0])) d.end = true;
          add(x[0]);
        }
      }
    } catch (e) {
      if (d.stop.signal.aborted) return;
      log('reply failed:', e.message);
      d.failed = true;
    }
    if (/\[END/i.test(buf)) d.end = true;
    add(buf.replace(/\[END.*$/i, ''));
    d.written = true;
    this.deliver(d);
  }
  // play whatever is ready, in order, once the gate is open
  deliver(d) {
    if (!d.open || this.draft !== d || this.over || (!d.started && this.theyTalk)) return;
    for (const s of d.sentences) {
      while (s.parts.length) {
        if (!d.started) {
          d.started = true;
          clearTimeout(this.filler);
          this.playing = [];
          d.line = this.push('us', '');
          if (this.endAt) {
            const elapsed = Date.now() - this.endAt;
            this.latency.push(elapsed);
            this.emit('latency', elapsed);
          }
        }
        if (!s.shown) {
          s.shown = this.playing[this.playing.push({ text: s.text, from: 0, to: 0 }) - 1];
          d.line.text = (d.line.text + ' ' + s.text).trim();
          this.emit('line', d.line);
        }
        this.sound(s.parts.shift(), s.shown);
      }
      if (!s.done) return;
    }
    if (!d.written) return;
    this.draft = null;
    clearTimeout(this.filler);
    if (!d.started) return this.fixed(line(this.lang, 'nudge')); // nothing usable came back: keep the line alive
    if (d.offer && prices(d.line.text).includes(d.offer)) {
      this.offers.push(d.offer);
      this.emit('offer', d.offer);
    }
    if (d.end) return (this.ending = setTimeout(() => this.end('finished'), this.playEnd - Date.now() + 900));
    this.watchSilence();
  }
  watchSilence() {
    clearTimeout(this.quiet);
    if (this.over || !this.greeted || this.waiting) return;
    const wait = Math.max(0, this.playEnd - Date.now()) + (this.onHold ? 45000 : 6000);
    this.quiet = setTimeout(() => {
      if (this.theyTalk || this.speaking || this.draft) return this.watchSilence();
      if (this.ending) return;
      this.onHold = false;
      if (++this.nudges > 2) return this.end('no reply');
      this.fixed(line(this.lang, 'nudge'));
    }, wait);
  }
  end(why) {
    if (this.over) return;
    this.over = true;
    this.why = why;
    for (const t of [this.limit, this.pickup, this.quiet, this.noise, this.ending, this.patience, this.menuTimer]) clearTimeout(t);
    this.dropDraft();
    this.ears.close();
    this.voice.close();
    this.transport.hangup();
    this.lines = this.lines.filter(l => l.text);
    this.emit('end', { why, lines: this.lines, quotes: this.quotes, lang: this.lang, seconds: Math.round((Date.now() - this.startedAt) / 1000), latency: this.latency });
  }
}
export const prepare = (facts, lang) => {
  keep(facts.greeting || line(lang, 'hello', facts.product), lang);
  for (const k of ['nudge', 'hold', 'think']) keep(line(lang, k), lang);
};
export { isListening };
