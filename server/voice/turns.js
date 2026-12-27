// Turn-taking: is that sound a "haan" while we talk, a real interruption, or the end of what they had to say?
import { decide } from '../sarvam.js';
import { WHO, notPerson } from './who.js';

// "I'm listening" noises. Said while we speak, they never stop us; said after our question, they are an answer.
const LISTENING = /^(?:(?:h+m+|m+h*m+|uh+ ?huh|haa?n?|han ?ji|ha ?ji|ji|okay|ok|yes|yeah|right|sure|accha+|acha+|achha+|theek(?: hai)?|sari|seri|howdu|haudu|avunu|aama|aamaa|sare|bolo|boliye|हाँ|हां|हा|जी|हम्म+|अच्छा|ठीक(?: है)?|ओके|हो|ஆமா|சரி|ம்ம்|అవును|సరే|ಹೌದು|ಸರಿ|ഉം|ശരി|হ্যাঁ|আচ্ছা|હા|ਹਾਂ)[\s,.।!?]*)+$/iu;
const UNFINISHED = /(?:\b(?:and|but|or|so|because|the|for|with|if|matlab|aur|lekin|toh|ki|ka|ke|par|um+|uh+)|और|लेकिन|मतलब|तो|कि|का|के|पर)[\s.।]*$|(?:,|\.\.\.|…)\s*$/iu;
const HOLD = /\b(?:one|ek|1) (?:min|minute|second|sec)|hold on|please wait|just a (?:min|sec)|line pe|check kar|dekh(?:ta|ke|kar) |ruk|एक (?:मिनट|सेकंड|सेकेंड)|रुक|होल्ड|चेक कर|देख(?:ता|ते|कर|के) |ஒரு நிமிஷ|ಒಂದು ನಿಮಿಷ|ఒక్క నిమిషం|ഒരു മിനിറ്റ്|এক মিনিট|એક મિનિટ|ਇੱਕ ਮਿੰਟ|एक मिनिट/iu;

export const isListening = t => LISTENING.test(t.trim());
export const wordCount = t => t.trim().split(/\s+/).filter(Boolean).length;

// Speaking over us. Stop only for words that take the floor.
export function takesFloor(text, ms) {
  if (!text || isListening(text)) return false;
  return wordCount(text) >= 3 || (ms >= 700 && wordCount(text) >= 2) || /^(?:hello|sorry|no|nahi|nahin|stop|wait|सुनो|सुनिए|नहीं|हेलो|रुको|रुकिए)/iu.test(text.trim());
}

const rule = t => ({ done: UNFINISHED.test(t) ? 0.2 : /[?.!।]$/.test(t.trim()) || wordCount(t) > 2 ? 0.8 : 0.55, hold: HOLD.test(t) && wordCount(t) < 12 });
// After they pause: how sure are we that they are done? Prism answers in about a tenth of a second while the reply is being drafted.
export async function judge(ours, theirs, askPrism = decide, checkWho = false, languages = null) {
  const base = rule(theirs);
  const a = await askPrism(
    { we_said: ours, shopkeeper_said: theirs },
    {
      done: { type: 'noul', instructions: 'A shopkeeper is on a phone call and has just paused. Have they finished their turn, so the caller should reply now? No if the sentence is cut off or they are mid-thought.' },
      hold: { type: 'noul', instructions: 'Did the shopkeeper ask the caller to wait on the line while they check something?' },
      ...(checkWho ? { who: WHO } : {}),
      ...(languages ? { lang: { type: 'choice', instructions: 'Which language is the shopkeeper speaking? It may be written in the letters of another language, so go by how the words sound. English product words, "sir", "okay" and numbers inside another language are not English.', criteria: languages } } : {}),
    },
    350,
  );
  if (!a) return base;
  return { lang: a.lang?.confidence >= 0.7 ? a.lang.choice : '', who: notPerson(a.who), done: UNFINISHED.test(theirs) ? Math.min(a.done.noul, 0.4) : a.done.noul, hold: a.hold.noul > 0.7 || (base.hold && a.hold.noul > 0.35) };
}
// silence to leave after their last word, in ms
export const pauseFor = done => (done >= 0.75 ? 150 : done >= 0.45 ? 550 : 1300);
