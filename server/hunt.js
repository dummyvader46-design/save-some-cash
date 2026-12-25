// One hunt: a product, a place, the shops around it, and the calls. Round 1 asks everyone; round 2 rings back the runner-up with the
// best price we were really given.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { config, log, friendly, phoneReady } from './config.js';
import { decide, readJson } from './sarvam.js';
import { LANGS, languagesFor, line } from './languages.js';
import { locate, findStores, fillIn } from './stores.js';
import { Call, prepare } from './voice/call.js';
import { dial } from './phone.js';
import { prices } from './money.js';
import { RESULT_SCHEMA, transcriptText, checkResult } from './bargain.js';

const DIR = path.join(config.dataDir, 'hunts');
const LEDGER = path.join(config.dataDir, 'calls.json'); // who was rung and when, and who must never be rung again
fs.mkdirSync(DIR, { recursive: true });
const hunts = new Map();
const waiting = new Map(); // callId -> { hunt, shop, ... } for calls that are ringing
const ledger = (() => {
  try {
    return JSON.parse(fs.readFileSync(LEDGER, 'utf8'));
  } catch {
    return { calls: [], never: [] };
  }
})();
// searches and conversations are kept for a week, then deleted
const WEEK = 7 * 864e5;
export function tidy() {
  for (const [i, h] of hunts) if (Date.now() - h.createdAt > 6 * 36e5 && !h.listenerCount('change') && !['searching', 'calling'].includes(h.state)) hunts.delete(i);
  for (const f of fs.readdirSync(DIR)) {
    const file = path.join(DIR, f);
    if (Date.now() - fs.statSync(file).mtimeMs > WEEK) fs.rmSync(file);
  }
}
setInterval(() => { try { tidy(); } catch (e) { log('tidy:', e.message); } }, 36e5).unref();
const saveLedger = () => {
  ledger.calls = ledger.calls.filter(c => Date.now() - c.at < 2 * 864e5);
  fs.writeFileSync(LEDGER, JSON.stringify(ledger), { mode: 0o600 });
};
const id = () => crypto.randomBytes(9).toString('base64url');

const KINDS = {
  'mobile phone shops': ['Phones, tablets, chargers, earphones, smartwatches', /phone|galaxy|redmi|oneplus|pixel|tablet|ipad|earbud|airpod|smart ?watch|charger/i],
  'computer and laptop shops': ['Laptops, computers, monitors, printers, PC parts', /laptop|macbook|monitor|printer|keyboard|ssd|router/i],
  'electronics and home appliance shops': ['TV, fridge, AC, washing machine, mixer, geyser, fan', /\btv\b|fridge|refrigerator|washing|air condition|\bac\b|mixer|grinder|geyser|microwave|purifier|cooler|\bfan\b|iron|speaker|soundbar/i],
  'camera shops': ['Cameras and lenses', /camera|lens|gopro|dslr/i],
  'kitchenware shops': ['Cookers, pans, utensils, gas stoves', /cooker|tawa|\bpan\b|stove|utensil|bottle|casserole/i],
  'furniture shops': ['Beds, sofas, tables, chairs, mattresses', /sofa|\bbed\b|mattress|chair|table|almirah|wardrobe/i],
  'bicycle shops': ['Cycles', /cycle|bike/i],
  'sports and fitness shops': ['Sports goods, gym equipment', /dumbbell|treadmill|cricket|badminton|yoga|football/i],
  'book shops': ['Books and stationery', /\bbook|novel|paperback|hardcover/i],
  'toy shops': ['Toys and games', /\btoy|lego|puzzle|doll/i],
  'footwear shops': ['Shoes and sandals', /shoe|sneaker|sandal|slipper/i],
  'hardware and tool shops': ['Tools, paint, plumbing, electrical fittings', /drill|\btool|paint|\btap\b|wire|switch/i],
};
export async function shopKind(title) {
  const guess = Object.keys(KINDS).find(k => KINDS[k][1].test(title));
  const a = await decide(title, { kind: { type: 'choice', instructions: 'Which kind of local shop in India sells this product?', criteria: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[0]])) } }, 1500);
  return a?.kind?.confidence > 0.4 ? a.kind.choice : guess || 'electronics and home appliance shops';
}

