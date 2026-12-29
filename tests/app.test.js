// The whole thing: web server, two shops on a stand-in phone line, the ring-back with the best price, and the access rules.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import net from 'node:net';
import { WebSocket } from 'ws';
import { fakeSarvam, fakeCarrier, until, wait } from './fakes.js';
let S, C, base, port, dir, stop;
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const post = (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });
before(async () => {
  S = await fakeSarvam();
  port = await freePort();
  C = await fakeCarrier(port);
  dir = fs.mkdtempSync(os.tmpdir() + '/ssc-');
  fs.mkdirSync(dir + '/hunts');
  const shop = (id, name, phone) => ({ id, name, phone, km: 1, rating: 4.5, state: 'ready', lines: [], result: null });
  fs.writeFileSync(dir + '/hunts/abcdefghijkl.json', JSON.stringify({ id: 'abcdefghijkl', product: { title: 'iPhone 16', name: 'iPhone 16', onlinePrice: 69900, source: 'Amazon' }, radiusKm: 5, lang: 'hi-IN', state: 'found', message: '', place: null, shops: [shop('a', 'Alpha', '+919000000001'), shop('b', 'Beta', '+919000000002'), shop('c', 'Gone', '+919000000003'), shop('d', 'Delta', '+919000000004')] }));
  Object.assign(process.env, { PORT: port, DATA_DIR: dir, SARVAM_API_KEY: 'x', TTS_PROVIDER: 'sarvam', SARVAM_HTTP: `http://127.0.0.1:${S.port}`, SARVAM_WS: `ws://127.0.0.1:${S.port}`, VOICELINK_API_URL: `http://127.0.0.1:${C.port}`, VOICELINK_API_TOKEN: 't', VOICELINK_NUMBER: '+910000000000', RING_MS: '1500', PUBLIC_HOST: 'x.test', STREAM_KEY: 'k', OPERATOR_CODE: 'open', TEST_PHONE: '', CALL_HOURS: '00:00-24:00' });
  base = `http://127.0.0.1:${port}`;
  const { server } = await import('../server/index.js');
  stop = () => (server.closeAllConnections(), server.close());
  await until(() => fetch(base + '/health').then(r => r.ok, () => false));
});
after(() => { stop(); S.close(); C.close(); setTimeout(() => process.exit(), 200).unref(); });
const hunt = async () => {
  const r = await fetch(base + '/api/hunts/abcdefghijkl/events');
  const rd = r.body.getReader();
  const t = new TextDecoder().decode((await rd.read()).value);
  await rd.cancel();
  return JSON.parse(t.replace(/^data: /, ''));
};

