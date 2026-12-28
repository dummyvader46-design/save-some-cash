// The Vobiz line, both ways: we ring shops, and shops ring us back.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { WebSocket } from 'ws';
import { until, wait } from './fakes.js';
import { start, HUNT, IN, OVER } from './vobiz-line.js';
let S, V, base, port, dir, config, post, look, call, settled, ledger, listening, ringIn, stop;
before(async () => ({ S, V, base, port, dir, config, post, look, call, settled, ledger, listening, ringIn, stop } = await start({ a: {}, b: {}, c: {}, d: {}, e: {} })));
beforeEach(() => (V.onDial = () => 'answer'));
after(() => stop());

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
  assert.match((await (await call('d')).json()).error, /used up/);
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
test('anyone can have shops rung, with no code: a few a day each, inside the hours', async () => {
  const visit = (shopIds, more) => post(`/api/hunts/${HUNT}/call`, { shopIds, ...more });
  const each = config.callsEach, hours = config.callHours, n = V.dialled.length;
  V.onDial = () => 'busy';
  config.callsEach = 2;
  assert.equal((await visit(['d'], { code: 'wrong' })).status, 403); // a mistyped code never rings a shop
  config.callHours = '00:00-00:00';
  const shut = await visit(['d']);
  assert.equal(shut.status, 400);
  assert.match((await shut.json()).error, /Shops can be called from/);
  assert.match((await (await fetch(base + '/api/status')).json()).shut, /Shops can be called from/);
  config.callHours = hours;
  assert.equal((await (await fetch(base + '/api/status')).json()).shut, '');
  assert.equal((await visit(['a', 'd', 'e'])).status, 429); // over their share
  assert.equal(V.dialled.length, n); // and being refused cost them nothing:
  assert.equal((await visit(['d'])).status, 200);
  await until(() => V.dialled.length === n + 1);
  await settled('d', 'no answer');
  assert.equal((await post('/api/v1/call_shops', { search_id: HUNT, shop_ids: ['e'] })).status, 200); // an AI agent, the same share
  await until(() => V.dialled.length === n + 2);
  await settled('e', 'no answer');
  const more = await visit(['d']);
  assert.equal(more.status, 429);
  assert.match((await more.json()).error, /2 shops called today/);
  assert.equal(V.dialled.length, n + 2);
  config.callsEach = each;
});
