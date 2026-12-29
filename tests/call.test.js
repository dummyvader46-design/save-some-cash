import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import { fakeSarvam, until, wait } from './fakes.js';
let S, Call;
before(async () => {
  S = await fakeSarvam();
  Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(os.tmpdir() + '/ssc-'), SARVAM_API_KEY: 'x', TTS_PROVIDER: 'sarvam', SARVAM_HTTP: `http://127.0.0.1:${S.port}`, SARVAM_WS: `ws://127.0.0.1:${S.port}` });
  ({ Call } = await import('../server/voice/call.js'));
});
after(() => S.close());
async function start(facts = {}) {
  const n = S.stt.length;
  const t = { bytes: 0, clears: 0, hung: 0 };
  const call = new Call({ lang: 'hi-IN', facts: { product: 'iPhone 16', title: 'iPhone 16', onlinePrice: 69900, ...facts }, transport: { play: b => (t.bytes += b.length), clear: () => t.clears++, hangup: () => t.hung++ } });
  await until(() => S.stt[n]);
  const ws = S.stt[n];
  return { call, t, say: (x, o) => S.say(x, { ws, ...o }), us: () => call.lines.filter(l => l.who === 'us') };
}
const quiet = c => until(() => !c.call.speaking && !c.call.draft, 4000, 'quiet');

test('greets after their hello, answers fast, knows the price', async () => {
  S.reply = () => 'अच्छा जी, 65,000 में हो जाएगा क्या?';
  const c = await start();
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  assert.match(c.us()[0].text, /iPhone 16/);
  await quiet(c);
  await c.say('हाँ मिल जाएगा, 71,000 का है।');
  await until(() => c.us().length === 2);
  assert.deepEqual(c.call.quotes, [71000]);
  assert.ok(c.call.latency[0] < 2000, `took ${c.call.latency[0]} ms`); // about 100 ms here; a busy test machine needs room
  assert.match(S.chats.at(-1).at(-1).content, /ask for ₹65,000/);
  assert.deepEqual(c.call.offers, [65000]);
  c.call.end('test');
});
test('speaks first when nobody says hello', async () => {
  const c = await start();
  await until(() => c.us().length === 1, 2500);
  c.call.end('test');
});
test('"haan" while it talks does not stop it; real words do', async () => {
  S.reply = () => 'जी मैं एक कस्टमर के लिए पूछ रहा हूँ और उनको आज ही लेना है।';
  const c = await start();
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  S.msPerChar = 40;
  await c.say('बोलिए क्या चाहिए आपको');
  await until(() => c.us().length === 2);
  await wait(200);
  await c.say('हाँ');
  await wait(60);
  assert.equal(c.t.clears, 0);
  await c.say('नहीं नहीं सुनिए वो मॉडल नहीं है');
  assert.equal(c.t.clears, 1);
  assert.match(c.us()[1].text, /\.\.\.$/); // it remembers only what they heard
  S.msPerChar = 0;
  c.call.end('test');
});
test('waits when they are mid-sentence, then answers all of it once', async () => {
  S.judge = s => ({ done: /71/.test(s.shopkeeper_said) ? 0.95 : 0.1, hold: 0 });
  S.reply = () => 'ठीक है।';
  const c = await start();
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('देखिए उसका price');
  await wait(500);
  assert.equal(c.us().length, 1);
  await c.say('71,000 है।');
  await until(() => c.us().length === 2);
  assert.match(S.chats.at(-1).at(-1).content, /देखिए उसका price 71,000/);
  S.judge = () => ({ done: 0.95, hold: 0 });
  c.call.end('test');
});
test('a cough is not a turn, and "ek minute" is patience', async () => {
  const c = await start();
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('');
  await wait(900);
  assert.equal(c.us().length, 1);
  S.judge = () => ({ done: 0.9, hold: 0.95 });
  await c.say('एक मिनट, देखता हूँ');
  await until(() => c.us().length === 2);
  assert.match(c.us()[1].text, /देख लीजिए/);
  assert.ok(c.call.onHold);
  S.judge = () => ({ done: 0.95, hold: 0 });
  c.call.end('test');
});
test('a false rival price is dropped, the true part is spoken', async () => {
  S.reply = () => 'दूसरी दुकान 60,000 दे रही है। थोड़ा कम कीजिए ना?';
  const c = await start();
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('71,000 लगेगा।');
  await until(() => c.us().length === 2);
  assert.doesNotMatch(c.us()[1].text, /60,000/);
  assert.ok(!S.spoken.some(t => t.includes('60,000')));
  c.call.end('test');
});
test('follows them into English, but never outside the short list', async () => {
  const c = await start();
  await c.say('Hello');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('illa sir stock ippo illa naalai varum', { lang: 'ta-IN' });
  await until(() => c.us().length === 2);
  assert.equal(c.call.lang, 'hi-IN');
  await quiet(c);
  await c.say('sir I do not speak Hindi please tell me', { lang: 'en-IN' });
  assert.equal(await until(() => c.call.lang === 'en-IN' && c.call.lang), 'en-IN');
  c.call.end('test');
});
test('says goodbye and hangs up; a late offer keeps the call open', async () => {
  S.reply = () => 'ठीक है, धन्यवाद। [END]';
  const c = await start();
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('नहीं है भाई।');
  await until(() => c.us().length === 2);
  S.reply = () => 'अच्छा, 66,000 में?';
  await quiet(c);
  await c.say('अरे रुकिए, 67,000 में दे दूंगा');
  await wait(1200);
  assert.equal(c.t.hung, 0);
  S.reply = () => 'शुक्रिया। [END]';
  await c.say('हाँ ठीक है, आ जाइए दुकान पे');
  await until(() => c.t.hung === 1);
  assert.equal(c.call.why, 'finished');
});

