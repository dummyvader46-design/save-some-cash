import test from 'node:test';
import assert from 'node:assert/strict';
import { prices, unclearPrice } from '../server/money.js';
import { checkResult } from '../server/bargain.js';

test('Tamil prices are read whole, joined up or not, in either script', () => {
  for (const [said, price] of [
    ['Arubadhayiram roobaikku kidaikkum sir.', 60000], ['அறுபதாயிரம் ரூபா', 60000], ['arubadhu aayiram', 60000],
    ['arubathanjaayiram', 65000], ['arubathettaayirathi ainnooru roobai', 68500], ['அறுபத்தெட்டாயிரத்து ஐநூறு', 68500],
    ['ezhubathi onbadhaayirathi thollaayirathi thonnoothi onbadhu', 79999], ['pathinanju aayiram', 15000],
    ['aayirathi ainnooru', 1500], ['munnooru roobai', 300], ['irunoothi aimbadhu', 250], ['thollaayiram', 900],
  ]) assert.deepEqual(prices(said), [price], said);
  for (const said of ['Illa sir, store keeper dhaan.', 'oru nimisham anna', 'ettu manikku vaanga', 'pata nahi']) assert.deepEqual(prices(said), [], said);
});

test('a thousand we could not catch never leaves just the hundreds', () => {
  assert.deepEqual(prices('xyz aayirathi ainnooru'), []);
  assert.equal(unclearPrice('xyz aayiram'), true);
  assert.equal(unclearPrice('arubadhayiram'), false);
});

test('the iPhone 17 practice call in Tamil keeps its ₹60,000 quote', () => {
  const lines = [
    { who: 'us', text: 'சரிங்க, அப்போ அந்த iphone 17-ஓட price என்ன?' },
    { who: 'shop', text: 'Arubadhayiram roobaikku kidaikkum sir.' },
    { who: 'us', text: 'அறுபதாயிரம் ரூபா ரொம்ப அதிகம். ஒரு கொஞ்சம் கம்மி பண்ண முடியுமா?' },
    { who: 'shop', text: 'Illa sir, best.' },
  ];
  assert.equal(checkResult({ first_price: 60000, final_price: 60000, note: '' }, lines).final_price, 60000);
  assert.equal(checkResult({ first_price: null, final_price: null, note: '' }, lines).final_price, 60000);
});
