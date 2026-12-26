import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
process.env.DATA_DIR = fs.mkdtempSync(os.tmpdir() + '/ssc-');
process.env.SARVAM_API_KEY = '';
const { prices } = await import('../server/money.js');
const { allowedLink, fromSlug, spokenName, readPage } = await import('../server/product.js');
const { phone, km, readCard, shortlist } = await import('../server/stores.js');
const { nextOffer, honest, checkResult } = await import('../server/bargain.js');
const { takesFloor, isListening, judge, pauseFor } = await import('../server/voice/turns.js');
const { LANGS } = await import('../server/languages.js');

test('prices as people say them', () => {
  for (const [s, want] of [
    ['sir 21.5k last', [21500]], ['twenty one thousand five hundred', [21500]], ['इक्कीस हज़ार आठ सौ', [21800]], ['₹1,05,000', [105000]],
    ['iPhone 16 128 GB ka 69,900 hai', [69900]], ['23,500 bolna, 22,000 final', [23500, 22000]], ['unhattar hazaar nau sau', [69900]], ['sattar hazaar', [70000]], ['Adhath hazaar paanch sau lagega', [68500]], ['5 baje aana, 2 saal warranty', []],
  ]) assert.deepEqual(prices(s), want, s);
});
test('only Amazon and Flipkart links are ever opened', () => {
  for (const u of ['https://www.amazon.in/x/dp/B0', 'https://amzn.in/d/a', 'https://dl.flipkart.com/s/x']) assert.ok(allowedLink(u), u);
  for (const u of ['http://www.amazon.in/x', 'https://amazon.in.evil.com/', 'https://evilflipkart.com', 'https://169.254.169.254/', 'https://amazon.in:8443/', 'file:///etc/passwd']) assert.equal(allowedLink(u), null, u);
});
test('product names', () => {
  assert.equal(spokenName('Apple iPhone 16 (Black, 128 GB)'), 'Apple iPhone 16 128 GB');
  assert.equal(fromSlug(new URL('https://www.flipkart.com/apple-iphone-16-black/p/itm1')), 'apple iphone 16 black');
  const page = readPage('<script type="application/ld+json">[{"name":"TV","image":"https://a/b.jpg","offers":{"price":31990}}]</script>', 'flipkart.com');
  assert.deepEqual(page, { title: 'TV', price: 31990, image: 'https://a/b.jpg' });
});
test('phone numbers', () => {
  assert.equal(phone('090000 00001'), '+919000000001');
  assert.equal(phone('+91 80 4567 8901'), '+918045678901');
  assert.equal(phone('1800 123 4567'), '');
  assert.equal(phone('12345'), '');
});
test('shops: inside the radius, once per number, those with a phone first', () => {
  const at = { lat: 12.9357, lng: 77.6241 };
  assert.ok(Math.abs(km(at, { lat: 12.9716, lng: 77.5946 }) - 5.1) < 0.2);
  const card = readCard({ href: 'https://www.google.com/maps/place/A/data=!8m2!3d12.9359!4d77.6151', text: 'A Mobiles\n4.9\nCell phone store · 80ft Road\nOpen · 090000 00001' });
  assert.deepEqual([card.name, card.rating, card.phone], ['A Mobiles', 4.9, '+919000000001']);
  const got = shortlist([{ ...card, phone: '' }, card, { ...card }, { ...card, lat: 13.5, phone: '+919999999999' }, { ...card, closed: true, phone: '+918888888888' }], at, 5);
  assert.deepEqual(got.map(s => s.phone), ['+919000000001', '']);
});
test('another brand\'s showroom and repair counters sink to the bottom', async () => {
  const { rankByFit } = await import('../server/hunt.js');
  const got = await rankByFit(['Samsung Experience Store', 'King Mobiles', 'Fast Phone Repair', 'Apple Store'].map(name => ({ name, phone: 'x' })), 'Apple iPhone 16');
  assert.deepEqual(got.map(s => [s.name, s.fits]), [['King Mobiles', true], ['Apple Store', true], ['Samsung Experience Store', false], ['Fast Phone Repair', false]]);
});
test('offers go up, stay under their price, and stop', () => {
  const f = { product: 'TV', onlinePrice: 22499 };
  const offers = [];
  for (let n; (n = nextOffer(f, [23000], offers)); ) offers.push(n);
  assert.equal(offers.length, 3);
  assert.ok(offers.every((n, i) => n < 23000 && (!i || n > offers[i - 1])), String(offers));
  assert.equal(nextOffer(f, [], []), null);
  assert.equal(nextOffer(f, [20000], []) , 18600);
});
test('a made-up rival price is never spoken', () => {
  const f = { product: 'iPhone 16 128 GB', onlinePrice: 69900, rival: { price: 68500 } };
  assert.ok(honest('ऑनलाइन 69,900 मिल रहा है।', f, []));
  assert.ok(honest('Another shop is giving 68,500.', f, []));
  assert.ok(!honest('Another shop is giving 65,000.', f, []));
  assert.ok(!honest('Amazon pe 64,999 hai.', { ...f, onlinePrice: null }, []));
  assert.ok(honest('67,000 में हो जाएगा?', f, []));
});
test('a price nobody said is not reported', () => {
  const lines = [{ who: 'shop', text: '23,000 last price' }, { who: 'us', text: '22,000?' }, { who: 'shop', text: 'okay done' }];
  assert.equal(checkResult({ first_price: 23000, final_price: 22000 }, lines).final_price, 22000);
  assert.equal(checkResult({ first_price: 23000, final_price: 19999 }, lines).final_price, 23000);
});
test('what counts as interrupting', () => {
  for (const t of ['haan', 'हाँ जी', 'hmm hmm', 'okay okay', 'ji', 'அஆ'.slice(0, 0) || 'சரி']) assert.ok(isListening(t) && !takesFloor(t, 900), t);
  for (const t of ['nahi', 'hello', 'सुनिए', 'ek minute bhai sahab']) assert.ok(takesFloor(t, 100), t);
  assert.ok(!takesFloor('stock mein', 200));
});
test('how long to wait after they pause', async () => {
  const cut = await judge('Price?', 'price toh sir matlab', async () => ({ done: { noul: 0.9 }, hold: { noul: 0 } }));
  assert.ok(pauseFor(cut.done) >= 1000);
  const plain = await judge('Price?', '23,000 rupees.', async () => null); // Prism down: a plain rule answers
  assert.equal(pauseFor(plain.done), 150);
  assert.ok((await judge('', 'ek minute check karta hoon', async () => null)).hold);
});
test('every language has every fixed line', async () => {
  const { languagesFor, line } = await import('../server/languages.js');
  assert.equal(languagesFor('Odisha')[0], 'od-IN');
  assert.match(line('od-IN', 'hello', 'ମଗ୍'), /ମଗ୍/);
  for (const [k, l] of Object.entries(LANGS)) for (const f of ['hello', 'back', 'nudge', 'hold', 'bye', 'think']) assert.ok(l[f], `${k} ${f}`);
  assert.equal(Object.keys(LANGS).length, 11);
});

