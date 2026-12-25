// Starts the app on a stand-in Vobiz with one search in it: what the Vobiz tests share. No real calls.
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import net from 'node:net';
import { fakeSarvam, fakeVobiz, until } from './fakes.js';
export const HUNT = 'abcdefghijkl', IN = 'https://x.test/phone/vobiz/incoming?key=k', OVER = 'https://x.test/phone/vobiz/hangup?key=k';
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
export async function start(shops, env = {}) {
  const S = await fakeSarvam(), port = await freePort(), V = await fakeVobiz(port), dir = fs.mkdtempSync(os.tmpdir() + '/ssc-'), base = `http://127.0.0.1:${port}`;
  let n = 0;
  fs.mkdirSync(dir + '/hunts');
  const shop = ([id, more], i) => ({ id, name: 'Shop ' + id, phone: '+91900000000' + (i + 1), km: 1, rating: 4.5, state: 'ready', lines: [], result: null, ...more });
  fs.writeFileSync(`${dir}/hunts/${HUNT}.json`, JSON.stringify({ id: HUNT, product: { title: 'iPhone 16', name: 'iPhone 16', onlinePrice: 69900, source: 'Amazon' }, radiusKm: 5, lang: 'hi-IN', state: 'found', message: '', place: null, shops: Object.entries(shops).map(shop) }));
  Object.assign(process.env, { PORT: port, DATA_DIR: dir, SARVAM_API_KEY: 'x', TTS_PROVIDER: 'sarvam', SARVAM_HTTP: `http://127.0.0.1:${S.port}`, SARVAM_WS: `ws://127.0.0.1:${S.port}`, PHONE_LINE: 'vobiz', VOBIZ_API_URL: `http://127.0.0.1:${V.port}`, VOBIZ_AUTH_ID: 'me', VOBIZ_AUTH_TOKEN: 't', VOBIZ_NUMBER: '+910000000000', RING_MS: '1500', PUBLIC_HOST: 'x.test', STREAM_KEY: 'k', OPERATOR_CODE: 'open', TEST_PHONE: '', TESTERS: '', CALLS_AT_ONCE: '', CALL_HOURS: '00:00-24:00', DAILY_CALL_CAP: '30', ...env });
  const { server } = await import('../server/index.js');
  const { config } = await import('../server/config.js');
  await until(() => fetch(base + '/health').then(r => r.ok, () => false));
  S.reply = () => 'ठीक है, धन्यवाद। [END]';
  S.read = m => { const p = (m[1].content.match(/(\d\d),000/g) || []).map(x => +x.replace(',', '')); return { in_stock: 'yes', first_price: p[0] || null, final_price: p.length ? Math.min(...p) : null, gst_bill: true, warranty: true, stop_calling_words: null, note: '' }; };
  const post = (path, body, key) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(key && { authorization: 'Bearer ' + key }) }, body: JSON.stringify(body) });
  const look = async id => (await post('/api/v1/get_conversation', { search_id: HUNT, shop_id: id })).json();
  return {
    S, V, base, port, dir, config, post, look,
    call: (...shopIds) => post(`/api/hunts/${HUNT}/call`, { shopIds, code: 'open' }),
    settled: (id, status) => until(async () => { const s = await look(id); return s.status === status && s; }, 5000, `shop ${id} to be ${status}`),
    ledger: () => JSON.parse(fs.readFileSync(dir + '/calls.json', 'utf8')).calls,
    listening: async from => (await until(() => S.stt.length > from, 5000, 'our ears'), S.stt[from]),
    // someone rings our number
    async ringIn(from) {
      const uuid = 'in-' + ++n;
      const r = await V.tell(IN, { From: from, To: '+910000000000', CallUUID: uuid, Direction: 'inbound', Event: 'StartApp' });
      assert.equal(r.status, 200);
      return V.obey(uuid, r.xml);
    },
    stop() {
      server.closeAllConnections();
      server.close();
      S.close();
      V.close();
      setTimeout(() => process.exit(), 200).unref();
    },
  };
}
