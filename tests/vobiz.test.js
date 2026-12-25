// The Vobiz line, both ways: we ring shops, and shops ring us back. A stand-in Vobiz; no real calls.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import net from 'node:net';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { WebSocket } from 'ws';
import { fakeSarvam, fakeVobiz, until, wait } from './fakes.js';
let S, V, base, port, dir, stop, config, n = 0;
const HUNT = 'abcdefghijkl', IN = 'https://x.test/phone/vobiz/incoming?key=k', OVER = 'https://x.test/phone/vobiz/hangup?key=k';
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
before(async () => {
  S = await fakeSarvam();
  port = await freePort();
  V = await fakeVobiz(port);
  dir = fs.mkdtempSync(os.tmpdir() + '/ssc-');
  fs.mkdirSync(dir + '/hunts');
  const shop = (id, i) => ({ id, name: 'Shop ' + id, phone: '+91900000000' + i, km: 1, rating: 4.5, state: 'ready', lines: [], result: null });
  fs.writeFileSync(`${dir}/hunts/${HUNT}.json`, JSON.stringify({ id: HUNT, product: { title: 'iPhone 16', name: 'iPhone 16', onlinePrice: 69900, source: 'Amazon' }, radiusKm: 5, lang: 'hi-IN', state: 'found', message: '', place: null, shops: ['a', 'b', 'c', 'd', 'e'].map((id, i) => shop(id, i + 1)) }));
  Object.assign(process.env, { PORT: port, DATA_DIR: dir, SARVAM_API_KEY: 'x', TTS_PROVIDER: 'sarvam', SARVAM_HTTP: `http://127.0.0.1:${S.port}`, SARVAM_WS: `ws://127.0.0.1:${S.port}`, PHONE_LINE: 'vobiz', VOBIZ_API_URL: `http://127.0.0.1:${V.port}`, VOBIZ_AUTH_ID: 'me', VOBIZ_AUTH_TOKEN: 't', VOBIZ_NUMBER: '+910000000000', RING_MS: '1500', PUBLIC_HOST: 'x.test', STREAM_KEY: 'k', OPERATOR_CODE: 'open', TEST_PHONE: '', CALL_HOURS: '00:00-24:00', DAILY_CALL_CAP: '30' });
  base = `http://127.0.0.1:${port}`;
  const { server } = await import('../server/index.js');
  ({ config } = await import('../server/config.js'));
  stop = () => (server.closeAllConnections(), server.close());
  await until(() => fetch(base + '/health').then(r => r.ok, () => false));
  S.reply = () => 'ठीक है, धन्यवाद। [END]';
  S.read = m => { const p = (m[1].content.match(/(\d\d),000/g) || []).map(x => +x.replace(',', '')); return { in_stock: 'yes', first_price: p[0] || null, final_price: p.length ? Math.min(...p) : null, gst_bill: true, warranty: true, stop_calling_words: null, note: '' }; };
});
beforeEach(() => (V.onDial = () => 'answer'));
after(() => { stop(); S.close(); V.close(); setTimeout(() => process.exit(), 200).unref(); });

