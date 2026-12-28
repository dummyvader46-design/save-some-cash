// Every shop's answer side by side, once the calls are over
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text ?? '' });

// shops: { id, name, result, matched, lines, why }. The cheapest matching price first, then other prices, then shops with none
export function compare(shops, online, bestId) {
  const rows = shops.map(({ id, name, result: r, matched, lines, why }) => {
    const last = r?.final_price > 0 ? r.final_price : null;
    const first = r?.first_price > last ? r.first_price : null;
    return { id, name, lines: lines || [], first, last, matched: !!(last && matched), best: !!last && id === bestId,
      stock: r ? { yes: 'In stock', no: 'Not in stock', can_arrange: 'Can arrange it' }[r.in_stock] || 'Stock not confirmed' : '',
      off: first ? first - last : 0, saved: last && online ? online - last : null, why: last ? '' : why || 'No price given',
      terms: r ? [r.gst_bill == null ? 'GST bill not confirmed' : r.gst_bill ? 'GST bill' : 'No GST bill', r.warranty == null ? 'Warranty not confirmed' : r.warranty ? 'Warranty' : 'No warranty'] : [],
      note: String(r?.note || '').trim() };
  });
  const rank = x => (x.best ? 0 : x.matched ? 1 : x.last ? 2 : 3);
  rows.sort((a, b) => rank(a) - rank(b) || (a.last || 0) - (b.last || 0));
  const all = rows.flatMap(x => [x.first, x.last]).concat(rows.some(x => x.last) ? online : null).filter(Boolean);
  const lo = Math.min(...all), hi = Math.max(...all);
  const at = n => (hi > lo ? 6 + ((n - lo) / (hi - lo)) * 88 : 50); // where a price sits on the line, in %
  return { rows, lo: all.length ? lo : null, hi: all.length ? hi : null, online: online || null, at };
}

const opened = new Set(); // conversations left open, so a refresh of the page's data doesn't shut them
export function comparison(shops, { online, bestId, key }) {
  const t = compare(shops, online, bestId);
  const box = el('div', 'cmp');
  const priced = t.rows.filter(x => x.last).length;
  box.append(el('h2', '', 'Price comparison'), el('p', 'small', `${priced} of ${t.rows.length} ${t.rows.length === 1 ? 'shop' : 'shops'} gave a price.` + (t.online && priced ? ` Online it is ${inr(t.online)}.` : '')));
  const table = el('table');
  const head = el('tr');
  for (const h of ['Shop', 'First price', 'Final price', 'Bargaining', 'Bill and terms', 'Conversation']) head.append(Object.assign(el('th', '', h), { scope: 'col' }));
  const thead = el('thead'), body = el('tbody');
  thead.append(head);
  for (const x of t.rows) {
    const tr = el('tr', x.best ? 'win' : x.last && !x.matched ? 'off' : '');
    const cell = (label, ...kids) => { const td = el('td'); td.dataset.label = label; td.append(...kids); tr.append(td); return td; };
    const name = Object.assign(el('th', '', x.name + ' '), { scope: 'row' });
    if (x.best) name.append(el('span', 'tag', 'Best price'));
    if (x.stock) name.append(el('small', '', x.stock));
    tr.append(name);
    cell('First price', x.first || x.last ? inr(x.first || x.last) : '–');
    const last = cell('Final price', x.last ? el('b', '', inr(x.last)) : x.why);
    if (x.saved) last.append(el('small', '', x.saved > 0 ? `${inr(x.saved)} less than online` : `${inr(-x.saved)} more than online`));
    if (x.last && !x.matched && x.stock !== 'Not in stock') last.append(el('small', '', 'Doesn’t fully match your request'));
    const line = el('div', 'track');
    if (x.last) {
      line.setAttribute('role', 'img');
      line.setAttribute('aria-label', (x.first ? `Came down from ${inr(x.first)} to ${inr(x.last)}` : `Stayed at ${inr(x.last)}`) + (t.online ? `. Online ${inr(t.online)}` : ''));
      const put = (cls, left, width) => { const d = el('i', cls); d.style.left = left + '%'; if (width != null) d.style.width = width + '%'; line.append(d); };
      if (t.online) put('online', t.at(t.online));
      if (x.first) put('drop', t.at(x.last), t.at(x.first) - t.at(x.last)), put('first', t.at(x.first));
      put('last', t.at(x.last));
    }
    cell('Bargaining', ...(x.last ? [line, el('small', '', x.off ? `${inr(x.off)} bargained off` : 'Price didn’t move')] : ['–']));
    cell('Bill and terms', ...(x.terms.length ? [x.terms.join(' · '), ...(x.note ? [el('small', '', x.note)] : [])] : ['–']));
    const talk = el('tr', 'said'), said = el('td'), id = key + x.id;
    said.colSpan = 6;
    const lines = el('div', 'lines');
    lines.append(...x.lines.map(l => el('div', `l ${l.who}`, l.text)));
    said.append(lines);
    talk.append(said);
    talk.hidden = !opened.has(id);
    const button = Object.assign(el('button', 'link'), { type: 'button' });
    const label = () => { button.textContent = talk.hidden ? 'Read it' : 'Close'; button.setAttribute('aria-expanded', String(!talk.hidden)); };
    button.setAttribute('aria-label', 'Conversation with ' + x.name);
    button.onclick = () => { talk.hidden = !talk.hidden; talk.hidden ? opened.delete(id) : opened.add(id); label(); };
    label();
    cell('Conversation', x.lines.length ? button : '–');
    body.append(tr, talk);
  }
  table.append(thead, body);
  box.append(table);
  if (priced) {
    const legend = el('p', 'legend');
    legend.append(el('i', 'first'), 'first price', el('i', 'last'), 'final price', ...(t.online ? [el('i', 'online'), 'online price'] : []));
    box.append(legend);
  }
  return box;
}
