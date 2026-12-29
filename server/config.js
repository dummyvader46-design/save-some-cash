import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// tests never read .env: it holds the real phone line, and a test must not be able to ring anyone
const TESTING = !!process.env.NODE_TEST_CONTEXT || /[\\/]tests[\\/]/.test(process.argv[1] || '');
try {
  if (!TESTING) process.loadEnvFile(path.join(ROOT, '.env'));
} catch {} // no .env: run with what the environment has

const E = process.env;
// "github-name:phone, ..."; a name:code:phone also gets a code, for the website and AI agents. Half-filled or guessable ones are left out, and the log never says whose
function readTesters(list) {
  const out = [];
  list.split(',').map(t => t.trim()).forEach((t, i) => {
    const [name, ...rest] = t.split(':').map(x => x.trim()), phone = rest.pop() || '', code = rest[0], n = phone.replace(/\D/g, '').match(/^(?:91|0)?([6-9]\d{9})$/);
    if (name && n && (code === undefined || code.length >= 20) && !out.some(o => o.name === name || (code && o.code === code))) out.push({ name, code, phone: '+91' + n[1] });
    else if (t) console.warn(`TESTERS: entry ${i + 1} left out. Each needs its own name and a mobile number, and a code, if any, of 20 or more characters.`);
  });
  return out;
}
export const config = {
  port: +E.PORT || 8787,
  bind: E.BIND || '127.0.0.1', // only the web server in front (Caddy) can reach the app
  publicHost: E.PUBLIC_HOST || '',
  dataDir: E.DATA_DIR || path.join(ROOT, 'data'),
  sarvamKey: E.SARVAM_API_KEY || '',
  sarvamHttp: E.SARVAM_HTTP || 'https://api.sarvam.ai',
  sarvamWs: E.SARVAM_WS || 'wss://api.sarvam.ai',
  agentsHttp: E.SARVAM_AGENTS_HTTP || (TESTING ? E.SARVAM_HTTP || 'http://127.0.0.1:9' : 'https://chat.sarvamclaw.sarvam.ai'), // Sarvam Managed Agents: the chat
  dailyChats: +(E.DAILY_CHATS || 100), // new chats a day, all visitors together
  payAgent: E.PAY_AGENT || '01MB0SPVKWESXXNZPSH2GMKQ8R', // "Before you pay", an agent made in Cowork
  dailyChecklists: +(E.DAILY_CHECKLISTS || 100), // all visitors together
  // the talk button: a Sarvam Voice Agent. Off until its key is set
  voiceAgent: { key: E.VOICE_AGENTS_KEY || '', org: E.VOICE_AGENTS_ORG || '', workspace: E.VOICE_AGENTS_WORKSPACE || '', app: E.VOICE_AGENTS_APP || 'Save-Some-C-cac8ab5d-afca', http: E.VOICE_AGENTS_HTTP || (TESTING ? 'http://127.0.0.1:9' : 'https://apps.sarvam.ai/api/app-runtime') },
  dailyVoiceMinutes: +(E.DAILY_VOICE_MINUTES || 30), // all visitors together
  replyModel: 'sarvam-105b-conversations', // made for live talk: no thinking pause
  readModel: 'sarvam-105b', // reads the finished call
  judgeModel: 'sarvam-prism',
  sttModel: 'saaras:v4',
  tts: E.TTS_PROVIDER || 'sarvam',
  streamVoice: E.SARVAM_VOICE_MODEL || '', // a Sarvam voice that streams over HTTP; empty = Bulbul v4 Flash over a socket. If it stops working, Bulbul v4 Flash takes over
  googleTtsKey: E.GOOGLE_TTS_KEY || '',
  googleVoice: E.GOOGLE_VOICE || 'Chirp3-HD-Fenrir',
  voicelink: { token: E.VOICELINK_API_TOKEN || '', from: E.VOICELINK_NUMBER || '', base: (E.VOICELINK_API_URL || 'https://app.voicelink.co.in/api').replace(/\/$/, '') },
  vobiz: { id: E.VOBIZ_AUTH_ID || '', token: E.VOBIZ_AUTH_TOKEN || '', from: E.VOBIZ_NUMBER || '', base: (E.VOBIZ_API_URL || 'https://api.vobiz.ai/api/v1').replace(/\/$/, '') },
  phoneLine: E.PHONE_LINE === 'vobiz' ? 'vobiz' : 'voicelink', // which of the two rings the shops
  callsAtOnce: +(E.CALLS_AT_ONCE || (E.PHONE_LINE === 'vobiz' ? 1 : 2)), // whole site, both ways
  streamKey: E.STREAM_KEY || '',
  operatorCode: E.OPERATOR_CODE || '',
  testPhone: E.TEST_PHONE || '',
  testers: readTesters(E.TESTERS || ''), // their codes ring their own phone, never a shop
  dailyCallCap: +(E.DAILY_CALL_CAP || 20), // website, API and MCP together; testers' own calls don't count
  callsEach: +(E.CALLS_EACH || 6), // of those, shops one visitor may pick in a day, so one person can't use them all up
  shopsAtOnce: +(E.SHOPS_AT_ONCE || 3), // being rung or waiting their turn, whole site
  githubRepo: 'dummyvader46-design/save-some-cash', // its collaborators can start test calls
  githubKeys: E.GITHUB_KEYS_URL || 'https://token.actions.githubusercontent.com/.well-known/jwks',
  dailyTalks: +(E.DAILY_TALKS || 40), // browser conversations, all visitors together
  talksEach: +(E.TALKS_EACH || 8), // of those, for one visitor a day
  dailySearches: +(E.DAILY_SEARCHES || 200),
  callHours: E.CALL_HOURS || '10:00-20:00',
  storeSource: E.STORE_SOURCE || 'browser',
  placesKey: E.GOOGLE_PLACES_KEY || '',
  chromePath: E.CHROME_PATH || '',
  ringMs: +(E.RING_MS || 60000),
  maxWaitMs: +(E.MAX_WAIT_MS || 90000), // in a queue or menu, for a person to come on
  maxCallMs: 4 * 60e3,
};
export const voiceReady = () => !!config.sarvamKey && (config.tts === 'google' ? !!config.googleTtsKey : true);
export const phoneReady = () => {
  const v = config[config.phoneLine];
  return !!(voiceReady() && v.token && v.from && v.id !== '' && config.publicHost && config.streamKey && config.operatorCode);
};
// what a visitor may read when something breaks: our own plain sentences, never file paths or library errors
export const friendly = e => (e?.name === 'Error' && !e.code && !/^[\w.]+: |\/(home|Users|api|usr)\//.test(e.message) ? e.message.split('\n')[0].slice(0, 200) : 'Something went wrong on our side. Try again.');
export const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
fs.mkdirSync(config.dataDir, { recursive: true });
