// Who pressed "Run workflow" on our GitHub project? GitHub signs a short note saying so (OpenID Connect), and only people we let write to
// the project can press it. So a collaborator needs no code from us: their GitHub name is enough.
import crypto from 'node:crypto';
import { config } from './config.js';

const no = why => Object.assign(new Error(why), { status: 403 });
const read = part => JSON.parse(Buffer.from(part, 'base64url'));
let keys = [], fetched = 0;
async function keyOf(kid) {
  const find = () => keys.find(k => k.kid === kid);
  if ((!find() && Date.now() - fetched > 6e4) || Date.now() - fetched > 36e5) {
    fetched = Date.now();
    keys = (await (await fetch(config.githubKeys, { signal: AbortSignal.timeout(8000) })).json()).keys || [];
  }
  return find();
}
const used = new Map(); // each note counts once
export async function whoRan(token) {
  let head, note, signed = false;
  try {
    const [h, p, s] = String(token).split('.');
    [head, note] = [read(h), read(p)];
    const key = head.alg === 'RS256' && (await keyOf(head.kid));
    signed = !!key && crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), crypto.createPublicKey({ key, format: 'jwk' }), Buffer.from(s, 'base64url'));
  } catch {}
  const now = Date.now() / 1000;
  if (!signed || note.iss !== 'https://token.actions.githubusercontent.com' || note.aud !== `https://${config.publicHost}` || !(note.exp > now) || note.nbf > now + 60) throw no('GitHub did not confirm who you are. Run it again.');
  // our own project, our own workflow as it is on main, started by hand
  if (note.repository !== config.githubRepo || note.workflow_ref !== `${config.githubRepo}/.github/workflows/test-call.yml@refs/heads/main` || note.event_name !== 'workflow_dispatch') throw no('Test calls start only from the "Test call" workflow on main.');
  // a re-run still carries the name of whoever ran it first: it would ring them, not the person pressing
  if (String(note.run_attempt) !== '1') throw no('Start a new run instead of re-running an old one.');
  for (const [id, until] of used) if (until < now) used.delete(id);
  if (!note.jti || used.has(note.jti)) throw no('That run was already used. Start a new one.');
  used.set(note.jti, note.exp);
  const tester = config.testers.find(t => t.name.toLowerCase() === String(note.actor).toLowerCase());
  if (!tester) throw no('Your GitHub name has no phone number on the server yet.');
  return tester;
}
