import { nextOffer } from './offer.js';
import { purchase } from './purchase.js';
import { comparison } from './compare.js';
import { startChat } from './chat.js';
const $ = id => document.getElementById(id);
function recordStep(service, result, lang, ms) {
  const time = new Date().toLocaleTimeString('en-IN');
  $('recentStep').textContent = service + ' · ' + result;
  $('steps').prepend(el('li', '', [time, service, lang, result, Number.isFinite(ms) ? ms + ' ms' : ''].filter(Boolean).join(' · ')));
  if ($('steps').children.length > 120) $('steps').lastChild.remove();
  $('activity').hidden = false;
}
document.addEventListener('dictated', event => recordStep('Sarvam Dictate', 'Requirements entered', event.detail.lang, event.detail.ms));
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text ?? '' });
let watched = false; // calls went on while this page was open, so the table is news
let status = {}, product = null, hunt = null, open = null, events = null, page = 0;

const TEAM = location.hash === '#team'; // our own people type their code here, and the visitors' limits don't apply to them
if (TEAM) $('codebox').hidden = false, $('form').after($('codebox'), el('p', 'small', 'With your code, conversations started here are recorded and kept for 7 days. See them at /calls.'));

async function api(path, data) {
  const code = TEAM && $('code').value.trim();
  const r = await fetch(path, data ? { method: 'POST', headers: { 'content-type': 'application/json', ...(code && { authorization: `Bearer ${code}` }) }, body: JSON.stringify(data) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
  return j;
}
const fail = e => (($('error').textContent = e?.message || ''), ($('error').hidden = !e));
async function busy(button, label, fn) {
  const was = button.textContent;
  button.disabled = true;
  button.textContent = label;
  fail();
  try { await fn(); } catch (e) { fail(e); } finally { button.disabled = false; button.textContent = was; }
}

const helper = startChat({ status: () => status, found: fromChat, ring: ids => ringShops(ids), practise: ids => testShops(ids) });
api('/api/status').then(s => {
  status = s;
  drawLangs();
  helper.ready();
}).catch(fail);
// the calling hours open and close, and the day's calls run out, while the page stays open
setInterval(() => document.hidden || api('/api/status').then(s => {
  const changed = s.shut !== status.shut;
  status = s;
  if (changed && hunt) show(hunt);
}).catch(() => {}), 60000);
// what is spoken there: the local language first, then Hindi and English. Every language until we know where.
function drawLangs() {
  const names = Object.fromEntries((status.languages || []).map(l => [l.code, l.name]));
  const was = $('lang').value, codes = spot?.langs || Object.keys(names);
  $('lang').replaceChildren(new Option(spot?.langs ? `Local (${names[codes[0]]})` : 'Local language', ''), ...codes.slice(spot?.langs ? 1 : 0).map(c => new Option(names[c], c)));
  $('lang').value = codes.includes(was) && (!spot?.langs || was !== codes[0]) ? was : '';
}

// ---- where: suggestions, my location, or a pin on the map ----
let spot = null; // { label, lat, lng, state } once an area is really chosen
let map = null, L = null, pin = null, circle = null, shopPins = null, asked = 0, typing = null, active = -1, options = [];
const get = path => api(path);
function choose(p, { move = true } = {}) {
  spot = p;
  drawLangs();
  $('area').value = p.label;
  closeList();
  fail();
  if (map) drawSpot(move);
}
function closeList() {
  options = []; active = -1;
  $('places').hidden = true;
  $('area').setAttribute('aria-expanded', 'false');
  $('area').removeAttribute('aria-activedescendant');
}
function drawList() {
  $('places').replaceChildren(...options.map((p, i) => {
    const [first, ...rest] = p.label.split(', ');
    const li = el('li', i === active ? 'on' : '');
    li.id = `place${i}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', i === active);
    li.append(el('b', '', first), el('span', '', rest.join(', ')));
    li.onpointerdown = e => { e.preventDefault(); choose(p); };
    return li;
  }));
  $('places').hidden = !options.length;
  $('area').setAttribute('aria-expanded', !!options.length);
  active >= 0 ? $('area').setAttribute('aria-activedescendant', `place${active}`) : $('area').removeAttribute('aria-activedescendant');
}
$('area').oninput = () => {
  if (spot) (spot = null), drawLangs();
  clearTimeout(typing);
  const q = $('area').value.trim(), n = ++asked;
  if (q.length < 3) return closeList();
  typing = setTimeout(async () => {
    const found = await get(`/api/places?q=${encodeURIComponent(q)}`).catch(() => []); // typing in full still works
    if (n !== asked || document.activeElement !== $('area')) return;
    options = found; active = -1;
    drawList();
  }, 250);
};
$('area').onkeydown = e => {
  if (!options.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    active = (active + (e.key === 'ArrowDown' ? 1 : options.length + (active < 0 ? 1 : 0) - 1)) % options.length;
    drawList();
  } else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(options[active]); }
  else if (e.key === 'Escape') closeList();
};
$('area').onblur = () => { asked++; closeList(); };
$('here').onclick = () => busy($('here'), 'Finding you…', async () => {
  const at = await new Promise((ok, no) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(ok, () => no(new Error("We couldn't get your location. Type your area or pick it on the map.")), { timeout: 10000, maximumAge: 6e5 })
    : no(new Error('This browser has no location. Type your area instead.')));
  choose(await get(`/api/places/at?lat=${at.coords.latitude}&lng=${at.coords.longitude}`));
});
async function openMap() {
  $('mapbox').hidden = false;
  $('onmap').setAttribute('aria-expanded', 'true');
  if (!map) {
    L = await import('/vendor/leaflet.js');
    map = L.map('map', { scrollWheelZoom: false }).setView([22.6, 79.5], 4);
    new ResizeObserver(() => map.invalidateSize()).observe(map.getContainer()); // the page moves around it, and it must fill its box
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    shopPins = L.layerGroup().addTo(map);
    map.on('zoomend', () => {
      plotted = '';
      if (hunt) drawShops(hunt);
    });
    map.on('click', e => { if (map.getZoom() < 9) map.setView(e.latlng, 12); movePin(e.latlng); });
  }
  map.invalidateSize();
  if (spot) drawSpot(true);
  plotted = '';
  if (hunt) drawShops(hunt);
}
async function movePin({ lat, lng }) {
  const n = ++asked;
  try {
    const p = await get(`/api/places/at?lat=${lat}&lng=${lng}`);
    if (n === asked) choose(p, { move: false });
  } catch (e) { fail(e); if (spot) drawSpot(false); }
}
const dot = (cls, size, text = '') => L.divIcon({ className: '', html: `<span class="${cls}">${text}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
function drawSpot(move) {
  const at = [spot.lat, spot.lng], r = +$('radius').value * 1000;
  if (!pin) {
    pin = L.marker(at, { icon: dot('you', 26), draggable: true, keyboard: false, title: 'You are here. Drag to move.', zIndexOffset: 1000 }).addTo(map);
    pin.on('dragend', () => movePin(pin.getLatLng()));
    circle = L.circle(at, { radius: r, color: '#0b6b3a', weight: 2, fillOpacity: 0.07, interactive: false }).addTo(map);
  }
  pin.setLatLng(at);
  circle.setLatLng(at).setRadius(r);
  if (move) map.fitBounds(circle.getBounds(), { padding: [12, 12] });
}
const mapped = s => !s.practice && Number.isFinite(s.lat) && Number.isFinite(s.lng);
let plotted = '';
function drawShops(h) {
  if (!map || $('mapbox').hidden) return;
  const shops = h.shops.filter(s => !s.practice && s.phone);
  const key = JSON.stringify([h.id, open, h.best?.shopId, shops.map(s => [s.id, s.lat, s.lng, s.state, s.name, s.result?.final_price])]);
  if (key === plotted) return;
  plotted = key;
  shopPins.clearLayers();
  let selected;
  // Keep nearby markers clickable without changing the shop coordinates.
  const occupied = pin ? [map.latLngToLayerPoint(pin.getLatLng())] : [];
  function markerPosition(shop) {
    const actual = L.latLng(shop.lat, shop.lng);
    const point = map.latLngToLayerPoint(actual);
    let pos = point;
    for (let i = 1; occupied.some(other => other.distanceTo(pos) < 32); i++) {
      const angle = i * 2.4, distance = 32 * Math.sqrt(i);
      pos = point.add([Math.cos(angle) * distance, Math.sin(angle) * distance]);
    }
    occupied.push(pos);
    if (pos === point) return actual;
    const shifted = map.layerPointToLatLng(pos);
    L.polyline([actual, shifted], { color: '#17583f', weight: 1.5, interactive: false }).addTo(shopPins);
    return shifted;
  }
  shops.forEach((s, i) => {
    if (!mapped(s)) return;
    const live = ['ringing', 'talking', 'reading'].includes(s.state);
    const win = h.best?.shopId === s.id;
    const label = el('div', 'mapshop');
    label.append(el('strong', '', s.name));
    const details = [s.km != null && s.km + ' km', s.result?.final_price && inr(s.result.final_price)].filter(Boolean);
    if (details.length) label.append(el('div', '', details.join(' · ')));
    const style = win ? ' win' : live ? ' busy' : s.phone && s.fits !== false ? '' : ' off';
    const marker = L.marker(markerPosition(s), {
      icon: dot('pin numbered' + style + (s.id === open ? ' open' : ''), 28, i + 1),
      alt: s.name, zIndexOffset: s.id === open ? 1500 : win || live ? 500 : 0,
    });
    marker.bindTooltip(label, { direction: 'top', offset: [0, -14], permanent: s.id === open || shops.length === 1 });
    marker.on('click', () => {
      open = s.id;
      page = Math.floor(i / PER_PAGE);
      show(hunt);
    });
    shopPins.addLayer(marker);
    if (s.id === open) selected = marker;
  });
  if (selected) map.panInside(selected.getLatLng(), { paddingTopLeft: [95, 80], paddingBottomRight: [95, 40], animate: false });
}
$('onmap').onclick = () => {
  if (!$('mapbox').hidden) { $('mapbox').hidden = true; return $('onmap').setAttribute('aria-expanded', 'false'); }
  openMap().then(() => $('mapbox').scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => fail(new Error('The map did not load. Type your area instead.')));
};
$('radius').onchange = () => map && spot && drawSpot(true);

let loadedInput = '', revision = 0, purchaseFor = '';
$('photoInput').hidden = !window.FileReader;
$('productFile').onchange = async () => {
  const file = $('productFile').files[0];
  const target = $('photoStatus');
  const version = revision;
  if (!file || file.size > 900000) return target.textContent = 'Choose a JPEG or PNG up to 900 KB.';
  target.textContent = 'Identifying product…';
  try {
    const photo = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const response = await fetch('/api/identify', {method:'POST', body:photo});
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (file !== $('productFile').files[0] || version !== revision) return;
    $('input').value = data.name;
    $('input').dispatchEvent(new Event('input', { bubbles: true }));
    recordStep('Token Factory · Qwen', 'Product identified', 'en-IN', data.ms);
    target.textContent = 'Token Factory · Qwen · ' + data.ms + ' ms · Check the product and size before searching.';
  } catch {
    if (version === revision && file === $('productFile').files[0]) target.textContent = 'Photo unavailable. Type the product name.';
  }
};

let documentVersion = 0;
function clearBill() {
  documentVersion++;
  $('billstatus').textContent = '';
}
$('billfile').onchange = clearBill;
$('extractBill').onclick = () => busy($('extractBill'), 'Reading…', async () => {
  const file = $('billfile').files[0];
  clearBill();
  const version = documentVersion;
  if (!file || file.size > 2000000) return $('billstatus').textContent = 'Choose a document up to 2 MB.';
  try {
    const encoded = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/document', { method: 'POST', body: encoded });
    if (!res.ok) throw new Error();
    const { values, ms } = await res.json();
    if (version !== documentVersion) return;
    recordStep('Document AI', 'Read ' + Object.keys(values).join(', '), '', ms);
    $('billstatus').textContent = 'Document AI · ' + ms + ' ms · ' +
      ['Product','Price','GST','Warranty'].map(k => k + ': ' + (values[k.toLowerCase()] || 'Unknown')).join(' · ');
  } catch {
    if (version === documentVersion) $('billstatus').textContent = 'Could not read this document. Try a clear single page.';
  }
});

function invalidateProduct() {
  $('steps').replaceChildren();
  $('activity').hidden = true;
  clearBill();
  $('billfile').value = '';
  const current = $('input').value.trim();
  if (current === purchaseFor && purchaseFor) return;
  fail();
  resetMaximum();
  $('demoFeedback').textContent = '';
  ++revision;
  if (purchaseFor || hunt || product) {
    for (const field of ['notes', 'budget-max', 'budget-below']) $(field).value = '';
    $('dictation').textContent = 'Product changed. Add requirements and prices for the new item.';
    $('testshop').close();
    resetPractice();
    events?.close();
    events = null;
    hunt = product = null;
    picked.clear();
    $('result').hidden = true;
    $('name').value = '';
    $('photo').hidden = true;
    $('photo').removeAttribute('src');
    $('online').textContent = '';
    shopPins?.clearLayers();
    plotted = '';
  }
  purchaseFor = '';
  loadedInput = '';
}
$('input').addEventListener('input', invalidateProduct);

function resetMaximum() {
  $('budget-mode').replaceChildren(new Option('Custom', 'custom'));
  $('budget-max').hidden = false;
  $('budget-max').value = '';
}
function applyMaximum() {
  const useListing = $('budget-mode').value === 'listing';
  $('budget-max').hidden = useListing;
  $('budget-max').value = useListing ? String(product.onlinePrice) : '';
}
$('budget-mode').onchange = applyMaximum;
let productLookup;
$('input').addEventListener('input', () => {
  clearTimeout(productLookup);
  try {
    const url = new URL($('input').value.trim());
    if (!/(^|\.)(amazon\.in|amazon\.com|flipkart\.com)$/.test(url.hostname)) return;
    productLookup = setTimeout(() => readProduct().catch(() => {}), 700);
  } catch {}
});

async function readProduct() {
  const v = $('input').value.trim();
  if (!v) { $('input').focus(); throw new Error('Tell us what you want to buy first.'); }
  if (purchaseFor && purchaseFor !== v) invalidateProduct();
  const stamp = ++revision;
  let item;
  try {
    item = await api('/api/product', { input: v });
  } catch (e) {
    if (stamp !== revision) throw new Error('Product changed. Try again with your new item.');
    $('input').focus();
    $('input').select();
    throw e;
  }
  if (stamp !== revision || $('input').value.trim() !== v) throw new Error('Product changed. Please try again with the current item.');
  purchaseFor = loadedInput = v;
  product = item;
  if (!item.onlinePrice && $('budget-mode').value === 'listing') resetMaximum();
  if (item.onlinePrice && ['Amazon', 'Flipkart'].includes(item.source)) {
    const useDefault = $('budget-mode').value === 'listing' || (!$('budget-max').value && $('budget-mode').options.length === 1);
    const mode = $('budget-mode');
    mode.replaceChildren(new Option('Same as ' + item.source + ' · ' + inr(item.onlinePrice), 'listing'), new Option('Custom', 'custom'));
    if (useDefault) {
      mode.value = 'listing';
      applyMaximum();
    }
  }
  showProduct();
}
function showProduct() {
  $('name').value = product.name;
  $('name').title = product.title;
  $('photo').hidden = !product.image;
  if (product.image) $('photo').src = product.image;
  $('online').textContent = product.onlinePrice ? `${product.source} price: ${inr(product.onlinePrice)}` : 'No online price yet, so it will bargain without one.';
}
// the helper found shops: the form and the page show the same search, so everything after it works as if they had typed it
function fromChat({ hunt: h, input, area }) {
  if (session?.active) return;
  clearTimeout(productLookup);
  clearTimeout(typing);
  asked++;
  closeList();
  $('input').value = input;
  invalidateProduct();
  product = h.product;
  purchaseFor = loadedInput = input;
  $('area').value = area;
  spot = null;
  $('radius').value = '5';
  $('lang').value = '';
  $('dictation').textContent = '';
  $('notes').value = h.preferences?.notes || '';
  $('budget-max').value = h.preferences?.max || '';
  $('budget-below').value = h.preferences?.below || '';
  showProduct();
  follow(h);
  openMap().catch(() => {});
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function startCurrent(path, body) {
  const stamp = revision;
  const h = await api(path, body);
  if (stamp !== revision || loadedInput !== $('input').value.trim()) throw new Error('Product changed. Please try the new item again.');
  follow(h);
}
function follow(h) {
  resetPractice();
  events?.close();
  picked.clear();
  open = null; page = 0;
  show(h);
  $('result').hidden = false;
  events = new EventSource(`/api/hunts/${h.id}/events`);
  events.onmessage = e => {
    if (e.target === events) show(JSON.parse(e.data));
  };
}
$('form').onsubmit = e => {
  e.preventDefault();
  busy($('find'), 'Finding nearby shops…', async () => {
    if (!$('area').value.trim()) { $('area').focus(); throw new Error('Tell us your area, like "Koramangala, Bengaluru".'); }
    await readProduct();
    await startCurrent('/api/hunts', { preferences: purchase(), product, area: $('area').value, at: spot, radiusKm: $('radius').value, lang: $('lang').value });
    await openMap().catch(() => {}); // the list works without it
    $('discovery').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
};
$('practice').onclick = () => busy($('practice'), 'getting ready…', async () => {
  if (session?.active) return $('talk').scrollIntoView({ block: 'center' });
  await readProduct();
  await startCurrent('/api/practice', { preferences: purchase(), product, lang: $('lang').value || spot?.langs?.[0] || 'hi-IN' });
  return testShops([], product);
});
const PER_PAGE = 8, BUSY = ['queued', 'ringing', 'talking', 'reading'];
const LABEL = { ready: '', queued: 'Next in line', 'no phone': 'No phone number listed', ringing: 'Ringing', talking: 'On the call', reading: 'Noting the price', done: 'Call finished', 'no answer': 'No answer' };
// not a shopkeeper yet, or never
const WAITING = { menu: 'A phone menu answered, picking an option', queue: 'On hold, waiting for a person', bot: 'A bot answered, asking for a person', screener: 'Call screening, waiting for a person' };
const ENDED = { gone: 'Phone busy or switched off', voicemail: 'Went to voicemail', 'nobody came on': 'Only a recording answered', 'only a bot': 'Only a bot answered' };
function detail(s) {
  if (s.state === 'skipped') return s.skipped;
  if (s.state === 'talking' && WAITING[s.answeredBy]) return WAITING[s.answeredBy];
  if (s.state === 'no answer' && ENDED[s.ended]) return ENDED[s.ended];
  if (s.state === 'ready' && s.fits === false) return 'May not sell this';
  const r = s.result;
  if (!r || ['ringing', 'talking', 'reading'].includes(s.state)) return LABEL[s.state] + (s.heardPrice && s.state === 'talking' ? `, they said ${inr(s.heardPrice)}` : '');
  const bits = [{ yes: 'In stock', no: 'Not in stock', can_arrange: 'Can arrange it' }[r.in_stock]];
  if (r.first_price > r.final_price) bits.push(`down from ${inr(r.first_price)}`);
  if (r.gst_bill) bits.push('GST bill');
  if (r.warranty) bits.push('warranty');
  return [bits.filter(Boolean).join(', '), /^(null|undefined|none)$/i.test(String(r.note).trim()) ? '' : /^(null|undefined|none)$/i.test(String(r.note).trim()) ? '' : r.note].filter(Boolean).join('. ');
}
const selectionLimit = () => canDial() ? 3 : (hunt?.shops || []).filter(selectable).length;
const toCall = h => h.shops.filter(s => !s.practice && s.phone && s.fits !== false && ['ready', 'no answer', 'skipped'].includes(s.state));
const away = (text, href) => Object.assign(el('a', '', text), { href, onclick: e => e.stopPropagation(), ...(href.startsWith('tel:') ? {} : { target: '_blank', rel: 'noopener noreferrer' }) });
const picked = new Set();
const selectable = s => !s.practice && s.phone && !BUSY.includes(s.state);
let sending = false, session = null;

function updateSelection() {
  const full = picked.size >= selectionLimit();
  $('selection').hidden = !picked.size;
  $('count').textContent = `${picked.size} of ${selectionLimit()} selected`;
  $('callpicked').textContent = 'Call selected';
  $('callpicked').disabled = sending || !picked.size;
  $('callall').hidden = !!picked.size;
  for (const box of $('shops').querySelectorAll('.pick')) {
    box.checked = picked.has(box.value);
    box.disabled = sending || (full && !box.checked);
    box.closest('.shop').classList.toggle('picked', box.checked);
  }
}

$('clearshops').onclick = () => {
  picked.clear();
  updateSelection();
};
$('callpicked').onclick = async () => {
  const current = hunt;
  const ids = [...picked];
  if (!canDial()) return testShops(ids);
  const names = ids.map(id => current.shops.find(s => s.id === id).name);
  if (!confirm('Our AI will phone these shops now:\n\n' + names.join('\n'))) return;
  sending = true;
  updateSelection();
  try {
    if (await ringShops(ids) && current.id === hunt.id) picked.clear();
  } finally {
    sending = false;
    updateSelection();
  }
};
const nice = n => n.replace(/^(\+91)(\d{5})(\d{5})$/, '$1 $2 $3');
function shopRow(s, win, number) {
  const row = el('div', `shop${s.id === open ? ' open' : ''}${win ? ' win' : ''}`);
  const sub = el('span', 'sub', s.practice ? '' : `${s.km} km${s.rating ? ` · ${s.rating}★` : ''}`);
  const said = detail(s);
  if (said) sub.append(s.practice ? '' : ' · ', el('span', ['ringing', 'talking'].includes(s.state) ? 'live' : '', said));
  if (s.result?.final_price && s.assessment) sub.append(' · ', el('span', '', s.assessment));
  const title = el('strong', '', s.name);
  if (mapped(s)) title.prepend(el('span', 'shopnumber', number));
  row.append(title, el('span', 'price', s.result?.final_price ? inr(s.result.final_price) : ''), sub);
  if (!s.practice) {
    if (selectable(s)) {
      const box = el('input', 'pick');
      box.type = 'checkbox';
      box.value = s.id;
      box.setAttribute('aria-label', 'Select ' + s.name);
      box.onclick = e => e.stopPropagation();
      box.onchange = () => {
        if (box.checked && picked.size < selectionLimit()) picked.add(s.id);
        else picked.delete(s.id);
        updateSelection();
      };
      row.prepend(box);
      row.classList.add('selectable');
    }
    const links = el('span', 'links');
    if (s.phone) links.append(canDial() ? away(nice(s.phone), `tel:${s.phone}`) : el('span', '', nice(s.phone)));
    if (/^https?:/.test(s.website)) links.append(away('Website', s.website));
    if (/^https:/.test(s.url)) links.append(away('Map', s.url));
    row.append(links);
    if (s.phone) {
      const c = el('button', 'callone', BUSY.includes(s.state) ? 'Calling…' : 'Call');
      c.disabled = sending || BUSY.includes(s.state);
      c.setAttribute('aria-label', c.textContent + ' · ' + s.name);
      c.onclick = e => { e.stopPropagation(); if (canDial() && !confirm(`Call ${s.name} now?\n\nOur AI will phone this shop.`)) return; open = s.id; ringShops([s.id]); };
      row.append(c);
    }
  }
  row.onclick = () => { open = s.id; show(hunt); };
  return row;
}
function show(h) {
  const found = hunt?.id === h.id && hunt.state === 'searching' && h.state === 'found';
  hunt = h;
  if (!spot && h.place?.lat) { spot = h.place; if (map) drawSpot(true); }
  $('message').hidden = h.state !== 'searching' && !h.message;
  const searching = h.state === 'searching';
  $('message').classList.toggle('searching', searching);
  $('result').querySelector('.columns').hidden = searching;
  if (searching) {
    const headline = el('strong', '', h.message?.startsWith('Finding nearby ') ? h.message : 'Finding the nearest shops for you…');
    const context = [h.product.name, h.place?.label || $('area').value, h.radiusKm + ' km'].filter(Boolean);
    $('message').replaceChildren(headline, el('span', '', context.join(' · ')));
  } else {
    $('message').textContent = h.message;
  }
  const b = h.best;
  const offers = h.shops.filter(s => !s.practice && s.result?.in_stock === 'yes' && s.result.final_price > 0 &&
    (!h.preferences?.notes || s.result.matches === true)).map(s => ({...s, price:s.result.final_price}));
  const shareKey = JSON.stringify([h.id, b, offers.map(o => [o.id, o.price, o.result.note])]);
  if ($('shareOffer').dataset.key !== shareKey) {
    $('shareOffer').dataset.key = shareKey;
    $('shareOffer').replaceChildren();
    if (b && offers.some(o => o.id === b.shopId)) $('shareOffer').append(offerCard(h.product, offers, b, false));
  }
  $('priority').hidden = !b?.priority;
  $('priority').textContent = b?.priority ? 'Below your deal price · ' + b.name + ' has it for ' + inr(b.price) + '. Review the quote now.' : '';
  $('best').hidden = !b;
  if (b) $('best').replaceChildren(el('span', '', `Best: ${b.name}`), el('b', '', inr(b.price)), el('span', '', b.saved > 0 ? `${inr(b.saved)} less than online` : b.bargained > 0 ? `${inr(b.bargained)} bargained off` : 'online is still cheaper or the same'));
  const list = h.shops.filter(s => !s.practice && s.phone);
  const live = h.shops.find(s => s.state === 'talking');
  if (live && (!open || h.shops.find(s => s.id === open)?.state !== 'talking')) {
    open = live.id;
    if (!live.practice) page = Math.floor(list.indexOf(live) / PER_PAGE);
  }
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  page = Math.min(page, pages - 1);
  const shown = [...h.shops.filter(s => s.practice && !list.length), ...list.slice(page * PER_PAGE, (page + 1) * PER_PAGE)];
  $('shops').replaceChildren(...shown.map(s => shopRow(s, b?.shopId === s.id, list.indexOf(s) + 1)));
  const available = new Set(list.filter(selectable).map(s => s.id));
  for (const id of picked) if (!available.has(id)) picked.delete(id);
  updateSelection();
  $('pages').hidden = pages < 2;
  $('pages').replaceChildren(...Array.from({ length: pages }, (_, i) => {
    const p = el('button', i === page ? 'on' : '', i + 1);
    p.setAttribute('aria-label', `Page ${i + 1}`);
    if (i === page) p.setAttribute('aria-current', 'page');
    p.onclick = () => { page = i; show(hunt); $('callbar').scrollIntoView({ block: 'nearest' }); };
    return p;
  }));
  const callable = list.filter(s => s.phone), rest = toCall(h).slice(0, selectionLimit());
  $('callbar').hidden = !callable.length;
  $('found').textContent = `${list.length} shops with phone numbers`;
  $('codebox').hidden = !TEAM;
  $('playshop').hidden = !canDial() || !rest.length;
  $('callall').disabled = sending || !rest.length || h.state === 'calling';
  $('callall').textContent = rest.length > 1 ? 'Call ' + rest.length + ' shops' : 'Call';
  const unlikely = callable.filter(s => s.fits === false).length;
  $('callnote').textContent = !canDial() ? `${status.shut || ''} Until then, play the shopkeeper yourself: no phone calls.`.trim()
    : status.test ? 'Test mode: calls ring the test phone.' : 'Our AI phones these shops for real, up to 3 at a time. You can read along live.';
  if (h.shops.some(s => !s.practice && BUSY.includes(s.state))) watched = true;
  drawShops(h);
  drawLines();
  drawComparison();
  if (found && list.some(mapped) && !map) openMap().catch(() => fail(new Error('Map unavailable. You can still use the shop list.')));
  if (found) map?.invalidateSize();
}
// The table comes up when the last call of a round is over, for shops phoned and for practice alike
function drawComparison() {
  const round = session && !session.active && session.history.length ? session : null;
  const called = (hunt?.shops || []).filter(s => !s.practice && (s.result || s.state === 'no answer' || s.state === 'skipped'));
  const ready = round || (!session?.active && called.length && !hunt.shops.some(s => BUSY.includes(s.state)));
  const box = $('compare');
  if (!ready) { box.hidden = true; box.dataset.key = ''; return; }
  const matches = s => s.result?.in_stock === 'yes' && (!s.assessment || s.assessment === 'Below deal price');
  const shops = round ? round.history.map((s, i) => ({ id: 'practice-' + i, name: s.name, result: s.result, matched: !!s.price, lines: s.lines }))
    : called.map(s => ({ id: s.id, name: s.name, result: s.result, matched: matches(s), lines: s.lines, why: s.result ? '' : detail(s) }));
  const bestId = round ? shops.find((s, i) => round.best && round.history[i].price === round.best.price)?.id : hunt.best?.shopId;
  const online = (round ? round.item : hunt.product)?.onlinePrice;
  const key = JSON.stringify([round?.key || hunt.id, bestId, online, shops]);
  if (box.dataset.key === key) return;
  const fresh = box.hidden && watched;
  watched = false;
  box.dataset.key = key;
  box.replaceChildren(comparison(shops, { online, bestId, key: round?.key || hunt.id }));
  box.hidden = false;
  if (fresh && !round) helper.callsOver(hunt.id);
  if (fresh) box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
function offerCard(item, offers, best, practice) {
  const card = el('details', 'quote-tools');
  card.append(el('summary', '', 'Share on WhatsApp'));
  const verified = offers.filter(o => o.price > 0);
  const rows = [practice ? 'Practice quote · Save Some Cash' : 'Save Some Cash', item.name];
  for (const o of verified) {
    rows.push(o.name + ' · ' + inr(o.price) + ' · ' + detail(o));
  }
  rows.push('Best matching offer · ' + best.name + ' · ' + inr(best.price));
  if (item.onlinePrice && item.link && item.onlinePrice > best.price) {
    rows.push('Listed online at ' + inr(item.onlinePrice) + ' · Difference ' + inr(item.onlinePrice - best.price));
  }
  const copy = el('p', '', rows.join('\n'));
  copy.style.whiteSpace = 'pre-line';
  const catalogueLabel = el('label', '', 'Shopkeeper catalogue script');
  const catalogue = el('textarea');
  catalogue.rows = 3;
  catalogue.maxLength = 1500;
  catalogue.placeholder = 'Optional. Enter a catalogue message using details you have verified.';
  catalogue.setAttribute('aria-label', 'Shopkeeper catalogue script');
  catalogueLabel.append(catalogue);
  const speak = el('button', 'try', 'Create voiceover');
  speak.type = 'button';
  const audio = el('div');
  const share = el('a', 'link', 'Share on WhatsApp');
  share.href = 'https://wa.me/?text=' + encodeURIComponent(copy.textContent);
  share.target = '_blank';
  share.rel = 'noopener noreferrer';
  const language = el('select');
  language.setAttribute('aria-label', 'Catalogue language');
  for (const lang of status.languages || []) language.add(new Option(lang.name, lang.code));
  language.value = $('lang').value || 'hi-IN';
  const localise = el('button', 'try', 'Translate catalogue');
  localise.type = 'button';
  localise.onclick = () => busy(localise, 'Translating…', async () => {
    const lang = language.value;
    let script = rows.join('\n');
    if (lang !== 'en-IN') {
      const translation = await api('/api/translate', {summary:script, lang});
      recordStep('Mayura', 'Catalogue translated', lang, translation.ms);
      script = translation.text;
    }
    if (lang !== language.value) return;
    copy.textContent = script;
    share.href = 'https://wa.me/?text=' + encodeURIComponent(script);
    audio.replaceChildren();
    speak.disabled = false;
  });
  language.onchange = () => {
    speak.disabled = language.value !== 'en-IN';
    copy.textContent = rows.join('\n');
    share.href = 'https://wa.me/?text=' + encodeURIComponent(copy.textContent);
    audio.replaceChildren();
  };
  language.onchange();
  speak.onclick = () => busy(speak, 'Creating audio…', async () => {
    const lang = language.value, script = catalogue.value.trim() || copy.textContent;
    const catalogueSnapshot = catalogue.value;
    const result = await api('/api/narrate', {lang, script});
    if (language.value !== lang || catalogue.value !== catalogueSnapshot || (!catalogueSnapshot.trim() && copy.textContent !== script)) return;
    recordStep('Bulbul', 'Quote audio ready', lang, result.ms);
    const player = el('audio');
    player.controls = true;
    player.src = 'data:audio/wav;base64,' + result.audio;
    const download = el('a', 'link', 'Download voiceover');
    download.href = player.src;
    download.download = 'shop-quote-' + lang + '.wav';
    const shareAudio = el('button', 'link', 'Share audio');
    shareAudio.type = 'button';
    const bytes = Uint8Array.from(atob(result.audio), character => character.charCodeAt(0));
    const file = new File([bytes], download.download, { type: 'audio/wav' });
    shareAudio.hidden = !navigator.canShare?.({ files: [file] });
    shareAudio.onclick = async () => {
      try { await navigator.share({ files: [file], title: 'Shop quote voiceover' }); }
      catch (error) { if (error.name !== 'AbortError') fail(new Error('Sharing failed. Download the audio and attach it in WhatsApp.')); }
    };
    audio.replaceChildren(el('p', '', 'Sarvam Content Studio voiceover · Bulbul · ' + lang + ' · ' + result.ms + ' ms'), player, download, shareAudio);
  });
  card.append(copy, language, localise, catalogueLabel, speak, audio, share);
  return card;
}

function quoteTools(shop) {
  const panel = el('div', 'quote-tools');
  const language = el('select');
  language.setAttribute('aria-label', 'Translate quote and summary for ' + shop.name);
  for (const l of status.languages || []) {
    if (l.code !== 'en-IN') language.add(new Option(l.name, l.code));
  }
  language.value = [$('lang').value, shop.lang, 'hi-IN'].find(code => code && code !== 'en-IN');
  const translate = el('button', 'link', 'Translate quote & summary');
  translate.type = 'button';
  const output = el('p');
  output.setAttribute('aria-live', 'polite');
  const trace = shop.extraction;
  const evidence = el('details', 'evidence');
  evidence.append(el('summary', '', 'Review call evidence'));
  evidence.append(el('p', '', [shop.origin || (shop.practice ? 'Browser practice' : shop.test ? 'Test line' : 'Shop call'),
    shop.lang, shop.quoteSource, Number.isFinite(shop.seconds) ? shop.seconds + ' s' : ''].filter(Boolean).join(' · ')));
  const replies = (shop.latency || []).filter(Number.isFinite);
  if (replies.length) evidence.append(el('p', '', 'Time from end of speech to first audio · ' + replies.map(ms => ms + ' ms').join(', ')));
  for (const row of shop.activity || []) {
    const clock = new Date(row.at).toLocaleTimeString('en-IN');
    evidence.append(el('p', '', [clock, row.service, row.lang, row.result, Number.isFinite(row.ms) ? row.ms + ' ms' : ''].filter(Boolean).join(' · ')));
  }
  panel.append(evidence);
  const origin = trace ? trace.model + ' · ' + trace.ms + ' ms' + (trace.recovered ? ' · Price recovered from transcript' : ' · Price checked against transcript') : shop.origin || 'Shop transcript · extraction method unavailable';
  panel.append(el('small', '', origin + ' · Review the transcript for price, stock and warranty.'));
  const price = shop.result.final_price;
  const summary = (price ? 'Shop quote: ' + price + ' rupees. ' : 'No confirmed price. ') + detail(shop);
  panel.append(el('p', '', summary), language, translate, output);
  language.onchange = () => { output.textContent = ''; };
  translate.onclick = async () => {
    translate.disabled = language.disabled = true;
    const lang = language.value;
    output.textContent = 'Translating…';
    try {
      const result = await api('/api/translate', { summary: summary.slice(0, 1000), lang });
      recordStep('Mayura', 'Translated ' + shop.name, lang, result.ms);
      output.textContent = result.text + ' · Mayura · ' + lang + ' · ' + result.ms + ' ms';
    } catch (e) { output.textContent = e.message; }
    finally { translate.disabled = language.disabled = false; }
  };
  return panel;
}

function discussion(shop) {
  const block = el('div', 'quote-tools');
  block.append(el('strong', '', 'Discussion summary'), el('p', '', detail(shop) || 'No confirmed terms yet.'));
  if (shop.result?.final_price) block.append(el('p', '', 'Quoted price · ' + inr(shop.result.final_price)));
  if (shop.result?.matches === false) block.append(el('p', '', 'Does not meet your requirements.'));
  if (shop.result?.in_stock === 'unknown') block.append(el('p', '', 'Availability unconfirmed.'));
  const replies = shop.lines.filter(l => l.who === 'shop' && !l.aside);
  const reopening = replies.find(l => /khulegi|खुलेगी|khulega|खुलेगा|reopen|open again/i.test(l.text));
  if (reopening) block.append(el('p', '', 'Reopening · ' + reopening.text));
  const delivery = replies.findLast(l => /delivery|डिलीवरी|भेज|bhej|pickup/i.test(l.text));
  if (delivery) block.append(el('p', '', 'Delivery or pickup · ' + delivery.text));
  block.append(el('strong', '', 'Transcript'));
  return block;
}

function drawLines() {
  if (session?.active || (session && !open)) return renderPractice();
  const s = hunt.shops.find(x => x.id === open);
  $('who').textContent = s ? s.name : 'Conversation';
  const box = $('lines');
  const stuck = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  if (!s?.lines.length) return box.replaceChildren(el('p', 'empty', s ? 'Nothing said yet.' : 'Every call shows up here, word by word, as it happens.'));
  box.replaceChildren(...s.lines.map(l => el('div', `l ${l.who}`, l.text)));
  if (s.result) box.prepend(quoteTools(s), discussion(s));
  if (stuck) box.scrollTop = box.scrollHeight;
}
async function ringShops(shopIds) {
  fail();
  if (!canDial()) return testShops(shopIds);
  try {
    if ($('name').value.trim() !== hunt.product.name) throw new Error('The product name changed. Update the product field and find shops again before calling.');
    await api(`/api/hunts/${hunt.id}/call`, { preferences: purchase(), shopIds, code: TEAM ? $('code').value.trim() : '', name: hunt.product.name });
    return true;
  } catch (e) { fail(e); $('error').scrollIntoView({ block: 'center' }); }
}
$('callall').onclick = () => {
  const ids = toCall(hunt).slice(0, selectionLimit()).map(s => s.id);
  if (!canDial()) return testShops(ids);
  if (confirm('Our AI will phone these shops now:\n\n' + ids.map(id => hunt.shops.find(s => s.id === id).name).join('\n'))) ringShops(ids);
};

$('playshop').onclick = () => testShops(picked.size ? [...picked] : toCall(hunt).slice(0, 3).map(s => s.id));

// ---- talk to it from the browser ----
let hangUp = () => {};
$('hang').onclick = () => session?.finish ? session.finish() : hangUp();
const decodeMu = b => { const u = ~b & 255, t = (((u & 15) << 3) + 132) << ((u & 112) >> 4); return (u & 128 ? 132 - t : t - 132) / 32768; };
async function talk(shopId = "", round = null) {
  hangUp();
  const position = round?.index;
  let mic;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch { throw new Error('We need your microphone for this. Allow it in the browser and try again.'); }
  if (round && (session !== round || !round.active || round.index !== position)) { mic.getTracks().forEach(t => t.stop()); return; }
  const ctx = new AudioContext();
  try {
    await ctx.audioWorklet.addModule('/mic.js');
  } catch (error) {
    mic.getTracks().forEach(t => t.stop());
    await ctx.close();
    throw error;
  }
  if (round && (session !== round || !round.active || round.index !== position)) {
    mic.getTracks().forEach(t => t.stop());
    ctx.close();
    return;
  }
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/practice?hunt=${hunt.id}&shop=${encodeURIComponent(shopId)}&round=${round?.key || ""}`);
  ws.binaryType = 'arraybuffer';
  const node = new AudioWorkletNode(ctx, 'mic');
  ctx.createMediaStreamSource(mic).connect(node);
  node.port.onmessage = e => ws.readyState === 1 && ws.send(e.data);
  let at = 0, playing = new Set();
  ws.onmessage = e => {
    if (typeof e.data !== 'string') {
      const b = new Uint8Array(e.data), buf = ctx.createBuffer(1, b.length, 8000), ch = buf.getChannelData(0);
      for (let i = 0; i < b.length; i++) ch[i] = decodeMu(b[i]);
      const src = ctx.createBufferSource();
      src.buffer = buf; src.connect(ctx.destination);
      at = Math.max(ctx.currentTime + 0.03, at);
      src.start(at); at += buf.duration;
      playing.add(src); src.onended = () => playing.delete(src);
      return;
    }
    const m = JSON.parse(e.data);
    if (round && m.type === 'settled') round.result = m.result || {};
    if (round && m.type === 'end') {
      $('disconnect').disabled = true;
      phase('Checking quote');
      mic.getTracks().forEach(t => t.stop());
    }
    if (m.type === 'clear') { playing.forEach(s => s.stop()); playing.clear(); at = 0; }
    if (m.type === 'activity') recordStep(m.service, m.result, m.lang, m.ms);
    if (m.type === 'latency') $('micnote').textContent = `Answered in ${(m.ms / 1000).toFixed(1)} s`;
  };
  $('mic').hidden = false;
  $('micnote').textContent = "You're the shopkeeper. Say hello.";
  open = shopId ? 'you-' + shopId : 'you';
  hangUp = () => { hangUp = () => {}; ws.close(); mic.getTracks().forEach(t => t.stop()); ctx.close(); $('mic').hidden = true; };
  let began = false;
  ws.onopen = () => {
    began = true;
    if (round && session === round && round.active) connected(round);
  };
  if (round) round.finish = () => {
    if (ws.readyState !== 1) return ws.close();
    $('disconnect').disabled = true;
    phase('Checking quote');
    mic.getTracks().forEach(t => t.stop());
    ws.send('finish');
  };
  ws.onclose = () => {
    if (round && (session !== round || round.index !== position || !round.active)) return;
    hangUp();
    if (round) {
      if (session !== round || !round.active) return;
      if (round.result) return completeShop(round, round.result);
      phase('Disconnected');
      $('disconnect').disabled = false;
      $('disconnect').textContent = 'Skip shop';
      round.finish = () => completeShop(round, {});
    }
    if (!began) fail(new Error('No free conversations right now. You may have used yours for today, or the line is busy. Try again later.'));
  };
  $('talk').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

$('explain').onclick = () => $('guide').showModal();

function canDial() {
  return !!status.phone && !status.shut;
}

function testShops(ids, item = hunt?.product) {
  if (session?.active) return $('talk').scrollIntoView({ block: 'center' });
  if (ids.length && $('name').value.trim() && $('name').value.trim() !== item.name) return fail(new Error('Update the product field and find shops again to practise with a new item.'));
  const shops = ids.length ? ids.map(id => hunt.shops.find(s => s.id === id)) : [{ id: '', name: 'Sharma Stores' }];
  if (!shops.length || shops.some(s => !s)) return fail(new Error('Select a shop first.'));
  const dialog = $('testshop');
  $('testinfo').textContent = item.name + ' · ' + (status.voice ? 'Speak into your microphone.' : 'Voice is offline. Type the shopkeeper’s price.') +
    ' You’ll play ' + (shops.length === 1 ? 'one shopkeeper.' : shops.length + ' shopkeepers, one at a time. Hang up to move to the next shop.');
  $('beginRound').onclick = () => {
    let limits;
    try { limits = purchase(); }
    catch (err) { dialog.close(); fail(err); return; }
    if (ids.length && hunt.preferences && JSON.stringify(hunt.preferences) !== JSON.stringify(limits)) {
      dialog.close();
      return fail(new Error('Your requirements changed. Find shops again to start a fresh comparison.'));
    }
    dialog.close();
    resetPractice();
    const round = session = {
      key: crypto.randomUUID(), item, limits, shops, index: 0, active: true,
      history: [], best: null, voice: !!status.voice,
    };
    $('result').hidden = false;
    $('round').hidden = false;
    $('talk').scrollIntoView({ behavior: 'smooth', block: 'center' });
    startShop(round);
  };
  dialog.showModal();
}

function resetPractice() {
  if (!session) return;
  clearTimeout(session.timer);
  session = null;
  hangUp();
  $('round').hidden = $('roundButtons').hidden = $('quoteForm').hidden = true;
  $('compare').hidden = true;
}

function phase(label) {
  $('phase').textContent = label;
  $('phase').classList.toggle('dialling', label === 'Ringing');
}

function renderPractice() {
  const r = session, shop = r.shops[r.index];
  if (r.active) $('practiceCard')?.remove();
  $('sequence').textContent = r.active ? 'Shop ' + (r.index + 1) + ' of ' + r.shops.length : 'Practice results';
  $('who').textContent = r.active ? shop.name : 'Price comparison';
  $('progressShops').replaceChildren(...r.shops.map((s, i) => {
    const chip = el('span', i < r.history.length ? 'checked' : i === r.index && r.active ? 'now' : '', i + 1);
    chip.title = s.name;
    return chip;
  }));
  $('dealbest').textContent = r.best ? 'Best confirmed · ' + inr(r.best.price) + ' · ' + r.best.name : 'No confirmed offer yet';
  const box = $('lines');
  const lines = r.voice ? hunt.shops.find(s => s.id === (shop.id ? 'you-' + shop.id : 'you'))?.lines || [] : r.lines;
  box.replaceChildren(...lines.map(l => el('div', 'l ' + l.who, l.text)));
  if (r.active && !lines.length) box.append(el('p', 'empty', 'Waiting for the shopkeeper…'));
  box.scrollTop = box.scrollHeight;
  if (!r.active && r.best && $('dealbest').dataset.round !== r.key) {
    $('dealbest').dataset.round = r.key;
    const card = offerCard(r.item, r.history, r.best, true);
    card.id = 'practiceCard';
    $('review').before(card);
  }
  if ($('review').childElementCount === r.history.length && $('review').dataset.round === r.key) return;
  $('review').dataset.round = r.key;
  $('review').replaceChildren(...r.history.map(entry => {
    const d = el('details', 'pastshop');
    d.open = entry.expanded;
    d.ontoggle = () => { entry.expanded = d.open; };
    d.append(el('summary', '', entry.name + ' · ' + (entry.result?.final_price ? inr(entry.result.final_price) + (entry.price ? '' : ' quoted · match or budget not confirmed') : 'No price captured')));
    d.append(quoteTools(entry));
    d.append(discussion(entry));
    for (const l of entry.lines) d.append(el('p', '', (l.who === 'shop' ? 'Shop: ' : 'Buyer: ') + l.text));
    return d;
  }));
}

function startShop(r) {
  if (session !== r || !r.active) return;
  const shop = r.shops[r.index];
  r.result = null;
  if (r.voice) {
    const previous = hunt.shops.find(s => s.id === (shop.id ? 'you-' + shop.id : 'you'));
    if (previous) previous.lines = [];
  }
  r.connected = false;
  $('micnote').textContent = 'You play the shopkeeper. Say hello.';
  r.lines = [];
  r.quote = null;
  r.bid = null;
  r.claimed = false;
  r.offers = [];
  r.finish = () => completeShop(r, {});
  $('shopQuote').value = '';
  $('agree').hidden = $('quoteForm').hidden = true;
  $('roundButtons').hidden = false;
  $('disconnect').disabled = false;
  $('disconnect').textContent = 'Hang up';
  phase('Ringing');
  renderPractice();
  if (r.voice) {
    const position = r.index;
    talk(shop.id, r).catch(e => {
      if (session !== r || r.index !== position || !r.active) return;
      fail(e);
      phase('Microphone unavailable');
      $('disconnect').textContent = 'Skip shop';
    });
  } else {
    r.timer = setTimeout(() => {
      if (session !== r || !r.active) return;
      connected(r);
      r.lines.push({ who: 'us', text: 'Hello, is this ' + shop.name + '? What’s your price for ' + r.item.name + '?' });
      $('quoteForm').hidden = false;
      $('shopQuote').focus({ preventScroll: true });
      renderPractice();
    }, 800);
  }
}

function connected(r) {
  r.connected = true;
  phase('Connected');
  r.timer = setTimeout(() => { if (session === r && r.active) phase('Live transcript'); }, 650);
}

$('quoteForm').onsubmit = event => {
  event.preventDefault();
  const r = session;
  if (!r?.active || r.voice || !r.connected || r.agreed) return;
  const field = $('shopQuote');
  if (!field.reportValidity()) return;
  const price = field.valueAsNumber;
  const prior = r.best?.price;
  if (r.claimed) return;
  r.lines.push({ who: 'shop', text: inr(price) });
  r.quote = Math.min(r.quote ?? Infinity, price);
  const facts = { preferences: r.limits, onlinePrice: r.item.onlinePrice, rival: r.best };
  const bid = nextOffer(facts, [r.quote], r.offers);
  const reference = prior && prior < r.quote && !r.offers.length && bid && bid < prior ? 'Another shop quoted ' + inr(prior) + '. ' : '';
  r.bid = bid;
  if (bid) r.offers.push(bid);
  const answer = bid ? reference + 'Could you do ' + inr(bid) + '?' :
    r.quote > r.limits.max ? 'Thanks, that’s over budget. I’ll pass.' : 'Thanks, I’ve noted your price of ' + inr(r.quote) + '.';
  r.lines.push({ who: 'us', text: answer });
  $('agree').hidden = !bid;
  $('agree').textContent = bid ? 'Accept ' + inr(bid) : '';
  field.value = '';
  renderPractice();
};
$('agree').onclick = () => {
  const r = session;
  if (!r?.bid || !r.active) return;
  r.quote = r.bid;
  r.claimed = true;
  r.bid = null;
  $('quoteForm').hidden = true;
  r.lines.push({ who: 'shop', text: 'Agreed at ' + inr(r.quote) + '.' }, { who: 'us', text: 'Thank you. I’ll pass that on.' });
  $('agree').hidden = true;
  renderPractice();
};
$('disconnect').onclick = () => {
  const r = session;
  if (!r?.active) return;
  clearTimeout(r.timer);
  if (r.voice) return r.finish();
  completeShop(r, { final_price: r.quote, in_stock: 'yes', matches: true });
};
$('cancelRound').onclick = () => {
  if (!session) return;
  session.active = false;
  clearTimeout(session.timer);
  session.finish = null;
  hangUp();
  $('roundButtons').hidden = $('quoteForm').hidden = true;
  phase('Stopped');
  renderPractice();
};
function completeShop(r, result) {
  if (session !== r || !r.active) return;
  clearTimeout(r.timer);
  const shop = r.shops[r.index];
  const lines = r.voice ? hunt.shops.find(s => s.id === (shop.id ? 'you-' + shop.id : 'you'))?.lines || [] : r.lines;
  const price = result.final_price;
  const matched = price > 0 && (!r.limits.max || price <= r.limits.max) && (!r.limits.min || price >= r.limits.min) && result.in_stock === 'yes' && (!r.limits.notes || result.matches === true);
  const source = hunt.shops.find(s => s.id === (shop.id ? 'you-' + shop.id : 'you'));
  if (source?.extraction) recordStep(source.extraction.model, 'Read quote for ' + shop.name, source.lang, source.extraction.ms);
  r.history.push({ name: shop.name, lines, result, extraction: source?.extraction, activity: source?.activity, latency: source?.latency, seconds: source?.seconds, quoteSource: source?.quoteSource, origin: r.voice ? 'Browser voice transcript' : 'Typed practice quote', lang: source?.lang || hunt.lang, price: matched ? price : null });
  if (matched && (!r.best || price < r.best.price)) r.best = { name: shop.name, price };
  $('quoteForm').hidden = true;
  $('disconnect').disabled = true;
  phase('Disconnected');
  renderPractice();
  r.timer = setTimeout(() => {
    if (session !== r || !r.active) return;
    if (!(matched && r.limits.below && price <= r.limits.below) && r.index + 1 < r.shops.length) {
      r.index++;
      startShop(r);
    } else {
      r.active = false;
      $('roundButtons').hidden = true;
      open = null;
      phase('Complete');
      r.lines = [];
      renderPractice();
      watched = true;
      drawComparison();
    }
  }, 700);
}

// Opening a saved example fills the form only. The buyer starts the search.
function chooseProductMode(upload) {
  $('form').hidden = $('demoRow').hidden = $('practice').hidden = $('selectBill').hidden = upload;
  $('selectProduct').hidden = !upload;
  if (upload) $('demoFeedback').textContent = '';
  $('bill').hidden = !upload;
  $('selectProduct').setAttribute('aria-pressed', String(!upload));
  $('selectBill').setAttribute('aria-pressed', String(upload));
  fail();
}
$('selectProduct').onclick = () => chooseProductMode(false);
$('selectBill').onclick = () => chooseProductMode(true);
$('sample').onclick = () => {
  if (session?.active) return $('talk').scrollIntoView({ block: 'center' });
  fillSparx();
  $('more').open = true;
  $('demoFeedback').textContent = 'Example filled in. Press Find my shop.';
  $('find').scrollIntoView({block:'nearest', behavior:'smooth'});
};

function fillSparx() {
  clearTimeout(typing);
  asked++;
  spot = null;
  closeList();
  fail();
  $('input').value = 'https://www.amazon.in/SPARX-mens-SF0014G-Navygrey-Flip-flop/dp/B00IZ932WG';
  invalidateProduct();
  purchaseFor = $('input').value;
  $('area').value = '110023';
  $('radius').value = '10';
  $('lang').value = '';
  drawLangs();
  $('dictation').textContent = '';
  $('notes').value = 'Blue men’s flip-flops only. Any UK size from 8 to 12 works. Ask if they can deliver today. If delivery is unavailable, tell them that I or a friend will pick up the pair.';
  resetMaximum();
  $('budget-max').value = '304';
  $('budget-below').value = '280';
}

if (location.hash === '#sparx' || ['127.0.0.1','localhost','[::1]'].includes(location.hostname)) fillSparx();
window.addEventListener('hashchange', () => {
  if (location.hash === '#sparx' && !session?.active) fillSparx();
});
