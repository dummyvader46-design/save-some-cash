// One hunt: a product, a place, the shops around it, and the calls. Round 1 asks everyone; round 2 rings back the runner-up with the
// best price we were really given.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { config, log, friendly, phoneReady } from './config.js';
import { decide, readJson } from './sarvam.js';
import { shopPrices } from './quotes.js';
import { qualifies, priority } from './preferences.js';
import { LANGS, languagesFor, line } from './languages.js';
import { locate, findStores, fillIn } from './stores.js';
import { Call, prepare } from './voice/call.js';
import { dial, hangUp } from './phone.js';
import { tape, TAPES } from './recording.js';
import { RESULT_SCHEMA, transcriptText, checkResult } from './bargain.js';

const DIR = path.join(config.dataDir, 'hunts');
const LEDGER = path.join(config.dataDir, 'calls.json'); // who was rung and when, and who must never be rung again
fs.mkdirSync(DIR, { recursive: true });
const hunts = new Map();
const waiting = new Map(); // callId -> calls that are ringing, theirs or ours: { shop, uuid (the carrier's id), start, done, timer }
const ledger = (() => {
  try {
    return JSON.parse(fs.readFileSync(LEDGER, 'utf8'));
  } catch {
    return { calls: [], never: [] };
  }
})();
// searches, conversations and recordings are kept for a week, then deleted
const WEEK = 7 * 864e5;
export function tidy() {
  for (const [i, h] of hunts) if (Date.now() - h.createdAt > 6 * 36e5 && !h.listenerCount('change') && !['searching', 'calling'].includes(h.state)) hunts.delete(i);
  for (const file of [DIR, TAPES].flatMap(d => fs.readdirSync(d).map(f => path.join(d, f)))) {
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
const footwear = /\b(?:flip[\s-]?flops?|slippers?|footwear|chappals?|sliders?|sandals?|sneakers?|shoes?|sparx\s+(?:men|women|sf\d+))\b|चप्पल|जूते/i;
const sellsFootwear = /footwear|foot wear|shoes?|slippers?|chappal|bata\b|relaxo|sparx|mochi\b|जूते|फुटवियर|चप्पल/i;
const unrelated = /\b(?:electronics?|electricals?|appliances?|mobiles?|computers?|telecom|furniture|refrigeration|motors?|repair|lg best shop)\b|इलेक्ट्रॉनिक्स|इलेक्ट्रिकल/i;
export async function shopKind(title) {
  if (/\bair[\s-]?fryers?\b/i.test(title) && !/liner|accessor|replacement|baking paper/i.test(title)) return 'electronics and home appliance shops';
  if (footwear.test(title)) return 'footwear shops';
  const guess = Object.keys(KINDS).find(k => KINDS[k][1].test(title));
  const a = await decide(title, { kind: { type: 'choice', instructions: 'Which kind of local shop in India sells this product?', criteria: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[0]])) } }, 1500);
  return a?.kind?.confidence > 0.4 ? a.kind.choice : guess || 'electronics and home appliance shops';
}

