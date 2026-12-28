import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

test('the browser can parse every JavaScript module before deployment', () => {
  for (const name of readdirSync('web').filter(f => f.endsWith('.js'))) {
    const check = spawnSync(process.execPath, ['--check', 'web/' + name], { encoding: 'utf8' });
    assert.equal(check.status, 0, check.stderr);
  }
});
test('the team code box shows before the first call: a call started without the code is never recorded', async () => {
  const fs = await import('node:fs');
  const js = fs.readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
  assert.match(js, /if \(TEAM\) \$\('codebox'\)\.hidden = false/);
});
test('the comparison puts the cheapest matching shop first and never invents a price', async () => {
  const { compare } = await import('../web/compare.js');
  const r = (first_price, final_price, in_stock = 'yes') => ({ first_price, final_price, in_stock, gst_bill: true, warranty: null, note: '' });
  const t = compare([
    { id: 'a', name: 'A', result: r(68000, 66000), matched: true },
    { id: 'b', name: 'B', result: null, why: 'No answer' },
    { id: 'c', name: 'C', result: r(60000, 60000, 'no'), matched: false },
    { id: 'd', name: 'D', result: r(65000, 65000), matched: true },
  ], 69900, 'd');
  assert.deepEqual(t.rows.map(x => x.name), ['D', 'A', 'C', 'B']);
  assert.deepEqual(t.rows.map(x => x.last), [65000, 66000, 60000, null]);
  assert.deepEqual([t.rows[1].off, t.rows[1].saved, t.rows[0].first], [2000, 3900, null]);
  assert.deepEqual([t.rows[3].why, t.rows[0].terms.join()], ['No answer', 'GST bill,Warranty not confirmed']);
  assert.ok(t.at(60000) < t.at(66000) && t.at(66000) < t.at(69900));
  assert.equal(compare([{ id: 'x', name: 'X', result: r(null, null) }], null, null).lo, null);
});
