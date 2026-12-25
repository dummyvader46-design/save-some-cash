const field = id => document.getElementById(id);
const mic = field('dictate');
const notes = field('notes');
const message = field('dictation');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let active;

if (!Recognition) {
  mic.hidden = true;
  message.textContent = 'Voice input is unavailable in this browser. Type your requirements here.';
}

mic.onclick = () => {
  if (active) {
    active.stop();
    return;
  }
  const speech = new Recognition();
  speech.lang = field('lang').value || navigator.language || 'en-IN';
  speech.continuous = true;
  speech.onresult = event => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (!event.results[i].isFinal) continue;
      const draft = (notes.value.trim() + ' ' + event.results[i][0].transcript).trim();
      notes.value = draft.slice(0, notes.maxLength);
      if (draft.length > notes.maxLength) {
        message.textContent = '600 characters reached. Check the last sentence.';
        speech.stop();
      }
    }
  };
  speech.onerror = () => { message.textContent = 'Could not capture speech. Check microphone access or type your requirements.'; };
  speech.onend = () => {
    active = null;
    mic.setAttribute('aria-pressed', 'false');
    field('micLabel').textContent = 'Dictate';
    if (message.textContent.startsWith('Listening')) message.textContent = 'Check the wording and amounts before continuing.';
  };
  speech.start();
  active = speech;
  mic.setAttribute('aria-pressed', 'true');
  field('micLabel').textContent = 'Stop';
  message.textContent = 'Listening… Stop when finished, then check your text.';
};

export function purchase() {
  if (active) {
    active.stop();
    throw new Error('Review the dictated text, then try again.');
  }
  const values = { notes: notes.value.trim() };
  for (const key of ['min', 'max', 'below']) {
    const input = field('budget-' + key);
    if (!input.reportValidity()) throw new Error('Check your price limits.');
    if (input.value) values[key] = Number(input.value);
  }
  if (values.min > values.max) throw new Error('Minimum price cannot exceed maximum price.');
  if (values.below <= values.min) throw new Error('The alert price must be above the minimum.');
  return values;
}
