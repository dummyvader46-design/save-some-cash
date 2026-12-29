// It talks the way people talk: textbook words never reach the shopkeeper's ear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { everyday, wordRule } from '../server/everyday.js';
import { LANGS } from '../server/languages.js';
import { systemPrompt } from '../server/bargain.js';

test('stiff words become the ones people use, and nothing else moves', () => {
  for (const [lang, stiff, plain] of [
    ['hi-IN', 'क्षमा करें, क्या यह उपलब्ध है? इसका मूल्य 21,800 है। धन्यवाद।', 'sorry, क्या यह available है? इसका price 21,800 है। thank you।'],
    ['ta-IN', 'மன்னிக்கவும், ஸ்டாக் உள்ளதா? எனக்கு ஒன்று வேண்டும். நன்றி.', 'sorry, ஸ்டாக் இருக்கா? எனக்கு ஒன்று வேணும். thank you.'],
    ['te-IN', 'దయచేసి ధర చెప్పండి.', 'please price చెప్పండి.'],
    ['kn-IN', 'ಸರಿ, ಧನ್ಯವಾದಗಳು.', 'ಸರಿ, thank you.'],
    ['ml-IN', 'ഇത് ലഭ്യമാണോ?', 'ഇത് stock ഉണ്ടോ?'],
    ['en-IN', 'Kindly tell me the price, I wish to purchase it.', 'Please tell me the price, I wish to buy it.'],
    ['hi-IN', 'Kripya apna area bataiye, dhanyavaad.', 'please apna area bataiye, thank you.'],
  ]) assert.equal(everyday(stiff, lang), plain);
  // part of a longer word is left alone
  assert.equal(everyday('रंगोली का दाम क्या है?', 'hi-IN'), 'रंगोली का दाम क्या है?');
  assert.equal(everyday('Does it assist? No, the assistant said 1,500.', 'en-IN'), 'Does it help? No, the assistant said 1,500.');
});
test('the lines it always says are everyday words already, in all 11 languages', () => {
  for (const [lang, l] of Object.entries(LANGS)) {
    for (const key of ['shop', 'hello', 'back', 'nudge', 'hold', 'bye', 'think']) assert.equal(everyday(l[key], lang), l[key], `${lang} ${key}`);
    assert.match(systemPrompt({ product: 'mixer' }, lang), /day-to-day words/);
    assert.ok(wordRule(lang).length < 700);
  }
});

test('the caller has a woman’s voice, so her Hindi says so, and nobody else’s words change', () => {
  assert.equal(everyday('मैं आ सकता हूँ? मैं देख रहा हूँ, फिर बताऊँगा।', 'hi-IN'), 'मैं आ सकती हूँ? मैं देख रही हूँ, फिर बताऊँगी।');
  assert.equal(everyday('Main dhoondh sakta hoon, kal aaunga.', 'hi-IN'), 'Main dhoondh sakti hoon, kal aaungi.');
  assert.equal(everyday('आप क्या बता रहे हैं? वो आएगा।', 'hi-IN'), 'आप क्या बता रहे हैं? वो आएगा।');
  assert.equal(everyday('unga price sollunga', 'ta-IN'), 'unga price sollunga');
});
