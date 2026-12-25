const $ = id => document.getElementById(id);
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text ?? '' });
let status = {}, product = null, hunt = null, open = null, events = null, english = null, picked = new Set(), touched = false;

async function api(path, data) {
  const r = await fetch(path, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : {});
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

api('/api/status').then(s => {
  status = s;
  for (const l of s.languages) $('lang').add(new Option(l.name, l.code));
}).catch(fail);

async function readProduct() {
  const v = $('input').value.trim();
  if (!v) { $('input').focus(); throw new Error('Tell us what you want to buy first.'); }
  product = await api('/api/product', { input: v });
  $('name').value = product.name;
  $('photo').hidden = !product.image;
  if (product.image) $('photo').src = product.image;
  $('online').textContent = product.onlinePrice ? `${product.source} price: ${inr(product.onlinePrice)}` : 'No online price yet, so it will bargain without one.';
}
function follow(h) {
  events?.close();
  picked = new Set(); touched = false; open = null; english = null;
  show(h);
  $('result').hidden = false;
  events = new EventSource(`/api/hunts/${h.id}/events`);
  events.onmessage = e => show(JSON.parse(e.data));
}
$('form').onsubmit = e => {
  e.preventDefault();
  busy($('find'), 'Looking…', async () => {
    if (!$('area').value.trim()) { $('area').focus(); throw new Error('Tell us your area, like "Koramangala, Bengaluru".'); }
    await readProduct();
    follow(await api('/api/hunts', { product, area: $('area').value, radiusKm: $('radius').value, lang: $('lang').value }));
    $('result').scrollIntoView({ behavior: 'smooth' });
  });
};
$('practice').onclick = () => busy($('practice'), 'getting ready…', async () => {
  if (!status.voice) throw new Error('The voice is not switched on yet on this server.');
  await readProduct();
  follow(await api('/api/practice', { product, lang: $('lang').value || 'hi-IN' }));
  await talk();
});

const LABEL = { ready: 'Ready to call', 'no phone': 'No phone number listed', ringing: 'Ringing', talking: 'On the call', reading: 'Noting the price', done: 'Call finished', 'no answer': 'No answer' };
function detail(s) {
  if (s.state === 'skipped') return s.skipped;
  if (s.state === 'ready' && s.fits === false) return 'May not sell this';
  const r = s.result;
  if (!r || ['ringing', 'talking', 'reading'].includes(s.state)) return LABEL[s.state] + (s.heardPrice && s.state === 'talking' ? `, they said ${inr(s.heardPrice)}` : '');
  const bits = [{ yes: 'In stock', no: 'Not in stock', can_arrange: 'Can arrange it' }[r.in_stock]];
  if (r.first_price > r.final_price) bits.push(`down from ${inr(r.first_price)}`);
  if (r.gst_bill) bits.push('GST bill');
  if (r.warranty) bits.push('warranty');
  return [bits.filter(Boolean).join(', '), r.note].filter(Boolean).join('. ');
}
function show(h) {
  hunt = h;
  $('message').hidden = !h.message;
  $('message').textContent = h.message;
  const b = h.best;
  $('best').hidden = !b;
  if (b) $('best').replaceChildren(el('span', '', `Best: ${b.name}`), el('b', '', inr(b.price)), el('span', '', b.saved > 0 ? `${inr(b.saved)} less than online` : b.bargained > 0 ? `${inr(b.bargained)} bargained off` : 'online is still cheaper or the same'));
  if (!touched) h.shops.filter(s => s.state === 'ready' && !s.practice && s.fits !== false).slice(0, 5).forEach(s => picked.add(s.id));
  const live = h.shops.find(s => s.state === 'talking');
  if (live && (!open || h.shops.find(s => s.id === open)?.state !== 'talking')) open = live.id;
  $('shops').replaceChildren(...h.shops.map(s => {
    const row = el('div', `shop${s.id === open ? ' open' : ''}${b?.shopId === s.id ? ' win' : ''}`);
    const box = Object.assign(el('input'), { type: 'checkbox', checked: picked.has(s.id), disabled: !s.phone || h.state === 'calling', hidden: !!s.practice });
    box.setAttribute('aria-label', `Call ${s.name}`);
    box.onclick = e => { e.stopPropagation(); touched = true; box.checked ? picked.add(s.id) : picked.delete(s.id); show(hunt); };
    const name = el('strong', '', s.name);
    const sub = el('span', 'sub');
    sub.append(el('span', ['ringing', 'talking'].includes(s.state) ? 'live' : '', detail(s)));
    if (!s.practice) sub.append(` · ${s.km} km${s.rating ? ` · ${s.rating}★` : ''}`);
    row.append(box, name, el('span', 'price', s.result?.final_price ? inr(s.result.final_price) : ''), sub);
    row.onclick = () => { open = s.id; english = null; show(hunt); };
    return row;
  }));
  const real = h.shops.some(s => s.phone);
  $('callbar').hidden = !real || h.state === 'calling';
  $('codebox').hidden = !status.phone;
  $('call').disabled = !status.phone || !picked.size;
  $('call').textContent = `Call ${picked.size} shop${picked.size === 1 ? '' : 's'}`;
  $('callnote').textContent = !status.phone ? 'The phone line is not connected on this server yet.' : status.test ? 'Test mode: every call rings the test phone, not the shop.' : 'These are real calls to real shops.';
  drawLines();
}
function drawLines() {
  const s = hunt.shops.find(x => x.id === open);
  $('who').textContent = s ? s.name : 'Conversation';
  $('translate').hidden = !s?.lines.length || s.state === 'talking' || !status.voice;
  const box = $('lines');
  const stuck = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  if (!s?.lines.length) return box.replaceChildren(el('p', 'empty', s ? 'Nothing said yet.' : 'Every call shows up here, word by word, as it happens.'));
  box.replaceChildren(...s.lines.map((l, i) => {
    const d = el('div', `l ${l.who}`, l.text);
    if (english?.[i] && english[i] !== l.text) d.append(el('small', '', english[i]));
    return d;
  }));
  if (stuck) box.scrollTop = box.scrollHeight;
}
$('translate').onclick = () => busy($('translate'), 'Translating…', async () => {
  english = await api(`/api/hunts/${hunt.id}/translate`, { shopId: open, to: 'en-IN' });
  drawLines();
});
$('call').onclick = async () => {
  fail();
  try {
    await api(`/api/hunts/${hunt.id}/call`, { shopIds: [...picked], code: $('code').value, name: $('name').value });
  } catch (e) { fail(e); $('error').scrollIntoView({ block: 'center' }); }
};

// ---- talk to it from the browser ----
let hangUp = () => {};
$('hang').onclick = () => hangUp();
const decodeMu = b => { const u = ~b & 255, t = (((u & 15) << 3) + 132) << ((u & 112) >> 4); return (u & 128 ? 132 - t : t - 132) / 32768; };
async function talk() {
  hangUp();
  let mic;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch { throw new Error('We need your microphone for this. Allow it in the browser and try again.'); }
  const ctx = new AudioContext();
  await ctx.audioWorklet.addModule('/mic.js');
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/practice?hunt=${hunt.id}`);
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
    if (m.type === 'clear') { playing.forEach(s => s.stop()); playing.clear(); at = 0; }
    if (m.type === 'latency') $('micnote').textContent = `Answered in ${(m.ms / 1000).toFixed(1)} s`;
  };
  $('mic').hidden = false;
  $('micnote').textContent = "You're the shopkeeper. Say hello.";
  open = 'you';
  hangUp = () => { hangUp = () => {}; ws.close(); mic.getTracks().forEach(t => t.stop()); ctx.close(); $('mic').hidden = true; };
  ws.onclose = () => hangUp();
  $('talk').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
