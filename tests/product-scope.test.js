import assert from 'node:assert/strict';
import test from 'node:test';
import { lookUpProduct, resolveListing, spokenName } from '../server/product.js';
import { systemPrompt } from '../server/bargain.js';
import { quoteContext } from '../server/quotes.js';
import { shopKind } from '../server/hunt.js';

test('landing pages and bare search pages never turn into product names', async () => {
  for (const link of ['https://www.amazon.in/rvs-clp-landing-page-at-store-online/dp/B000000001',
    'https://www.amazon.in/stores/page/abcdefgh', 'https://www.amazon.in/dp/B000000001',
    'https://www.flipkart.com/rvs-clp-landing-page-at-store-online/p/itm123']) {
    assert.throws(() => resolveListing(new URL(link),{title:'Rvs Clp Landing Page At Store Online',price:339}),/product/i);
  }
  const q = await lookUpProduct('https://www.amazon.in/s?k=air+fryer&ref=abc');
  assert.equal(q.name.toLowerCase(),'air fryer');
  assert.equal(q.onlinePrice,null);
  assert.equal((await lookUpProduct('https://www.flipkart.com/search?q=Philips+Air+Fryer')).title,'Philips Air Fryer');
  await assert.rejects(lookUpProduct('https://www.amazon.in/s'),/product/);
  await assert.rejects(lookUpProduct('https://www.amazon.in/stores/page/1234?ref=brand'),/product/);
  const landing = new URL('https://www.amazon.in/stores/page/abc?keywords=shoe');
  assert.throws(() => resolveListing(landing, { title: 'Shop now', price: 999 }), /product/);
});

test('unusable product pages fall back only to a descriptive item slug', async () => {
  const u = new URL('https://www.amazon.in/Philips-Air-Fryer-4L/dp/B001234567');
  const item=resolveListing(u,{title:'Robot Check',price:300});
  assert.match(item.name,/air fryer/i);
  assert.equal(item.onlinePrice,null);
  assert.equal(await shopKind(item.title),'electronics and home appliance shops');
  assert.match(spokenName('PHILIPS Digital HD1234 with touch panel 4.1 L Air Fryer'),/air fryer 4.1 L/i);
  assert.match(spokenName('Air Fryer Paper Liners'),/liners/i);
});

test('a Hindi prompt for a new item has no example brand, size or footwear pitch', () => {
  for (const item of ['Philips air fryer','LG microwave','Bajaj mixer grinder','Samsung phone']) {
    const t = systemPrompt({product:item,title:item},'hi-IN');
    assert.ok(t.includes(item));
    assert.doesNotMatch(t,/sparx|sparks|flip.flop|चप्पल|स्पार्क्स|UK [0-9]|slipper/i);
  }
  assert.ok(quoteContext([{who:'shop',text:'Haan, kaat do, kaat do.'}],{}).closeHindi);
  assert.ok(quoteContext([{who:'shop',text:'Repeat kyon kar rahe hain?'}],{}).stop);
});
