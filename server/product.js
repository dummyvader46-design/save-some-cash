// A pasted Amazon/Flipkart link (or just a name) -> what to ask shops for, and the online price to beat.
const HOSTS = /^(?:[a-z0-9-]+\.)*(?:amazon\.in|amazon\.com|amzn\.in|amzn\.to|amzn\.eu|flipkart\.com|fkrt\.(?:it|cc|co))$/i;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';

const decode = s =>
  String(s || '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
const rupees = s => Math.round(+String(s || '').replace(/[^\d.]/g, '')) || null;
export const allowedLink = u => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !x.port && HOSTS.test(x.hostname) ? x : null;
  } catch {
    return null;
  }
};
// how a person would say it on the phone: no brackets, no spec tail
export function spokenName(title) {
  const full = decode(title);
  // Keep a compound category when a listing has a long marketing prefix.
  const fryer = full.match(/\bair[ -]?fryers?\b/i);
  if (fryer && !/\b(?:liners?|replacement|basket only|accessor(?:y|ies)|paper sheets?|silicone moulds?)\b/i.test(full)) {
    const brand = full.split(/\s+/)[0];
    const capacity = full.match(/\b\d+(?:\.\d+)?\s*(?:l|ltr|litres?|liters?)\b/i)?.[0];
    const prefix = fryer.index && !/^(?:the|a|new|buy|best|air|men|women|amazon|online|digital|electric|automatic|smart|large|compact)$/i.test(brand) ? brand : '';
    return [prefix, 'air fryer', capacity].filter(Boolean).join(' ');
  }

  let t = decode(title).split(/\s[|:–]\s|\||: |; /)[0];
  const spec = (t.match(/\b\d+\s?(?:GB|TB|L|Litres?|kg|inch(?:es)?|Ton|W)\b/i) || decode(title).match(/\b\d+\s?(?:GB|TB)\b/i) || [])[0];
  t = t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+with\s.*$/i, '').split(',')[0].replace(/\s+/g, ' ').trim();
  const words = t.split(' ').slice(0, 7).join(' ');
  return spec && !words.toLowerCase().replace(/\s/g, '').includes(spec.toLowerCase().replace(/\s/g, '')) ? `${words} ${spec}` : words;
}
// both sites put the product's name in the link itself: enough to go on when the page can't be read
export function fromSlug(url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const i = parts.findIndex(p => p === 'dp' || p === 'p');
  const slug = i > 0 ? parts[i - 1] : '';
  if (!slug || /^(?:gp|dp|gp-product|product|store|stores|deals|landing-page|ref|b)$/i.test(slug)) return '';
  try { return decodeURIComponent(slug).replace(/[-+]/g, ' ').trim(); }
  catch { return ''; }
}
export function readPage(html, host) {
  let title = '', price = null, image = '';
  if (/flipkart/i.test(host)) {
    for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
      try {
        const p = [].concat(JSON.parse(m[1])).find(x => x.name && x.offers);
        if (p) {
          title = p.name;
          image = [].concat(p.image || [])[0] || '';
          price = rupees([].concat(p.offers)[0]?.price ?? [].concat(p.offers)[0]?.lowPrice);
          break;
        }
      } catch {}
    }
    title ||= (html.match(/<meta[^>]*og:title"[^>]*content="([^"]*)/) || [])[1];
    image ||= (html.match(/<meta[^>]*og:image"[^>]*content="([^"]*)/) || [])[1] || '';
  } else {
    title = (html.match(/id="productTitle"[^>]*>([^<]*)/) || [])[1];
    // only the price to pay: the first rupee sign on the page is often a coupon or an EMI
    const at = html.indexOf('apex-pricetopay-value');
    price = rupees((html.slice(at < 0 ? 0 : at, at < 0 ? undefined : at + 1500).match(/class="a-price-whole">([^<]*)/) || [])[1]);
    image = (html.match(/data-old-hires="(https:[^"]+)/) || [])[1] || '';
  }
  return { title: decode(title), price, image: /^https:/.test(image) ? decode(image) : '' };
}
async function getPage(url) {
  for (let hop = 0; hop < 5; hop++) {
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(9000), headers: { 'user-agent': UA, 'accept-language': 'en-IN,en' } });
    if (r.status >= 300 && r.status < 400) {
      url = allowedLink(new URL(r.headers.get('location'), url)); // a redirect may only lead to the same shops
      if (!url) throw new Error('That link leads somewhere other than Amazon or Flipkart');
      continue;
    }
    if (!r.ok) throw Object.assign(new Error(`the page answered ${r.status}`), { url });
    return { url, html: (await r.text()).slice(0, 6e6) };
  }
  throw new Error('too many redirects');
}
export function isGenericTitle(value) {
  const title = decode(value).replace(/[-_+]+/g,' ').trim();
  return !title || /\b(?:rvs clp|clp landing|landing page|online shopping site|captcha|robot check|access denied|page not found|sorry something went wrong|sign in to continue|enter the characters|something went wrong)\b/i.test(title) ||
    /^(?:(?:amazon(?:\.in|\.com)?|flipkart(?:\.com)?|store|online|buy|shop|products?|offers?|deals?|at|india|home|page|search|results?)\s*)+$/i.test(title) ||
    /^(?:dp|gp|ref|itm[a-z0-9]+|b0[a-z\d]{8}|[0-9]{5,})$/i.test(title);
}

const needProduct = () => new Error('This link doesn’t identify a product. Paste the specific item page or type the product name, brand and model.');
export function resolveListing(url, page = {}) {
  const source = /flip|fkrt/.test(url.hostname) ? 'Flipkart' : 'Amazon';
  const amazon = source === 'Amazon';
  const path = url.pathname;
  const detail = amazon ? /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\/[a-z0-9]+(?:\/|$)/i.test(path) : /\/p\/[^/]+/i.test(path);
  const query = amazon ? url.searchParams.get('k') : url.searchParams.get('q');
  if (/^\/(?:s|search)\/?$/i.test(path) && query?.trim()) {
    const title = decode(query).slice(0, 200);
    if (isGenericTitle(title)) throw needProduct();
    const clean = new URL(path, url.origin);
    clean.searchParams.set(amazon ? 'k' : 'q', title);
    return { title, name: spokenName(title), onlinePrice: null, image: '', link: clean.href, source };
  }
  if (!detail) throw needProduct();
  const fromPage = !isGenericTitle(page.title);
  const title = fromPage ? page.title : fromSlug(url);
  if (isGenericTitle(title)) throw needProduct();
  const name = spokenName(title);
  if (isGenericTitle(name)) throw needProduct();
  return { title, name, onlinePrice: fromPage ? page.price || null : null, image: fromPage ? page.image || '' : '', link: url.origin + path, source };
}

export async function lookUpProduct(input) {
  const text = decode(input).slice(0, 2000);
  if (!text) throw new Error('Paste a link or type a product name');
  const link = (text.match(/https?:\/\/\S+/) || [])[0];
  if (!link && isGenericTitle(text)) throw needProduct();
  if (!link) return { title: text.slice(0, 200), name: spokenName(text), onlinePrice: null, image: '', link: '', source: 'typed' };
  let url = allowedLink(link);
  if (!url) throw new Error('Only Amazon and Flipkart links work here. You can also type the product name.');
  if (/^\/(?:s|search)\/?$/i.test(url.pathname)) return resolveListing(url);
  if (/^\/(?:stores?|b|deals|gp\/browse)(?:\/|$)/i.test(url.pathname) || /(?:rvs[-_]clp|clp[-_]landing|landing[-_]page)/i.test(url.pathname) && !/\/(?:dp|p)\//.test(url.pathname)) throw needProduct();
  const original = url;
  let page = {};
  try {
    const got = await getPage(url);
    url = got.url;
    page = readPage(got.html, url.hostname);
  } catch (e) {
    if (e.url) url = e.url;
  }
  // A consent or error redirect may lose an otherwise useful item slug.
  if (!/\/(?:dp|p|gp\/product|gp\/aw\/d)\//i.test(url.pathname) && /\/(?:dp|p)\//i.test(original.pathname)) return resolveListing(original);
  const item = resolveListing(url, page);
  const tag = original.searchParams.get('tag') || url.searchParams.get('tag');
  if (item.source === 'Amazon' && /(^|\.)amazon\.(in|com)$/i.test(url.hostname) &&
      /^[a-z0-9_-]+-\d{2}$/i.test(tag || '') && item.onlinePrice > 0) {
    item.affiliatePrice = Math.floor(item.onlinePrice);
  }
  return item;
}