const call = (...shopIds) => fetch(`${base}/api/hunts/${HUNT}/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ shopIds, code: 'open' }) });
const look = async id => (await (await fetch(base + '/api/v1/get_conversation', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ search_id: HUNT, shop_id: id }) })).json());
const settled = (id, status) => until(async () => { const s = await look(id); return s.status === status && s; }, 5000, `shop ${id} to be ${status}`);
const ledger = () => JSON.parse(fs.readFileSync(dir + '/calls.json', 'utf8')).calls;
// someone rings our number
async function ringIn(from) {
  const uuid = 'in-' + ++n;
  const r = await V.tell(IN, { From: from, To: '+910000000000', CallUUID: uuid, Direction: 'inbound', Event: 'StartApp' });
  assert.equal(r.status, 200);
  return V.obey(uuid, r.xml);
}
const listening = async from => (await until(() => S.stt.length > from, 5000, 'our ears'), S.stt[from]);

test('rings a shop, talks both ways, and hangs up when done', async () => {
  const ears = S.stt.length;
  assert.equal((await call('a')).status, 200);
  const ws = await listening(ears), c = V.calls.get('out-1'), d = V.dialled[0];
  assert.equal(d.path, '/Account/me/Call/');
  assert.deepEqual([...V.keys], ['me:t']);
  assert.deepEqual([d.from, d.to], ['+910000000000', '+919000000001']);
  assert.ok(d.time_limit <= 300 && d.ring_timeout > 0);
  assert.match(c.xml, /bidirectional="true" keepCallAlive="true" contentType="audio\/x-mulaw;rate=8000"/);
  for (let i = 0; i < 10; i++) c.speak(Buffer.alloc(160, 0xff));
  await until(() => ws.heard >= 2, 2000, 'their sound');
  await S.say('हेलो', { ws });
  await until(() => c.sound > 0, 3000, 'our sound');
  const p = c.got.find(m => m.event === 'playAudio');
  assert.deepEqual([p.streamId, p.media.contentType, p.media.sampleRate], ['s-out-1', 'audio/x-mulaw', 8000]);
  await wait(500);
  await S.say('68,000 का है।', { ws });
  const s = await settled('a', 'done');
  assert.equal(s.result.final_price, 68000);
  assert.ok(c.got.some(m => m.event === 'stop'));
  await until(() => c.closed && V.hungUp.includes('out-1'), 2000, 'the hang-up');
});
test('busy ends at once; endless ringing is given up and cancelled', async () => {
  V.onDial = () => 'busy';
  const t = Date.now();
  await call('b');
  await settled('b', 'no answer');
  assert.ok(Date.now() - t < 1000);
  V.onDial = () => 'ringing';
  const uuid = 'out-' + (V.dialled.length + 1);
  await call('b');
  await settled('b', 'ringing');
  await settled('b', 'no answer');
  await until(() => V.hungUp.includes(uuid), 1000, 'the cancel');
  // they pick up a moment too late: the line closes, nobody is left in silence
  const late = await V.tell(V.dialled.at(-1).answer_url, { CallUUID: uuid });
  assert.doesNotMatch(late.xml, /Stream/);
  assert.match(late.xml, /<Hangup\/>/);
});
test('a shop that rings back carries on its own conversation', async () => {
  const ears = S.stt.length, before = ledger().length;
  const c = await ringIn('919000000001'); // no +, as carriers sometimes send it
  const ws = await listening(ears);
  await S.say('हेलो', { ws });
  await until(async () => (await look('a')).lines.some(l => l.who === 'us' && /फ़ोन किया था/.test(l.text)), 3000, 'the ring-back greeting');
  await wait(500);
  await S.say('चलो 66,000 में ले लो।', { ws });
  const prompt = await until(() => S.chats.at(-1)[0].content.includes('THEY PHONED YOU') && S.chats.at(-1)[0].content, 3000, 'the ring-back prompt');
  assert.match(prompt, /SHOP: 68,000 का है।/);
  const s = await settled('a', 'done');
  assert.deepEqual([s.result.first_price, s.result.final_price], [68000, 66000]);
  assert.equal(ledger().length, before + 1); // counted in the day's calls
  assert.ok(ledger().at(-1).in);
  await until(() => V.hungUp.includes(c.uuid), 2000, 'the hang-up');
});
test('a shop that missed our call can ring back too, and its hang-up ends the talk', async () => {
  const ears = S.stt.length;
  const c = await ringIn('09000000002');
  const ws = await listening(ears);
  await S.say('हेलो, फ़ोन आया था', { ws });
  await until(() => c.sound > 0, 3000, 'our sound');
  await settled('b', 'talking');
  assert.match((await ringIn('09000000002')).xml, /<Hangup reason="busy"\/>/); // already talking to them
  await V.tell(OVER, { CallUUID: c.uuid, Event: 'Hangup' }); // the notice alone is enough, even if the socket stays open
  await settled('b', 'done');
});
test('they hang up before we can talk; the carrier asks twice', async () => {
  const r = await V.tell(IN, { From: '+919000000002', CallUUID: 'gone' });
  assert.deepEqual(await V.tell(IN, { From: '+919000000002', CallUUID: 'gone' }), r);
  await settled('b', 'ringing');
  await V.tell(OVER, { CallUUID: 'gone' });
  await settled('b', 'done');
});
test('they ring us while we ring them: their call is the one we take', async () => {
  V.onDial = () => 'ringing';
  const ears = S.stt.length, uuid = 'out-' + (V.dialled.length + 1);
  await call('c');
  await until(() => V.dialled.length === +uuid.slice(4));
  await wait(50);
  const c = await ringIn('+919000000003');
  await until(() => V.hungUp.includes(uuid), 1000, 'our own ring to stop');
  await V.tell(V.dialled.at(-1).hangup_url, { CallUUID: uuid, Event: 'Hangup' });
  await S.say('हेलो', { ws: await listening(ears) });
  await until(() => c.sound > 0, 3000, 'our sound');
  await settled('c', 'talking');
  c.ws.close();
  await settled('c', 'done');
});
test('one call at a time: the next shop waits, and a caller hears busy', async () => {
  V.onDial = () => 'ringing';
  const n = V.dialled.length;
  await call('d', 'e');
  await until(() => V.dialled.length === n + 1);
  await wait(100);
  assert.equal(V.dialled.length, n + 1);
  assert.match((await ringIn('+919000000001')).xml, /<Hangup reason="busy"\/>/);
  assert.match((await ringIn('+919000000099')).xml, /<Hangup reason="busy"\/>/);
  await V.tell(V.dialled.at(-1).hangup_url, { CallUUID: 'x' });
  await until(() => V.dialled.length === n + 2, 1000, 'the next shop');
  await V.tell(V.dialled.at(-1).hangup_url, { CallUUID: 'x' });
  await settled('e', 'no answer');
});
test('a stranger hears one polite line, and cannot use up the day', async () => {
  const ears = S.stt.length;
  for (const from of ['+919000000099', '', 'anonymous', '1']) {
    const c = await ringIn(from);
    assert.match(c.xml, /<Speak language="en-IN">[^<]+<\/Speak><Hangup\/>/);
    assert.doesNotMatch(c.xml, /Stream|iPhone/);
  }
  assert.equal(ledger().filter(c => c.stranger).length, 4);
  config.dailyCallCap = 4;
  assert.match((await ringIn('+919000000099')).xml, /<Hangup reason="rejected"\/>/); // enough strangers for today: not picked up
  config.dailyCallCap = 30;
  assert.equal(S.stt.length, ears); // no listening, no thinking, no cost
});
test('the daily limit covers calls that come in', async () => {
  const cap = config.dailyCallCap;
  config.dailyCallCap = ledger().filter(c => !c.stranger).length;
  assert.doesNotMatch((await ringIn('+919000000001')).xml, /Stream/);
  config.dailyCallCap = cap;
  const n = V.dialled.length;
  config.dailyCallCap = 1;
  await call('d');
  await settled('d', 'skipped');
  assert.equal(V.dialled.length, n);
  config.dailyCallCap = cap;
});
test('on the test phone: every call rings it, and only it is answered', async () => {
  config.testPhone = '90000 00077';
  V.onDial = () => 'busy';
  await call('e');
  await settled('e', 'no answer');
  assert.equal(V.dialled.at(-1).to, '+919000000077');
  assert.doesNotMatch((await ringIn('+919000000001')).xml, /Stream/); // a real shop
  const ears = S.stt.length, c = await ringIn('+919000000077');
  await listening(ears);
  await settled('e', 'talking');
  c.ws.close();
  await settled('e', 'no answer');
  config.testPhone = '';
});
test('wrong key: nothing is answered, started or ended', async () => {
  for (const what of ['answer', 'incoming', 'hangup']) for (const key of ['nope', '']) assert.equal((await V.tell(`https://x.test/phone/vobiz/${what}?key=${key}&call=x`, { From: '+919000000001', CallUUID: 'x' })).status, 403);
  assert.equal((await fetch(`${base}/phone/vobiz/incoming?key=k`)).status, 404);
  const refused = async path => (await new Promise(r => new WebSocket(`ws://127.0.0.1:${port}${path}`).on('error', r))).message;
  assert.match(await refused(`/phone/vobiz/${HUNT}?key=nope`), /403/);
  assert.match(await refused(`/phone/vobiz/${HUNT}?key=k`), /403/); // right key, but no such call
});
test('the number is pointed at this app, and put back as it was', async () => {
  const run = (...a) => promisify(execFile)(process.execPath, ['scripts/vobiz.js', ...a], { env: process.env });
  assert.match((await run()).stdout, /ending 0000: active. Its calls go to: before \(theirs\)/);
  assert.equal(V.app, 'theirs'); // looking changes nothing
  await run('attach');
  assert.equal(V.app, 'ours');
  assert.equal(V.apps.at(-1).answer_url, IN);
  await run('attach'); // again: the note of where it was survives
  await run('restore');
  assert.equal(V.app, 'theirs');
  await assert.rejects(run('restore'), /Nothing was changed/);
});
