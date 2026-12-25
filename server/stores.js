// Shops near a place, with phone numbers. Two sources: Google's Places API (needs a key), or a plain browser reading the public
// Google Maps results page. If Maps asks for a check or shows nothing, we stop and say so: nothing here tries to get around it.
import { config, log } from './config.js';

const rad = d => (d * Math.PI) / 180;
export function km(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
// any Indian way of writing a phone number -> +91XXXXXXXXXX. Toll-free and call-centre numbers are not a shop counter: ''.
export function phone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (/^1[89]00/.test(d)) return '';
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  d = d.replace(/^0+/, '');
  return d.length === 10 && /^[1-9]/.test(d) ? '+91' + d : '';
}
export async function locate(area) {
  const u = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: area, format: 'jsonv2', countrycodes: 'in', limit: 1, addressdetails: 1 })}`;
  const r = await fetch(u, { headers: { 'user-agent': 'save-some-cash/0.1' }, signal: AbortSignal.timeout(8000) });
  const [p] = r.ok ? await r.json() : [];
  if (!p) throw new Error(`Couldn't find "${area}" on the map. Add the city, like "Koramangala, Bengaluru".`);
  return { lat: +p.lat, lng: +p.lon, label: p.display_name.split(',').slice(0, 3).join(','), state: p.address?.state || '' };
}
export const readCard = ({ href, text }) => {
  const at = href.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  if (!at || !lines.length) return null;
  const rating = lines.map(l => (l.match(/^([1-5]\.\d)(?:\s*\(|$)/) || [])[1]).find(Boolean);
  const number = (text.match(/(?:\+91[\s-]?|\b0)\d{2,5}[\s-]?\d{3,5}[\s-]?\d{0,5}/g) || []).map(phone).find(Boolean) || '';
  return { name: lines[0].slice(0, 90), lat: +at[1], lng: +at[2], rating: rating ? +rating : null, phone: number, url: href, closed: /permanently closed|temporarily closed/i.test(text) };
};
async function fromBrowser(query, at) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch(config.chromePath ? { executablePath: config.chromePath } : { channel: 'chrome' });
  try {
    const page = await browser.newPage({ locale: 'en-IN', viewport: { width: 1200, height: 900 } });
    await page.route('**/*', r => (['image', 'media', 'font'].includes(r.request().resourceType()) ? r.abort() : r.continue()));
    await page.goto(`https://www.google.com/maps/search/${encodeURIComponent(query)}/@${at.lat},${at.lng},14z?hl=en`, { waitUntil: 'domcontentloaded', timeout: 25000 });
    const feed = page.locator('div[role=feed]');
    await feed.waitFor({ timeout: 12000 }).catch(() => {
      throw new Error('Google Maps showed no list of shops. Try again in a while, or use the Places API.');
    });
    for (let i = 0, last = 0; i < 6; i++) {
      const n = await feed.locator('a[href*="/maps/place/"]').count();
      if (n >= 24 || (i > 2 && n === last)) break;
      last = n;
      await feed.evaluate(f => f.scrollBy(0, 4000));
      await page.waitForTimeout(900);
    }
    const cards = await feed.evaluate(f =>
      [...f.querySelectorAll('a[href*="/maps/place/"]')].map(a => ({ href: a.href, text: (a.closest('[role=article]') || a.parentElement).innerText })),
    );
    const shops = cards.map(readCard).filter(Boolean);
    // a few cards leave the number out: it is on the shop's own page
    for (const s of shops.filter(s => !s.phone && !s.closed).slice(0, 5)) {
      try {
        await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 12000 });
        s.phone = phone(await page.locator('[data-item-id^="phone:tel:"]').first().getAttribute('data-item-id', { timeout: 4000 }));
      } catch {}
    }
    return shops;
  } finally {
    await browser.close();
  }
}
async function fromPlaces(query, at, radiusKm) {
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': config.placesKey,
      'X-Goog-FieldMask': 'places.displayName,places.location,places.rating,places.internationalPhoneNumber,places.googleMapsUri,places.businessStatus',
    },
    body: JSON.stringify({ textQuery: query, pageSize: 20, regionCode: 'IN', locationBias: { circle: { center: { latitude: at.lat, longitude: at.lng }, radius: radiusKm * 1000 } } }),
  });
  if (!r.ok) throw new Error(`Google Places answered ${r.status}`);
  return ((await r.json()).places || []).map(p => ({
    name: p.displayName?.text || 'Shop', lat: p.location.latitude, lng: p.location.longitude, rating: p.rating || null,
    phone: phone(p.internationalPhoneNumber), url: p.googleMapsUri || '', closed: p.businessStatus && p.businessStatus !== 'OPERATIONAL',
  }));
}
// within the radius, one entry per phone number, nearest and best rated first
export function shortlist(shops, at, radiusKm) {
  const seen = new Set();
  return shops
    .map(s => ({ ...s, km: Math.round(km(at, s) * 10) / 10 }))
    .filter(s => !s.closed && s.km <= radiusKm && !(s.phone && seen.has(s.phone)) && (s.phone ? seen.add(s.phone) : true))
    .sort((a, b) => !!b.phone - !!a.phone || a.km / radiusKm - (a.rating || 3.5) / 5 - (b.km / radiusKm - (b.rating || 3.5) / 5));
}
export async function findStores(kind, place, radiusKm) {
  const t0 = Date.now();
  const q = `${kind} near ${place.label}`;
  const found = config.storeSource === 'places' && config.placesKey ? await fromPlaces(q, place, radiusKm) : await fromBrowser(q, place);
  const out = shortlist(found, place, radiusKm);
  log(`shops: ${found.length} found, ${out.length} within ${radiusKm} km, ${out.filter(s => s.phone).length} with a phone, ${Date.now() - t0} ms`);
  return out;
}
