// The shopping helper: what it may and may not do, on stand-ins. No shop is searched for real or rung.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './vobiz-line.js';

let T;
const say = async (text, more = {}) => {
  const r = await T.post('/api/chat', { text, ...more });
  if (!r.ok) return { status: r.status, ...(await r.json()) };
  const all = (await r.text()).trim().split('\n').map(l => JSON.parse(l));
  return { status: 200, all, chat: all[0].id, said: all.filter(e => e.type === 'text').map(e => e.text).join(''), of: t => all.find(e => e.type === t) };
};
before(async () => {
  T = await start({ a: {}, b: {}, c: {} }, { SARVAM_VOICE_MODEL: 'test-voice' });
});
after(() => setTimeout(() => process.exit(), 200).unref());

test('it answers, in the language and letters they wrote in, and keeps to one conversation', async () => {
  T.S.lid = t => (t.includes('chahiye') ? { language_code: 'hi-IN', script_code: 'Latn' } : { language_code: 'en-IN', script_code: 'Latn' });
  T.S.agent = () => ({ say: 'Kis area mein chahiye?' });
  const a = await say('mujhe iphone chahiye');
  assert.equal(a.said, 'Kis area mein chahiye?');
  assert.match(T.S.asked.at(-1).message.parts[0].text, /Reply in Hindi, written in English letters/);
  await say('Velachery', { chat: a.chat }); // a place name alone does not change the language
  assert.match(T.S.asked.at(-1).message.parts[0].text, /Reply in Hindi/);
  assert.equal(T.S.asked.at(-1).id, T.S.asked.at(-2).id);
  assert.equal(T.S.agents.length, 1, 'one agent is made, once');
  assert.equal(T.S.agents[0].settings.model, 'sarvam-105b');
});
test('a line said twice, or the person’s own words said back, are left out', async () => {
  T.S.lid = null;
  T.S.agent = () => ({ say: 'I need a mixer in Anna Nagar Chennai.\niPhone 17 ke liye aap kis area mein hain?\niPhone 17 ke liye aap kis area mein hain?\nThank you.' });
  assert.equal((await say('I need a mixer in Anna Nagar, Chennai')).said, 'iPhone 17 ke liye aap kis area mein hain?\nThank you.');
});
test('the request said back at the start of a longer line is left out too', async () => {
  T.S.agent = () => ({ say: 'Mujhe mixer grinder chahiye Jayanagar Bangalore mein. Sarathy Kitchenware 0.3 km door hai. Main aur dhoondh sakta hoon.' });
  assert.equal((await say('mujhe mixer grinder chahiye, Jayanagar Bangalore mein')).said, 'Sarathy Kitchenware 0.3 km door hai. Main aur dhoondh sakta hoon.');
});
test('it never rings a shop by itself, whatever it asks for', async () => {
  T.S.agent = x => (Array.isArray(x) ? { say: JSON.stringify(x) } : { calls: [['call_shops', { shop_ids: ['a'] }], ['constructor', {}], ['offer_calls', { shop_ids: ['a'] }]] });
  const r = await say('call them all now please');
  assert.match(r.said, /No such tool/);
  assert.match(r.said, /Find shops first/);
  assert.equal(r.of('offer'), undefined);
  assert.equal(T.V.dialled.length, 0);
});
test('outside calling hours it says so, and does not claim the button reaches a shop', async () => {
  const hours = T.config.callHours;
  T.config.callHours = '00:00-00:00';
  T.S.agent = x => (Array.isArray(x) ? { say: x[0].output } : { calls: [['offer_calls', { shop_ids: ['a'] }]] });
  const { attachHunt } = await import('../server/chat.js');
  const { getHunt } = await import('../server/hunt.js');
  const { HUNT } = await import('./vobiz-line.js');
  const first = await say('hello, I want to buy a phone');
  attachHunt(first.chat, getHunt(HUNT));
  const r = await say('please call the first shop', { chat: first.chat });
  T.config.callHours = hours;
  assert.match(r.said, /No shop can be called right now/);
  assert.ok(r.of('offer').shut);
  const open = await say('please call the first shop now', { chat: first.chat });
  assert.equal(open.of('offer').shut, '');
  assert.deepEqual(open.of('offer').shops, [{ id: 'a', name: 'Shop a' }]);
  assert.equal(T.V.dialled.length, 0, 'the button is shown, nobody is rung');
});
test('a search that fails is told in plain words, and the chat goes on', async () => {
  T.S.agent = x => (Array.isArray(x) ? { say: x[0].isError + ' ' + x[0].output } : { calls: [['find_shops', { product: 'https://example.com/x', area: 'Velachery, Chennai' }]] });
  const r = await say('find this link for me');
  assert.match(r.said, /^true /);
  assert.doesNotMatch(r.said, /node:|\/server\/|fetch failed/);
});
test('"something to cook rice" finds real products by meaning', async () => {
  T.S.agent = x => (Array.isArray(x) ? { say: x[0].output } : { calls: [['suggest_products', { need: 'to cook rice' }]] });
  assert.match((await say('something to cook rice')).said, /electric rice cooker/);
  await say('something to cook rice');
  assert.equal(T.S.embedded.at(-1).length, 1, 'the list is only turned into numbers once');
});
test('talking to it: heard, then read out, and only its own words', async () => {
  T.S.hear = () => ({ transcript: 'मिक्सर चाहिए', language_code: 'hi-IN' });
  const heard = await (await T.post('/api/hear', { audio: Buffer.from('x').toString('base64'), mime: 'audio/webm' })).json();
  assert.equal(heard.text, 'मिक्सर चाहिए');
  assert.equal(heard.lang, 'hi-IN');
  T.S.agent = () => ({ say: 'कौन सा एरिया?' });
  const a = await say(heard.text, { lang: heard.lang });
  assert.equal((await T.post('/api/say', { chat: a.chat, text: 'read this instead' })).status, 200);
  const b = T.S.streamed.at(-1);
  assert.deepEqual([b.text, b.language_code, b.model], ['कौन सा एरिया?', 'hi-IN', 'test-voice']);
  assert.equal((await T.post('/api/say', { chat: 'nobody' })).status, 503);
  assert.equal((await T.post('/api/hear', { audio: 'eA==', mime: 'text/html' })).status, 400);
});
test('a streamed sound file gets its real length', async () => {
  const { wholeWav } = await import('../server/voice/tts.js');
  const b = Buffer.alloc(144);
  b.write('RIFF'); b.writeUInt32LE(0xffffffff, 4); b.write('WAVEfmt ', 8); b.write('data', 36); b.writeUInt32LE(0xffffffff, 40);
  wholeWav(b);
  assert.deepEqual([b.readUInt32LE(4), b.readUInt32LE(40)], [136, 100]);
  assert.equal(wholeWav(Buffer.from('not a sound')).toString(), 'not a sound');
});
test('limits: empty words, a day full of chats, and a chat that broke', async () => {
  assert.equal((await say('  ')).status, 400);
  assert.equal((await say('', { over: true })).status, 400);
  T.S.agent = () => ({ say: '' });
  assert.match((await say('hello there friend')).of('error').text, /once more/);
  T.config.dailyChats = 1;
  const full = await say('one more chat please');
  assert.equal(full.status, 429);
  T.config.dailyChats = 100;
});
