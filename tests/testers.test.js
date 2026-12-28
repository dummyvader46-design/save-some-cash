// Testers: their code rings their own phone, never a shop, and never each other's.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { WebSocket } from 'ws';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { until, wait } from './fakes.js';
import { start, HUNT } from './vobiz-line.js';
const ASHA = 'a1'.repeat(12), VIK = 'b2'.repeat(12);
const REAL = { state: 'done', by: 'shop', result: { in_stock: 'yes', first_price: 68000, final_price: 66000 } }; // rung for real earlier
// a stand-in GitHub: its public key, and the notes it signs
const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let github;
const hub = async () => {
  github = http.createServer((req, res) => res.end(JSON.stringify(req.url.startsWith('/note') ? { value: note({ actor: 'octo-cat' }) } : { keys: [{ ...pair.publicKey.export({ format: 'jwk' }), kid: 'k1' }] })));
  await new Promise(r => github.listen(0, '127.0.0.1', r));
  return github.address().port;
};
const REPO = 'dummyvader46-design/save-some-cash';
const note = (more, key = pair.privateKey, head = { alg: 'RS256', kid: 'k1' }) => {
  const now = Math.floor(Date.now() / 1000);
  const text = `${b64(head)}.${b64({ iss: 'https://token.actions.githubusercontent.com', aud: 'https://x.test', exp: now + 300, nbf: now - 5, jti: crypto.randomUUID(), repository: REPO, workflow_ref: `${REPO}/.github/workflows/test-call.yml@refs/heads/main`, event_name: 'workflow_dispatch', run_attempt: '1', actor: 'Octo-Cat', ...more })}`;
  return `${text}.${crypto.sign('RSA-SHA256', Buffer.from(text), key).toString('base64url')}`;
};
let S, V, base, port, dir, config, post, look, call, settled, ledger, listening, ringIn, stop;
before(async () => ({ S, V, base, port, dir, config, post, look, call, settled, ledger, listening, ringIn, stop } = await start({ a: REAL, d: {}, f: {}, g: {}, h: {} }, { TESTERS: `Asha:${ASHA}:90000 00081, Vik:${VIK}:+919000000082, Short:abc:9000000083, NoPhone:${'z'.repeat(24)}:12, Octo-Cat:9000000084`, GITHUB_KEYS_URL: `http://127.0.0.1:${await hub()}/` })));
beforeEach(() => (V.onDial = () => 'answer'));
after(() => (github.close(), stop()));