test('presses the right key in a menu, stays quiet in the queue, greets the person who comes on', async () => {
  S.reply = () => 'जी।';
  S.who = st => (/offers this Diwali/.test(st.said_now) ? 'queue' : 'person');
  const c = await start();
  const kinds = [];
  c.call.on('auto', k => kinds.push(k));
  await c.say('For service press 1, for sales press 2.');
  await until(() => c.us().length === 1, 4000, 'key');
  assert.equal(c.us()[0].text, '(pressed 2)');
  await c.say('Exciting offers this Diwali on all smart phones and tablets');
  await until(() => kinds.length === 2);
  await wait(100);
  assert.equal(c.us().length, 1); // nothing said to a recording
  await c.say('Haan boliye kaun');
  await until(() => c.us().length === 2);
  assert.match(c.us()[1].text, /iPhone 16/);
  assert.deepEqual(kinds, ['menu', 'queue']);
  c.call.end('test');
  S.who = null;
});
test('a voice that streams over HTTP: phone-format sound, the same speaker in every language, and its name kept out of errors', async () => {
  const { config } = await import('../server/config.js');
  const { Voice, mainVoiceBack } = await import('../server/voice/tts.js');
  const { LANGS } = await import('../server/languages.js');
  config.streamVoice = 'some-voice';
  try {
    for (const lang of Object.keys(LANGS)) {
      let n = 0;
      await new Voice().say('ok', lang, b => (n += b.length));
      const sent = S.streamed.at(-1);
      assert.equal(n, 1600);
      assert.equal(sent.speaker, 'ishita_hi_ads_informal', lang); // one voice, so it is the same person after a language switch
      assert.deepEqual([sent.model, sent.language_code, sent.speech_sample_rate, sent.output_audio_codec], ['some-voice', lang, 8000, 'mulaw']);
    }
    S.streamFails = true;
    await assert.rejects(new Voice().say('ok', 'hi-IN', () => {}), e => /voice 400/.test(e.message) && !e.message.includes('some-voice'));
  } finally {
    config.streamVoice = '';
    S.streamFails = false;
    mainVoiceBack();
  }
});
test('she pleads when she asks for less, is warm at hello, and the cue never reaches the words or the backup voice', async () => {
  const { config } = await import('../server/config.js');
  const { Voice, keep, mainVoiceBack } = await import('../server/voice/tts.js');
  const { turnNote } = await import('../server/bargain.js');
  const facts = { product: 'iPhone 16', onlinePrice: 69900 };
  assert.equal(turnNote(facts, [68500], [], 'hi-IN', false, {}).mood, 'coax');
  assert.equal(turnNote(facts, [], [], 'hi-IN', false, {}).mood, ''); // most lines are said plainly
  config.streamVoice = 'some-voice';
  try {
    const v = new Voice();
    await v.say('थोड़ा कम कीजिए ना?', 'hi-IN', () => {}, undefined, 'coax');
    assert.equal(S.streamed.at(-1).text, '<sad>थोड़ा कम कीजिए ना?');
    await v.say('ठीक है।', 'hi-IN', () => {});
    assert.equal(S.streamed.at(-1).text, 'ठीक है।');
    await keep('नमस्ते!', 'hi-IN', 'warm');
    assert.equal(S.streamed.at(-1).text, '<happy>नमस्ते!');
    S.streamFails = 'some-voice';
    await v.say('थोड़ा कम कीजिए ना?', 'hi-IN', () => {}, undefined, 'coax');
    assert.deepEqual([S.streamed.at(-1).model, S.streamed.at(-1).text], ['bulbul:v4-flash', 'थोड़ा कम कीजिए ना?']); // it would read the cue aloud
    S.streamFails = false;
    mainVoiceBack();
    S.reply = () => 'अच्छा। थोड़ा कम कर दीजिए ना, 62,000 में? [BEST]';
    const c = await start('hi-IN');
    await c.say('68,500 का है');
    await until(() => c.us().length);
    assert.ok(c.us().every(l => !/[<>]/.test(l.text)), 'the transcript stays clean');
    c.call.end('test');
  } finally {
    config.streamVoice = '';
    S.streamFails = false;
    mainVoiceBack();
  }
});
test('when the main voice stops working, Bulbul v4 Flash says the same line, in every language and for the helper too', async () => {
  const { config } = await import('../server/config.js');
  const { Voice, speech, mainVoiceBack } = await import('../server/voice/tts.js');
  const { LANGS } = await import('../server/languages.js');
  config.streamVoice = 'some-voice';
  S.streamFails = 'some-voice';
  try {
    for (const lang of Object.keys(LANGS)) {
      mainVoiceBack();
      const from = S.streamed.length;
      let n = 0;
      await new Voice().say('ok', lang, b => (n += b.length));
      assert.equal(n, 1600, lang); // said once, in full
      const sent = S.streamed.slice(from);
      assert.deepEqual(sent.map(s => s.model), ['some-voice', 'bulbul:v4-flash']);
      assert.deepEqual([sent[1].speaker, sent[1].language_code, sent[1].text], ['ishita_hi_ads_informal', lang, 'ok']);
    }
    const from = S.streamed.length;
    await new Voice().say('ok', 'hi-IN', () => {});
    assert.deepEqual(S.streamed.slice(from).map(s => s.model), ['bulbul:v4-flash']); // the next line doesn't wait for another failure
    mainVoiceBack();
    assert.ok((await speech('ok', 'gu-IN')).length);
    assert.equal(S.streamed.at(-1).model, 'bulbul:v4-flash');
    S.streamFails = false;
    mainVoiceBack();
    await new Voice().say('ok', 'hi-IN', () => {});
    assert.equal(S.streamed.at(-1).model, 'some-voice'); // and it goes back once the main voice works
  } finally {
    config.streamVoice = '';
    S.streamFails = false;
    mainVoiceBack();
  }
});