test('area suggestions: India only, no repeats, suburbs before villages', async () => {
  const { pickPlaces, toPlace, inIndia } = await import('../server/places.js');
  const f = (name, osm_value, state, x = {}) => ({ geometry: { coordinates: [77.6, 12.9] }, properties: { name, osm_key: 'place', osm_value, state, countrycode: 'IN', ...x } });
  const got = pickPlaces([f('Indiranagar', 'village', 'Maharashtra'), f('Indiranagar', 'suburb', 'Karnataka', { city: 'Bengaluru' }), f('Indiranagar', 'suburb', 'Karnataka', { city: 'Bengaluru' }), f('Indira', 'town', 'X', { countrycode: 'LK' })], 'indira');
  assert.deepEqual(got.map(p => p.label), ['Indiranagar, Bengaluru, Karnataka', 'Indiranagar, Maharashtra']);
  assert.equal(toPlace(f('8th Main Road', 'tertiary', 'Karnataka', { locality: 'Koramangala 4th Block', county: 'Bangalore South' }), true).label, 'Koramangala 4th Block, Bangalore South, Karnataka');
  assert.ok(inIndia({ lat: 12.9, lng: 77.6 }) && !inIndia({ lat: 51, lng: 0 }) && !inIndia({ lat: '12', lng: 77 }) && !inIndia(null));
});
test('a place gives the local language, Hindi and English; odd names find nothing', async () => {
  const { localLanguage, languagesFor } = await import('../server/languages.js');
  assert.equal(LANGS.constructor, undefined);
  assert.equal(localLanguage('constructor'), 'hi-IN');
  assert.deepEqual(languagesFor('Karnataka'), ['kn-IN', 'hi-IN', 'en-IN']);
  assert.deepEqual(languagesFor('Delhi'), ['hi-IN', 'en-IN']);
  assert.deepEqual(languagesFor('Karnataka', 'ta-IN'), ['ta-IN', 'kn-IN', 'hi-IN', 'en-IN']);
});

