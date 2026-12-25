// Area suggestions and "where is this pin", from Photon: free, open source, built on OpenStreetMap. No key.
// Asked from here, not from the visitor's browser, so answers are shared between visitors and their address stays with us.
const BASE = process.env.PHOTON_URL || 'https://photon.komoot.io';
const cache = new Map();
export const inIndia = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && p.lat > 6 && p.lat < 38 && p.lng > 68 && p.lng < 98;

async function ask(path) {
  if (cache.has(path)) return cache.get(path);
  const r = await fetch(BASE + path, { headers: { 'user-agent': 'save-some-cash/0.1' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('The place search is busy. Type your area and city, then press Find shops.');
  const found = (await r.json()).features || [];
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  cache.set(path, found);
  return found;
}
const uniq = a => [...new Set(a.filter(Boolean))];
const RANK = { suburb: 0, neighbourhood: 0, quarter: 0, postcode: 0, city: 0, town: 1, city_block: 1, administrative: 1, residential: 2, village: 3, hamlet: 4 };
export function toPlace(f, pin) {
  const p = f.properties;
  const main = pin ? p.locality || p.district || p.name : p.name;
  const rest = uniq([p.osm_value === 'postcode' && p.district, p.city || p.county, p.state]).filter(x => x !== main).slice(0, 2);
  const [lng, lat] = f.geometry.coordinates;
  return { label: [main || 'Pinned spot', ...rest].join(', '), lat, lng, state: p.state || '', kind: p.osm_value };
}
export function pickPlaces(features, q) {
  const seen = new Set(), start = q.toLowerCase();
  return features
    .filter(f => f.properties.countrycode === 'IN' && f.properties.name && (f.properties.osm_key === 'place' || f.properties.osm_key === 'boundary' || f.properties.osm_value === 'residential'))
    .map((f, i) => ({ ...toPlace(f), order: (f.properties.name.toLowerCase().startsWith(start) ? 0 : 10) + (RANK[f.properties.osm_value] ?? 3) + i / 100 }))
    .sort((a, b) => a.order - b.order)
    .filter(p => !seen.has(p.label) && seen.add(p.label))
    .slice(0, 6)
    .map(({ order, kind, ...p }) => p);
}
export async function suggest(q) {
  q = String(q || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (q.length < 3) return [];
  return pickPlaces(await ask(`/api/?${new URLSearchParams({ q: q.toLowerCase(), limit: 20, lang: 'en', bbox: '68.1,6.5,97.4,35.7' })}`), q);
}
export async function placeAt(lat, lng) {
  const at = { lat: +(+lat).toFixed(5), lng: +(+lng).toFixed(5) };
  if (!inIndia(at)) throw new Error('That spot is outside India.');
  const [f] = await ask(`/reverse?${new URLSearchParams({ lat: at.lat, lon: at.lng, lang: 'en' })}`).catch(() => []);
  return f ? { ...toPlace(f, true), kind: undefined, ...at } : { label: 'Pinned spot', state: '', ...at };
}
