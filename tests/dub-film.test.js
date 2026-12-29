// The film dubber, against a stand-in for Sarvam's Dubbing API. Nothing here is paid for.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { dub } from '../scripts/dub-film.js';

test('dubs once, waits for the files, and never pays for the same job twice', async t => {
  const seen = [];
  let polls = 0, base = '';
  const server = http.createServer(async (req, res) => {
    let n = 0;
    for await (const c of req) n += c.length;
    seen.push(req.method + ' ' + req.url.split('?')[0]);
    const json = data => (res.writeHead(200, { 'content-type': 'application/json' }), res.end(JSON.stringify({ data })));
    if (req.url === '/jobs') return json({ job_id: 'j1', upload_url: base + '/up' });
    if (req.url === '/up') return assert.equal(n, 4), res.end();
    if (req.url.endsWith('/live-status')) return json({ status: ++polls < 3 ? 'in_progress' : 'completed', progress: polls * 30 });
    if (req.url.includes('/export-status')) return json({ exports: ['ta-IN', 'kn-IN'].flatMap(l => ['video', 'srt'].map(k => ({ target_language: l, export_type: k, status: 'completed', download_url: base + '/file' }))) });
    if (req.url === '/file') return res.end('film');
    json({});
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'dub-')), film = path.join(out, 'in.mp4');
  t.after(() => (server.close(), fs.rmSync(out, { recursive: true })));
  fs.writeFileSync(film, 'abcd');
  const go = langs => dub({ film, out, langs, key: 'k', base, every: 1, say() {} });
  assert.deepEqual((await go(['ta-IN', 'kn-IN'])).sort(), ['demo-kn.mp4', 'demo-kn.srt', 'demo-ta.mp4', 'demo-ta.srt']);
  assert.equal(fs.readFileSync(path.join(out, 'demo-ta.mp4'), 'utf8'), 'film');
  await go(['ta-IN', 'kn-IN']);
  assert.equal(seen.filter(s => s === 'POST /jobs').length, 1);
  assert.equal(seen.filter(s => s.endsWith('/start')).length, 1);
  await assert.rejects(go(['te-IN']), /Delete it/);
});