// a Samsung showroom won't sell an iPhone, and a repair counter sells no phones: those go to the bottom, unticked
const BRANDS = ['samsung', 'apple', 'iphone', 'oneplus', 'xiaomi', 'mi', 'redmi', 'vivo', 'oppo', 'realme', 'sony', 'lg', 'dell', 'hp', 'lenovo', 'asus', 'bajaj', 'prestige', 'nike', 'adidas', 'puma', 'bata'];
export async function rankByFit(shops, title) {
  const words = s => new Set(s.toLowerCase().match(/[a-z]+/g) || []);
  const wanted = words(title);
  const rule = s => {
    const w = words(s.name);
    const theirs = BRANDS.filter(b => w.has(b)), ours = BRANDS.filter(b => wanted.has(b));
    if (ours.length && theirs.length && !theirs.some(b => ours.includes(b)) && /experience|exclusive|showroom|store|brand/i.test(s.name)) return 0.1;
    return /repair|service cent|accessor/i.test(s.name) ? 0.3 : 0.7;
  };
  const a = shops.length ? await decide({ product: title, shops: shops.map((s, i) => `${i}: ${s.name}`) }, Object.fromEntries(shops.map((s, i) => [`s${i}`, { type: 'noul', instructions: `Is shop ${i}, "${s.name}", likely to sell this exact product new? No for another brand's own showroom, repair-only or accessories-only shops.` }])), 4000) : null;
  return shops.map((s, i) => ({ ...s, fits: (a?.[`s${i}`]?.noul ?? rule(s)) >= 0.45 })).sort((x, y) => !!y.phone - !!x.phone || y.fits - x.fits);
}

const BUSY = ['queued', 'ringing', 'talking', 'reading'];
export const busyHunts = () => [...hunts.values()].filter(h => ['searching', 'calling'].includes(h.state)).length;
export const getHunt = i => {
  if (!hunts.has(i) && /^[\w-]{12}$/.test(i)) {
    try {
      const h = Object.assign(new EventEmitter(), JSON.parse(fs.readFileSync(path.join(DIR, i + '.json'), 'utf8')));
      // the server restarted during a call: that call is over
      for (const s of h.shops) if (BUSY.includes(s.state)) s.state = s.result ? 'done' : 'ready';
      if (h.state === 'calling') h.state = 'finished';
      if (h.state === 'searching') Object.assign(h, { state: 'stuck', message: 'We restarted in the middle of this search. Please search again.' });
      hunts.set(i, h);
    } catch {}
  }
  return hunts.get(i);
};
// what the page and the agents see. Shop numbers are the ones on their public listing
export const view = h => ({
  id: h.id, product: h.product, place: h.place, radiusKm: h.radiusKm, lang: h.lang, state: h.state, message: h.message, best: best(h),
  shops: h.shops,
});
// saved at most every half second, whole or not at all: overlapping writes would garble the file
const saving = new Set();
const changed = h => {
  h.emit('change');
  if (saving.has(h)) return;
  saving.add(h);
  setTimeout(() => {
    saving.delete(h);
    const { _events, _eventsCount, _maxListeners, domain, ...plain } = h;
    const file = path.join(DIR, h.id + '.json');
    try {
      fs.writeFileSync(file + '.new', JSON.stringify(plain), { mode: 0o600 });
      fs.renameSync(file + '.new', file);
    } catch (e) {
      log('saving:', e.message);
    }
  }, 500);
};
const priced = h => h.shops.filter(s => s.result?.final_price && s.result.in_stock !== 'no').sort((a, b) => a.result.final_price - b.result.final_price);
function best(h) {
  const [s] = priced(h);
  if (!s) return null;
  const p = s.result.final_price;
  return { shopId: s.id, name: s.name, price: p, saved: h.product.onlinePrice ? h.product.onlinePrice - p : null, bargained: s.result.first_price ? s.result.first_price - p : 0 };
}

