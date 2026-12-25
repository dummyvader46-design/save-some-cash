import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shopPrices, quoteContext } from '../server/quotes.js';
import { checkResult, nextOffer } from '../server/bargain.js';

const shop = text => ({ who: 'shop', text });
const facts = { preferences: { min: 250, max: 300, below: 280 }, onlinePrice: 339 };
const pair = shop('Das ka price rahega do sau chaalis aur gyarah ka price rahega teen sau das.');

test('separate size prices cannot raise the bid on the cheaper pair', () => {
  assert.deepEqual(shopPrices([pair]), [240, 310]);
  assert.equal(quoteContext([pair], facts).stop, true);
  assert.equal(nextOffer(facts, [240], []), null);
  assert.equal(quoteContext([shop('Aapko paanch minute dena padega')], facts).stop, true);
  assert.equal(quoteContext([pair, shop('Aap baar baar kyun pooch rahe hain?')], facts).stop, true);
});

test('denying a price cannot turn it into a deal', () => {
  const lines = [pair, { who: 'us', text: 'Size 10 ₹200?' }, shop('Nahi bataya maine do sau rupaye.')];
  assert.deepEqual(shopPrices(lines), [240, 310]);
  const result = checkResult({ first_price: 240, final_price: 200, note: 'null' }, lines);
  assert.equal(result.final_price, null);
  assert.equal(result.note, '');
  assert.equal(quoteContext(lines, facts).stop, true);
  assert.deepEqual(shopPrices([shop('200'), shop('200 nahi bola maine')]), []);
});