const v1 = (tool, args, key) => post('/api/v1/' + tool, args, key);
const testCall = (key, ...shop_ids) => v1('call_shops', { search_id: HUNT, shop_ids, test: true }, key);
const talk = async (ears, words) => {
  const ws = await listening(ears);
  await S.say('हेलो', { ws });
  await wait(500);
  if (words) await S.say(words, { ws });
};
test('a tester rings only their own phone, on every road in', async () => {
  assert.deepEqual(config.testers.map(t => t.name), ['Asha', 'Vik', 'Octo-Cat']); // a short code or a bad number is left out
  const n = V.dialled.length, ears = S.stt.length;
  assert.equal((await testCall(ASHA, 'f')).status, 200);
  await talk(ears, '61,000 का है।');
  const s = await settled('f', 'done');
  assert.equal(s.result.final_price, 61000);
  V.onDial = () => 'busy';
  const web = id => post(`/api/hunts/${HUNT}/call`, { shopIds: [].concat(id), code: VIK });
  assert.equal((await web('g')).status, 200);
  await settled('g', 'no answer');
  await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'call_shops', arguments: { search_id: HUNT, shop_ids: ['g'] } } }, VIK);
  await until(() => V.dialled.length === n + 3);
  await settled('g', 'no answer');
  assert.deepEqual(V.dialled.slice(n).map(d => d.to), ['+919000000081', '+919000000082', '+919000000082']);
  assert.equal((await web(['g', 'h'])).status, 400); // one call per request
  assert.equal((await testCall(ASHA, 'a')).status, 400); // that shop was rung for real: its price stays
  assert.equal((await look('a')).result.final_price, 66000);
  assert.equal(V.dialled.length, n + 3);
});
test('a wrong code rings nobody, and a test call is never made with the key that rings shops', async () => {
  const n = V.dialled.length;
  assert.equal((await testCall('', 'h')).status, 403); // no key is a visitor, and a visitor cannot make a test call
  for (const key of ['nope', ASHA.slice(1), 'abc', 'z'.repeat(24)]) assert.equal((await testCall(key, 'h')).status, 401);
  assert.equal((await testCall('open', 'h')).status, 403);
  await wait(50);
  assert.equal(V.dialled.length, n);
});
test('TEST_PHONE and closing time do not hold testers back, nor do the limits visitors have', async () => {
  V.onDial = () => 'busy';
  Object.assign(config, { testPhone: '+919000000077', callHours: '00:00-00:00' });
  await testCall(ASHA, 'h');
  await settled('h', 'no answer');
  assert.equal(V.dialled.at(-1).to, '+919000000081');
  Object.assign(config, { testPhone: '', callHours: '00:00-24:00', dailyCallCap: 0 });
  const n = V.dialled.length;
  await testCall(ASHA, 'h');
  await until(() => V.dialled.length === n + 1);
  await settled('h', 'no answer');
  assert.match((await (await call('h')).json()).error, /used up/); // a real shop: the day is used up
  config.dailyCallCap = 30;
  const four = { search_id: HUNT, shop_ids: ['d', 'f', 'g', 'h'] };
  const r = await v1('call_shops', four, 'open');
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /Up to 3 shops at a time/);
  assert.equal((await post(`/api/hunts/${HUNT}/call`, { shopIds: four.shop_ids, code: 'open' })).status, 400);
  assert.equal(V.dialled.length, n + 1);
});
test('two testers never mix: the calls wait in turn, and each rings back into their own', async () => {
  V.onDial = () => 'answer';
  const n = V.dialled.length, ears = S.stt.length;
  await Promise.all([testCall(ASHA, 'f'), testCall(VIK, 'g')]);
  await talk(ears);
  await wait(100);
  assert.equal(V.dialled.length, n + 1); // one at a time
  V.calls.get('out-' + (n + 1)).ws.close();
  await talk(ears + 1, '52,000 का है।');
  await settled('g', 'done');
  assert.deepEqual(V.dialled.slice(n).map(d => d.to), ['+919000000081', '+919000000082']);
  await ringIn('+919000000081');
  await talk(ears + 2, 'अच्छा, 60,000 में ले लो।');
  const content = await until(() => /THEY PHONED YOU/.test(S.chats.at(-1)[0].content) && S.chats.at(-1)[0].content, 3000, 'the ring-back prompt');
  assert.doesNotMatch(content, /52,000/); // Vik's price
  assert.equal((await settled('f', 'done')).result.final_price, 60000);
  // Vik takes over Asha's shop: they start afresh, and Asha ringing back is a stranger to it
  await testCall(VIK, 'f');
  await talk(ears + 3, '59,000 का है।');
  assert.equal((await settled('f', 'done')).result.first_price, 59000);
  assert.doesNotMatch((await ringIn('+919000000081')).xml, /Stream/);
});
test('a price from a test is never quoted to a real shop, nor shown as the best', async () => {
  const ears = S.stt.length;
  await call('d');
  await talk(ears, '65,000 का है।');
  await settled('d', 'done');
  const { content } = S.chats.at(-1)[0];
  assert.match(content, /Another local shop quoted ₹66,000/);
  assert.doesNotMatch(content, /59,000|52,000/);
  const s = await (await v1('get_search', { search_id: HUNT })).json();
  assert.equal(s.best.price, 65000);
  assert.deepEqual(s.shops.filter(x => x.test_call).map(x => x.shop_id), ['f', 'g', 'h']);
});
test("testers' numbers and names stay out of every answer, the live updates, the log and the saved files", async () => {
  const said = [], print = console.log;
  console.log = (...a) => (said.push(a.join(' ')), print(...a));
  V.onDial = () => 'refuse';
  await testCall(ASHA, 'h');
  await settled('h', 'skipped');
  console.log = print;
  assert.ok(said.some(l => l.includes('dial:') && l.includes('(number)')));
  const live = await fetch(`${base}/api/hunts/${HUNT}/events`), rd = live.body.getReader();
  said.push(new TextDecoder().decode((await rd.read()).value));
  await rd.cancel();
  said.push(await (await v1('get_search', { search_id: HUNT })).text(), await (await fetch(base + '/api/status')).text());
  for (const id of ['f', 'g', 'h']) said.push(await (await v1('get_conversation', { search_id: HUNT, shop_id: id })).text());
  assert.doesNotMatch(said.join('\n'), /00000 ?0?8[12]|Asha|Vik|a1a1|b2b2/);
  await wait(600);
  assert.doesNotMatch(fs.readFileSync(`${dir}/hunts/${HUNT}.json`, 'utf8') + fs.readFileSync(dir + '/calls.json', 'utf8'), /00000 ?0?8[12]/);
});
test('npm run test-call: finds shops, rings the tester, prints the talk, and needs no phone login', async () => {
  V.onDial = () => 'answer';
  const seen = [], j = (res, o) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(o));
  // the site in front, with the shop search (which needs the internet) answered here
  const front = http.createServer(async (req, res) => {
    let b = '';
    for await (const c of req) b += c;
    seen.push([req.url, req.headers.authorization]);
    if (req.url.endsWith('find_shops')) return j(res, { search_id: HUNT, state: 'found', shops: [{ shop_id: 'x', can_call: false }, { shop_id: 'g', name: 'Shop g', can_call: true }] });
    const r = await fetch(base + req.url, { method: 'POST', headers: { 'content-type': 'application/json', ...(req.headers.authorization && { authorization: req.headers.authorization }) }, body: b });
    res.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text());
  });
  await new Promise(r => front.listen(0, '127.0.0.1', r));
  const run = env => promisify(execFile)(process.execPath, ['scripts/test-call.js', 'iPhone 16', 'Koramangala'], { env: { PATH: process.env.PATH, SITE_URL: `http://127.0.0.1:${front.address().port}`, ...env } });
  const ears = S.stt.length, going = run({ TEST_CODE: VIK });
  await talk(ears, '51,000 का है।');
  const { stdout } = await going;
  assert.equal(V.dialled.at(-1).to, '+919000000082');
  assert.match(stdout, /Pick up as the shopkeeper of "Shop g"[\s\S]*You: 51,000[\s\S]*Best price: ₹51,000/);
  assert.ok(seen.every(([, key]) => key === `Bearer ${VIK}`)); // so no visitor's limit stops them
  // as GitHub runs it: no code at all, and nothing that was said is printed, because that page is public
  const more = S.stt.length, onHub = run({ ACTIONS_ID_TOKEN_REQUEST_URL: `http://127.0.0.1:${github.address().port}/note?v=1`, ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'x' });
  await talk(more, '50,000 का है।');
  const page = (await onHub).stdout;
  assert.equal(V.dialled.at(-1).to, '+919000000084');
  assert.match(page, /Best price: ₹50,000/);
  assert.doesNotMatch(page, /You:|Agent:|90000/);
  const n = V.dialled.length;
  await assert.rejects(run({ TEST_CODE: 'open' }), /No real shop was rung/); // even with the operator's code
  assert.equal(V.dialled.length, n);
  front.close();
});
test('a visitor has a share of the free tries; a tester has no limit', async () => {
  const start = key => post('/api/practice', { product: { title: 'Fan', name: 'Fan' } }, key), talks = config.talksEach;
  const mine = await (await start(ASHA)).json(), theirs = await (await start()).json();
  config.talksEach = 0;
  const opens = id => new Promise(done => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/practice?hunt=${id}`, { origin: base });
    ws.on('open', () => (ws.close(), done(true))).on('error', () => done(false));
  });
  assert.equal(await opens(theirs.id), false);
  assert.equal(await opens(mine.id), true);
  config.talksEach = talks;
  for (let i = 0; i < 11; i++) await start();
  assert.equal((await start()).status, 429);
  assert.equal((await start('wrong')).status, 429);
  assert.equal((await start(ASHA)).status, 200);
});
test('a collaborator starts a call from GitHub with no code of their own, and only their phone rings', async () => {
  V.onDial = () => 'busy';
  const token = note(), r = await post('/api/tester', { token }), { code } = await r.json();
  assert.equal(r.status, 200);
  assert.equal((await testCall(code, 'h')).status, 200);
  await settled('h', 'no answer');
  assert.equal(V.dialled.at(-1).to, '+919000000084');
  assert.equal((await post('/api/tester', { token })).status, 403); // the same note again
  const talk = key => post('/api/practice', { product: { title: 'Fan', name: 'Fan' } }, key).then(r => r.status);
  assert.deepEqual([await talk(), await talk(code)], [429, 200]); // and no visitor's limit stops them
  // Octo-Cat has no code: an empty one must not pass for theirs
  for (const authorization of ['', 'Bearer', 'Bearer ', 'Bearer undefined', 'Bearer null']) {
    const as = (path, body) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization }, body: JSON.stringify(body) }).then(r => r.status);
    assert.equal(await as('/api/practice', { product: { title: 'Fan', name: 'Fan' } }), 429);
    assert.equal(await as('/api/v1/call_shops', { search_id: HUNT, shop_ids: ['g'], test: true }), authorization ? 401 : 403);
  }
  const n = V.dialled.length, other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  const bad = [undefined, '', 'a.b.c', note({}, other), note({}, pair.privateKey, { alg: 'none', kid: 'k1' }), ...[{ actor: 'stranger' }, { repository: 'someone/else' }, { workflow_ref: `${REPO}/.github/workflows/other.yml@refs/heads/main` }, { workflow_ref: `${REPO}/.github/workflows/test-call.yml@refs/heads/x` }, { event_name: 'pull_request' }, { aud: 'https://other.test' }, { iss: 'https://evil.test' }, { exp: 1 }, { run_attempt: '2' }, { jti: undefined }].map(m => note(m))];
  for (const token of bad) assert.equal((await post('/api/tester', { token })).status, 403);
  assert.equal((await testCall('', 'g')).status, 403); // someone without a code is not reached by leaving it empty
  assert.equal((await testCall('undefined', 'g')).status, 401);
  assert.equal(V.dialled.length, n);
});
test('our own tests are listed and recorded, for the team only; visitors and shops are never recorded', async () => {
  const list = (key, args = {}) => v1('list_calls', args, key);
  for (const key of [undefined, 'nope', 'undefined']) assert.equal((await list(key)).status, 401);
  const talkTo = async key => {
    const h = await (await post('/api/practice', { product: { title: 'Kettle', name: 'Kettle' } }, key)).json(), ears = S.stt.length;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/practice?hunt=${h.id}`, { origin: base });
    await until(() => S.stt[ears]);
    if (ws.readyState !== 1) await new Promise(r => ws.on('open', r));
    for (let i = 0; i < 20; i++) ws.send(Buffer.alloc(160, 0x10));
    await S.say('हेलो', { ws: S.stt[ears] });
    await wait(700);
    ws.close();
    await until(async () => ['done', 'no answer'].includes((await (await v1('get_conversation', { search_id: h.id, shop_id: 'you' })).json()).status));
    await wait(650); // saved
    return h.id;
  };
  config.talksEach = 100;
  const { practiceHunt } = await import('../server/hunt.js');
  const mine = await talkTo(ASHA), theirs = practiceHunt({ title: 'Kettle', name: 'Kettle' }, 'hi-IN');
  const visitor = await (async () => { // over the visitor's own hourly limit by now, so start from a search made for them
    const ears = S.stt.length, ws = new WebSocket(`ws://127.0.0.1:${port}/practice?hunt=${theirs.id}`, { origin: base });
    await until(() => S.stt[ears]);
    await S.say('हेलो', { ws: S.stt[ears] });
    await wait(700);
    ws.close();
    await wait(900);
    return theirs.id;
  })();
  const { calls } = await (await list(ASHA)).json(), of = id => calls.find(c => c.search_id === id);
  assert.deepEqual([of(mine).kind, of(mine).started_by, of(mine).shop_spoke], ['browser test', 'Asha', true]);
  assert.match(of(mine).when, /^\d{4}-\d\d-\d\d \d\d:\d\d IST$/);
  assert.equal(of(visitor).kind, 'browser');
  assert.equal(of(visitor).recording, undefined);
  assert.ok(calls.some(c => c.kind === 'phone test' && c.recording));
  assert.ok(calls.filter(c => c.kind === 'shop').every(c => !c.recording));
  assert.ok((await (await list(ASHA, { tests_only: true })).json()).calls.every(c => /test/.test(c.kind)));
  assert.equal((await (await list(ASHA, { limit: 1 })).json()).calls.length, 1);
  assert.doesNotMatch(JSON.stringify(calls), /\+?91?90000000\d\d|a1a1|b2b2/);
  // the link plays the sound; without its key, or for another file, there is nothing
  const url = base + new URL(of(mine).recording).pathname + new URL(of(mine).recording).search;
  const r = await fetch(url), wav = Buffer.from(await r.arrayBuffer());
  assert.equal(r.headers.get('content-type'), 'audio/wav');
  assert.equal(wav.toString('latin1', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(40), wav.length - 44);
  const loud = ear => { let n = 0; for (let i = 44 + ear * 2; i < wav.length; i += 4) n += wav.readInt16LE(i) !== 0; return n; };
  assert.ok(loud(0) >= 20 * 160, 'the shopkeeper is on it');
  assert.equal((await fetch(url, { headers: { range: 'bytes=0-99' } })).status, 206);
  for (const bad of [url.split('?')[0], url.slice(0, -2) + 'xx', url.replace(/until=\d+/, 'until=9999999999999'), url.replace(mine, visitor), base + '/recordings/..%2Fcalls.json?until=9999999999999&key=x']) assert.equal((await fetch(bad)).status, 404);
  // a visitor reading their own conversation is not told of recordings, and sees no more than before
  const seen = await (await v1('get_conversation', { search_id: mine, shop_id: 'you' })).json();
  assert.deepEqual([seen.recording, seen.reply_ms], [undefined, undefined]);
  assert.doesNotMatch(await (await fetch(`${base}/api/hunts/${mine}/events`).then(async r => { const x = r.body.getReader(), t = new TextDecoder().decode((await x.read()).value); await x.cancel(); return new Response(t); })).text(), /Asha|"team"/);
});
