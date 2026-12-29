// The languages the agent can hold a call in, with the few fixed lines that must play instantly.
// shop: how we open a call. back: what we open with when a shop we phoned rings us.
export const LANGS = {
  'hi-IN': { name: 'Hindi', shop: 'हेलो, नमस्ते! मेरी बात {s} से हो रही है क्या?', hello: 'हेलो, नमस्ते! {p} मिल जाएगा क्या आपके यहाँ?', back: 'हेलो, नमस्ते! मैंने {p} के लिए फ़ोन किया था, बताइए।', nudge: 'हेलो? आवाज़ आ रही है?', hold: 'हाँ जी, देख लीजिए।', bye: 'ठीक है जी, thank you।', think: 'अच्छा...' },
  'en-IN': { name: 'Indian English', shop: 'Hello, am I speaking to {s}?', hello: 'Hello, hi! Do you have the {p} in stock?', back: 'Hello, hi! I had called you about the {p}. Please tell me.', nudge: 'Hello? Can you hear me?', hold: 'Sure, please check.', bye: 'Okay, thank you.', think: 'Okay...' },
  'bn-IN': { name: 'Bengali', shop: 'হ্যালো, নমস্কার! এটা কি {s}?', hello: 'হ্যালো, নমস্কার! আপনাদের কাছে {p} পাওয়া যাবে?', back: 'হ্যালো, নমস্কার! আমি {p} এর জন্য ফোন করেছিলাম, বলুন।', nudge: 'হ্যালো? শুনতে পাচ্ছেন?', hold: 'হ্যাঁ, দেখে নিন।', bye: 'ঠিক আছে, thank you।', think: 'আচ্ছা...' },
  'gu-IN': { name: 'Gujarati', shop: 'હેલો, નમસ્તે! આ {s} છે ને?', hello: 'હેલો, નમસ્તે! તમારે ત્યાં {p} મળશે?', back: 'હેલો, નમસ્તે! મેં {p} માટે ફોન કર્યો હતો, બોલો.', nudge: 'હેલો? અવાજ આવે છે?', hold: 'હા જી, જોઈ લો.', bye: 'સારું, thank you.', think: 'અચ્છા...' },
  'kn-IN': { name: 'Kannada', shop: 'ಹಲೋ, ನಮಸ್ಕಾರ! ಇದು {s} ಅಲ್ವಾ?', hello: 'ಹಲೋ, ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಹತ್ರ {p} ಸಿಗುತ್ತಾ?', back: 'ಹಲೋ, ನಮಸ್ಕಾರ! ನಾನು {p} ಬಗ್ಗೆ ಫೋನ್ ಮಾಡಿದ್ದೆ, ಹೇಳಿ.', nudge: 'ಹಲೋ? ಕೇಳಿಸ್ತಿದ್ಯಾ?', hold: 'ಸರಿ, ನೋಡಿ.', bye: 'ಸರಿ, thank you.', think: 'ಹೌದಾ...' },
  'ml-IN': { name: 'Malayalam', shop: 'ഹലോ, നമസ്കാരം! ഇത് {s} ആണോ?', hello: 'ഹലോ, നമസ്കാരം! നിങ്ങളുടെ അടുത്ത് {p} കിട്ടുമോ?', back: 'ഹലോ, നമസ്കാരം! ഞാൻ {p} ന്റെ കാര്യത്തിന് വിളിച്ചിരുന്നു, പറയൂ.', nudge: 'ഹലോ? കേൾക്കാമോ?', hold: 'ശരി, നോക്കിക്കോളൂ.', bye: 'ശരി, thank you.', think: 'ശരി...' },
  'mr-IN': { name: 'Marathi', shop: 'हॅलो, नमस्कार! हे {s} आहे का?', hello: 'हॅलो, नमस्कार! तुमच्याकडे {p} मिळेल का?', back: 'हॅलो, नमस्कार! मी {p} साठी फोन केला होता, बोला.', nudge: 'हॅलो? आवाज येतोय का?', hold: 'हो, बघून घ्या.', bye: 'ठीक आहे, thank you.', think: 'अच्छा...' },
  'od-IN': { name: 'Odia', shop: 'ନମସ୍କାର! ଏହା {s} କି?', hello: 'ନମସ୍କାର! ଆପଣଙ୍କ ଦୋକାନରେ {p} ମିଳିବ କି?', back: 'ନମସ୍କାର! ମୁଁ {p} ପାଇଁ ଫୋନ୍ କରିଥିଲି। କୁହନ୍ତୁ।', nudge: 'ହେଲୋ, ମୋ କଥା ଶୁଣିପାରୁଛନ୍ତି କି?', hold: 'ହଁ, ଦେଖନ୍ତୁ।', bye: 'ଠିକ୍ ଅଛି, thank you।', think: 'ଆଚ୍ଛା...' },
  'pa-IN': { name: 'Punjabi', shop: 'ਹੈਲੋ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਇਹ {s} ਹੈ ਜੀ?', hello: 'ਹੈਲੋ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੇ ਕੋਲ {p} ਮਿਲ ਜਾਵੇਗਾ?', back: 'ਹੈਲੋ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ {p} ਲਈ ਫ਼ੋਨ ਕੀਤਾ ਸੀ, ਦੱਸੋ ਜੀ।', nudge: 'ਹੈਲੋ? ਆਵਾਜ਼ ਆ ਰਹੀ ਹੈ?', hold: 'ਹਾਂ ਜੀ, ਦੇਖ ਲਓ।', bye: 'ਠੀਕ ਹੈ ਜੀ, thank you।', think: 'ਅੱਛਾ...' },
  'ta-IN': { name: 'Tamil', shop: 'ஹலோ, வணக்கம்! இது {s} தானே?', hello: 'ஹலோ, வணக்கம்! உங்ககிட்ட {p} கிடைக்குமா?', back: 'ஹலோ, வணக்கம்! நான் {p} பத்தி கேக்க ஃபோன் பண்ணிருந்தேன், சொல்லுங்க.', nudge: 'ஹலோ? கேக்குதா?', hold: 'சரி, பாருங்க.', bye: 'சரி, thank you.', think: 'சரி...' },
  'te-IN': { name: 'Telugu', shop: 'హలో, నమస్తే! ఇది {s} కదా అండి?', hello: 'హలో, నమస్తే! మీ దగ్గర {p} దొరుకుతుందా?', back: 'హలో, నమస్తే! నేను {p} గురించి ఫోన్ చేశాను, చెప్పండి.', nudge: 'హలో? వినిపిస్తోందా?', hold: 'సరే, చూడండి.', bye: 'సరే, థాంక్యూ.', think: 'సరే...' },
};
const BY_STATE = { Odisha: 'od-IN', Orissa: 'od-IN', Karnataka: 'kn-IN', 'Tamil Nadu': 'ta-IN', Telangana: 'te-IN', 'Andhra Pradesh': 'te-IN', Kerala: 'ml-IN', Maharashtra: 'mr-IN', Gujarat: 'gu-IN', 'West Bengal': 'bn-IN', Punjab: 'pa-IN', Puducherry: 'ta-IN', Tripura: 'bn-IN' };
// plain lookups: a visitor sending "constructor" as a language finds nothing
Object.setPrototypeOf(LANGS, null);
Object.setPrototypeOf(BY_STATE, null);
// said to whatever answers before a person does; menus and assistants in India understand these two
const HANDOVER = {
  hi: { screener: 'नमस्ते, {p} का price पूछने के लिए call किया है।', bot: 'क्या मेरी बात दुकान पर किसी से हो सकती है?' },
  en: { screener: 'Hi, I am calling to ask the price of the {p}.', bot: 'Could I speak to someone at the shop, please?' },
};
export const handover = (lang, kind, product) => [HANDOVER[lang === 'hi-IN' ? 'hi' : 'en'][kind].replace('{p}', product), lang === 'hi-IN' ? 'hi-IN' : 'en-IN'];
export const localLanguage = state => BY_STATE[state] || 'hi-IN';
// what a call there may be held in: the local language, Hindi and English, plus one the buyer chose. First is what we open in.
export const languagesFor = (state, chosen) => [...new Set([LANGS[chosen] && chosen, localLanguage(state), 'hi-IN', 'en-IN'].filter(Boolean))];
export const line = (lang, key, product = '') => (LANGS[lang] || LANGS['hi-IN'])[key].replace('{p}', product);

