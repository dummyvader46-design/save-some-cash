export function preferences(input = {}) {
  const notes = String(input?.notes ?? '').trim();
  if (notes.length > 600) throw new Error('Keep purchase details to 600 characters or fewer.');
  const result = { notes };
  for (const key of ['min', 'max', 'below']) {
    const value = input?.[key];
    if (value == null || value === '') continue;
    if (!['number', 'string'].includes(typeof value) || !/^\d{1,7}$/.test(String(value)) || +value < 1) throw new Error('Enter positive whole rupees up to ₹99,99,999.');
    result[key] = +value;
  }
  if (result.max && result.below >= result.max) throw new Error('Buy when offered below must be lower than the maximum price.');
  if (result.min > result.max) throw new Error('Minimum price cannot exceed maximum price.');
  if (result.below <= result.min) throw new Error('The alert price must be above the minimum.');
  return result;
}

export function qualifies(p, result) {
  const price = result?.final_price;
  return !!price && result.in_stock !== 'no' && (!p?.notes || result.matches === true) &&
    (!p?.min || price >= p.min) && (!p?.max || price <= p.max);
}

export function priority(p, result) {
  return !!p?.below && qualifies(p, result) && result.in_stock === 'yes' && result.final_price < p.below;
}
