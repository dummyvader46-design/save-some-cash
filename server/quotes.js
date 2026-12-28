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
    // Excluding delivery from an existing quote does not withdraw the item price.
    if (amounts.length === 1 && confirmed.has(amounts[0]) &&
        /delivery|डिलीवरी/i.test(line.text) && /nahi hogi|नहीं होगी|not included|pickup only/i.test(line.text) && !denied(line.text)) continue;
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

// A model may describe a quote in its note but leave the numeric fields empty.
// Recover only direct, unambiguous shop statements, never a buyer bid or a listing.
const PRICE_ASKED = /price|rate|cost|how much|விலை|எவ்வளவு|दाम|कीमत|भाव|कितने|कितना|ಬೆಲೆ|ಎಷ್ಟು|ధర|ఎంత|വില|എത്ര|দাম|কত|ભાવ|કિંમત|કેટલ|किंमत|किती|ਕੀਮਤ|ਕਿੰਨ|ଦାମ|କେତେ/iu;
export function firmQuote(lines) {
  const valid = new Set(shopPrices(lines));
  const quotes = [];
  for (const l of lines) {
    if (l.who !== 'shop' || l.aside) continue;
    const t = l.text;
    const amounts = [...new Set(prices(t))];
    if (new Set(amounts).size > 1 || /per size|different sizes|alag alag|delivery charge|shipping fee|advance|deposit|extra|plus gst|plus tax|online|amazon|flipkart|other shop|another shop|दूसरी दुकान|अलग अलग|अलग-अलग/i.test(t)) return null;
    const n = amounts[0];
    if (!n || !valid.has(n) || denied(t)) continue;
    if (/[?？]|does that work|karoge|kar doge|bata rahe ho|aapne bola|you said|can you|will you/i.test(t)) continue;
    // "ஆ 75,000.": the number alone, when we had just asked what it costs
    const bare = !t.replace(/[\d,.₹!।\s]+/g, ' ').trim().replace(/^(?:ஆ|ஆமா|ஹா|haan|han|ha|ah|aa|ji|yes|sir|sar|हाँ|जी|ಹಾ|ಹೌದು|హా|అవును|ആ|হ্যাঁ|હા|ਹਾਂ|ହଁ|சார்|सर)(?: sir)?$/iu, '').trim();
    const asked = lines.slice(0, lines.indexOf(l)).findLast(x => x.who === 'us' && !x.aside)?.text || '';
    if (!(bare && PRICE_ASKED.test(asked)) && !/(?:rupees?|roobai|rubai|ரூபா|రూపా|ರೂಪಾ|രൂപ|টাকা|taka|રૂપિય|ਰੁਪ|ଟଙ୍କା|தர(?:ேன்|லாம்)|ಕೊಡ|ఇస్తా|ఇవ్వండి|തരാം|দেব|দিন|આપ|ਦੇ ਦ|rupay|rupae|rupye|rupai|रुप|₹|price|daam|rate|total|final|mein de|me de|में दे|दाम|कीमत|लगेंगे|lagenge|hoga)/iu.test(t)) continue;
    quotes.push(n);
  }
  if (!quotes.length || valid.size !== new Set(quotes).size) return null;
  return { first: quotes[0], last: quotes.at(-1) };
}

