// The talk button: a live conversation with our Sarvam Voice Agent. It only finds out what you want and where; the helper does the rest.
export const decodeMu = b => { const u = ~b & 255, t = (((u & 15) << 3) + 132) << ((u & 112) >> 4); return (u & 128 ? 132 - t : t - 132) / 32768; };

// on: { state(text), line(who, text), over({ why, heard, understood }) }. Gives back { stop() }
export async function talkLive(on) {
  let mic;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch { throw new Error('I need your microphone for that. Allow it in the browser, or type instead.'); }
  const ctx = new AudioContext(), playing = new Set();
  const quiet = () => { playing.forEach(s => s.stop()); playing.clear(); at = 0; };
  let at = 0, over = false, last = { why: 'off', heard: '', understood: '' };
  try { await ctx.audioWorklet.addModule('/mic.js'); }
  catch (e) { mic.getTracks().forEach(t => t.stop()); ctx.close(); throw e; }
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/desk`);
  ws.binaryType = 'arraybuffer';
  const node = new AudioWorkletNode(ctx, 'mic');
  ctx.createMediaStreamSource(mic).connect(node);
  node.port.onmessage = e => ws.readyState === 1 && ws.send(e.data);
  ws.onmessage = e => {
    if (typeof e.data !== 'string') {
      const b = new Uint8Array(e.data);
      if (!b.length) return;
      const buf = ctx.createBuffer(1, b.length, 8000), ch = buf.getChannelData(0), src = ctx.createBufferSource();
      for (let i = 0; i < b.length; i++) ch[i] = decodeMu(b[i]);
      src.buffer = buf;
      src.connect(ctx.destination);
      at = Math.max(ctx.currentTime + 0.03, at);
      src.start(at);
      at += buf.duration;
      playing.add(src);
      src.onended = () => playing.delete(src);
      return;
    }
    const m = JSON.parse(e.data);
    if (m.type === 'ready') on.state('Listening… just talk');
    if (m.type === 'clear') quiet();
    if (m.type === 'line') on.line(m.who, m.text);
    if (m.type === 'end') last = m;
  };
  ws.onclose = () => {
    if (over) return;
    over = true;
    mic.getTracks().forEach(t => t.stop());
    // let the goodbye finish
    setTimeout(() => { quiet(); ctx.close(); on.over(last); }, last.why === 'done' ? Math.min(4000, Math.max(0, (at - ctx.currentTime) * 1000)) : 0);
  };
  return { stop: () => (ws.readyState === 1 ? ws.send('finish') : ws.close()) };
}
