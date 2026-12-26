// The languages the agent can hold a call in, with the few fixed lines that must play instantly.
// back: what we open with when a shop we phoned rings us.
export const LANGS = {
  'hi-IN': { name: 'Hindi', hello: 'हेलो, नमस्ते! {p} मिल जाएगा क्या आपके यहाँ?', back: 'हेलो, नमस्ते! मैंने {p} के लिए फ़ोन किया था, बताइए।', nudge: 'हेलो? आवाज़ आ रही है?', hold: 'हाँ जी, देख लीजिए।', bye: 'ठीक है जी, शुक्रिया।', think: 'अच्छा...' },
  'en-IN': { name: 'Indian English', hello: 'Hello, hi! Do you have the {p} in stock?', back: 'Hello, hi! I had called you about the {p}. Please tell me.', nudge: 'Hello? Can you hear me?', hold: 'Sure, please check.', bye: 'Okay, thank you.', think: 'Okay...' },
  'bn-IN': { name: 'Bengali', hello: 'হ্যালো, নমস্কার! আপনাদের কাছে {p} পাওয়া যাবে?', back: 'হ্যালো, নমস্কার! আমি {p} এর জন্য ফোন করেছিলাম, বলুন।', nudge: 'হ্যালো? শুনতে পাচ্ছেন?', hold: 'হ্যাঁ, দেখে নিন।', bye: 'ঠিক আছে, ধন্যবাদ।', think: 'আচ্ছা...' },
  'gu-IN': { name: 'Gujarati', hello: 'હેલો, નમસ્તે! તમારે ત્યાં {p} મળશે?', back: 'હેલો, નમસ્તે! મેં {p} માટે ફોન કર્યો હતો, બોલો.', nudge: 'હેલો? અવાજ આવે છે?', hold: 'હા જી, જોઈ લો.', bye: 'સારું, આભાર.', think: 'અચ્છા...' },
  'kn-IN': { name: 'Kannada', hello: 'ಹಲೋ, ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಹತ್ರ {p} ಸಿಗುತ್ತಾ?', back: 'ಹಲೋ, ನಮಸ್ಕಾರ! ನಾನು {p} ಬಗ್ಗೆ ಫೋನ್ ಮಾಡಿದ್ದೆ, ಹೇಳಿ.', nudge: 'ಹಲೋ? ಕೇಳಿಸ್ತಿದ್ಯಾ?', hold: 'ಸರಿ, ನೋಡಿ.', bye: 'ಸರಿ, ಧನ್ಯವಾದ.', think: 'ಹೌದಾ...' },
  'ml-IN': { name: 'Malayalam', hello: 'ഹലോ, നമസ്കാരം! നിങ്ങളുടെ അടുത്ത് {p} കിട്ടുമോ?', back: 'ഹലോ, നമസ്കാരം! ഞാൻ {p} ന്റെ കാര്യത്തിന് വിളിച്ചിരുന്നു, പറയൂ.', nudge: 'ഹലോ? കേൾക്കാമോ?', hold: 'ശരി, നോക്കിക്കോളൂ.', bye: 'ശരി, നന്ദി.', think: 'ശരി...' },
  'mr-IN': { name: 'Marathi', hello: 'हॅलो, नमस्कार! तुमच्याकडे {p} मिळेल का?', back: 'हॅलो, नमस्कार! मी {p} साठी फोन केला होता, बोला.', nudge: 'हॅलो? आवाज येतोय का?', hold: 'हो, बघून घ्या.', bye: 'ठीक आहे, धन्यवाद.', think: 'अच्छा...' },
  'od-IN': { name: 'Odia', hello: 'ନମସ୍କାର! ଆପଣଙ୍କ ଦୋକାନରେ {p} ମିଳିବ କି?', back: 'ନମସ୍କାର! ମୁଁ {p} ପାଇଁ ଫୋନ୍ କରିଥିଲି। କୁହନ୍ତୁ।', nudge: 'ହେଲୋ, ମୋ କଥା ଶୁଣିପାରୁଛନ୍ତି କି?', hold: 'ହଁ, ଦେଖନ୍ତୁ।', bye: 'ଠିକ୍ ଅଛି, ଧନ୍ୟବାଦ। ନମସ୍କାର।', think: 'ଆଚ୍ଛା...' },
  'pa-IN': { name: 'Punjabi', hello: 'ਹੈਲੋ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੇ ਕੋਲ {p} ਮਿਲ ਜਾਵੇਗਾ?', back: 'ਹੈਲੋ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ {p} ਲਈ ਫ਼ੋਨ ਕੀਤਾ ਸੀ, ਦੱਸੋ ਜੀ।', nudge: 'ਹੈਲੋ? ਆਵਾਜ਼ ਆ ਰਹੀ ਹੈ?', hold: 'ਹਾਂ ਜੀ, ਦੇਖ ਲਓ।', bye: 'ਠੀਕ ਹੈ ਜੀ, ਧੰਨਵਾਦ।', think: 'ਅੱਛਾ...' },
  'ta-IN': { name: 'Tamil', hello: 'ஹலோ, வணக்கம்! உங்ககிட்ட {p} கிடைக்குமா?', back: 'ஹலோ, வணக்கம்! நான் {p} பத்தி கேக்க ஃபோன் பண்ணிருந்தேன், சொல்லுங்க.', nudge: 'ஹலோ? கேக்குதா?', hold: 'சரி, பாருங்க.', bye: 'சரி, நன்றி.', think: 'சரி...' },
  'te-IN': { name: 'Telugu', hello: 'హలో, నమస్తే! మీ దగ్గర {p} దొరుకుతుందా?', back: 'హలో, నమస్తే! నేను {p} గురించి ఫోన్ చేశాను, చెప్పండి.', nudge: 'హలో? వినిపిస్తోందా?', hold: 'సరే, చూడండి.', bye: 'సరే, థాంక్యూ.', think: 'సరే...' },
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