export async function createHunt({ product, area, at, radiusKm, lang }) {
  const h = Object.assign(new EventEmitter(), {
    id: id(), createdAt: Date.now(), product, radiusKm: Math.min(15, Math.max(1, +radiusKm || 5)), lang: LANGS[lang] ? lang : '', shops: [], state: 'searching', message: 'Looking for shops near you', place: null,
  });
  hunts.set(h.id, h);
  (async () => {
    const [place, kind] = await Promise.all([at || locate(area), shopKind(product.title)]);
    h.place = place;
    h.langs = languagesFor(place.state, h.lang);
    h.lang = h.langs[0];
    h.message = `Reading the map for ${kind}`;
    changed(h);
    const found = await findStores(kind, place, h.radiusKm);
    h.shops = (await rankByFit(found.slice(0, 30), h.product.title)).map(s => ({ id: id(), ...s, state: s.phone ? 'ready' : 'no phone', lines: [], result: null }));
    h.state = 'found';
    h.message = h.shops.length ? '' : 'No shops found in this radius. Try a wider one.';
    changed(h);
    fillIn(h.shops, (s, { website, phone }) => {
      if (phone && h.shops.some(x => x !== s && x.phone === phone)) phone = '';
      Object.assign(s, { website, phone: s.phone || phone });
      if (s.state === 'no phone' && s.phone) s.state = 'ready';
      changed(h);
    }).catch(e => log('websites:', e.message));
  })().catch(e => {
    log('hunt:', e.message);
    Object.assign(h, { state: 'stuck', message: friendly(e) });
    changed(h);
  });
  return h;
}

const facts = (h, shop, extra = {}) => ({ product: h.product.name, title: h.product.title, source: h.product.source === 'typed' ? '' : h.product.source, onlinePrice: h.product.onlinePrice, rival: null, ...extra });
export function run(h, shop, transport, f, onDone) {
  const call = new Call({ transport, facts: f, lang: h.lang, langs: h.langs });
  Object.assign(shop, { state: 'talking', lines: [], heardPrice: null, answeredBy: null, ended: null });
  changed(h);
  call.on('line', () => ((shop.lines = call.lines.map(({ who, text }) => ({ who, text })).filter(l => l.text)), changed(h)));
  call.on('quote', n => ((shop.heardPrice = n), changed(h)));
  call.on('offer', n => ((shop.ourOffer = n), changed(h)));
  call.on('auto', kind => ((shop.answeredBy = kind), changed(h)));
  call.on('person', () => ((shop.answeredBy = null), changed(h)));
  call.on('end', async r => {
    Object.assign(shop, { ended: r.why, state: 'reading', lines: r.lines.map(({ who, text }) => ({ who, text })), seconds: r.seconds, latency: r.latency });
    changed(h);
    const spoke = r.lines.some(l => l.who === 'shop');
    if (spoke) {
      let res;
      try {
        res = await readJson(
          'You read a phone call between a caller asking about a product and an Indian shop. Fill in the result from what the SHOP said or clearly agreed to. Use null when it was not said. Prices are in rupees.',
          `Product: ${h.product.title}\n\n${transcriptText(r.lines)}`, RESULT_SCHEMA);
      } catch (e) {
        log('reading the call:', e.message);
        const q = r.lines.filter(l => l.who === 'shop').flatMap(l => prices(l.text, (h.product.onlinePrice || 300) * 0.3));
        res = { in_stock: q.length ? 'yes' : 'unknown', first_price: q[0] || null, final_price: q.at(-1) || null, gst_bill: null, warranty: null, stop_calling_words: null, note: 'Read from the prices heard; check the transcript.' };
      }
      const earlier = shop.result;
      shop.result = checkResult(res, r.lines);
      if (earlier?.final_price) {
        shop.result.first_price = earlier.first_price;
        shop.result.final_price = Math.min(earlier.final_price, shop.result.final_price || Infinity);
        if (shop.result.in_stock === 'unknown') shop.result.in_stock = earlier.in_stock;
      }
      if (shop.result.do_not_call && shop.phone) ledger.never.push(shop.phone), saveLedger();
    }
    shop.state = spoke ? 'done' : 'no answer';
    changed(h);
    onDone?.();
  });
  return call;
}

