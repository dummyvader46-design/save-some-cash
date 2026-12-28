// The shape of a call: right shop? what we want, stock, price, bargain, something extra, may I come and see it, thanks. Each step
// once, in whatever language they speak. The words are from calls that went wrong.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import { fakeSarvam, until } from './fakes.js';
let S, Call, turnNote, isFirm, stepsIn, systemPrompt, LANGS, asksFor, shopGreeting, mayCall, config;
before(async () => {
  S = await fakeSarvam();
  Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(os.tmpdir() + '/ssc-'), SARVAM_API_KEY: 'x', TTS_PROVIDER: 'sarvam', SARVAM_HTTP: `http://127.0.0.1:${S.port}`, SARVAM_WS: `ws://127.0.0.1:${S.port}` });
  ({ Call } = await import('../server/voice/call.js'));
  ({ turnNote, isFirm, stepsIn, systemPrompt } = await import('../server/bargain.js'));
  ({ LANGS, asksFor } = await import('../server/languages.js'));
  ({ shopGreeting, mayCall } = await import('../server/hunt.js'));
  ({ config } = await import('../server/config.js'));
});
after(() => S.close());
const FACTS = { product: 'iPhone 17', title: 'iPhone 17', onlinePrice: 82900, source: 'Amazon' };
const note = (quotes, offers, asked, last = '', facts = FACTS) => turnNote(facts, quotes, offers, 'ta-IN', false, { asked, last });
async function start(lang, facts = {}) {
  const n = S.stt.length;
  const t = { hung: 0 };
  const call = new Call({ lang, facts: { ...FACTS, greeting: shopGreeting('Sangeetha Gadgets - Velachery-3', lang), ...facts }, transport: { play() {}, clear() {}, hangup: () => t.hung++ } });
  await until(() => S.stt[n]);
  return { call, t, ws: S.stt[n], say: x => S.say(x, { ws: S.stt[n] }), us: () => call.lines.filter(l => l.who === 'us') };
}
const quiet = c => until(() => !c.call.speaking && !c.call.draft, 4000, 'quiet');

