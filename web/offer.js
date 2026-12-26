const round = n => (n >= 5000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10);

// facts: { product, onlinePrice, rival: {price} | null, target }
export function nextOffer(facts, quotes, offers) {
  const quote = quotes.at(-1);
  if (!quote || quote < facts.preferences?.min) return null;
  if (offers.length && quote <= offers.at(-1)) return null;
  const best = Math.min(...[facts.onlinePrice, facts.rival?.price, quote].filter(Boolean));
  const { min = 1, max = Infinity, below = Infinity } = facts.preferences || {};
  if (quote <= below && quote <= max && facts.preferences?.below) return null;
  // A competing quote is a ceiling, not permission to bid above a cheaper shop.
  if (facts.rival?.price && facts.rival.price < quote && best === facts.rival.price && !offers.length) {
    const stepDown = best >= 5000 ? 100 : best >= 1000 ? 10 : best >= 100 ? 5 : 1;
    const bid = Math.min(Math.floor((best - 1) / stepDown) * stepDown, max, below - 1);
    return bid >= min ? bid : null;
  }
  const goal = Math.min(facts.target || best * 0.95, max, below - 1);
  if (quote <= goal || offers.length >= 3) return null; // good enough, or asked enough: settle
  const step = [0.93, 0.955, 0.975][offers.length];
  const n = round(Math.max(goal * 0.96, Math.min(best, quote) * step));
  const amount = Math.min(Math.max(min, n), max, below - 1, best - 1);
  return amount >= min && amount > (offers.at(-1) || 0) ? amount : null;
}
