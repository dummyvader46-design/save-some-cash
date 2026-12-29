// "Before you pay": what to check at the counter, written for the shop and price in front of you.
// The agent that writes it was made in Cowork, Sarvam's no-code workspace. Cowork's agents answer on the Managed Agents API, so we ask it by its id.
import crypto from 'node:crypto';
import { config } from './config.js';
import { LANGS } from './languages.js';
import { agents, read } from './chat.js';

const COWORK = { cowork: '1' }; // leaves out the label that is only for agents made from code

const plain = (s, n) => String(s || '').replace(/[\p{C}\s<>{}[\]]+/gu, ' ').trim().slice(0, n);
const said = (v, yes, no) => (v === true ? yes : v === false ? no : 'not mentioned');

export function facts({ product, shop, price, gst_bill, warranty, in_stock, note, lang }) {
  const n = Math.round(+price);
  if (!plain(product, 80) || !plain(shop, 80) || !(n > 0 && n < 1e7)) throw Object.assign(new Error('There is no price to check yet.'), { status: 400 });
  return [
    'Product: ' + plain(product, 80), 'Shop: ' + plain(shop, 80), 'Agreed price: ₹' + n.toLocaleString('en-IN'),
    'GST bill: ' + said(gst_bill, 'yes, they give one', 'no, they said they do not'), 'Warranty: ' + said(warranty, 'yes', 'no'),
    'Stock: ' + ({ yes: 'in stock', no: 'not in stock', can_arrange: 'they can arrange it' }[in_stock] || 'not mentioned'),
    ...(plain(note, 300) ? ['Note from the call: ' + plain(note, 300)] : []), 'Write the checklist in ' + (LANGS[lang] || LANGS['en-IN']).name + '.',
  ].join('\n');
}
// one check to a line, whatever bullets it adds
export const checks = text => text.split('\n').map(l => l.replace(/^[\s\-*•\d.)]+/, '').replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 6);

export async function checklist(body) {
  const text = facts(body), start = Date.now();
  const { id } = await (await agents('/v1/conversations', { agentId: config.payAgent }, COWORK)).json();
  const parts = new Map(); // it may add a closing remark as a second message: the list is the part with the most lines
  const wants = await read(await agents('/v1/responses', { id, agentId: config.payAgent, message: { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text }] } }, COWORK), (t, part) => parts.set(part, (parts.get(part) || '') + t));
  const lines = [...parts.values()].map(checks).reduce((a, b) => (b.length > a.length ? b : a), []);
  if (wants || lines.length < 3) throw Object.assign(new Error('checklist: no list'), { code: 'CHAT' });
  return { lines, ms: Date.now() - start };
}