test('asks for the shop by its everyday name first, in every language', () => {
  for (const lang of Object.keys(LANGS)) {
    const hello = shopGreeting('Sangeetha Gadgets - Velachery-3 (100ft Road)', lang);
    assert.match(hello, /Sangeetha Gadgets\s?\S/, lang);
    assert.doesNotMatch(hello, /Velachery|\{s\}|iPhone/, lang);
  }
});
test('one step at a time, and never the same step twice', () => {
  assert.match(note([], [], {}).note, /calling about iPhone 17.*\[STOCK\]/);
  assert.match(note([], [], { stock: 1 }).note, /what it costs\. \[PRICE\]/);
  const bid = note([68500], [], { stock: 1, price: 1 });
  assert.ok(bid.offer < 68500);
  assert.match(note([68500], [bid.offer], { stock: 1, price: 1 }).note, /best they can do.*\[BEST\]/);
  const extra = note([68500], [bid.offer], { stock: 1, price: 1, best: 1 });
  assert.match(extra.note, /add something small.*\[EXTRA\]/);
  assert.equal(extra.offer, null);
  assert.match(note([68500], [bid.offer], { stock: 1, price: 1, best: 1, extra: 1 }).note, /come to their shop and see it.*\[VISIT\]/);
  assert.match(note([68500], [bid.offer], { stock: 1, price: 1, best: 1, extra: 1, visit: 1 }).note, /finish with \[END\]/);
});
test('a price that will not move goes straight to asking for something extra', () => {
  for (const t of ['Illa sir, idhudhaan kadaisi vilai.', 'இல்ல sir, இதுதான் கடைசி விலை.', 'Nahi sir, isse kam nahi hoga.']) {
    assert.ok(isFirm(t), t);
    const n = note([68500], [], { stock: 1, price: 1 }, t);
    assert.equal(n.offer, null);
    assert.match(n.note, /\[EXTRA\]/);
  }
  for (const t of ['Haan ji, bataiye.', 'Aaj delivery nahi hogi.', '68,500 ரூபாய் ஆகும்.', 'இல்ல Sir, முடியாது.']) assert.ok(!isFirm(t), t);
});
test('a no to our price asks for their best and nothing else; a yes goes to the visit', () => {
  const no = note([68500], [63700], { stock: 1, price: 1 }, 'இல்ல Sir, முடியாது.').note, yes = note([68500], [63700], { stock: 1, price: 1 }, 'ठीक है, चलो.').note;
  assert.deepEqual([stepsIn(no), stepsIn(yes)], [['best'], ['visit']]);
  assert.deepEqual(stepsIn(note([68500], [63700], { stock: 1, price: 1, best: 1 }, 'இதுதான் கடைசி விலை').note), ['extra']);
});
test('says one question and leaves the rest for later', async () => {
  S.reply = () => 'சரிங்க. நான் நேர்ல வந்து பாத்துட்டு போயிடலாமா? வேற ஏதாவது extra-வா சின்னதா குடுக்க முடியுமா? [EXTRA]'; // both at once, on a practice call
  const c = await start('ta-IN');
  await c.say('ஹலோ');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('ஆமா, சொல்லுங்க.');
  await until(() => c.us().length === 2);
  await quiet(c);
  assert.doesNotMatch(c.us()[1].text, /extra/);
  c.call.end('test');
});
test('a real cheaper price is used in the bargain; without one nothing is claimed', () => {
  assert.match(note([68500], [], { stock: 1, price: 1 }, '', { ...FACTS, rival: { price: 66000 } }).note, /another shop quoted you ₹66,000/);
  assert.doesNotMatch(turnNote({ ...FACTS, rival: { price: 66000 } }, [68500], [], 'ta-IN', false, { asked: { stock: 1, price: 1 }, told: true }).note, /another shop/); // once is enough
  assert.doesNotMatch(note([68500], [], { stock: 1, price: 1 }).note, /another shop|Amazon/);
});
test('a true price beside our own bid is spoken; an invented one never is, in any language', async () => {
  const { honest } = await import('../server/bargain.js');
  const f = { product: 'Bajaj mixer grinder', onlinePrice: 3499, source: 'Amazon' };
  assert.ok(honest('Amazon ನಲ್ಲಿ 3,499 ಕ್ಕೆ ಸಿಗ್ತಿದೆ, ಹಾಗಾಗಿ ನನಗೆ 3,250 ಕ್ಕೆ ಕೊಡ್ತೀರಾ?', f, [3600], 3250)); // was blocked, and it said "hello?" six times
  assert.ok(!honest('Amazon ನಲ್ಲಿ 3,250 ಕ್ಕೆ ಸಿಗ್ತಿದೆ.', f, [3600], 3250));
  assert.ok(!honest('வேற கடைல 3,000 ரூபாய்க்கு தராங்க.', f, [3600], 3250));
  assert.ok(!honest('வேற கடைல கம்மியா கிடைக்குது.', f, [3600], 3250));
  assert.ok(honest('வேற கடைல 3,300 சொன்னாங்க, 3,250-க்கு தருவீங்களா?', { ...f, rival: { price: 3300 } }, [3600], 3250));
});
test('a short question without its tag still counts as asked', async () => {
  S.reply = () => 'சரிங்க, நான் iPhone 17 வாங்கணும்னு பாத்துட்டு இருந்தேன். உங்ககிட்ட stock இருக்கா?'; // was asked twice on a practice call
  const c = await start('ta-IN');
  await c.say('ஹலோ');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('ஆமா, சொல்லுங்க.');
  await until(() => c.us().length === 2);
  await quiet(c);
  assert.deepEqual(c.call.asked, { stock: 1 });
  c.call.end('test');
});
test('a held-back reply is written again, not replaced by "hello?"', async () => {
  S.reply = m => (/was not spoken/.test(m.at(-1).content) ? 'கொஞ்சம் கம்மி பண்ண முடியுமா சார்?' : 'வேற கடைல 40,000 ரூபாய்க்கு தராங்க.');
  const c = await start('ta-IN');
  await c.say('ஹலோ');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('68,500 ரூபாய் ஆகும்.');
  await until(() => c.us().length === 2);
  await quiet(c);
  assert.equal(c.us()[1].text, 'கொஞ்சம் கம்மி பண்ண முடியுமா சார்?');
  c.call.end('test');
});
test('remembers what it asked, and says so to the model', async () => {
  S.reply = m => (/\[STOCK\]/.test(m.at(-1).content) ? 'iPhone 17 வாங்கணும், இருக்கா? [STOCK]' : 'சரி, என்ன விலை? [PRICE]');
  const c = await start('ta-IN');
  await c.say('ஹலோ');
  await until(() => c.us().length === 1);
  assert.match(c.us()[0].text, /Sangeetha Gadgets/);
  assert.doesNotMatch(c.us()[0].text, /iPhone/);
  await quiet(c);
  await c.say('ஆமா sir, சொல்லுங்க.');
  await until(() => c.us().length === 2);
  assert.doesNotMatch(c.us()[1].text, /\[/); // a tag is never spoken
  await quiet(c);
  await c.say('ஆமா, இருக்கு.');
  await until(() => c.us().length === 3);
  const sent = S.chats.at(-1);
  assert.match(sent.at(-1).content, /do not ask again: if they have it\./);
  assert.ok(sent.some(m => m.role === 'assistant' && /Sangeetha/.test(m.content))); // the whole call so far
  assert.deepEqual(c.call.asked, { stock: 1, price: 1 });
  c.call.end('test');
});
test('the ears know the language and are given no product name to imagine', async () => {
  for (const [lang, code, mode] of [['ta-IN', 'ta-IN', 'codemix'], ['hi-IN', 'hi-IN', 'translit'], ['od-IN', 'or-IN', 'codemix']]) {
    const c = await start(lang);
    assert.equal(c.ws.settings.language_code, code);
    assert.equal(c.ws.settings.mode, mode);
    assert.equal(c.ws.settings.keyterms, undefined);
    c.call.end('test');
  }
});
test('switches language when they ask, or simply start speaking another', async () => {
  S.reply = () => 'जी, ठीक है।';
  for (const [words, lang] of [['எனக்கு தமிழ் வராது, ஹிந்தியில் பேசுங்க.', null], ['Haan bhai bolo kya chahiye aapko', 'hi-IN']]) {
    S.lang = lang && (() => lang);
    const c = await start('ta-IN');
    await c.say('ஹலோ');
    await until(() => c.us().length === 1);
    await quiet(c);
    await c.say(words);
    await until(() => c.us().length === 2);
    assert.equal(c.call.lang, 'hi-IN');
    await until(() => c.ws.settings.language_code === 'hi-IN');
    assert.match(S.chats.at(-1)[0].content, /You speak Hindi/);
    c.call.end('test');
  }
  S.lang = null;
});
test('hears a request for a language, not a mention of one', () => {
  const langs = ['ta-IN', 'hi-IN', 'en-IN'];
  assert.equal(asksFor('Mujhe Tamil nahi aati, Hindi mein baat karo.', 'ta-IN', langs), 'hi-IN');
  assert.equal(asksFor('English please', 'hi-IN', langs), 'en-IN');
  assert.equal(asksFor('ஹிந்தி தெரியாது சார்', 'hi-IN', langs), 'ta-IN');
  assert.equal(asksFor('iska English manual milega', 'hi-IN', langs), '');
});
test('the instructions carry the whole flow and no invented facts', () => {
  const p = systemPrompt({ ...FACTS, shop: 'Sangeetha Gadgets', area: 'Velachery, Chennai' }, 'ta-IN');
  for (const x of ['Sangeetha Gadgets', 'Velachery, Chennai', 'You speak Tamil', 'Never ask for something they already told you', '[VISIT]']) assert.ok(p.includes(x), x);
  assert.match(p, /ask if you can come and see it/);
});
test('shops ring only from 10 am to 8 pm IST', () => {
  const was = config.callHours, at = (h, m) => new Date(Date.UTC(2026, 11, 28, h, m));
  assert.equal(was, '10:00-20:00');
  for (const [h, m, ok] of [[9, 59, false], [10, 0, true], [19, 59, true], [20, 0, false], [2, 0, false]]) assert.equal(!mayCall('+919000000001', false, at(h, m)), ok, `${h}:${m}`);
});
test('after a switch to English it speaks English, even if the model stays in Hindi', async () => {
  S.reply = m => (/wrong language/.test(m.at(-1).content) ? 'No problem. Do you have it in stock?' : 'कोई बात नहीं, मैं English में ही बात कर लेता हूँ। stock में है क्या?'); // what it said on the live site
  const c = await start('hi-IN');
  await c.say('Hello.');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('Sorry, I do not speak Hindi, English please.');
  await until(() => c.us().length === 2);
  await quiet(c);
  assert.equal(c.call.lang, 'en-IN');
  assert.equal(c.us()[1].text, 'No problem. Do you have it in stock?');
  assert.match(S.chats.at(-1)[0].content, /only in English letters/);
  c.call.end('test');
});
test('echoing their price is not the question: our bid still gets said', async () => {
  S.reply = m => `दो हज़ार चार सौ? यह तो बहुत ज़्यादा है। क्या आप इसे ${m.at(-1).content.match(/ask for ₹([\d,]+)/)?.[1]} में दे देंगे?`;
  const c = await start('hi-IN', { product: 'Prestige pressure cooker', title: 'Prestige pressure cooker', onlinePrice: null, source: '' });
  await c.say('Hello.');
  await until(() => c.us().length === 1);
  await quiet(c);
  await c.say('2,400 rupaye ka hai.');
  await until(() => c.us().length === 2);
  await quiet(c);
  assert.equal(c.call.offers.length, 1);
  c.call.end('test');
});
test('a price in any of the languages is kept when the reading model misses it', async () => {
  const { checkResult } = await import('../server/bargain.js');
  for (const text of ['62,000 రూపాయలు అవుతుంది sir.', '62,000 ರೂಪಾಯಿ ಆಗುತ್ತೆ.', '62,000 টাকা লাগবে।', '62,000 രൂപ ആകും.', '62,000 રૂપિયા થશે.', '62,000 ਰੁਪਏ ਲੱਗਣਗੇ।', '62,000 ଟଙ୍କା ହେବ।', '62,000 ரூபாய் ஆகும்.'])
    assert.equal(checkResult({ first_price: null, final_price: null }, [{ who: 'shop', text }]).final_price, 62000, text);
  const cut = [{ who: 'shop', text: '3,600 ರೂಪಾಯಿ ಆಗುತ್ತೆ.' }, { who: 'us', text: '3,250-ಗೆ ಕೊಡ್ತೀರಾ?' }, { who: 'shop', text: '3,400 ಕೊಡಿ sir.' }];
  assert.equal(checkResult({ first_price: null, final_price: null }, cut).final_price, 3400);
});
test('never more than a few sentences are asked of the voice at once, and a refusal is tried again', async () => {
  const { Voice } = await import('../server/voice/tts.js');
  Object.assign(config, { streamVoice: 'some-voice' });
  Object.assign(S, { streamMax: 3, streamSlow: 30 });
  try {
    let heard = 0;
    await Promise.all(Array.from({ length: 12 }, () => new Voice().say('ok', 'hi-IN', () => heard++))); // two calls starting together lost their lines
    assert.ok(heard >= 12);
    S.streamMax = 1;
    await Promise.all([1, 2].map(() => new Voice().say('ok', 'hi-IN', () => heard++)));
    assert.ok(heard >= 14);
  } finally {
    Object.assign(config, { streamVoice: '' });
    Object.assign(S, { streamMax: 0, streamSlow: 0 });
  }
});
test('their hello on top of our first question does not cut it off', async () => {
  S.reply = () => 'சரி.';
  const c = await start('ta-IN');
  S.msPerChar = 40;
  await until(() => c.us().length === 1 && c.call.speaking, 3000); // nobody spoke, so we began
  await c.say('Hello'); // the first real call: it lost "am I speaking to the shop?"
  assert.ok(c.call.speaking);
  assert.match(c.us()[0].text, /Sangeetha Gadgets/);
  assert.doesNotMatch(c.us()[0].text, /\.\.\.$/);
  S.msPerChar = 0;
  await quiet(c);
  await c.say('ஆமா, சொல்லுங்க.');
  await until(() => c.us().length === 2);
  c.call.end('test');
});
test('a bare number answering "what does it cost?" is a price; elsewhere it is not', async () => {
  const { checkResult } = await import('../server/bargain.js');
  const none = { first_price: null, final_price: null }, us = text => ({ who: 'us', text }), shop = text => ({ who: 'shop', text });
  const call = [us('சரி, அப்போ இதோட price என்னவா இருக்கும்?'), shop('ஆ 75,000.'), us('அட, 75,000 கொஞ்சம் அதிகம்ல... என்னால 69,800-க்கு தர முடியுமா?'), shop('முடியாது.')];
  assert.equal(checkResult(none, call).final_price, 75000);
  assert.equal(checkResult(none, [us('Which model is it?'), shop('2,400')]).final_price, null);
});
