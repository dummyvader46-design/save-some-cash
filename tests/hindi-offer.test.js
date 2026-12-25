import test from 'node:test';
import assert from 'node:assert/strict';
import { prices } from '../server/money.js';
import { turnNote, honest } from '../server/bargain.js';

test('Hindi and English hundreds preserve the whole amount', () => {
  for (const phrase of ['thirty-nine hundred', 'उनतालीस सौ', 'untalis sau', '३९ सौ', '३९००']) {
    assert.deepEqual(prices(phrase), [3900]);
  }
  assert.deepEqual(prices('उनतालीस'), []);
  for (const phrase of ['two hundred thirty-nine', 'दो सौ उनतालीस', 'two सौ उनतालीस', '२३९']) {
    assert.deepEqual(prices(phrase), [239]);
  }
});

test('Hindi offer follows the quote and stops increasing after refusal', () => {
  const facts = { product: 'slippers', onlinePrice: 300 };
  const first = turnNote(facts, [310], [], 'hi-IN');
  assert.match(first.note, /ask for ₹280/);
  assert.ok(turnNote(facts, [239], [], 'hi-IN').offer < 239);
  assert.equal(turnNote(facts, [310], [280], 'hi-IN').offer, null);
  assert.equal(turnNote(facts, [310], [], 'hi-IN', true).offer, null);
  assert.equal(honest('एक और स्टोर ने तीन सौ में बोला है।', facts, [310]), false);
  assert.equal(honest('एक और स्टोर ने तीन सौ में बोला है।', { ...facts, rival: { price: 300 } }, [310]), true);
});