test('phone audio survives the trip through A-law, louder', async () => {
  const { toPcm, mulawToAlaw, alawToMulaw } = await import('../server/voice/audio.js');
  const v = b => toPcm(Buffer.from([b])).readInt16LE(0);
  for (const b of [0x60, 0xe0, 0x50, 0xd0]) {
    const back = v(alawToMulaw(mulawToAlaw(Buffer.from([b])))[0]);
    assert.ok(Math.abs(back / v(b) - 5) < 0.5, `${v(b)} -> ${back}`);
  }
});

test('tells a shopkeeper from a menu, a queue, voicemail, a screener and a bot', async () => {
  const { lineKind, menuKey } = await import('../server/voice/who.js');
  const say = {
    gone: ['The number you have dialled is currently switched off', 'Aap jis number se sampark karna chahte hain wo abhi vyast hai'],
    voicemail: ['Please leave a message after the beep'],
    menu: ['For sales press one, for service press two', 'Hindi ke liye ek dabaye', 'Press 1 for sales'],
    queue: ['Your call is important to us, please stay on the line', 'All our executives are busy at the moment'],
    screener: ['Please say your name and why you are calling'],
    bot: ['Hello, I am the virtual assistant of Sharma Electronics'],
    '': ['Haan boliye', 'Abhi busy hoon, baad mein call karo', 'Ek minute hold karo, please wait', 'Thank you for calling Croma, how can I help you?', 'Are you an AI assistant?', 'Kya aap AI assistant bol rahe ho', 'Dukan band hai aaj', 'Number likh lo mera', 'Do din mein aa jayega'],
  };
  for (const [kind, lines] of Object.entries(say)) for (const t of lines) assert.equal(lineKind(t), kind, t);
  assert.equal(menuKey('For service press 1, for sales press 2.'), '2');
  assert.equal(menuKey('Press one for repairs, press two for new mobiles, press nine to speak to an operator'), '2');
  assert.equal(menuKey('English ke liye ek dabaye, Hindi ke liye do dabaye'), '2');
  assert.equal(menuKey('For billing press 1, to speak to an executive press 9'), '9');
  assert.equal(menuKey('For complaints press 4'), '');
});
test('a shop is blocked for good only on its own words about calling', async () => {
  const { checkResult } = await import('../server/bargain.js');
  const { unclearPrice } = await import('../server/money.js');
  const r = w => checkResult({ stop_calling_words: w }, [{ who: 'shop', text: 'Theek hai, aa jaiye. Dobara phone mat karna!' }]).do_not_call;
  assert.deepEqual([r(null), r('Theek hai, aa jaiye'), r('never call again'), r('dobara phone mat karna')], [false, false, false, true]);
  assert.ok(unclearPrice('Zabrath hazaar lagega') && !unclearPrice('sarsath hazaar lagega') && !unclearPrice('67 hazaar'));
});
test('tests never see the real settings: with a .env here, they could ring real people', async () => {
  const { config } = await import('../server/config.js');
  assert.deepEqual([config.vobiz.id, config.vobiz.token, config.voicelink.token, config.testPhone, config.testers.length], ['', '', '', '', 0]);
});
test('a recording: each side in its own ear, in time, and nothing we were cut off before saying', async context => {
  const { tape, TAPES } = await import('../server/recording.js');
  let elapsed = 0;
  context.mock.method(Date, 'now', () => 1700000000000 + elapsed);
  const played = [], t = tape('abcdefghijkl', 'you', { play: b => played.push(b.length), clear: () => played.push('clear'), hangup() {} });
  t.transport.play(Buffer.alloc(8000, 0x10)); // a second of ours, sent at once
  t.transport.play(Buffer.alloc(8000, 0x10));
  elapsed = 200;
  t.heard(Buffer.alloc(800, 0x20)); // 100 ms of theirs, just now
  t.transport.clear(); // they spoke over us
  await t.save();
  const w = fs.readFileSync(`${TAPES}/abcdefghijkl_you.wav`), ms = (w.length - 44) / 32;
  const span = ear => { let a = -1, z = 0; for (let i = 0; i < ms * 8; i++) if (w.readInt16LE(44 + i * 4 + ear * 2)) (a < 0 && (a = i / 8), (z = i / 8)); return [a, z]; };
  const [them, us] = [span(0), span(1)];
  assert.ok(ms >= 200 && ms < 700, `${ms} ms long`);
  assert.ok(them[0] >= 90 && them[0] < 500, `they start at ${them[0]} ms`);
  assert.ok(us[0] === 0 && us[1] >= 190 && us[1] < 600, `we stop at ${us[1]} ms`);
  assert.deepEqual(played, [8000, 8000, 'clear']); // the call itself hears no difference
  assert.equal(fs.statSync(`${TAPES}/abcdefghijkl_you.wav`).mode & 0o077, 0);
});

