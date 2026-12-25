// Is a person on the line? A shop's number can be answered by a network message, voicemail, a "press 1" menu, a hold queue, a
// phone's call screener or another AI. Fixed phrases catch the obvious ones at once; Prism judges the rest.
import { decide } from '../sarvam.js';

const GONE = /\b(?:number|subscriber|customer|person|party)\b.{0,70}\b(?:busy|switched off|not reachable|unreachable|not available|unavailable|not answering|does not exist|not in (?:use|service)|incorrect|invalid)|out of coverage|incoming calls? (?:is|are|has been)? ?(?:barred|not allowed)|\b(?:number|nambar|vyakti)\b.{0,70}\b(?:vyast|band hai|uplabdh nah|pahunch se bahar|maujood nah|switch(?:ed)? off)|coverage (?:area|kshetra) se bahar|(?:our|office|store) (?:working |business |office |store )?hours are|(?:नंबर|व्यक्ति).{0,60}(?:व्यस्त|बंद है|उपलब्ध नहीं|पहुंच से बाहर|मौजूद नहीं)/iu;
const VOICEMAIL = /voice ?mail|leave (?:a|your|us a) (?:message|name)|record your message|(?:after|at) the (?:beep|tone)|mailbox|beep ke baad|sandesh (?:chhod|record)|बीप के बाद|संदेश (?:छोड़|रिकॉर्ड)/iu;
const SCREENER = /(?:record|state|say) your name|reason for (?:your )?call|why (?:you're|you are) calling|see if (?:this|the) person is available|call screen|screening (?:service|this call|their calls|your call)|google assistant|the person you(?:'re| are) calling (?:is using|has asked)/iu;
const QUEUE = /your call is (?:very )?important|call is being (?:recorded|transferred|connected)|(?:all|none) (?:of )?our (?:agents|executives|representatives|operators|lines)|no (?:agents?|executives?|representatives?|operators?) (?:is |are )?(?:currently )?available|you are (?:number \w+ )?in (?:the )?queue|(?:agent|executive|representative|operator) will (?:be with you|attend|assist|answer|take your call)|(?:please )?stay on the line,? (?:and|your|an?|our)|aap(?:ka|ki) call.{0,30}(?:mahatva|zaroori|record)|kripya .{0,25}(?:line (?:par|pe) (?:bane|rahe)|pratiksha|prateeksha)|(?:hamare|humare) (?:sabhi )?(?:pratinidhi|executive|agent).{0,30}(?:vyast|busy)|आपका कॉल.{0,30}(?:महत्व|रिकॉर्ड)|प्रतीक्षा करें/iu;
const MENU = /\b(?:press|dial)\s+(?:\d|zero|one|two|three|four|five|six|seven|eight|nine|star|hash)\b|\b(?:\d|ek|do|teen|char|chaar|paanch|panch|shunya|zero|one|two)\s+dab(?:a|aa)(?:ye|iye|yen|en|ein|o)\w*|enter (?:the|your) (?:extension|\w+ number)|दबाएं|दबाएँ|दबाइए|दबाये/iu;
const BOT = /\b(?:i am|i'm|this is|speaking (?:to|with)|main|mai|mein)\b.{0,40}\b(?:ai|virtual|digital|automated|voice)\b.{0,20}\b(?:assistant|agent|receptionist|bot)\b/iu;

export function lineKind(t) {
  if (SCREENER.test(t)) return 'screener';
  if (VOICEMAIL.test(t)) return 'voicemail';
  if (MENU.test(t)) return 'menu';
  if (GONE.test(t)) return 'gone';
  if (QUEUE.test(t)) return 'queue';
  // "are you an AI assistant?" is a person asking about us
  return BOT.test(t) && !/\?|\bkya\b|\bare you\b/i.test(t) ? 'bot' : '';
}

export const WHO = {
  type: 'choice',
  instructions: 'We phoned a local shop in India. Who said this on the line?',
  criteria: {
    person: 'A human at the shop: casual, short, impatient or answering our question, in any language',
    queue: 'A recorded announcement, advertisement, hold message or menu, not a live human',
    bot: 'An automated voice assistant or AI receptionist answering for the shop',
  },
};
// only a confident answer counts: ignoring a real shopkeeper is worse than greeting a recording
export const notPerson = a => (a && a.choice !== 'person' && a.confidence > 0.75 ? a.choice : '');
export async function whoIs(said, before = '') {
  const a = await decide({ heard_before: before, said_now: said }, { who: WHO }, 500);
  return notPerson(a?.who);
}

const DIGITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, shunya: 0, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5 };
const D = Object.keys(DIGITS).join('|');
// which key gets us to someone who can quote a price? '' if the menu offers nothing like that
export function menuKey(text, language = 'Hindi') {
  const t = text.toLowerCase().replace(new RegExp(`\\b(press|dial)\\s+(${D})\\b`, 'g'), (_, p, d) => `${p} ${DIGITS[d]}`).replace(new RegExp(`\\b(${D})\\s+(?=dab)`, 'g'), (_, d) => `${DIGITS[d]} `);
  const options = /\b(?:press|dial)\s+\d\s+(?:for|to)\b/.test(t)
    ? [...t.matchAll(/(?:press|dial)\s+(\d)\s+(?:for|to)\s+(.*?)(?=[,.;]|\s+(?:press|dial)\b|$)/g)].map(m => [m[1], m[2]])
    : [...t.matchAll(/(?:\bfor\s+|\bto\s+)?([^,.;]{2,60}?),?\s+(?:please\s+)?(?:press|dial)\s+(\d)/g), ...t.matchAll(/([^,.;]{2,60}?)\s+ke liye,?\s+(\d)\s+dab/g)].map(m => [m[2], m[1]]);
  for (const want of [/sales|purchas|buy|new (?:product|phone|mobile)|product|price|enquir|inquir|khareed|kharid|store|shop/, /operator|executive|representative|speak|talk|baat|customer (?:care|support|service)|other|anya/, new RegExp(language.toLowerCase()), /hindi|english/]) {
    const hit = options.find(([, label]) => want.test(label));
    if (hit) return hit[0];
  }
  return '';
}