// ---- real phone calls ----
const ist = () => new Date(Date.now() + 5.5 * 36e5);
export function mayCall(number, now = ist()) {
  const [from, to] = config.callHours.split('-').map(t => t.split(':').reduce((h, m) => h * 60 + +m, 0));
  const min = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (!config.testPhone && (min < from || min >= to)) return `Shops are only rung between ${config.callHours.replace('-', ' and ')} IST.`;
  if (ledger.never.includes(number)) return 'This shop asked not to be called.';
  const today = ledger.calls.filter(c => Date.now() - c.at < 864e5);
  if (today.length >= config.dailyCallCap) return "Today's call limit is used up.";
  if (!config.testPhone && today.filter(c => c.to === number).length >= 2) return 'This shop was already rung twice today.';
  return '';
}
function ring(h, shop, extra) {
  return new Promise(async done => {
    const why = mayCall(shop.phone);
    if (why) return Object.assign(shop, { state: 'skipped', skipped: why }), changed(h), done();
    const callId = id();
    const f = facts(h, shop, extra);
    const giveUp = setTimeout(() => {
      if (!waiting.delete(callId)) return;
      if (!shop.result) shop.state = 'no answer';
      changed(h);
      done();
    }, config.ringMs);
    const finish = () => (clearTimeout(giveUp), done());
    waiting.set(callId, { start: t => (clearTimeout(giveUp), run(h, shop, t, f, finish)) });
    shop.state = 'ringing';
    changed(h);
    prepare(f, h.lang);
    ledger.calls.push({ to: shop.phone, at: Date.now() });
    saveLedger();
    try {
      await dial(config.testPhone || shop.phone, callId);
    } catch (e) {
      log('dial:', e.message);
      waiting.delete(callId);
      Object.assign(shop, { state: 'skipped', skipped: 'The phone line refused this call.' });
      changed(h);
      finish();
    }
  });
}
export const pickedUp = (callId, transport) => {
  const w = waiting.get(callId);
  waiting.delete(callId);
  return w?.start(transport);
};
// One shop or many. Shops picked while others are being rung join the queue. Two lines at a time; one when they all ring the same
// test phone. Only a round of several shops ends with ringing the runner-up back.
const rounds = new WeakMap();
export async function callShops(h, shopIds) {
  if (!phoneReady()) throw new Error('The phone line is not connected on this server yet.');
  if (!['found', 'calling', 'finished'].includes(h.state)) throw new Error('This search is not ready for calls.');
  const list = h.shops.filter(s => s.phone && shopIds.includes(s.id) && !BUSY.includes(s.state)).slice(0, 30);
  if (!list.length) throw new Error('Pick at least one shop with a phone number.');
  for (const s of list) Object.assign(s, { state: 'queued', skipped: undefined });
  Object.assign(h, { state: 'calling', message: '' });
  const going = rounds.get(h);
  const round = going || { queue: [], ringing: 0, many: false };
  round.queue.push(...list);
  round.many ||= list.length > 1;
  changed(h);
  if (going) return round.next();
  rounds.set(h, round);
  const lines = config.testPhone ? 1 : 2;
  round.next = () => {
    while (round.ringing < lines && round.queue.length) {
      const s = round.queue.shift(), rival = priced(h).find(x => x.id !== s.id);
      round.ringing++;
      ring(h, s, rival ? { rival: { price: rival.result.final_price } } : {}).finally(() => (round.ringing--, round.next()));
    }
    if (!round.ringing) round.idle();
  };
  const everyone = () => new Promise(r => ((round.idle = r), round.next()));
  await everyone();
  const [first, second] = priced(h).filter(s => s.phone);
  if (round.many && second) {
    h.message = `Ringing ${second.name} back with the best price`;
    changed(h);
    round.ringing++;
    await ring(h, second, { rival: { price: first.result.final_price }, again: true, earlierQuote: second.result.final_price });
    round.ringing--;
    h.message = '';
    await everyone(); // anyone added meanwhile
  }
  rounds.delete(h);
  Object.assign(h, { state: 'finished', message: '' });
  changed(h);
}

// ---- play the shopkeeper in the browser ----
export function practise(h, transport, onDone) {
  let shop = h.shops.find(s => s.practice);
  if (!shop) h.shops.unshift((shop = { id: 'you', practice: true, name: 'You, the shopkeeper', state: 'ready', lines: [], result: null, km: 0 }));
  shop.result = null;
  const rival = priced(h).find(x => x.id !== shop.id);
  const f = facts(h, shop, rival ? { rival: { price: rival.result.final_price } } : {});
  prepare(f, h.lang);
  return run(h, shop, transport, f, onDone);
}
export const practiceHunt = (product, lang) => {
  const h = Object.assign(new EventEmitter(), { id: id(), createdAt: Date.now(), product, radiusKm: 0, lang: LANGS[lang] ? lang : 'hi-IN', shops: [], state: 'found', message: '', place: null });
  hunts.set(h.id, h);
  return h;
};
export { line };
