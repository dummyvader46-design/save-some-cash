// The words people really use on the phone. A textbook word gives a machine away, so each language has a short list of
// stiff words and what a shopkeeper would say instead. The model is told them, and any that slip through are swapped before they are spoken.
// Only one-for-one swaps that leave the rest of the sentence right.
const W = {
  'hi-IN': [['धन्यवाद', 'thank you'], ['शुक्रिया', 'thank you'], ['कृपया', 'please'], ['क्षमा करें|क्षमा कीजिए|क्षमा कीजिएगा|माफ़ कीजिएगा|माफ कीजिएगा|माफ़ कीजिए|माफ कीजिए', 'sorry'], ['मूल्य|क़ीमत|कीमत', 'price'], ['उपलब्ध', 'available'], ['सहायता', 'help'], ['आवश्यकता', 'ज़रूरत'], ['अवश्य', 'ज़रूर'], ['प्रयास', 'try'], ['प्रतीक्षा', 'wait'], ['अनुरोध', 'request'], ['संपर्क', 'contact'], ['ग्राहक', 'customer'], ['ग्राहकों', 'customers'], ['उत्पाद', 'product'], ['विकल्प', 'option'], ['रंग', 'colour'], ['अतिरिक्त', 'extra'], ['सर्वोत्तम', 'best'], ['न्यूनतम', 'सबसे कम'], ['अंतिम', 'last'], ['भुगतान', 'payment'], ['पुष्टि', 'confirm'], ['वर्तमान में', 'अभी'], ['समाप्त', 'खत्म'], ['तथा', 'और'], ['वारंटी अवधि', 'warranty']],
  'mr-IN': [['धन्यवाद', 'thank you'], ['कृपया', 'please'], ['क्षमस्व|माफ करा', 'sorry'], ['सवलत', 'discount'], ['उपलब्ध', 'available'], ['ग्राहक', 'customer'], ['अतिरिक्त', 'extra'], ['प्रतीक्षा', 'wait'], ['पर्याय', 'option'], ['हमी', 'warranty']],
  'bn-IN': [['ধন্যবাদ', 'thank you'], ['দয়া করে|অনুগ্রহ করে', 'please'], ['দুঃখিত|ক্ষমা করবেন', 'sorry'], ['মূল্য', 'দাম'], ['উপলব্ধ', 'available'], ['গ্রাহক', 'customer'], ['অতিরিক্ত', 'extra'], ['সর্বনিম্ন', 'সবচেয়ে কম'], ['বিকল্প', 'option']],
  'gu-IN': [['આભાર|ધન્યવાદ', 'thank you'], ['કૃપા કરીને|મહેરબાની કરીને', 'please'], ['માફ કરશો|ક્ષમા કરશો', 'sorry'], ['વળતર', 'discount'], ['ઉપલબ્ધ', 'available'], ['ગ્રાહક', 'customer'], ['વધારાની|વધારાનું', 'extra'], ['વિકલ્પ', 'option']],
  'pa-IN': [['ਧੰਨਵਾਦ|ਸ਼ੁਕਰੀਆ', 'thank you'], ['ਕਿਰਪਾ ਕਰਕੇ', 'please'], ['ਮਾਫ਼ ਕਰਨਾ|ਮਾਫ ਕਰਨਾ|ਖਿਮਾ ਕਰਨਾ', 'sorry'], ['ਕੀਮਤ|ਮੁੱਲ', 'price'], ['ਉਪਲਬਧ|ਉਪਲੱਬਧ', 'available'], ['ਗਾਹਕ', 'customer'], ['ਵਾਧੂ', 'extra']],
  'od-IN': [['ଧନ୍ୟବାଦ', 'thank you'], ['ଦୟାକରି', 'please'], ['କ୍ଷମା କରନ୍ତୁ|କ୍ଷମା କରିବେ|ଦୁଃଖିତ', 'sorry'], ['ମୂଲ୍ୟ', 'ଦାମ'], ['ଉପଲବ୍ଧ', 'available'], ['ରିହାତି', 'discount'], ['ଗ୍ରାହକ', 'customer'], ['ଅତିରିକ୍ତ', 'extra']],
  'ta-IN': [['நன்றி', 'thank you'], ['தயவு செய்து|தயவுசெய்து', 'please'], ['மன்னிக்கவும்|மன்னிக்கணும்|மன்னிச்சிடுங்க', 'sorry'], ['தள்ளுபடி', 'discount'], ['கையிருப்பு', 'stock'], ['உத்தரவாதம்', 'warranty'], ['நிறம்', 'colour'], ['வாடிக்கையாளர்', 'customer'], ['கூடுதல்', 'extra'], ['உள்ளதா|இருக்கிறதா', 'இருக்கா'], ['உள்ளது|இருக்கிறது', 'இருக்கு'], ['வேண்டும்', 'வேணும்'], ['உங்களிடம்', 'உங்ககிட்ட'], ['சொல்லுங்கள்|கூறுங்கள்', 'சொல்லுங்க'], ['பாருங்கள்', 'பாருங்க'], ['கொடுங்கள்', 'குடுங்க'], ['எனக்கு தெரிவிக்கவும்', 'சொல்லுங்க']],
  'te-IN': [['ధన్యవాదాలు|ధన్యవాదములు|కృతజ్ఞతలు', 'thank you'], ['దయచేసి', 'please'], ['క్షమించండి', 'sorry'], ['ధర', 'price'], ['తగ్గింపు', 'discount'], ['అందుబాటులో', 'stock లో'], ['రంగు', 'colour'], ['వినియోగదారుడు|కస్టమరు', 'customer'], ['అదనపు', 'extra']],
  'kn-IN': [['ಧನ್ಯವಾದ|ಧನ್ಯವಾದಗಳು|ವಂದನೆಗಳು', 'thank you'], ['ದಯವಿಟ್ಟು', 'please'], ['ಕ್ಷಮಿಸಿ', 'sorry'], ['ರಿಯಾಯಿತಿ', 'discount'], ['ಲಭ್ಯವಿದೆಯೇ|ಲಭ್ಯವಿದೆಯಾ|ಲಭ್ಯ ಇದೆಯಾ', 'stock ಇದೆಯಾ'], ['ಲಭ್ಯವಿದೆ', 'stock ಇದೆ'], ['ಗ್ರಾಹಕ', 'customer'], ['ಹೆಚ್ಚುವರಿ', 'extra'], ['ಖಾತರಿ', 'warranty']],
  'ml-IN': [['നന്ദി', 'thank you'], ['ദയവായി|ദയവുചെയ്ത്', 'please'], ['ക്ഷമിക്കണം|ക്ഷമിക്കൂ', 'sorry'], ['കിഴിവ്|വിലക്കിഴിവ്', 'discount'], ['ലഭ്യമാണോ', 'stock ഉണ്ടോ'], ['ലഭ്യമാണ്', 'stock ഉണ്ട്'], ['ഉപഭോക്താവ്', 'customer'], ['അധിക', 'extra'], ['നിറം', 'colour']],
  'en-IN': [['kindly', 'please'], ['purchase', 'buy'], ['purchasing', 'buying'], ['regarding', 'about'], ['enquire|inquire', 'ask'], ['assist', 'help'], ['assistance', 'help'], ['additional', 'extra'], ['approximately', 'around'], ['currently', 'right now'], ['therefore', 'so'], ['however', 'but'], ['obtain', 'get'], ['utilise|utilize', 'use'], ['apologies|i apologise|i apologize', 'sorry']],
};
// Hindi typed in English letters, which the shopping helper also writes
const ROMAN = [['dhanya(?:vaad|vad|waad|wad)|shukriya', 'thank you'], ['krip(?:a)?ya', 'please'], ['kshama kar(?:ein|en|e)', 'sorry'], ['uplabdh', 'available'], ['sah(?:a)?yata', 'help'], ['mulya', 'price'], ['avashyakta|aavashyakta', 'zaroorat'], ['vikalp', 'option']];
const whole = list => list.map(([a, b]) => [new RegExp(`(?<![\\p{L}\\p{M}])(?:${a})(?![\\p{L}\\p{M}])`, 'giu'), b]);
const SWAP = Object.assign(Object.create(null), Object.fromEntries(Object.entries(W).map(([k, v]) => [k, whole(v)])));
const ROMAN_SWAP = whole(ROMAN);
// The voice is a woman's, and in Hindi the words for what "I" do change with that: सकता हूँ -> सकती हूँ, करूँगा -> करूँगी, sakta hoon -> sakti hoon.
// Only words said about oneself end this way, so nothing said about the shopkeeper changes.
const SELF = { ता: 'ती', रहा: 'रही', गया: 'गई', आया: 'आई' };
const asWoman = t => t.replace(/(ता|रहा|गया|आया)(?=\s+(?:हूँ|हूं)(?![\p{L}\p{M}]))/gu, a => SELF[a])
  .replace(/(ूँ|ूं|ऊँ|ऊं)गा(?![\p{L}\p{M}])/gu, '$1गी')
  .replace(/\b(\w+t|rah)a(?=\s+(?:hoon|hun|hu)\b)/gi, '$1i').replace(/\b(\w+(?:oon|un))ga\b/gi, '$1gi');
export function everyday(text, lang) {
  let out = text;
  if (lang === 'hi-IN') out = asWoman(out);
  for (const [a, b] of [...(SWAP[lang] || []), ...(lang === 'en-IN' ? [] : ROMAN_SWAP)]) out = out.replace(a, b);
  // an English sentence that now starts with a small letter
  return lang === 'en-IN' && /^[A-Z]/.test(text) ? out[0].toUpperCase() + out.slice(1) : out;
}
// said to the model: how to sound, with the words to stay away from
export const wordRule = lang => {
  const stiff = (W[lang] || []).slice(0, 14).map(([a, b]) => `${a.split('|')[0]} (${b})`).join(', ');
  return `Use only small, day-to-day words, the ones people at a shop counter use. ${lang === 'en-IN' ? 'Short everyday words, no office English.' : 'Say these in English, as everyone does: price, last price, stock, discount, colour, size, model, bill, warranty, delivery, online, extra, thank you, sorry, please.'} Never textbook or news-reader words.${stiff ? ` Not these, but what is in the brackets: ${stiff}.` : ''}`;
};
