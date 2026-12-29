// The checklist and the talk button, on stand-ins. Nothing is paid for and nobody is rung.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { start, HUNT } from './vobiz-line.js';
import { until } from './fakes.js';

let T, checks, halver, desk, asked = [], said = [], sockets;
const result = { in_stock: 'yes', first_price: 68000, final_price: 65000, gst_bill: true, warranty: null, note: 'Sealed box' };
before(async () => {
  desk = http.createServer((req, res) => {
    asked.push([req.url, req.headers['x-api-key']]);
    res.end(JSON.stringify({ url: `ws://127.0.0.1:${desk.address().port}/live?sig=a%2Bb`, reference_id: 'r' }));
  });
  sockets = new WebSocketServer({ server: desk });
  sockets.on('connection', (ws, req) => {
    asked.push([req.url]);
    ws.on('message', d => said.push(JSON.parse(d)));
  });
  await new Promise(r => desk.listen(0, '127.0.0.1', r));
  T = await start({ a: { result, state: 'done' }, b: {} }, { VOICE_AGENTS_KEY: 'secret-key', VOICE_AGENTS_ORG: 'org', VOICE_AGENTS_WORKSPACE: 'ws', VOICE_AGENTS_APP: 'app', VOICE_AGENTS_HTTP: `http://127.0.0.1:${desk.address().port}`, DAILY_VOICE_MINUTES: '2', PUBLIC_HOST: '' });
  ({ checks } = await import('../server/checklist.js')); // after start: it sets the settings they read
  ({ halver } = await import('../server/voicedesk.js'));
});
after(() => setTimeout(() => process.exit(), 200).unref());

test('the checklist is written for this shop and price, one check to a line', async () => {
  T.S.agent = () => ({ say: '- Pay ₹65,000 and nothing more.\n2. **Open** the sealed box.\n\n* Get the GST bill.', after: 'The checklist is in your chat.' });
  const r = await T.post('/api/checklist', { product: 'iPhone 16', shop: 'Shop a', price: 65000, ...result, lang: 'ta-IN' });
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).lines, ['Pay ₹65,000 and nothing more.', 'Open the sealed box.', 'Get the GST bill.']);
  assert.equal(T.S.labels.at(-1), undefined, 'an agent made in Cowork answers only without the label');
  const sent = T.S.asked.at(-1);
  assert.equal(sent.agentId, T.config.payAgent);
  for (const w of ['iPhone 16', 'Shop a', '₹65,000', 'GST bill: yes', 'Warranty: not mentioned', 'in stock', 'in Tamil']) assert.ok(sent.message.parts[0].text.includes(w), w);
});
test('no price, no checklist, and nothing is asked', async () => {
  const n = T.S.asked.length, r = await T.post('/api/checklist', { product: 'iPhone 16', shop: 'Shop a', price: 0 });
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /no price/);
  assert.equal(T.S.asked.length, n);
});
test('AI agents can ask for the same list, by shop', async () => {
  const r = await T.post('/api/v1/before_you_pay', { search_id: HUNT, shop_id: 'a', language: 'Hindi' });
  assert.equal((await r.json()).checks.length, 3);
  assert.match(T.S.asked.at(-1).message.parts[0].text, /in Hindi/);
  assert.equal((await T.post('/api/v1/before_you_pay', { search_id: HUNT, shop_id: 'b' })).status, 400);
});
test('sound is halved to phone quality, whatever size the pieces come in', () => {
  const pcm = Buffer.alloc(640), half = halver();
  const got = Buffer.concat([half(pcm.subarray(0, 3)), half(pcm.subarray(3, 101)), half(pcm.subarray(101))]);
  assert.equal(got.length, 160);
  assert.ok(got.every(b => b === 0xff));
  assert.equal(checks('1. a\n2. b').length, 2);
});

const visit = (origin = T.base) => new WebSocket(T.base.replace('http', 'ws') + '/desk', { origin });
test('the talk button: sound both ways, what was said comes back, and the key stays here', async () => {
  const ws = visit(), got = [];
  ws.on('message', (d, bin) => got.push(bin ? d : JSON.parse(d)));
  await until(() => said.some(m => m.type === 'client.action.interaction_start'), 3000, 'the talk to start');
  assert.match(asked[0][0], /^\/orgs\/org\/workspaces\/ws\/apps\/app\/url/);
  assert.equal(asked[0][1], 'secret-key');
  assert.match(asked[1][0], /sig=a%2Bb&user_identifier=web-.*input_sample_rate=8000&output_sample_rate=16000/);
  const them = [...sockets.clients][0], tell = o => them.send(JSON.stringify(o));
  tell({ type: 'server.system.ping', event_id: 'e1' });
  tell({ type: 'server.action.interaction_connected' });
  tell({ type: 'server.media.audio_chunk', audio_base64: Buffer.alloc(640).toString('base64') });
  ws.send(Buffer.alloc(160, 0xff));
  await until(() => said.some(m => m.type === 'client.media.audio_chunk') && said.some(m => m.type === 'client.system.pong' && m.event_id === 'e1'), 3000, 'sound and a pong');
  assert.equal(Buffer.from(said.find(m => m.type === 'client.media.audio_chunk').audio_base64, 'base64').length, 320);
  tell({ type: 'server.event.transcription', role: 'user', content: 'mixer chahiye, Jayanagar mein' });
  tell({ type: 'server.event.transcription', role: 'bot', content: 'Mixer, Jayanagar. Dhoondhti hoon.' });
  tell({ type: 'server.action.interaction_end' });
  const end = await until(() => got.find(m => m.type === 'end'), 3000, 'the end');
  assert.deepEqual([end.why, end.heard, end.understood], ['done', 'mixer chahiye, Jayanagar mein', 'Mixer, Jayanagar. Dhoondhti hoon.']);
  assert.equal(got.find(Buffer.isBuffer).length, 160);
  assert.ok(!JSON.stringify(got).includes('secret-key'));
  assert.equal(T.V.dialled.length, 0, 'it never rings a shop');
  await until(() => ws.readyState === 3, 3000, 'it to close');
});
test('another website cannot use it, and the day’s minutes run out', async () => {
  const turnedAway = ws => new Promise(r => { ws.on('unexpected-response', (_, res) => r(res.statusCode)); ws.on('open', () => r('in')); ws.on('error', () => {}); });
  assert.equal(await turnedAway(visit('https://elsewhere.example')), 403);
  const second = visit();
  assert.equal(await turnedAway(second), 'in');
  second.close();
  assert.equal(await turnedAway(visit()), 429);
});
