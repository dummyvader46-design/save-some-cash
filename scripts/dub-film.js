// Dubs the demo film into other Indian languages with Sarvam's Dubbing API, the one behind Content Studio.
//   node --env-file=.env scripts/dub-film.js film.mp4 out-folder ta-IN kn-IN
// It costs about ₹40 for each minute of film in each language. The job is written down as soon as it is made,
// so running the same command again picks that job up and never pays twice. Delete dub-job.json to start afresh.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function dub({ film, out, langs, key, base = 'https://api.sarvam.ai/dubbing', from = 'hi-IN', every = 10000, tries = 180, say = console.log }) {
  if (!key) throw new Error('Set SARVAM_API_KEY first.');
  if (!langs?.length) throw new Error('Say which languages, such as ta-IN kn-IN.');
  const api = async (p, body) => {
    const r = await fetch(base + p, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(60000), headers: { 'api-subscription-key': key, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) });
    if (!r.ok) throw new Error(`Dubbing ${p.split('/').at(-1)} ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return (await r.json()).data;
  };
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, 'dub-job.json');
  let job = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (job && job.langs.join() !== langs.join()) throw new Error(`${file} holds a job for ${job.langs.join(' ')}. Delete it to pay for a new one.`);
  const save = () => fs.writeFileSync(file, JSON.stringify(job));
  if (!job) {
    // num_speakers -1: it works out who is talking, and keeps each person's own voice in every language
    const made = await api('/jobs', { src_lang: from, target_langs: langs, export_options: ['video', 'srt'], voice_cloning: true, num_speakers: -1, disable_watermark: true, register: 'modern-colloquial', job_name: path.basename(film) });
    const up = await fetch(made.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'x-ms-blob-type': 'BlockBlob' }, body: fs.readFileSync(film) });
    if (!up.ok) throw new Error('Dubbing upload ' + up.status);
    job = { id: made.job_id, langs, started: false };
    save();
  }
  if (!job.started) {
    await api(`/jobs/${job.id}/start`, {});
    job.started = true;
    save();
  }
  const wait = () => new Promise(r => setTimeout(r, every));
  for (let i = 0, last = ''; ; i++) {
    const s = await api(`/jobs/${job.id}/live-status`), now = `${s.current_step_label || s.status} ${s.progress ?? ''}`;
    if (now !== last) say((last = now));
    if (['completed', 'partial_failure'].includes(s.status)) break;
    if (['failed', 'deleted'].includes(s.status)) throw new Error('Dubbing failed: ' + (s.error_message || s.status));
    if (i >= tries) throw new Error('Still working. Run the same command later to pick it up.');
    await wait();
  }
  // a finished job may still be writing its files
  const got = new Set(), asked = new Set();
  for (let i = 0; i < tries; i++) {
    const { exports = [] } = await api(`/jobs/${job.id}/export-status?limit=100`);
    for (const e of exports) {
      const name = `demo-${e.target_language.slice(0, 2)}.${e.export_type === 'video' ? 'mp4' : e.export_type}`;
      // a line was corrected in Content Studio after this file was made: ask for the file again, once. Exports are free
      if (e.is_stale && !asked.has(name)) {
        asked.add(name);
        await api(`/jobs/${job.id}/export?target_lang=${e.target_language}`, { export_type: e.export_type });
      }
      if (e.is_stale || e.status !== 'completed' || !e.download_url || got.has(name)) continue;
      const r = await fetch(e.download_url);
      if (!r.ok) throw new Error(`Dubbing download ${r.status}`);
      fs.writeFileSync(path.join(out, name), Buffer.from(await r.arrayBuffer()));
      got.add(name);
      say('saved ' + name);
    }
    if (exports.length && exports.every(e => ['completed', 'failed'].includes(e.status)) && exports.length >= langs.length * 2 && got.size >= new Set(exports.filter(e => e.status === 'completed').map(e => e.target_language + e.export_type)).size) break;
    await wait();
  }
  return [...got];
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [film, out, ...langs] = process.argv.slice(2);
  dub({ film, out, langs, key: process.env.SARVAM_API_KEY }).then(f => console.log(f.length + ' files'), e => (console.error(e.message), process.exit(1)));
}
