// Stops keys, private hosts and phone numbers from being committed. Runs before every commit and again on GitHub.
// Your own private words (client names, other projects) go in a file OUTSIDE this repo, one per line:
//   ~/.config/save-some-cash/private-words.txt
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
const staged = process.argv.includes('--staged');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8 });
const files = git(...(staged ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] : ['ls-files', '-z'])).split('\0').filter(Boolean);
const rules = [
  ['Google key', /AIza[\w-]{30,}/], ['API key', /\b(?:sk|pk|rk)[-_][\w-]{20,}/], ['AWS key', /\bAKIA[A-Z0-9]{16}\b/], ['GitHub token', /\bgh[opsu]_\w{30,}|github_pat_\w+/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY/], ['key with a value', /\b[A-Z_]*(?:API_KEY|TTS_KEY|PLACES_KEY|TOKEN|SECRET|STREAM_KEY|OPERATOR_CODE|TEST_CODE|AUTH_ID)\s*=\s*["']?[A-Za-z0-9_-]{8,}/],
  ['tester', /\bTESTERS\s*=\s*["']?[^\s:]+:\w{12,}/], ['server address', /\b(?!127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.)(?:\d{1,3}\.){3}\d{1,3}\b/],
  ['phone number', /\+91[\s-]?(?!90000|99999|88888|80\s?4567)[6-9]\d{4}[\s-]?\d{5}\b/], ['personal email', /[\w.+-]+@(?:gmail|yahoo|outlook|hotmail)\.com/i],
];
const words = (() => {
  try {
    return fs.readFileSync(os.homedir() + '/.config/save-some-cash/private-words.txt', 'utf8').split('\n').map(w => w.trim().toLowerCase()).filter(Boolean);
  } catch {
    return [];
  }
})();
let bad = 0;
const flag = (f, what) => (bad++, console.error(`  ${f}: ${what}`));
for (const f of files) {
  if (/(^|\/)\.env(?!\.example$)|\.(pem|key|db|wav|mp3)$|^data\//.test(f)) flag(f, 'this kind of file must stay private');
  if (f === 'package-lock.json') continue;
  const text = staged ? git('show', `:${f}`) : fs.readFileSync(f, 'utf8');
  text.split('\n').forEach((l, i) => rules.forEach(([n, r]) => r.test(l) && flag(`${f}:${i + 1}`, n)));
  const low = (f + '\n' + text).toLowerCase();
  if (words.some(w => low.includes(w))) flag(f, 'contains one of your private words');
}
console.log(bad ? `\n${bad} problem(s). Nothing was committed.` : `Checked ${files.length} files: clean${words.length ? '' : ' (no private word list on this machine)'}.`);
process.exit(bad ? 1 : 0);