test('the voice never raises a size quote and respects a correction', async () => {
  S.reply = () => 'साइज़ दस के 279 रुपये कर दीजिए। धन्यवाद।';
  S.judge = () => ({ done: 0.95, hold: 0 });
  const c = await start({ product: 'Slippers', title: 'Slippers', onlinePrice: 339, preferences: { min: 250, max: 300, below: 280 } });
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('Das ka price rahega do sau chaalis aur gyarah ka price rahega teen sau das.');
  await until(() => c.us().length === 2);
  assert.doesNotMatch(c.us()[1].text, /279/);
  await quiet(c);
  await c.say('Nahi bataya maine do sau rupaye.');
  await until(() => c.us().length === 3);
  assert.match(c.us()[2].text, /गलती/);
  assert.deepEqual(c.call.quotes, [240, 310]);
  c.call.end('test');
});

test('brand pronunciation is a word in generated Hindi and English audio', async () => {
  const { Voice } = await import('../server/voice/tts.js');
  const voice = new Voice();
  try {
    await voice.say('SPARX chappal', 'hi-IN', () => {});
    assert.match(S.spoken.at(-1), /स्पार्क्स/);
    await voice.say('SPARX slippers', 'en-IN', () => {});
    assert.match(S.spoken.at(-1), /Sparks/);
  } finally { voice.close(); }
});
test('never asks about installing slippers', async () => {
  S.reply = () => 'एक मिनट, price पक्का हो जाए। और कोई installation या extra charge नहीं लगेगा?'; // what it really said, three times
  const c = await start({ product: 'SPARX Men SFG-14 Flip Flops', title: 'SPARX Men SFG-14 Flip Flops', onlinePrice: 339 });
  await c.say('हेलो');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('ठीक है, ले जाइए।');
  await until(() => c.us().length === 2);
  await quiet(c);
  assert.equal(c.us()[1].text, 'एक मिनट, price पक्का हो जाए।');
  c.call.end('test');
});
