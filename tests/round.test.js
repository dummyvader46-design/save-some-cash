import test from 'node:test';
import assert from 'node:assert/strict';
import { nextOffer, turnNote, checkResult } from '../server/bargain.js';
import { quoteContext, shopPrices } from '../server/quotes.js';
const shop = text => ({ who: 'shop', text });
const buyer = text => ({ who: 'us', text });
test('another seller at 300 gets one honest comparison and a lower bid', () => {
  const facts = { product: 'Shoes', rival: { price: 294 }, onlinePrice: 339 };
  const { note, offer } = turnNote(facts, [300], [], 'hi-IN');
  assert.equal(offer, 290);
  assert.match(note, /294/);
  assert.equal(nextOffer({ ...facts, preferences: { max: 304, below: 280 } }, [300], []), 279);
  assert.equal(nextOffer(facts, [280], [] ) < 280, true);
  const second = nextOffer(facts, [300], [290]);
  assert.ok(second === null || (second > 290 && second < 294));
});
test('buyer bids, listing amounts and denied prices are not confirmed offers', () => {
  const lines = [shop('294'), buyer('285?'), shop('No'), buyer('339 online'), shop('Okay')];
  assert.deepEqual(shopPrices(lines), [294]);
  assert.equal(checkResult({first_price:294, final_price:285},lines).final_price,294);
  assert.equal(quoteContext([shop('Adtisso.')], {}).stop,true);
  assert.equal(quoteContext([shop('this is my fixed price')], {}).stop,true);
  assert.equal(quoteContext([shop('Kis size ka?')], {}).stop,true);
});

test('a corrected number replaces the old one, and a seller meeting the bid ends bargaining', () => {
  assert.deepEqual(shopPrices([shop('300'), buyer('300?'), shop('Teen sau nahi, teen sau nabbe')]), [390]);
  assert.deepEqual(shopPrices([shop('Teen sau nahi.')]), []);
  assert.equal(nextOffer({}, [294, 285], [285]), null);
  assert.equal(nextOffer({ preferences: { max: 300 } }, [300], [280, 290, 295]), null);
});

test('keep a correction distinct from a listing or a mismatched pair', () => {
  assert.deepEqual(shopPrices([shop('Teen sau adtaalis')]), [348]);
  assert.deepEqual(shopPrices([shop('Teen sau'), shop('Teen sau nahi'), shop('Teen sau nabbe')]), [390]);
  assert.deepEqual(shopPrices([buyer('Online ₹339?'), shop('Yes')]), []);
  const result = checkResult({first_price:240, final_price:200},[shop('Size 10 ₹240, size 11 ₹310'),buyer('₹200?'),shop('No')]);
  assert.equal(result.final_price, null);
});

test('rivals come only from the same round, matching stock and a different shop', async () => {
  const { earlierPracticeQuote } = await import('../server/hunt.js');
  const quote = (id, price) => ({ id, practice: true, practiceRound: 'run1', result: { in_stock: 'yes', matches: true, final_price: price } });
  const h = { preferences: { notes: 'Two pairs' }, shops: [
    { ...quote('real', 50), practice: false },
    { ...quote('past', 100), practiceRound: 'old' },
    quote('current', 200), quote('first', 294), quote('second', 300),
    { ...quote('unknown', 150), result: { in_stock: 'unknown', matches: true, final_price: 150 } },
    { ...quote('wrong', 255), result: { in_stock: 'yes', matches: false, final_price: 255 } },
  ] };
  assert.equal(earlierPracticeQuote(h, 'current', 'run1').result.final_price, 294);
  assert.equal(earlierPracticeQuote(h, 'current', 'other'), null);
  assert.equal(earlierPracticeQuote(h, 'current', null), null);
});

test('recover a firm spoken quote if the numeric fields are missing', () => {
  const empty = { first_price: null, final_price: null };
  const single = [shop('Ek jodi ke do sau chauranve rupaye lagenge.'), buyer('₹270?'), shop('Nahi bhai, do sau chauranve hi aakhiri rate hai.'), shop('Haan ji, kul do sau chauranve rupaye hain.')];
  assert.equal(checkResult(empty, single).final_price, 294);
  assert.equal(checkResult(empty, [shop('Ek jodi ke teen sau rupaye lagenge.'), buyer('₹279?'), shop('Achha, do sau pachasi mein de doonga.')]).final_price, 285);
  for (const text of ['₹300 plus GST', 'online 339', 'delivery charge 120', 'size 10 ₹290 size 11 ₹275', '₹275?']) {
    assert.equal(checkResult(empty, [shop(text)]).final_price, null);
  }
  assert.equal(checkResult(empty, [buyer('₹270?'), shop('No')]).final_price, null);
});
test('pickup settles the delivery question and a deal below the target stops bidding', () => {
  const f = {preferences:{max:304, below:280, notes:'Delivery today, otherwise I or a friend can pick it up.'}};
  const a=quoteContext([shop('Do sau pachhattar rupaye hain.')],f);
  assert.ok(a.askHindi);
  const z=quoteContext([shop('Do sau pachhattar rupaye hain.'),shop('Aaj delivery nahi hogi, aap ya aapka dost aakar le sakte hain.')],f);
  assert.match(z.closeHindi,/दोस्त/);
  assert.doesNotMatch(z.closeHindi,/WhatsApp|लोकेशन/);
});

test('a buyer size question does not split a single negotiated offer into variants', () => {
  const lines = [buyer('UK size 8 से 12 तक चलेगा।'), shop('UK das number hai.'),
    shop('Ek jodi ke teen sau rupaye lagenge.'), buyer('279 में कर देंगे क्या?'),
    shop('Accha, do sau pachasi mein de doonga.')];
  assert.equal(checkResult({}, lines).final_price, 285);
});

test('repeated identical spoken prices stay a quote and a callback request ends the call', () => {
  const lines = [shop('Teen sau.'), shop('Teen teen teen sau rupaye hai, teen sau rupaye.')];
  assert.equal(checkResult({first_price:null, final_price:null}, lines).final_price, 300);
  assert.ok(quoteContext([shop('Main aapko call karta hoon, rakh dijiye')], {}).closeHindi);
});
