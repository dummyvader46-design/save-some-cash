// Prices as shopkeepers say them: "21,800", "21.5k", "twenty one thousand five hundred", "इक्कीस हज़ार आठ सौ", "ikkees hazaar".
const EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const HI = 'शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
const norm = s => s.normalize('NFD').replace(/\u093c/g, '').normalize('NFC');
const NUM = new Map([...EN.map((w, i) => [w, i]), ...TENS.map((w, i) => [w, 20 + i * 10]), ...HI.map((w, i) => [norm(w), i]), [norm('पाँच'), 5], [norm('छः'), 6], ['ek', 1], ['do', 2], ['teen', 3], ['char', 4], ['paanch', 5], ['bees', 20], ['ikkees', 21], ['baees', 22], ['tees', 30], ['pachaas', 50]]);
const MULT = new Map([['hundred', 100], ['sau', 100], ['सौ', 100], ['thousand', 1e3], ['hazaar', 1e3], ['hazar', 1e3], ['hajar', 1e3], ['हजार', 1e3], ['k', 1e3], ['ಸಾವಿರ', 1e3], ['ஆயிரம்', 1e3], ['వేలు', 1e3], ['వేల', 1e3], ['ആയിരം', 1e3], ['হাজার', 1e3], ['હજાર', 1e3], ['ਹਜ਼ਾਰ', 1e3], ['lakh', 1e5], ['लाख', 1e5]].map(([w, n]) => [norm(w), n]));
const UNIT = /^(gb|tb|mb|mah|inch|inches|litres?|ltr|l|kg|ton|watts?|w|hz|mp|percent|%|months?|years?|saal|din|days?|minutes?|मिनट|साल|दिन|महीने|km|star|baje|बजे|pm|am)$/;

export function prices(text, min = 100) {
  const words = norm(String(text).toLowerCase())
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/(\d)([a-z%])/g, '$1 $2')
    .replace(/[₹|।?!;:"'()/-]|\brs\b\.?/g, ' ')
    .replace(/[.,](?!\d)/g, ' , ')
    .split(/\s+/)
    .filter(Boolean);
  const out = [];
  let total = 0, cur = null, scaled = false;
  const flush = unit => {
    const n = total + (cur || 0);
    if (!unit && n >= min && n < 1e7) out.push(Math.round(n));
    total = 0; cur = null; scaled = false;
  };
  for (const w of words) {
    const digit = /^\d+(\.\d+)?$/.test(w);
    const n = digit ? +w : NUM.get(w);
    const m = MULT.get(w);
    if (m && (cur !== null || total)) {
      if (m === 100) cur = (cur ?? 1) * 100;
      else { total += (cur ?? 1) * m; cur = null; }
      scaled = true;
    } else if (n !== undefined) {
      if (cur === null) cur = n;
      else if (cur >= 100 && n < 100 && scaled) cur += n;
      else if (cur >= 20 && cur < 100 && cur % 10 === 0 && n < 10 && !digit) cur += n;
      else { flush(); cur = n; }
    } else if (cur !== null || total) flush(UNIT.test(w));
  }
  flush();
  return out;
}
export const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
