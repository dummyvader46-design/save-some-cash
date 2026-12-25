const $ = id => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text ?? '' });
const inr = n => '₹' + n.toLocaleString('en-IN');
async function ask(tool, args) {
  const r = await fetch('/api/v1/' + tool, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${$('code').value.trim()}` }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? 'That code is not right.' : j.error || 'Something went wrong. Try again.');
  return j;
}
const KIND = { 'browser test': 'Browser test', browser: 'Browser', 'phone test': 'Phone test', shop: 'Shop' };
const WHO = { us: 'Agent', shop: 'Shopkeeper', auto: 'Recording' };
function row(c) {
  const d = el('details', 'past'), s = el('summary');
  s.append(el('b', '', c.product), el('span', 'sub', [c.when, KIND[c.kind], c.started_by, `${c.seconds ?? 0} s`, c.shop_spoke ? c.final_price ? inr(c.final_price) : 'no price' : 'nobody spoke', c.recording && 'recorded'].filter(Boolean).join(' · ')));
  d.append(s);
  d.ontoggle = async () => {
    if (!d.open || d.dataset.full) return;
    d.dataset.full = 1;
    try {
      const full = await ask('get_conversation', { search_id: c.search_id, shop_id: c.shop_id });
      if (full.recording) d.append(Object.assign(el('audio'), { controls: true, preload: 'none', src: new URL(full.recording).pathname + new URL(full.recording).search }));
      const box = el('div', 'lines');
      box.append(...full.lines.map(l => el('div', `l ${l.who}`, `${l.at === undefined ? '' : l.at.toFixed(1) + ' s  '}${WHO[l.who]}: ${l.text}`)));
      d.append(box);
    } catch (e) {
      delete d.dataset.full;
      d.open = false;
      fail(e);
    }
  };
  return d;
}
const fail = e => (($('error').textContent = e?.message || ''), ($('error').hidden = !e));
$('open').onsubmit = async e => {
  e.preventDefault();
  fail();
  try {
    const { calls } = await ask('list_calls', { limit: 100 });
    $('calls').replaceChildren(...(calls.length ? calls.map(row) : [el('p', '', 'No calls in the last 7 days.')]));
  } catch (x) { fail(x); }
};
