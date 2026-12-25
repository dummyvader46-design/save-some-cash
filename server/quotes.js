import { prices } from './money.js';

// Corrections are evidence against a price, even when the transcript contains the digits.
export function denied(text) {
  return /(?:nahi+n?|nahin|नहीं|नही|never|didn't|did not|didn’t).{0,22}(?:bata|bola|kaha|बताय|बोला|कहा|say|quote)|(?:nahi|नहीं).{0,10}maine|(?:bata|bol|कहा|बताया).{0,10}(?:nahi|नहीं)/iu.test(text);
}

export function shopPrices(lines) {
  const confirmed = new Set();
  let proposed = [];
  for (const line of lines) {
    if (line.aside || line.who === 'auto') continue;
    const amounts = prices(line.text);
    if (line.who === 'us') {
      // A buyer's comparison or a question about a warranty is not an offer.
      proposed = /amazon|flipkart|online|other (?:store|shop)|another (?:store|shop)|दूसर|ऑनलाइन|और दुकान|और स्टोर|warranty|guarantee|delivery fee/i.test(line.text) ? [] : amounts;
      continue;
    }
    if (line.who !== 'shop') continue;
    // A correction replaces the disputed quote, not every number heard in the sentence.
    const correction = line.text.match(/^(.*?)(?:\bnahi+n?\b|\bnahin\b|नहीं|नही|\bnot\b|\binstead\b|\bi mean\b)[, ।.!]*([\s\S]+)$/iu);
    if (/^(?:teen sau|तीन सौ|three hundred|\d+)\s*(?:nahi+n?|नहीं|no|isn't right)[.!,। ]*$/iu.test(line.text.trim())) {
      for (const n of amounts) confirmed.delete(n);
    } else if (correction && !denied(line.text) && amounts.length) {
      for (const n of prices(correction[1])) confirmed.delete(n);
      const corrected = prices(correction[2]);
      if (corrected.length === 1 && !/^(?:bola|bata|kaha|said|say|quote)/i.test(correction[2])) confirmed.add(corrected[0]);
    } else if (denied(line.text)) {
      for (const n of amounts.length ? amounts : proposed) confirmed.delete(n);
    } else {
      for (const n of amounts) confirmed.add(n);
      if (!amounts.length && proposed.length === 1 && /^(?:yes|okay done|done|agreed|haan|हाँ|ठीक है|theek hai)[.!। ]*$/iu.test(line.text.trim())) {
        confirmed.add(proposed[0]);
      }
    }
    proposed = [];
  }
  return [...confirmed];
}

export function quoteContext(lines, facts) {
  const shop = lines.filter(l => l.who === 'shop' && !l.aside);
  const last = shop.at(-1)?.text || '';
  if (/^(?:nahi+|nahin|नहीं|नही|no)[, ]*(?:nahi+|नहीं|no)?[.!। ]*$/iu.test(last) && prices(lines.filter(l => l.who === 'us').at(-1)?.text || '').length) {
    return { stop: true, instruction: 'The shop rejected the proposal. Never treat that as acceptance. Ask once what they can do, without repeating the bid.' };
  }
  if (/\b(?:adtisso|adtees+o|adhtiso|atthaiso)\b/i.test(last) || (!denied(last) && prices(last).length && /(?:nahi|नहीं|not|instead|rather).*(?:sau|सौ|hundred|\d{3})/iu.test(last))) {
    return { stop: true, instruction: 'The amount sounds ambiguous or corrected. Ask once for the complete price digit by digit. Do not guess or echo any price.' };
  }
  if (/\b(?:fixed price|last price hai|fixed hai|final hai|no discount|no bargaining|firm price|isse kam nahi|कम नहीं होगा|फिक्स है)\b/i.test(last)) {
    return { stop: true, instruction: 'Respect the firm price. Thank the seller and end without another bid or a closing checklist.' };
  }
  if (/^(?:shayad|maybe|शायद|dekhna padega|let me check)[.!। ]*$/iu.test(last.trim())) {
    return { stop: true, instruction: 'They are unsure about stock. Ask them to check the requested variant. No bargaining before availability.' };
  }
  if (/\b(?:what size|kis size|kaun sa size|kaun si size|kya size)\b|किस साइज़|कौन सा साइज/iu.test(last)) {
    return { stop: true, instruction: 'Answer the size question first from the buyer notes. Say the actual permitted range and quantity. If missing ask which sizes are available. No bargaining on this turn.' };
  }
  const deniedNow = denied(last);
  const amounts = shopPrices(lines);
  if (/five minutes|(?:paanch|panch|5|पाँच|पांच)\s*(?:minut|मिनट)/iu.test(last)) {
    return { stop: true, closeHindi: 'जी, कोई बात नहीं। आपका समय देने के लिए शुक्रिया, नमस्ते।', instruction: 'They need several minutes. Thank them and end with [END]. Do not ask them to wait or promise a callback.' };
  }
  const multiple = shop.some(l => prices(l.text).length > 1 && !denied(l.text)) ||
    (amounts.length > 1 && shop.some(l => /size|साइज|साइज़|variant|model|मॉडल/i.test(l.text)));
  if (deniedNow && amounts.length) return { stop: true, closeHindi: 'माफ़ कीजिए, मुझसे गलती हुई। जानकारी के लिए धन्यवाद, नमस्ते।', instruction: 'Apologise for the error, thank them and end with [END]. Do not repeat the disputed number.' };
  if (deniedNow) return { stop: true, instruction: 'Apologise briefly for the mistake. Do not repeat the disputed number. If a valid quote is already known, thank them and end. Otherwise ask once for the correct price.' };
  if (/baar baar|bar bar|बार बार|बार-बार|keep asking|repeating yourself/i.test(last)) {
    return { stop: true, instruction: 'They objected to repetition. Apologise once and stop asking the same question. If a quote is known, thank them and end. No new questions about bills, warranty or stock duration.' };
  }
  if (multiple && amounts.length) {
    const low = Math.min(...amounts);
    const inRange = amounts.filter(n => !(n < facts.preferences?.min || n > facts.preferences?.max));
    return { stop: true, instruction: 'Different variants have separate prices. Never transfer a price from one size or model to another. Do not bid. ' +
      (inRange.length ? 'Use the cheapest matching variant in budget. If its specifications are confirmed, thank them and close.' : 'No price in range. Ask only whether another acceptable variant fits, or thank them and close.') };
  }
  return {};
}