export function quoteContext(lines, facts) {
  const shop = lines.filter(l => l.who === 'shop' && !l.aside);
  const last = shop.at(-1)?.text || '';
  if (/rakh dijiye|rakh deejiye|rakhiye|call kar (?:lunga|loonga|dunga|doonga)|call back kar|फोन रख दीजिए|रख दीजिए|rakho (?:phone|bhai)|phone kaat|abhi busy|abhi dukaan pe nahi|abhi dukaan par nahi|अभी दुकान पर नहीं|फोन काट|phone rakh|so raha hoon|so raha hun|सो रहा हूँ|रखो (?:भाई|फोन)|बाद में बात|baad mein baat|busy right now|let me sleep/i.test(last)) return { stop: true, closeHindi: 'ठीक है जी, धन्यवाद। नमस्ते।', instruction: 'End this call now with [END]. No request, no waiting or callback promise.' };
  const askedOpening = lines.some(l => l.who === 'us' && /कब खुल|when .*open|kab khul/i.test(l.text));
  if (askedOpening) {
    if (/^(?:haan|ji|हाँ|जी|yes)[!.। ]*$/i.test(last.trim())) {
      return { stop:true, askHindi:'जी, बताइए।', instruction:'Let them finish the reopening date. No repeated question.' };
    }
    return { stop:true, closeHindi:'ठीक है जी, धन्यवाद। नमस्ते।', instruction:'Reopening addressed. Thank them and finish with [END].' };
  }
  if (/dukaan|dukan|shop|store|दुकान/iu.test(last) && /band (?:hai|rahegi|rahega)|बंद (?:है|रहेगी)|closed|बन्द है/iu.test(last) &&
      !/delivery|डिलीवरी|road|सड़क|gate|service/i.test(last)) {
    if (/opens? (?:on|at)|khulegi|खुलेगी|khulega|खुलेगा|permanently closed|हमेशा के लिए/i.test(last))
      return {stop:true, closeHindi:'ठीक है जी, धन्यवाद। नमस्ते।', instruction:'They already told us about reopening. End with [END].'};
    return {stop:true, askHindi:'अच्छा जी, दुकान फिर कब खुलेगी?', instruction:'Ask once when the shop reopens. Never promise a visit.'};
  }
  if (/\b(?:kaat do|kaat dijiye|kaatiye|kaat dena|phone rakho|hang up|cut the call|end the call|disconnect the call)\b|काट दो|काट दीजिए|फ़ोन रख/iu.test(last)) {
    return { stop: true, closeHindi: 'ठीक है जी, धन्यवाद। नमस्ते।', instruction: 'They asked to hang up. Thank them and end now with [END]. No further questions.' };
  }
  if (/\b(?:repeat kyon|repeat kyun|why.*repeat|galat product|wrong product|kyon baat|kyun baat|what do you mean|what does.*mean)\b|गलत प्रोडक्ट|क्यों पूछ/iu.test(last)) {
    return { stop: true, instruction: 'Apologise once and describe only the current buyer item in plain language. No new store greeting, repeated listing title, invented item or amount. If already clarified once, thank them and end.' };
  }
  if (/\b(?:adtisso|adtees+o|adhtiso|atthaiso)\b/i.test(last) || (!denied(last) && prices(last).length && /(?:nahi|नहीं|not|instead|rather).*(?:sau|सौ|hundred|\d{3})/iu.test(last))) {
    return { stop: true, instruction: 'The amount sounds ambiguous or corrected. Ask once for the complete price digit by digit. Do not guess or echo any price.' };
  }
  if (/\b(?:fixed price|last price hai|fixed hai|final hai|no discount|no bargaining|firm price|isse kam nahi|कम नहीं होगा|फिक्स है)\b/i.test(last)) {
    return { stop: true, soft: 'firm', instruction: 'Respect the firm price. No further bid.' };
  }
  if (/^(?:shayad|maybe|शायद|dekhna padega|let me check)[.!। ]*$/iu.test(last.trim())) {
    return { stop: true, instruction: 'They are unsure about stock. Ask them to check the requested variant. No bargaining before availability.' };
  }
  if (/\b(?:what size|kis size|kaun sa size|kaun si size|kya size)\b|किस साइज़|कौन सा साइज/iu.test(last)) {
    return { stop: true, instruction: 'Answer the size question first from the buyer notes. Say the actual permitted range and quantity. If missing ask which sizes are available. No bargaining on this turn.' };
  }
  const previous = lines.filter(l => l.who === 'us' && !l.aside);
  if (/answer toh dene|answer to dene|pehle bolne|let me finish|बोलने (?:तो )?दो|जवाब तो देने|lagatar bol/i.test(last))
    return {stop:true, instruction:'Let the shop speak. No apology or repeated question. Acknowledge once with a brief go ahead.', askHindi:'जी, बताइए।'};
  if (/delivery|डिलीवरी|डिलिवरी/i.test(last) && /ek (?:item|piece|jodi)|one (?:piece|pair|item)|एक (?:आइटम|पीस|जोड़ी)/i.test(last) &&
      /nahi|nahin|नहीं|cannot|can’t|minimum order/i.test(last) && !prices(last).length &&
      !previous.some(l=>/कम से कम कितने|minimum order/i.test(l.text))) {
    return {stop:true, askHindi:'डिलीवरी के लिए कम से कम कितने रुपये का ऑर्डर चाहिए?', instruction:'Ask only for the minimum order value. Never add extra items without permission.'};
  }
  const askedForOpening = previous.some(l => /कब खुले|कब खुल|when .*open|kab khul/i.test(l.text));
  if (askedForOpening && /khul|खुल|baad|बाद|haft|हफ्त|week|tomorrow|kal|कल|open|pata nahi|पता नहीं/i.test(last)) {
    return { stop: true, closeHindi: 'ठीक है जी, धन्यवाद। नमस्ते।', instruction: 'Reopening answered. Thank them and finish with [END].' };
  }
  const deniedNow = denied(last);
  const amounts = shopPrices(lines);
  if (/five minutes|(?:paanch|panch|5|पाँच|पांच)\s*(?:minut|मिनट)/iu.test(last)) {
    return { stop: true, closeHindi: 'जी, कोई बात नहीं। आपका समय देने के लिए शुक्रिया, नमस्ते।', instruction: 'They need several minutes. Thank them and end with [END]. Do not ask them to wait or promise a callback.' };
  }
  // A rejected delivery request settles the logistics question. No location or purchase commitment.
  const pickupOnly = /(?:delivery|deliver|डिलीवरी|डिलिवरी|bhej).{0,20}(?:nahi|nahin|नहीं|नही|unavailable|not possible|can't)|(?:no|cannot|can't|not available for) (?:deliver|delivery)|(?:pick ?up only|sirf pickup)/iu.test(shop.map(l => l.text).join(' '));
  if (pickupOnly && amounts.length && /(?:pickup|pick up|le sakte|aa kar|aakar|aa ke|le jaana|le jana|आकर|आ के|ले सकते|ले जाइए)/iu.test(last) && !deniedNow) {
    const close = facts.preferences?.notes && /(?:friend|दोस्त|dost)/iu.test(facts.preferences.notes);
    return { stop: true, closeHindi: close ? 'ठीक है जी, मैं या मेरा दोस्त आकर ले सकते हैं। धन्यवाद, नमस्ते।' : 'ठीक है जी, दुकान से लेने का विकल्प समझ गया। धन्यवाद, नमस्ते।', instruction: 'Delivery is unavailable. Acknowledge pickup as an option and thank them. No more questions, no WhatsApp, no promise. End with [END].' };
  }
  const quoted = amounts.at(-1);
  const belowGoal = quoted && quoted <= facts.preferences?.below && !(quoted > facts.preferences?.max);
  const confirmed = /(?:last (?:price|rate)|final (?:price|rate)|aakhri|aakhiri|akhri|aakhree|fixed hai|isse kam nahi|आखिरी|आख़िरी|फाइनल)/iu.test(last);
  const oneItem = !shop.some(l => prices(l.text).length > 1) && !deniedNow;
  if (oneItem && quoted && (confirmed || belowGoal) && /deliver|डिलीव|डिलिव/i.test(facts.preferences?.notes || '') &&
      !shop.some(l => /deliver|डिलीव|डिलिव|pickup|bhej/i.test(l.text)) &&
      !lines.some(l => l.who === 'us' && /deliver|डिलीव|डिलिव|pickup|bhej/i.test(l.text))) {
    return { stop: true, instruction: 'The price is settled. Ask only about delivery. No new bid or price recap.',
      askHindi: 'अच्छा जी, आज डिलीवरी हो सकती है क्या?' };
  }
  const multiple = shop.some(l => prices(l.text).length > 1 && !denied(l.text)) ||
    (amounts.length > 1 && shop.some(l => /size|साइज|साइज़|variant|model|मॉडल/i.test(l.text)));
  if (deniedNow && amounts.length) return { stop: true, closeHindi: 'माफ़ कीजिए, मुझसे गलती हुई। जानकारी के लिए धन्यवाद, नमस्ते।', instruction: 'Apologise for the error, thank them and end with [END]. Do not repeat the disputed number.' };
  if (deniedNow) return { stop: true, instruction: 'Apologise briefly for the mistake. Do not repeat the disputed number. If a valid quote is already known, thank them and end. Otherwise ask once for the correct price.' };
  if (/baar baar|bar bar|बार बार|बार-बार|keep asking|repeating yourself/i.test(last)) {
    return { stop: true, soft: 'annoyed', instruction: 'They objected to repetition. Apologise once, in three or four words, and never ask that again.' };
  }
  if (multiple && amounts.length) {
    const low = Math.min(...amounts);
    const inRange = amounts.filter(n => !(n < facts.preferences?.min || n > facts.preferences?.max));
    return { stop: true, instruction: 'Different variants have separate prices. Never transfer a price from one size or model to another. Do not bid. ' +
      (inRange.length ? 'Use the cheapest matching variant in budget. If its specifications are confirmed, ask once if you can come and see it, or thank them and close if you already asked.' : 'No price in range. Ask only whether another acceptable variant fits, or thank them and close.') };
  }
  return {};
}
