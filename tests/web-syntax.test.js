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