test('closed doors', async () => {
  assert.equal((await post('/api/hunts/abcdefghijkl/call', { shopIds: ['a'], code: 'wrong' })).status, 403);
  const wrong = new WebSocket(`ws://127.0.0.1:${port}/phone/audio?key=nope`);
  assert.match((await new Promise(r => wrong.on('error', r))).message, /403/);
  assert.equal((await fetch(base + '/..%2f.env')).status, 404);
  assert.equal((await fetch(base + '/%2e%2e/package.json')).status, 404);
  assert.equal((await post('/api/product', { input: 'https://example.com/x' })).status, 400);
  assert.equal((await fetch(base + '/api/hunts/../../calls/events')).status, 404);
  assert.deepEqual(await (await post('/api/hunts', null)).json(), { error: 'Tell us what you want to buy' }); // our words, not the engine's
  const ws = new WebSocket(`ws://127.0.0.1:${port}/practice?hunt=abcdefghijkl`, { origin: 'https://evil.example' });
  assert.match((await new Promise(r => ws.on('error', r))).message, /403/);
});
test('rings the shops, then rings the runner-up back with the real best price', async () => {
  const price = { a: 68000, b: 67000 };
  S.reply = () => 'ठीक है, धन्यवाद। [END]';
  S.read = m => { const n = (m[1].content.match(/(\d\d),000/g) || ['0']).map(x => +x.replace(',', '')); return { in_stock: 'yes', first_price: n[0], final_price: Math.min(...n), gst_bill: true, warranty: true, stop_calling_words: null, note: 'Come by 8.' }; };
  C.onDial = to => (to.endsWith('3') ? 'busy' : 'answer');
  assert.equal((await post('/api/hunts/abcdefghijkl/call', { shopIds: ['a', 'b', 'c'], code: 'open' })).status, 200);
  await until(() => S.stt.length === 2);
  const answer = async (ws, text) => { await S.say('हेलो', { ws }); await wait(500); await S.say(text, { ws }); };
  await Promise.all([answer(S.stt[0], '68,000 का है।'), answer(S.stt[1], '67,000 का है।')]);
  await until(() => S.stt.length === 3, 9000, 'the ring-back');
  await answer(S.stt[2], 'चलो 66,000 में ले लो।');
  await until(() => /Another local shop quoted ₹67,000/.test(S.chats.at(-1)[0].content), 2000, 'the real rival price in the ring-back');
  const h = await until(async () => { const x = await hunt(); return x.state === 'finished' && x; }, 9000, 'the end');
  assert.equal(h.best.price, 66000);
  assert.equal(h.best.saved, 3900);
  assert.equal(h.shops.find(s => s.id === 'c').state, 'no answer');
  assert.equal(C.dialled.length, 4);
  await until(() => C.closed === 3, 2000, 'hang-ups');
  assert.ok(C.frames.length > 20 && C.frames.every(n => n === 160)); // steady 20 ms frames
});
test('one shop at a time: a second Call joins in, and nobody is rung back', async () => {
  const n = C.dialled.length;
  C.onDial = () => 'busy';
  await post('/api/hunts/abcdefghijkl/call', { shopIds: ['c'], code: 'open' });
  await post('/api/hunts/abcdefghijkl/call', { shopIds: ['d'], code: 'open' });
  await until(() => C.dialled.length === n + 2, 1000, 'both at once');
  await until(async () => (await hunt()).state === 'finished', 5000);
  assert.equal(C.dialled.length, n + 2);
});
test('play the shopkeeper', async () => {
  const n = S.stt.length;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/practice?hunt=abcdefghijkl`, { origin: base });
  let sound = 0;
  ws.on('message', (d, bin) => bin && (sound += d.length));
  await until(() => S.stt[n]);
  for (let i = 0; i < 10; i++) ws.send(Buffer.alloc(160, 0xff));
  await until(() => S.stt[n].heard >= 2);
  await S.say('हेलो', { ws: S.stt[n] });
  await until(() => sound > 0);
  ws.close();
  await until(async () => (await hunt()).shops.find(s => s.id === 'you')?.state === 'done');
});
test('other AI agents: old and new MCP clients, plain JSON, and no ringing with a wrong key', async () => {
  const id = 'abcdefghijkl';
  const old = (method, params, h) => post('/mcp', { jsonrpc: '2.0', id: 1, method, params }, h).then(r => r.json());
  assert.equal((await old('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion, '2025-06-18');
  assert.equal((await post('/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  assert.equal((await old('tools/list')).result.tools.length, 6);
  const r = (await old('tools/call', { name: 'get_search', arguments: { search_id: id } })).result;
  assert.equal(r.structuredContent.best.price, 66000);
  const v = '2026-07-28', _meta = { 'io.modelcontextprotocol/protocolVersion': v, 'io.modelcontextprotocol/clientCapabilities': {} };
  const now = (method, params = {}, h = {}) => post('/mcp', { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta } }, { 'mcp-protocol-version': v, 'mcp-method': method, ...h });
  assert.equal((await (await now('server/discover')).json()).result.resultType, 'complete');
  assert.equal((await now('nope')).status, 404);
  assert.equal((await (await now('tools/call', { name: 'get_search' }, { 'mcp-name': 'other' })).json()).error.code, -32020);
  const talk = await (await now('tools/call', { name: 'get_conversation', arguments: { search_id: id, shop_id: 'b' } }, { 'mcp-name': 'get_conversation' })).json();
  assert.ok(talk.result.structuredContent.lines.length > 2);
  assert.equal((await fetch(base + '/mcp')).status, 405);
  assert.equal((await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'ping' }, { origin: 'https://evil.example' })).status, 403);
  const n = C.dialled.length, ring = { search_id: id, shop_ids: ['d'] };
  assert.equal((await old('tools/call', { name: 'call_shops', arguments: { ...ring, test: true } })).result.isError, true); // no key: never a test call
  assert.equal((await post('/api/v1/call_shops', ring, { authorization: 'Bearer wrong' })).status, 401);
  assert.equal(C.dialled.length, n);
  assert.equal((await (await post('/api/v1/call_shops', ring, { authorization: 'Bearer open' })).json()).state, 'calling');
  await until(() => C.dialled.length === n + 1);
  assert.equal(Object.keys((await (await fetch(base + '/openapi.json')).json()).paths).length, 6);
});

test('practice accepts a purchase brief and rejects conflicting limits', async () => {
  const product = { title: 'Slippers', name: 'Slippers' };
  const preferences = { notes: 'Any UK size from 8 to 12', min: 150, max: 300, below: 290 };
  const response = await post('/api/practice', { product, preferences, lang: 'hi-IN' });
  assert.equal(response.status, 200);
  const h = await response.json();
  assert.ok(h.id);
  assert.equal((await post('/api/practice', { product, preferences: { min: 310, max: 300 } })).status, 400);
});

test('selected browser calls finish reading the first shop before starting the next', async () => {
  for (const id of ['a', 'b']) {
    const ws = new WebSocket('ws://127.0.0.1:' + port + '/practice?hunt=abcdefghijkl&shop=' + id + '&round=demo-round-42', { origin: base });
    const messages = [];
    ws.on('message', (data, binary) => {
      if (!binary) messages.push(JSON.parse(data).type);
    });
    await until(() => ws.readyState === 1, 2500);
    ws.send('finish');
    await until(() => messages.includes('settled'), 3500);
    await until(() => ws.readyState === 3, 4000);
    const h = await hunt();
    assert.ok(h.shops.find(s => s.id === 'you-' + id && s.practice));
  }
});
