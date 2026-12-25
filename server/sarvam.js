// Sarvam over HTTP: live replies (streamed), reading a finished call, decisions (Prism) and translation.
import { config, log } from './config.js';

const post = (path, body, signal) =>
  fetch(config.sarvamHttp + path, { method: 'POST', signal, headers: { 'api-subscription-key': config.sarvamKey, 'content-type': 'application/json' }, body: JSON.stringify(body) });
async function json(path, body, ms) {
  const r = await post(path, body, AbortSignal.timeout(ms));
  if (!r.ok) throw new Error(`Sarvam ${path} ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.json();
}
export async function* reply(messages, signal) {
  const r = await post('/v2/chat/completions', { model: config.replyModel, stream: true, max_tokens: 160, temperature: 0.5, messages }, signal);
  if (!r.ok) throw new Error(`Sarvam reply ${r.status}: ${(await r.text()).slice(0, 160)}`);
  let buf = '';
  const dec = new TextDecoder();
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) {
      const l = buf.slice(0, i).trim();
      if (!l.startsWith('data:') || l.includes('[DONE]')) continue;
      const t = JSON.parse(l.slice(5)).choices?.[0]?.delta?.content;
      if (t) yield t;
    }
  }
}
export async function readJson(system, user, schema) {
  const j = await json('/v2/chat/completions', {
    model: config.readModel, temperature: 0, max_tokens: 3000,
    response_format: { type: 'json_schema', json_schema: { name: 'result', schema } },
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  }, 45000);
  const t = j.choices?.[0]?.message?.content || '';
  return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
}
export async function decide(state, questions, ms = 700) {
  if (!config.sarvamKey) return null;
  try {
    return (await json('/v2/systemone', { model: config.judgeModel, state, questions }, ms)).answers;
  } catch (e) {
    log('prism:', e.message.slice(0, 120));
    return null; // every caller has a plain rule to fall back on
  }
}
export async function translate(text, to) {
  const j = await json('/translate', { input: text.slice(0, 1000), source_language_code: 'auto', target_language_code: to, model: 'mayura:v1', mode: 'modern-colloquial' }, 10000);
  return j.translated_text;
}
