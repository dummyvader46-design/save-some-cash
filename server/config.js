import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile(path.join(ROOT, '.env'));
} catch {} // no .env: run with what the environment has

const E = process.env;
export const config = {
  port: +E.PORT || 8787,
  publicHost: E.PUBLIC_HOST || '',
  dataDir: E.DATA_DIR || path.join(ROOT, 'data'),
  sarvamKey: E.SARVAM_API_KEY || '',
  sarvamHttp: E.SARVAM_HTTP || 'https://api.sarvam.ai',
  sarvamWs: E.SARVAM_WS || 'wss://api.sarvam.ai',
  replyModel: 'sarvam-105b-conversations', // made for live talk: no thinking pause
  readModel: 'sarvam-105b', // reads the finished call
  judgeModel: 'sarvam-prism',
  sttModel: 'saaras:v4',
  tts: E.TTS_PROVIDER || 'sarvam',
  googleTtsKey: E.GOOGLE_TTS_KEY || '',
  googleVoice: E.GOOGLE_VOICE || 'Chirp3-HD-Fenrir',
  sarvamTtsModel: E.SARVAM_TTS_MODEL || 'bulbul:v3',
  sarvamVoice: E.SARVAM_VOICE || 'shubh',
  vobiz: { id: E.VOBIZ_AUTH_ID || '', token: E.VOBIZ_AUTH_TOKEN || '', from: E.VOBIZ_FROM || '', base: E.VOBIZ_API_BASE || 'https://api.vobiz.ai/api/v1' },
  streamKey: E.STREAM_KEY || '',
  operatorCode: E.OPERATOR_CODE || '',
  testPhone: E.TEST_PHONE || '',
  dailyCallCap: +(E.DAILY_CALL_CAP || 30),
  callHours: E.CALL_HOURS || '10:30-20:30',
  storeSource: E.STORE_SOURCE || 'browser',
  placesKey: E.GOOGLE_PLACES_KEY || '',
  chromePath: E.CHROME_PATH || '',
  maxCallMs: 4 * 60e3,
};
export const voiceReady = () => !!config.sarvamKey && (config.tts === 'google' ? !!config.googleTtsKey : true);
export const phoneReady = () => {
  const v = config.vobiz;
  return !!(voiceReady() && v.id && v.token && v.from && config.publicHost && config.streamKey && config.operatorCode);
};
export const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
fs.mkdirSync(config.dataDir, { recursive: true });