test('flip-flops use nearby footwear shops even without a classifier', async () => {
  const { shopKind, rankByFit } = await import('../server/hunt.js');
  const title = 'SPARX Men SFG-14 Flip Flops (SF0014G)';
  for (const term of [title, 'flip-flop', 'flipflops', 'slippers', 'chappal']) {
    assert.equal(await shopKind(term), 'footwear shops');
  }
  const stores = ['LG Best Shop','RV Electronics','City Shoes','Park Footwear'].map((name,i)=>({name,km:5-i}));
  assert.deepEqual((await rankByFit(stores, title)).map(s=>s.name), ['Park Footwear','City Shoes']);
});
test('installation comes up only for things a shop fits', async () => {
  const { needsFitting, offTopic, systemPrompt } = await import('../server/bargain.js');
  for (const product of ['Voltas 1.5 ton split AC', 'LG 7 kg washing machine', 'Samsung 43 inch TV', 'Kent RO water purifier']) assert.ok(needsFitting({ product }), product);
  for (const product of ['SPARX Men SFG-14 Flip Flops', 'iPhone 16', 'Philips air fryer 4 litre', 'Nike running shoes']) assert.ok(!needsFitting({ product }), product);
  const slippers = { product: 'Flip flops' }, asks = 'installation charge अलग से लगेगा क्या?';
  assert.ok(needsFitting({ ...slippers, preferences: { notes: 'fitting included' } }));
  assert.ok(offTopic(asks, slippers, []));
  assert.ok(!offTopic(asks, slippers, [{ who: 'shop', text: 'Installation ka alag lagega.' }])); // the shop raised it
  assert.ok(!offTopic(asks, { product: 'Voltas split AC' }, []));
  assert.match(systemPrompt(slippers, 'hi-IN'), /Never ask about installation/);
  assert.match(systemPrompt({ product: 'Voltas split AC' }, 'hi-IN'), /installation charges separately/);
});
