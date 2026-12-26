import test from 'node:test';
import assert from 'node:assert/strict';
import { preferences, qualifies, priority } from '../server/preferences.js';
import { nextOffer, systemPrompt, turnNote } from '../server/bargain.js';

test('purchase limits are optional, validated and apply to successive offers', () => {
  assert.throws(() => preferences({ min: 300, max: 250 }));
  assert.throws(() => preferences({ below: 250, min: 250 }));
  assert.throws(() => preferences({ max: -1 }));
  assert.throws(() => preferences({ notes: 'a'.repeat(601) }));
  const facts = { preferences: preferences({ min: 250, max: 280, below: 275 }) };
  const offers = [];
  for (let i = 0; i < 4; i++) {
    const bid = nextOffer(facts, [500], offers);
    if (!bid) break;
    assert.ok(bid >= 250 && bid < 275);
    offers.push(bid);
  }
  assert.ok(offers.length);
  assert.equal(nextOffer(facts, [260], []), null);
  assert.equal(nextOffer(facts, [240], []), null);
  assert.match(turnNote(facts, [260], [], 'hi-IN').note, /Stop bargaining/);
});

test('only confirmed matching stock below the threshold earns an alert', () => {
  const p = preferences({ notes: 'UK 8–12', min: 150, max: 310, below: 290 });
  const deal = { final_price: 289, in_stock: 'yes', matches: true };
  assert.ok(priority(p, deal));
  assert.ok(!priority(p, { ...deal, final_price: 290 }));
  assert.ok(!priority(p, { ...deal, in_stock: 'can_arrange' }));
  assert.ok(!qualifies(p, { ...deal, matches: null }));
  assert.ok(!qualifies(p, { ...deal, final_price: 311 }));
  assert.ok(qualifies(undefined, { final_price: 290, in_stock: 'yes' }));
  assert.match(systemPrompt({ product: 'Slippers', preferences: p }, 'hi-IN'), /UK 8–12/);
});

test('the purchase target must be strictly below a specified ceiling', () => {
  for (const below of [300, 301]) assert.throws(() => preferences({max:300, below}), /lower/);
  assert.equal(preferences({max:300, below:299}).below, 299);
});
