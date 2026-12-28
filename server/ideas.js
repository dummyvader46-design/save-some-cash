// "Something to cook rice" -> products. EmbeddingGemma 2 turns names into numbers once; a request is then one small question.
// Names come from the list below and from real Amazon and Flipkart listings people looked up. What visitors type is never kept here.
import fs from 'node:fs';
import path from 'node:path';
import { config, log } from './config.js';

const COMMON = ['electric rice cooker 1.8 litre', 'pressure cooker 3 litre', 'mixer grinder 750 watt', 'air fryer 4 litre', 'induction cooktop', 'gas stove 3 burner', 'electric kettle 1.5 litre', 'wet grinder 2 litre', 'microwave oven 20 litre', 'toaster', 'water purifier RO', 'refrigerator 190 litre', 'washing machine 7 kg', 'air conditioner 1.5 ton', 'air cooler', 'ceiling fan', 'table fan', 'room heater', 'water heater geyser 15 litre', 'vacuum cleaner', 'steam iron', 'inverter battery', 'LED bulb 9 watt', 'extension board', 'smartphone', 'iPhone', 'phone charger 25 watt', 'power bank 10000 mAh', 'wireless earbuds', 'Bluetooth speaker', 'smart watch', 'laptop', 'printer', 'computer mouse', 'keyboard', 'Wi-Fi router', 'pen drive 64 GB', 'memory card 128 GB', 'LED TV 43 inch', 'soundbar', 'CCTV camera', 'DSLR camera', 'bicycle', 'helmet', 'car tyre', 'bike battery', 'school bag', 'suitcase trolley bag', 'running shoes', 'slippers', 'sandals', 'school uniform', 'jeans', 'saree', 'kurta', 'raincoat', 'umbrella', 'blanket', 'mattress', 'pillow', 'bedsheet', 'office chair', 'study table', 'steel almirah', 'plastic chair', 'baby stroller', 'diapers', 'cricket bat', 'badminton racket', 'football', 'yoga mat', 'dumbbells', 'hair dryer', 'trimmer', 'drill machine', 'paint', 'plywood', 'tiles', 'water tank', 'plant pots'];
const FILE = path.join(config.dataDir, 'ideas.json');
let known = null; // name -> vector, or null until it has one
const load = () => (known ||= (() => {
  try {
    return new Map(Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8'))));
  } catch {
    return new Map(COMMON.map(n => [n, null]));
  }
})());
async function embed(input) {
  const r = await fetch(config.sarvamHttp + '/v2/embeddings', { method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'api-subscription-key': config.sarvamKey, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'embeddinggemma-2', input }) });
  if (!r.ok) throw new Error(`ideas: ${r.status}`);
  return (await r.json()).data.sort((a, b) => a.index - b.index).map(d => d.embedding);
}
export function remember(name) {
  const m = load();
  if (name && !m.has(name) && m.size < 400) m.set(name, null);
}
export async function similar(need, n = 3) {
  if (!need.trim()) return [];
  const m = load(), missing = [...m].filter(([, v]) => !v).map(([k]) => k);
  try {
    const [q, ...fresh] = await embed([`task: search result | query: ${need}`, ...missing.map(k => `title: none | text: ${k}`)]);
    if (missing.length) {
      missing.forEach((k, i) => m.set(k, fresh[i].map(x => +x.toFixed(4))));
      fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(m)), { mode: 0o600 });
    }
    const size = v => Math.hypot(...v), like = v => v.reduce((t, x, i) => t + x * q[i], 0) / (size(v) * size(q) || 1);
    return [...m].filter(([, v]) => v).map(([name, v]) => ({ name, like: like(v) })).sort((a, b) => b.like - a.like).slice(0, n).map(x => x.name);
  } catch (e) {
    log(e.message.slice(0, 120));
    return [];
  }
}