// Someone asks for another language in so many words: "Hindi mein bolo", "Tamil theriyuma?", "English please"; or says they don't
// have the one we are speaking: "Tamil nahi aati". Returns the language to use, or ''.
const ASKED = /(hindi|हिंदी|हिन्दी|ஹிந்தி|ഹിന്ദി|ಹಿಂದಿ|హిందీ|english|इंग्लिश|अंग्रेज़ी|अंग्रेजी|angrezi|bengali|bangla|gujarati|kannada|malayalam|marathi|odia|punjabi|tamil|तमिल|தமிழ்|telugu|तेलुगु|తెలుగు|ಕನ್ನಡ|മലയാളം|मराठी|বাংলা|ગુજરાતી|ਪੰਜਾਬੀ)/giu;
const NAMES = { hindi: 'hi-IN', 'हिंदी': 'hi-IN', 'हिन्दी': 'hi-IN', 'ஹிந்தி': 'hi-IN', 'ഹിന്ദി': 'hi-IN', 'ಹಿಂದಿ': 'hi-IN', 'హిందీ': 'hi-IN', english: 'en-IN', 'इंग्लिश': 'en-IN', 'अंग्रेज़ी': 'en-IN', 'अंग्रेजी': 'en-IN', angrezi: 'en-IN', bengali: 'bn-IN', bangla: 'bn-IN', gujarati: 'gu-IN', kannada: 'kn-IN', malayalam: 'ml-IN', marathi: 'mr-IN', odia: 'od-IN', punjabi: 'pa-IN', tamil: 'ta-IN', 'तमिल': 'ta-IN', 'தமிழ்': 'ta-IN', telugu: 'te-IN', 'तेलुगु': 'te-IN', 'తెలుగు': 'te-IN', 'ಕನ್ನಡ': 'kn-IN', 'മലയാളം': 'ml-IN', 'मराठी': 'mr-IN', 'বাংলা': 'bn-IN', 'ગુજરાતી': 'gu-IN', 'ਪੰਜਾਬੀ': 'pa-IN' };
const NOT_IT = /^\W*(?:\p{L}+\s+){0,2}?(?:nahi|nahin|nai|nhi|नहीं|not|teriyad|theriyath?u|theriyad|தெரிய(?:ாது|ல)|gottilla|baralla|ಗೊತ್ತಿಲ್ಲ|ಬರಲ್ಲ|raadu|radu|రాదు|ariyilla|അറിയില്ല)/iu;
const TALK = /bol|baat|bata|speak|talk|please|aata|aati|theri|pesu|mein|matha?ad|maat|samsar|cheppu|बोल|बात|बता|में|आती|आता|பேசு|பேச|தெரியும|ಮಾತ|చెప్ప|మాట్లా|സംസാര/iu;
export function asksFor(text, now, langs = ['hi-IN', 'en-IN']) {
  const t = String(text || '').normalize('NFC');
  if (t.split(/\s+/).length > 14) return '';
  let refused = false, want = '';
  for (const m of t.matchAll(ASKED)) {
    const l = NAMES[m[0].toLowerCase()] || NAMES[m[0]], after = t.slice(m.index + m[0].length, m.index + m[0].length + 30);
    if (NOT_IT.test(after) || /(?:don'?t|do not|cannot|can'?t|no)\s+(?:\w+\s+){0,2}$/i.test(t.slice(0, m.index))) refused ||= l === now;
    else if (l !== now && TALK.test(t)) want = l;
  }
  return want || (refused ? langs.find(l => l !== now) || '' : '');
}

// A reply in another language's letters: the model tends to stay in the language the call began in
const LETTERS = { 'hi-IN': /[\u0900-\u097F]/g, 'mr-IN': /[\u0900-\u097F]/g, 'bn-IN': /[\u0980-\u09FF]/g, 'pa-IN': /[\u0A00-\u0A7F]/g, 'gu-IN': /[\u0A80-\u0AFF]/g, 'od-IN': /[\u0B00-\u0B7F]/g, 'ta-IN': /[\u0B80-\u0BFF]/g, 'te-IN': /[\u0C00-\u0C7F]/g, 'kn-IN': /[\u0C80-\u0CFF]/g, 'ml-IN': /[\u0D00-\u0D7F]/g };
export const wrongLetters = (text, lang) => (text.match(/[\u0900-\u0963\u0966-\u0D7F]/g) || []).length > 3 && !(LETTERS[lang] && text.match(LETTERS[lang]));
