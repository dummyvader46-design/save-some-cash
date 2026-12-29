// The helper: type or talk instead of filling in the form. It drives the same page: the shops, the calls and the comparison appear behind it.
import { talkLive } from './desk.js';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text ?? '' });
const TRY = ['I need a mixer grinder in Jayanagar', 'Mujhe iPhone 17 chahiye', 'What’s good for cooking rice?'];
const canRecord = !!(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);

// page: { status(), found({hunt, input, area}), ring(ids), practise(ids) }
export function startChat(page) {
  let chat = '', busy = false, listening = null, player = null, spoken = false, told = '', offered = '', wrapUp = '', live = null;
  const mode = (m, text) => { $('chat').dataset.mode = m; $('chatState').textContent = text || 'Type or talk, in any of 11 languages'; };
  const add = node => { $('chatLines').append(node); $('chatLines').scrollTop = 1e9; return node; };
  const note = text => add(el('p', 'note', text));
  const hush = () => { if (player) { player.onended = null; player.pause(); player = null; } };

  function open(focus = true) {
    $('chat').hidden = false;
    $('chatOpen').hidden = true;
    $('chatOpen').setAttribute('aria-expanded', 'true');
    if (!$('chatLines').childElementCount) {
      add(el('p', 'bot', 'Hi! Tell me what you want to buy and where you are. I’ll find the shops, and phone them if you say so.'));
      const tries = add(el('div', 'tries'));
      for (const t of TRY) tries.append(Object.assign(el('button', '', t), { type: 'button', onclick: () => send(t) }));
    }
    if (focus) $('chatText').focus();
    if (wrapUp) howItWent();
  }
  // out of the way while the calls run, so the live conversations can be read
  function tuck(label = 'Ask or talk') {
    $('chatOpen').querySelector('span').textContent = label;
    $('chat').hidden = true;
    $('chatOpen').hidden = false;
    $('chatOpen').setAttribute('aria-expanded', 'false');
  }
  function close() {
    listening?.cancel();
    live?.drop();
    hush();
    spoken = false;
    tuck();
    $('chatOpen').focus();
  }
  function howItWent() {
    if (busy || listening) return setTimeout(howItWent, 800);
    if (!wrapUp) return;
    wrapUp = '';
    send('', { over: true });
  }
  function lock(on) {
    busy = on;
    $('chatSend').disabled = $('chatMic').disabled = on;
  }

  // one thing said, and everything that comes of it
  async function send(text, { lang = '', over = false, shown = false } = {}) {
    if (busy || (!over && !text.trim())) return;
    hush();
    document.querySelector('#chatLines .tries')?.remove();
    if (!over && !shown) add(el('p', 'me-said', text));
    lock(true);
    mode('thinking', 'Thinking…');
    let bubble = add(el('p', 'bot wait')), saidAnything = false, offer = null;
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat, text, lang, over }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'I can’t answer right now. You can still use the form.');
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) {
          const m = JSON.parse(buf.slice(0, i));
          if (m.type === 'chat') chat = m.id;
          if (m.type === 'text') { bubble.textContent += m.text; saidAnything = true; $('chatLines').scrollTop = 1e9; }
          if (m.type === 'step') mode('thinking', m.text + '…');
          if (m.type === 'hunt') page.found(m);
          if (m.type === 'offer') offer = m;
          if (m.type === 'error') throw new Error(m.text);
        }
      }
    } catch (e) {
      if (!saidAnything) bubble.remove();
      bubble = null;
      note(e.message || 'Something went wrong. Try again.');
    }
    lock(false);
    mode('');
    if (bubble && !saidAnything) bubble.remove();
    if (offer) showOffer(offer);
    if (bubble && spoken && !$('chat').hidden) await speak(!offer && !over);
  }
  function showOffer(o) {
    document.querySelectorAll('.offer').forEach(x => x.remove());
    const box = el('div', 'offer'), list = el('ol');
    list.append(...o.shops.map(s => el('li', '', s.name)));
    const ids = o.shops.map(s => s.id), go = el('button', '', o.shut ? 'Play the shopkeeper instead' : o.shops.length === 1 ? 'Call this shop' : `Call these ${o.shops.length} shops`);
    go.type = 'button';
    go.onclick = async () => {
      go.disabled = true;
      if (o.shut) { close(); return page.practise(ids); }
      if (await page.ring(ids)) { offered = o.hunt; told = ''; box.remove(); note('Calling now. You can read along on the page.'); setTimeout(() => tuck('Calling the shops…'), 900); }
      else { go.disabled = false; note($('error').textContent || 'The calls could not start. Try again.'); }
    };
    box.append(el('strong', '', o.shut ? 'Shops can’t be called right now' : 'Ready to call'), list, go, el('small', '', o.shut || 'Our AI phones them for real. Nobody is called until you press this.'));
    add(box);
  }

  // ---- voice ----
  async function speak(thenListen) {
    if (!page.status().speaks) return;
    mode('speaking', 'Speaking…');
    try {
      const r = await fetch('/api/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat }) });
      if (!r.ok) throw new Error();
      const { audio } = await r.json();
      if (!spoken || busy || listening) return;
      player = new Audio('data:audio/wav;base64,' + audio);
      await new Promise((done, bad) => { player.onended = done; player.onerror = bad; player.onpause = () => done(); player.play().catch(bad); });
      player = null;
      mode('');
      if (thenListen && spoken && !busy && !$('chat').hidden) listen();
    } catch { player = null; mode(''); }
  }
  // a live talk with the voice agent. What was said then goes to the helper, which finds the shops
  async function goLive() {
    if (busy || listening || live) return;
    open(false);
    hush();
    document.querySelector('#chatLines .tries')?.remove();
    let dropped = false, call = null;
    live = { stop: () => call?.stop(), drop: () => { dropped = true; call?.stop(); } };
    lock(true);
    $('chatMic').disabled = false;
    $('chatMic').setAttribute('aria-pressed', 'true');
    mode('thinking', 'Connecting…');
    const finish = r => {
      live = null;
      $('chatMic').setAttribute('aria-pressed', 'false');
      lock(false);
      mode('');
      if (dropped || !r) return;
      if (!r.heard) return note(r.why === 'off' ? 'I can’t talk right now. Type it, or tap the microphone.' : 'I didn’t catch anything. Try again, or type it.');
      send(r.heard + (r.understood ? ` (Our voice assistant’s last words were: “${r.understood}”)` : ''), { shown: true });
    };
    try {
      call = await talkLive({ state: t => mode('listening', t), line: (who, text) => add(el('p', who === 'them' ? 'me-said' : 'bot', text)), over: finish });
      if (dropped) call.stop();
    } catch (e) { finish(null); note(e.message); }
  }
  async function listen() {
    if (busy || listening) return;
    hush();
    if (!canRecord) return note('Your browser can’t record here. Type it instead.');
    let stream;
    const mine = (listening = { cancel: () => {}, stop: () => {} });
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { listening = null; return note('I need your microphone for that. Allow it in the browser, or type instead.'); }
    if (listening !== mine) return stream.getTracks().forEach(t => t.stop());
    spoken = true;
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {}), chunks = [], ctx = new AudioContext(), ear = ctx.createAnalyser(), wave = new Float32Array(1024);
    ear.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(ear);
    const start = Date.now();
    let voiceAt = 0, loud = 0, floor = 0.01, keep = true;
    // stops by itself: a second after they finish, or if nobody speaks
    const timer = setInterval(() => {
      ear.getFloatTimeDomainData(wave);
      const level = Math.sqrt(wave.reduce((t, x) => t + x * x, 0) / wave.length), now = Date.now();
      if (level > Math.max(0.012, floor * 2.5)) { if (++loud >= 3) voiceAt = now; } else { loud = 0; floor = floor * 0.95 + level * 0.05; }
      if (voiceAt ? now - voiceAt > 1100 : now - start > 7000) { keep = !!voiceAt; rec.state === 'recording' && rec.stop(); }
      else if (now - start > 25000) rec.state === 'recording' && rec.stop();
    }, 60);
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = async () => {
      clearInterval(timer);
      stream.getTracks().forEach(t => t.stop());
      ctx.close();
      listening = null;
      $('chatMic').setAttribute('aria-pressed', 'false');
      mode('');
      if (!keep || !chunks.length) return;
      lock(true);
      mode('thinking', 'Listening back…');
      let heard = null;
      try {
        const audio = await new Promise((ok, bad) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = bad; f.readAsDataURL(new Blob(chunks)); });
        const r = await fetch('/api/hear', { method: 'POST', body: JSON.stringify({ audio, mime: rec.mimeType.split(';')[0] }) });
        heard = await r.json();
        if (!r.ok) throw new Error(heard.error);
      } catch (e) { heard = null; note(e.message || 'I didn’t catch that. Say it once more?'); }
      lock(false);
      mode('');
      if (heard) send(heard.text, { lang: heard.lang });
    };
    mine.stop = () => { voiceAt ||= Date.now(); rec.state === 'recording' && rec.stop(); };
    mine.cancel = () => { keep = false; rec.state === 'recording' && rec.stop(); };
    rec.start(250);
    $('chatMic').setAttribute('aria-pressed', 'true');
    mode('listening', 'Listening… just talk');
  }

  $('chatOpen').onclick = $('tellType').onclick = () => open();
  $('tellSpeak').onclick = () => { open(false); listen(); };
  $('chatClose').onclick = close;
  $('tellLive').onclick = goLive;
  $('chatMic').onclick = () => (live ? live.stop() : listening ? listening.stop() : listen());
  $('chatForm').onsubmit = e => {
    e.preventDefault();
    const text = $('chatText').value.trim();
    if (!text || busy) return;
    listening?.cancel();
    spoken = false; // they type, so it answers in writing
    $('chatText').value = '';
    send(text);
  };
  $('chat').onkeydown = e => { if (e.key === 'Escape') close(); };
  return {
    ready() {
      const on = !!page.status().chat;
      document.querySelector('.tell').hidden = document.querySelector('.orline').hidden = !on;
      if ($('chat').hidden) $('chatOpen').hidden = !on;
      $('tellSpeak').hidden = $('chatMic').hidden = !canRecord;
      $('tellLive').hidden = !(on && page.status().desk && canRecord && window.AudioWorkletNode);
    },
    // the calls it offered are over: it says how they went, once
    callsOver(id) {
      if (!chat || id !== offered || told === id) return;
      told = id;
      offered = '';
      wrapUp = id;
      if (innerWidth > 960) open(false); // there is room for the table and the helper; on a phone the table comes first
      else tuck('How did it go?');
    },
  };
}
