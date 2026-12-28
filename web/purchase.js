const field = id => document.getElementById(id);
const mic = field('dictate');
const notes = field('notes');
const message = field('dictation');
let active;
const label = field('micLabel');
label.textContent = 'Sarvam Dictate';
if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) {
  mic.hidden = true;
  message.textContent = 'Voice unavailable. Type your requirements.';
}

mic.onclick = async () => {
  if (active) return active.stop();
  mic.disabled = true;
  const product = field('input').value;
  const lang = field('lang').value || 'hi-IN';
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    recorder.onstop = async () => {
      clearTimeout(timer);
      stream.getTracks().forEach(track => track.stop());
      mic.disabled = true;
      message.textContent = 'Sarvam Dictate is processing your clip…';
      try {
        const audio = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(new Blob(chunks));
        });
        const response = await fetch('/api/dictate', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audio, lang, mime: recorder.mimeType.split(';')[0] })
        });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (product !== field('input').value) return;
        const combined = [notes.value.trim(), result.text].filter(Boolean).join(' ');
        if (combined.length > notes.maxLength) throw new Error();
        notes.value = combined;
        notes.dispatchEvent(new Event('input', { bubbles: true }));
        document.dispatchEvent(new CustomEvent('dictated', {detail:{lang:result.lang, ms:result.ms}}));
        message.textContent = 'Sarvam Dictate · ' + result.lang + ' · ' + result.ms + ' ms · Review the text and prices.';
      } catch {
        message.textContent = 'Dictation failed. Type your requirements within 600 characters.';
      } finally {
        active = null;
        mic.disabled = false;
        label.textContent = 'Sarvam Dictate';
        mic.setAttribute('aria-pressed', 'false');
      }
    };
    recorder.start();
    active = recorder;
    const timer = setTimeout(() => recorder.stop(), 25000);
    mic.disabled = false;
    mic.setAttribute('aria-pressed', 'true');
    label.textContent = 'Stop';
    message.textContent = 'Listening in ' + lang + ' for up to 25 seconds. Stop to send audio to Sarvam.';
  } catch {
    stream?.getTracks().forEach(track => track.stop());
    mic.disabled = false;
    message.textContent = 'Microphone unavailable. Type your requirements.';
  }
};

export function purchase() {
  if (active || mic.disabled) {
    if (active?.state === 'recording') active.stop();
    throw new Error('Review the dictated text, then try again.');
  }
  const values = { notes: notes.value.trim() };
  for (const key of ['max', 'below']) {
    const input = field('budget-' + key);
    if (!input.checkValidity()) field('more').open = true; // it can't point at a field that is folded away
    if (!input.reportValidity()) throw new Error('Check your price limits.');
    if (input.value) values[key] = Number(input.value);
  }
  if (values.max && values.below >= values.max) field('more').open = true;
  if (values.max && values.below >= values.max) throw new Error('Target price must be lower than the maximum price.');
  return values;
}
