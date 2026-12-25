// Where calls to our Vobiz number go. Run it where the live .env is:
//   node scripts/vobiz.js           shows the number, and changes nothing
//   node scripts/vobiz.js attach    sends its calls to this app, and notes down where they went before
//   node scripts/vobiz.js restore   puts that back
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../server/config.js';
import { vobiz, vobizUrl } from '../server/phone.js';

const NAME = 'save-some-cash', BEFORE = path.join(config.dataDir, 'vobiz-before.json');
const { id, token, from } = config.vobiz;
const stop = m => (console.error(m), process.exit(1));
if (!id || !token || !from) stop('Fill in VOBIZ_AUTH_ID, VOBIZ_AUTH_TOKEN and VOBIZ_NUMBER in .env first.');
const digits = from.replace(/\D/g, '').slice(-10), number = `numbers/${encodeURIComponent('+91' + digits)}/application`;
const send = app => (app ? vobiz('POST', number, { application_id: app }) : vobiz('DELETE', number));
async function look() {
  const found = (await vobiz('GET', `numbers?search=${digits}`)).items?.find(n => String(n.e164).replace(/\D/g, '').endsWith(digits));
  if (!found) stop(`No number ending ${digits.slice(-4)} on this Vobiz account.`);
  const apps = (await vobiz('GET', 'Application/?limit=100')).objects || [];
  const app = String(found.application_id || '');
  console.log(`Number ending ${digits.slice(-4)}: ${found.status}${found.is_blocked ? ', blocked' : ''}. Its calls go to: ${app ? `${apps.find(a => String(a.app_id) === app)?.app_name || 'an application'} (${app})` : 'nowhere'}`);
  return { app, ours: apps.find(a => a.app_name === NAME)?.app_id };
}
const now = await look(), what = process.argv[2];
if (what === 'attach') {
  if (!config.publicHost || !config.streamKey) stop('PUBLIC_HOST and STREAM_KEY are needed: Vobiz calls this app there.');
  const app = { app_name: NAME, answer_url: vobizUrl('incoming'), answer_method: 'POST', hangup_url: vobizUrl('hangup'), hangup_method: 'POST' };
  let ours = now.ours;
  if (ours) await vobiz('POST', `Application/${ours}/`, app);
  else ours = (await vobiz('POST', 'Application/', app)).app_id;
  if (!ours) stop('Vobiz gave no application id. Nothing was attached.');
  // written before the change, and never over an earlier note
  if (now.app !== String(ours) && !fs.existsSync(BEFORE)) fs.writeFileSync(BEFORE, JSON.stringify({ app: now.app }), { mode: 0o600 });
  await send(ours);
  await look();
} else if (what === 'restore') {
  if (!fs.existsSync(BEFORE)) stop('No note of where its calls went before. Nothing was changed.');
  await send(JSON.parse(fs.readFileSync(BEFORE, 'utf8')).app);
  fs.rmSync(BEFORE);
  await look();
} else if (what) stop('Use: node scripts/vobiz.js [attach | restore]');
