// One test call to your own phone, through the site's public API. You play the shopkeeper.
//   npm run test-call -- "iPhone 16 128 GB" "Koramangala, Bengaluru"
// Needs only TEST_CODE in .env. It can't ring a shop: the site refuses a test call unless the code is a tester's.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url).pathname);
} catch {} // no .env: use what the environment has
const [product, area] = process.argv.slice(2), code = process.env.TEST_CODE;
const site = (process.env.SITE_URL || 'https://save-some-cash.13-207-128-220.sslip.io').replace(/\/$/, '');
const stop = m => (console.error(m), process.exit(1));
if (!product || !area) stop('Use: npm run test-call -- "product" "area, city"');
if (!code) stop('Put your code in .env first, as TEST_CODE=...');
if (!/^https:|^http:\/\/(localhost|127\.0\.0\.1)[:/]?/.test(site)) stop('SITE_URL must start with https://, so nobody can read your code on the way.');

const wait = ms => new Promise(r => setTimeout(r, ms));
async function ask(tool, args, key = code) {
  const r = await fetch(`${site}/api/v1/${tool}`, { method: 'POST', signal: AbortSignal.timeout(60000), headers: { 'content-type': 'application/json', ...(key && { authorization: `Bearer ${key}` }) }, body: JSON.stringify(args) })
    .catch(() => stop(`Could not reach ${site}`));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) stop(j.error || `The site answered ${r.status}.`);
  return j;
}
console.log(`Looking for ${product} near ${area}...`);
let s = await ask('find_shops', { product, area });
const search_id = s.search_id;
for (let i = 0; i < 8 && s.state === 'searching'; i++) s = await ask('get_search', { search_id, wait_seconds: 25 });
const shop = s.shops.find(x => x.can_call);
if (!shop) stop(s.message || 'No shop with a phone number there. Try another area.');
await ask('call_shops', { search_id, shop_ids: [shop.shop_id], test: true }, code);
console.log(`Ringing YOUR phone. Pick up as the shopkeeper of "${shop.name}".\n`);

const WHO = { us: 'Agent', shop: 'You', auto: 'Recording' };
let shown = 0, was = '';
for (const end = Date.now() + 15 * 60e3; Date.now() < end; await wait(2000)) {
  const c = await ask('get_conversation', { search_id, shop_id: shop.shop_id });
  if (c.status !== was && c.status === 'queued') console.log('(waiting for a free line)');
  was = c.status;
  const over = !['queued', 'ringing', 'talking'].includes(c.status);
  for (const l of c.lines.slice(shown, over ? undefined : -1)) console.log(`${WHO[l.who]}: ${l.text}`), shown++; // the newest line may still be changing
  if (['done', 'no answer', 'skipped'].includes(c.status)) {
    if (c.status === 'done') console.log(`\nCall over after ${c.seconds} s. Best price: ${c.result?.final_price ? '₹' + c.result.final_price.toLocaleString('en-IN') : 'none given'}.`);
    else console.log(c.status === 'skipped' ? (await ask('get_search', { search_id })).shops.find(x => x.shop_id === shop.shop_id).why_not_called : 'Nobody picked up.');
    process.exit(0);
  }
}
stop('Gave up waiting for the call to end.');
