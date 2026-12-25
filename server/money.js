// Prices as shopkeepers say them: "21,800", "21.5k", "twenty one thousand five hundred", "इक्कीस हज़ार आठ सौ", "ikkees hazaar".
const EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const HI = 'शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
// the same in Roman letters, with the spellings that come up
const ROMAN = 'ek:1 do:2 teen:3 char:4 chaar:4 paanch:5 panch:5 chhe:6 chhah:6 saat:7 aath:8 nau:9 das:10 gyarah:11 barah:12 baarah:12 terah:13 chaudah:14 pandrah:15 solah:16 satrah:17 atharah:18 unnees:19 unnis:19 bees:20 bis:20 ikkees:21 ikkis:21 baees:22 bais:22 baais:22 teis:23 teees:23 chaubees:24 chaubis:24 pachees:25 pachis:25 pacchis:25 chhabbees:26 chabbis:26 sattaees:27 sattais:27 atthaees:28 atthais:28 untees:29 untis:29 tees:30 tis:30 ikattees:31 battees:32 battis:32 taintees:33 chauntees:34 paintees:35 paintis:35 chhattees:36 saintees:37 adtees:38 untalees:39 chalees:40 chalis:40 paintalees:45 paintalis:45 pachaas:50 pachas:50 pachpan:55 saath:60 sath:60 painsath:65 sadsath:67 adsath:68 unhattar:69 sattar:70 ikhattar:71 bahattar:72 pachhattar:75 assi:80 pachasi:85 nabbe:90 pachanve:95 iktalees:41 bayalees:42 tentalees:43 taintalees:43 chauvalees:44 chawalees:44 chhiyalees:46 saintalees:47 adtalees:48 artalees:48 unchaas:49 ikyavan:51 ikyawan:51 baavan:52 bawan:52 baawan:52 tirpan:53 chauvan:54 chauwan:54 chhappan:56 chappan:56 sattavan:57 sattawan:57 atthavan:58 atthawan:58 unsath:59 iksath:61 baasath:62 basath:62 tirsath:63 tiresath:63 chausath:64 chaunsath:64 paisath:65 paensath:65 chhiyasath:66 chiyasath:66 sarsath:67 sadasath:67 satsath:67 adhath:68 arsath:68 adasath:68 athsath:68 unahattar:69 unhatar:69 tihattar:73 chauhattar:74 pachattar:75 chhihattar:76 satattar:77 sathattar:77 athhattar:78 unasi:79 unaasi:79 ikyasi:81 bayasi:82 tirasi:83 chaurasi:84 chhiyasi:86 sattasi:87 atthasi:88 navasi:89 ikyanve:91 baanve:92 banve:92 tiranve:93 chauranve:94 pachaanve:95 pachyanve:95 chhiyanve:96 sattanve:97 atthanve:98 ninyanve:99 ninyaanve:99'.split(' ').map(x => x.split(':')).map(([w, n]) => [w, +n]);
const norm = s => s.normalize('NFD').replace(/\u093c/g, '').normalize('NFC');
const NUM = new Map([...EN.map((w, i) => [w, i]), ...TENS.map((w, i) => [w, 20 + i * 10]), ...HI.map((w, i) => [norm(w), i]), [norm('पाँच'), 5], [norm('छः'), 6], ...ROMAN, ['chaalis', 40], ['unyasi', 79], ['uniyasi', 79], ['untalis', 39], ['untaalis', 39], ['उनतालिस', 39]]);
// These STT spellings otherwise leave just the hundreds part of the price.
for (const word of ['adtaalis', 'adtalis', 'adhtalis', 'adtaalees', 'artaalis', 'artalis', 'atthalis']) NUM.set(word, 48);
for (const word of ['adtis', 'adtees', 'adhtis', 'atthis', 'artis', 'artees']) NUM.set(word, 38);
for (const w of ['chauranwe', 'chauranawe', 'chauranave', 'chauranvey', 'chauranway', 'chauraanve', 'chauraanwe']) NUM.set(w, 94);
for (const w of ['pachasi', 'pachaasi', 'pachhasi', 'panchasi']) NUM.set(w, 85);
for (const w of ['nabey', 'nabbe', 'nabbeh', 'navve', 'nabbee', 'नव्वे']) NUM.set(w, 90);
const MULT = new Map([['hundred', 100], ['sau', 100], ['सौ', 100], ['thousand', 1e3], ['hazaar', 1e3], ['hazar', 1e3], ['hajar', 1e3], ['hajaar', 1e3], ['savira', 1e3], ['saavira', 1e3], ['aayiram', 1e3], ['ayiram', 1e3], ['velu', 1e3], ['vela', 1e3], ['laakh', 1e5], ['हजार', 1e3], ['k', 1e3], ['ಸಾವಿರ', 1e3], ['ஆயிரம்', 1e3], ['వేలు', 1e3], ['వేల', 1e3], ['ആയിരം', 1e3], ['হাজার', 1e3], ['હજાર', 1e3], ['ਹਜ਼ਾਰ', 1e3], ['lakh', 1e5], ['लाख', 1e5]].map(([w, n]) => [norm(w), n]));
const UNIT = /^(gb|tb|mb|mah|inch|inches|litres?|ltr|l|kg|ton|watts?|w|hz|mp|percent|%|months?|years?|saal|din|days?|minutes?|मिनट|साल|दिन|महीने|km|star|baje|बजे|pm|am)$/;

const tokens = text => norm(String(text).toLowerCase())
    .replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966))
    .replace(/(\d)(सौ|हजार)/g, '$1 $2')
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/(\d)([a-z%])/g, '$1 $2')
    .replace(/[₹|।?!;:"'()/-]|\brs\b\.?/g, ' ')
    .replace(/[.,](?!\d)/g, ' , ')
    .split(/\s+/)
    .filter(Boolean);
// "Adhat hazaar": a price was said, but its number came through as a word we don't know
export const unclearPrice = text => tokens(text).some((w, i, all) => MULT.get(w) === 1e3 && i > 0 && !/^[\d.]+$/.test(all[i - 1]) && !NUM.has(all[i - 1]) && !MULT.has(all[i - 1]));

export function prices(text, min = 100) {
  const words = tokens(text);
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