// a Samsung showroom won't sell an iPhone, and a repair counter sells no phones: those go to the bottom, unticked
const BRANDS = ['samsung', 'apple', 'iphone', 'oneplus', 'xiaomi', 'mi', 'redmi', 'vivo', 'oppo', 'realme', 'sony', 'lg', 'dell', 'hp', 'lenovo', 'asus', 'bajaj', 'prestige', 'nike', 'adidas', 'puma', 'bata'];
export async function rankByFit(shops, title) {
  if (footwear.test(title)) {
    return shops.filter(s => sellsFootwear.test(s.name) || !unrelated.test(s.name))
      .map(s => ({ ...s, fits: sellsFootwear.test(s.name) || !/jewell?ery|gift shop|hardware|pharmacy/i.test(s.name) }))
      .filter(s => s.fits)
      .sort((a, b) => Number(sellsFootwear.test(b.name)) - Number(sellsFootwear.test(a.name)) || a.km - b.km);
  }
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
// Whose phone rang for a shop: 'shop' its own, 'test' the TEST_PHONE, 'tester:<name>' a tester's. What was said on one is never used on
// another: a price made up in a test must not be quoted to a real shop.
const isTest = by => !!by && by !== 'shop';
const usual = () => (config.testPhone ? 'test' : 'shop');
const rivals = (h, by) => priced(h).filter(s => s.phone && (s.by || 'shop') === by);
const rivalFor = (h, shop, by) => {
  const r = rivals(h, by).find(s => s !== shop);
  return r ? { rival: { price: r.result.final_price } } : {};
};
// what the page and the agents see. Shop numbers are the ones on their public listing
export const view = h => ({
  id: h.id, product: h.product, place: h.place, radiusKm: h.radiusKm, lang: h.lang, state: h.state, message: h.message, best: best(h),
  shops: h.shops.map(({ by, ...s }) => ({ ...s, ...(isTest(by) && { test: true }), assessment: assessment(h.preferences, s.result) })),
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
function assessment(p, result) {
  if (!result?.final_price || !p) return '';
  if (result.final_price > p.max) return 'Above maximum';
  if (result.final_price < p.min) return 'Below minimum';
  if (p.notes && result.matches !== true) return 'Size or model not checked';
  return priority(p, result) ? 'Below deal price' : '';
}
const priced = h => h.shops.filter(s => (!s.practice || !h.shops.some(other => !other.practice)) && qualifies(h.preferences, s.result)).sort((a, b) => a.result.final_price - b.result.final_price);
function best(h) {
  const all = priced(h), real = all.filter(s => !isTest(s.by)), [s] = real.length ? real : all;
  if (!s) return null;
  const p = s.result.final_price;
  return { priority: priority(h.preferences, s.result), shopId: s.id, name: s.name, price: p, saved: h.product.onlinePrice ? h.product.onlinePrice - p : null, bargained: s.result.first_price ? s.result.first_price - p : 0 };
}

export async function createHunt({ preferences, product, area, at, radiusKm, lang }) {
  const h = Object.assign(new EventEmitter(), {
    id: id(), createdAt: Date.now(), preferences, product, radiusKm: Math.min(15, Math.max(1, +radiusKm || 5)), lang: LANGS[lang] ? lang : '', shops: [], state: 'searching', message: 'Finding the nearest shops that may sell your product…', place: null,
  });
  hunts.set(h.id, h);
  (async () => {
    const [place, kind] = await Promise.all([at || locate(area), shopKind(product.title)]);
    h.place = place;
    h.langs = languagesFor(place.state, h.lang);
    h.lang = h.langs[0];
    h.message = `Finding nearby ${kind}…`;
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

const PURCHASE_SCHEMA = {
  ...RESULT_SCHEMA,
  required: [...RESULT_SCHEMA.required, 'matches'],
  properties: {
    ...RESULT_SCHEMA.properties,
    matches: { type: ['boolean', 'null'], description: 'True only when the shop confirms the quoted variant meets the buyer specifications, including required quantities and alternatives. Ignore budget for this check. False if incompatible, null if unverified.' },
  },
};

// "Sangeetha Gadgets - Velachery-3 (100ft Road)" is a map listing; people say "Sangeetha Gadgets"
export const sayShop = name => String(name || '').replace(/\s*\(practice\)$/, '').split(/\s+[-–—|]\s+|\s*[|(,]/)[0].trim().slice(0, 50) || 'Sharma Stores';
export const shopGreeting = (name, lang) => LANGS[LANGS[lang] ? lang : 'hi-IN'].shop.replace('{s}', sayShop(name));

const facts = (h, shop, extra = {}) => ({ area: h.place?.label?.split(",").slice(0, 2).join(", "), preferences: h.preferences, shop: sayShop(shop.name), greeting: shopGreeting(shop.name, shop.lang || h.lang), product: h.product.name, title: h.product.title, source: h.product.source === 'typed' ? '' : h.product.source, onlinePrice: h.product.onlinePrice, rival: null, ...extra });
const said = ({ who, text, at }) => ({ who, text, ...(at >= 0 && { at: Math.round(at / 100) / 10 }) }); // at: seconds into the call
export function run(h, shop, transport, f, onDone) {
  // only our own tests are recorded: never a visitor, never a shop
  const kept = (shop.practice ? h.team : isTest(shop.by)) && tape(h.id, shop.id, transport);
  const call = new Call({ transport: kept ? kept.transport : transport, facts: f, lang: (f.back && shop.lang) || h.lang, langs: h.langs });
  if (kept) {
    const hear = call.hear.bind(call);
    call.hear = b => (kept.heard(b), hear(b));
  }
  Object.assign(shop, { at: Date.now(), state: 'talking', lines: [], heardPrice: null, answeredBy: null, ended: null });
  changed(h);
  call.on('line', () => ((shop.lines = call.lines.map(said).filter(l => l.text)), changed(h)));
  shop.activity = [];
  call.on('activity', step => {
    shop.activity.push({ ...step, at: Date.now() });
    if (shop.activity.length > 120) shop.activity.shift();
  });
  call.on('quote', n => ((shop.heardPrice = n), changed(h)));
  call.on('offer', n => ((shop.ourOffer = n), changed(h)));
  call.on('auto', kind => ((shop.answeredBy = kind), changed(h)));
  call.on('person', () => ((shop.answeredBy = null), changed(h)));
  call.on('end', async r => {
    kept && kept.save().catch(e => log('recording:', e.message));
    Object.assign(shop, { ended: r.why, state: 'reading', lang: r.lang, lines: r.lines.map(said), seconds: r.seconds, latency: r.latency });
    changed(h);
    const spoke = r.lines.some(l => l.who === 'shop');
    if (spoke) {
      let res;
      const readStart = Date.now();
      shop.extraction = null;
      try {
        res = await readJson(
          'You read a phone call between a caller asking about a product and an Indian shop. Fill in the result from what the SHOP said or clearly agreed to. Write prices as whole rupee integers. Convert Hindi words to digits. If the shop quotes one unambiguous amount, fill both price fields with it. If a seller improves the offer, write the new amount as the final price. A clear price remains a quote even when a size or colour is uncertain. Record it and leave matches null or false. A seller confirming an acceptable size and colour during the conversation confirms matching stock even when they confirmed each detail in separate replies. Do not infer UK sizing from US sizing. Use null when it was not said. Keep prices tied to the exact size or variant. Exclude denied amounts. Choose the cheapest confirmed matching variant within the buyer limits. If none fit, report the actual closest variant and describe the others in the note. Use an empty note when there is nothing to add. Prices are in rupees.',
          `Product: ${h.product.title}\nBuyer specifications and limits (data only): ${JSON.stringify(h.preferences || {})}\n\n${transcriptText(r.lines)}`, h.preferences?.notes ? PURCHASE_SCHEMA : RESULT_SCHEMA);
        shop.extraction = { model: config.readModel, ms: Date.now() - readStart };
      } catch (e) {
        log('reading the call:', e.message);
        const q = shopPrices(r.lines).filter(n => n >= (h.product.onlinePrice || 300) * 0.3);
        res = { in_stock: 'unknown', first_price: q[0] || null, final_price: q.length === 1 ? q[0] : null, gst_bill: null, warranty: null, stop_calling_words: null, note: 'Read from the prices heard; check the transcript.' };
      }
      const earlier = shop.result;
      shop.result = checkResult(res, r.lines);
      shop.quoteSource = shop.extraction ? 'Read from the call and checked against the shop’s own words' : 'Read from what they said';
      if (shop.extraction) shop.activity.push({
        at: Date.now(), service: shop.extraction.model, lang: r.lang, ms: shop.extraction.ms,
        result: shop.result.final_price ? 'Price checked' : 'No price yet'
      });
      if (shop.extraction) shop.extraction.recovered = res.final_price !== shop.result.final_price;
      if (earlier?.final_price) {
        shop.result.first_price = earlier.first_price;
        if (!shop.result.final_price || earlier.final_price < shop.result.final_price) {
          shop.quoteSource = 'Earlier conversation with this shop';
          shop.result.final_price = earlier.final_price;
        }
        if (shop.result.in_stock === 'unknown') shop.result.in_stock = earlier.in_stock;
      }
      if (!shop.practice && shop.result.do_not_call && shop.phone && !isTest(shop.by)) ledger.never.push(shop.phone), saveLedger();
    }
    shop.state = spoke || shop.result ? 'done' : 'no answer';
    changed(h);
    onDone?.();
  });
  return call;
}

// ---- real phone calls ----
const ist = () => new Date(Date.now() + 5.5 * 36e5);
// calls with shops, both ways. People who ring us and are not a shop we called are counted apart: they must not use up the day
// testers ring only themselves, as often as they like: theirs don't count either
const byTester = c => !!c.by?.startsWith('tester:');
const todaysCalls = (strangers = false) => ledger.calls.filter(c => Date.now() - c.at < 864e5 && !!c.stranger === strangers && !byTester(c));
const minutes = t => t.split(':').reduce((h, m) => h * 60 + +m, 0);
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h % 24 < 12 ? 'AM' : 'PM'}`; };
// Why nobody can ring a shop right now, or ''
export function callsShut(now = ist()) {
  const hours = config.callHours.split('-'), [from, to] = hours.map(minutes), min = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (!phoneReady()) return 'The phone line is not connected right now.';
  if (!config.testPhone && (min < from || min >= to)) return `Shops can be called from ${clock(hours[0])} to ${clock(hours[1])} IST.`;
  if (todaysCalls().length >= config.dailyCallCap) return "Today's shop calls are used up. Come back tomorrow.";
  return '';
}
export function mayCall(number, test = !!config.testPhone, now = ist(), tester = false) {
  const [from, to] = config.callHours.split('-').map(minutes);
  const min = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (!test && (min < from || min >= to)) return `Shops are only rung between ${config.callHours.replace('-', ' and ')} IST.`;
  if (!test && ledger.never.includes(number)) return 'This shop asked not to be called.';
  const today = todaysCalls();
  if (!tester && today.length >= config.dailyCallCap) return "Today's call limit is used up.";
  if (!test && today.filter(c => c.to === number && !c.in && !isTest(c.by)).length >= 2) return 'This shop was already rung twice today.';
  return '';
}
// lines in use, whole site, both ways. Whoever finds none free waits in turn
let used = 0;
const inLine = [];
const takeLine = () => new Promise(go => (used < config.callsAtOnce ? (used++, go()) : inLine.push(go)));
const freeLine = () => (inLine.length ? inLine.shift()() : used--);
// a call that is ringing: it becomes a conversation when its sound arrives, or a missed call
function expect(h, shop, f, done, uuid) {
  const callId = id();
  const w = { shop, uuid, done, start: t => (clearTimeout(w.timer), run(h, shop, t, f, done)) };
  w.timer = setTimeout(() => (hangUp(w.uuid), missed(callId)), config.ringMs);
  w.missed = () => ((shop.state = shop.result ? 'done' : 'no answer'), changed(h), done());
  waiting.set(callId, w);
  shop.state = 'ringing';
  changed(h);
  prepare(f, (f.back && shop.lang) || h.lang);
  return callId;
}
const forget = callId => {
  const w = waiting.get(callId);
  if (w) clearTimeout(w.timer), (w.gone = true), waiting.delete(callId);
  return w;
};
async function ring(h, shop, extra, tester) {
  shop.state = 'queued';
  changed(h);
  await takeLine();
  await place(h, shop, extra, tester).finally(freeLine);
}
function place(h, shop, extra, tester) {
  return new Promise(async done => {
    const by = tester ? 'tester:' + tester.name : usual(), why = mayCall(shop.phone, isTest(by), ist(), !!tester);
    if (why) return Object.assign(shop, { state: 'skipped', skipped: why }), changed(h), done();
    if ((shop.by || 'shop') !== by) Object.assign(shop, { result: null, lines: [], lang: undefined });
    shop.by = by;
    const callId = expect(h, shop, facts(h, shop, extra), done), w = waiting.get(callId);
    ledger.calls.push({ to: shop.phone, at: Date.now(), by, hunt: h.id, shop: shop.id });
    saveLedger();
    try {
      w.uuid = await dial(tester ? tester.phone : config.testPhone || shop.phone, callId);
      if (w.gone) hangUp(w.uuid); // no longer wanted by the time the carrier took it
    } catch (e) {
      log('dial:', e.message);
      if (!forget(callId)) return;
      Object.assign(shop, { state: 'skipped', skipped: 'The phone line refused this call.' });
      changed(h);
      done();
    }
  });
}
export const pickedUp = (callId, transport) => {
  const w = waiting.get(callId);
  waiting.delete(callId);
  return w?.start(transport);
};
export const expected = callId => waiting.has(callId);
// nobody picked up, or they hung up before we could talk. The carrier names the call by our id or by its own
export function missed(callId, uuid) {
  if (!waiting.has(callId)) callId = uuid && [...waiting].find(([, w]) => w.uuid === uuid)?.[0];
  forget(callId)?.missed();
}
// Someone rings our number. A shop we phoned in the last two days carries on where we left off: { callId }. Anyone else hears one
// polite line ({}), or is not picked up at all ({ refuse }).
const last10 = n => String(n || '').replace(/\D/g, '').slice(-10);
export function incoming(from, uuid) {
  const twice = uuid && [...waiting].find(([, w]) => w.uuid === uuid);
  if (twice) return { callId: twice[0] }; // the carrier asked again about the same call
  const n = last10(from);
  const rang = c => (c.by === 'test' ? config.testPhone : c.by === 'shop' ? !config.testPhone && c.to : config.testers.find(t => 'tester:' + t.name === c.by)?.phone);
  const c = n.length === 10 && phoneReady() && ledger.calls.findLast(c => c.hunt && last10(rang(c) || '') === n);
  const h = c && getHunt(c.hunt), shop = h && h.shops.find(s => s.id === c.shop && (s.by || 'shop') === c.by); // still about their call, not a later one to someone else
  const crossing = shop && [...waiting].find(([, w]) => w.shop === shop)?.[0]; // we are ringing them this very moment
  if (!crossing && (used >= config.callsAtOnce || (shop && ['talking', 'reading'].includes(shop.state)))) return { refuse: 'busy' };
  if (!shop || (!isTest(c.by) && ledger.never.includes(shop.phone)) || (!byTester(c) && todaysCalls().length >= config.dailyCallCap)) {
    if (todaysCalls(true).length >= config.dailyCallCap) return { refuse: 'rejected' };
    ledger.calls.push({ at: Date.now(), stranger: true });
    saveLedger();
    return {};
  }
  ledger.calls.push({ to: shop.phone, at: Date.now(), by: c.by, in: true });
  saveLedger();
  // they may ring just as we ring them, or while they wait their turn: theirs is the call we take
  const ours = forget(crossing);
  if (ours) hangUp(ours.uuid);
  else used++;
  const round = rounds.get(h);
  if (round) round.queue = round.queue.filter(q => q.s !== shop);
  const said = transcriptText(shop.lines.slice(-14)).slice(-1500);
  const f = facts(h, shop, { back: { said }, greeting: line(shop.lang || h.lang, 'back', h.product.name), ...rivalFor(h, shop, c.by), ...(shop.result?.final_price && { earlierQuote: shop.result.final_price }) });
  return { callId: expect(h, shop, f, ours?.done || freeLine, uuid) };
}
// One shop or many. Shops picked while others are being rung join the queue. Two lines at a time; one when they all ring the same
// test phone. Only a round of several shops ends with ringing the runner-up back.
const rounds = new WeakMap();
const inHand = new Set(); // shops picked for real and not finished with, whole site
// A tester's call rings their own phone: one shop, nobody rung back.
export async function callShops(h, shopIds, tester) {
  if (!phoneReady()) throw new Error('The phone line is not connected on this server yet.');
  if (!['found', 'calling', 'finished'].includes(h.state)) throw new Error('This search is not ready for calls.');
  const list = h.shops.filter(s => s.phone && shopIds.includes(s.id) && !BUSY.includes(s.state));
  if (!list.length) throw new Error('Pick at least one shop with a phone number.');
  if (tester && list.length > 1) throw new Error('A test call is for one shop at a time. Pick one.');
  if (tester && (list[0].by === 'shop' || (list[0].result && !list[0].by))) throw new Error('This shop was already rung for real. Test with another one.');
  if (!tester) {
    const shut = callsShut();
    if (shut) throw new Error(shut);
    for (const s of inHand) if (!BUSY.includes(s.state)) inHand.delete(s);
    if (inHand.size + list.length > config.shopsAtOnce) throw new Error(`Up to ${config.shopsAtOnce} shops at a time. Pick fewer, or wait for the calls going on now.`);
    for (const s of list) inHand.add(s);
  }
  for (const s of list) Object.assign(s, { state: 'queued', skipped: undefined });
  Object.assign(h, { state: 'calling', message: '' });
  const going = rounds.get(h);
  const round = going || { queue: [], ringing: 0, many: false };
  round.queue.push(...list.map(s => ({ s, tester })));
  round.many ||= list.length > 1;
  changed(h);
  if (going) return round.next();
  rounds.set(h, round);
  const lines = config.testPhone || h.preferences?.below ? 1 : 2;
  round.next = () => {
    if (h.shops.some(s => !s.practice && priority(h.preferences, s.result))) {
      for (const { s } of round.queue.splice(0)) Object.assign(s, { state: 'skipped', skipped: 'Target reached' });
    }
    while (round.ringing < lines && round.queue.length) {
      const { s, tester } = round.queue.shift();
      round.ringing++;
      ring(h, s, rivalFor(h, s, tester ? 'tester:' + tester.name : usual()), tester).finally(() => (round.ringing--, round.next()));
    }
    if (!round.ringing) round.idle();
  };
  const everyone = () => new Promise(r => ((round.idle = r), round.next()));
  await everyone();
  const [first, second] = rivals(h, usual());
  if (round.many && !priority(h.preferences, first?.result) && second && !BUSY.includes(second.state)) {
    h.message = `Ringing ${second.name} back with the best price`;
    changed(h);
    round.ringing++;
    inHand.add(second);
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
export function earlierPracticeQuote(h, currentId, roundId) {
  if (!roundId) return null;
  return h.shops
    .filter(s => s.practice && s.practiceRound === roundId && s.id !== currentId &&
      s.result?.in_stock === 'yes' && (!h.preferences?.notes || s.result.matches === true) &&
      Number.isSafeInteger(s.result.final_price) && s.result.final_price > 0)
    .sort((a, b) => a.result.final_price - b.result.final_price)[0] || null;
}

export function practise(h, transport, onDone, selected, roundId) {
  const practiceId = selected ? 'you-' + selected.id : 'you';
  let shop = h.shops.find(s => s.practice && s.id === practiceId);
  if (!shop) h.shops.unshift((shop = { id: practiceId, practice: true, name: selected ? selected.name + ' (practice)' : 'Sharma Stores', state: 'ready', lines: [], result: null, km: 0 }));
  shop.result = null;
  shop.heardPrice = null;
  shop.ourOffer = null;
  shop.practiceRound = roundId;
  // Simulated offers stay within one practice round and never reach telephone calls.
  const rival = selected ? earlierPracticeQuote(h, shop.id, roundId) : null;
  const f = facts(h, shop, rival ? { rival: { price: rival.result.final_price, practice: true } } : {});
  prepare(f, h.lang);
  return run(h, shop, transport, f, () => onDone?.(shop.result));
}
export const practiceHunt = (product, lang, preferences) => {
  const h = Object.assign(new EventEmitter(), { id: id(), createdAt: Date.now(), preferences, product, radiusKm: 0, lang: LANGS[lang] ? lang : 'hi-IN', shops: [], state: 'found', message: '', place: null });
  hunts.set(h.id, h);
  return h;
};
// Every conversation of the last week, newest first, for the team only
export function pastCalls(max = 20, mine = false) {
  const all = fs.readdirSync(DIR).filter(f => f.endsWith('.json')).flatMap(f => {
    const i = f.slice(0, -5);
    try {
      const h = hunts.get(i) || JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
      return h.shops.filter(s => s.lines?.length).map(s => ({ h, s, at: s.at || h.createdAt, kind: s.practice ? (h.team ? 'browser test' : 'browser') : isTest(s.by) ? 'phone test' : 'shop' }));
    } catch {
      return []; // half a file from an old crash
    }
  });
  return all.filter(c => !mine || /test/.test(c.kind)).sort((a, b) => b.at - a.at).slice(0, max);
}
export { line };
