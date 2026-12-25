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
