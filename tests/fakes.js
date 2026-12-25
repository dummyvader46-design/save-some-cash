// Free stand-ins for Sarvam and the phone carrier. They speak the documented message shapes; nothing here leaves this machine.
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

export async function fakeSarvam() {
  const f = { stt: [], chats: [], spoken: [], judge: () => ({ done: 0.95, hold: 0.02 }), reply: () => 'ठीक है।', read: () => ({}), firstWordMs: 20 };
  const server = http.createServer(async (req, res) => {
    let s = '';
    for await (const c of req) s += c;
    const b = JSON.parse(s || '{}');
    const json = o => (res.writeHead(200, { 'content-type': 'application/json' }), res.end(JSON.stringify(o)));
    if (req.url === '/v2/systemone') {
      const answers = {};
      const j = f.judge(b.state);
      for (const [k, q] of Object.entries(b.questions)) answers[k] = k === 'who' ? { type: 'choice', choice: f.who?.(b.state) || 'person', confidence: 0.95 } : q.type === 'noul' ? { type: 'noul', noul: j[k] ?? 0.5 } : { type: 'choice', choice: Object.keys(q.criteria)[0], confidence: 0.1 };
      return json({ model: b.model, answers });
    }
    if (req.url === '/v2/chat/completions') {
      if (!b.stream) return json({ choices: [{ message: { content: JSON.stringify(f.read(b.messages)) } }] });
      f.chats.push(b.messages);
      const text = f.reply(b.messages);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      await new Promise(r => setTimeout(r, f.firstWordMs));
      for (const w of text.split(/(?<= )/)) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`);
      return res.end('data: [DONE]\n\n');
    }
    if (req.url === '/text-to-speech/stream') {
      (f.streamed ||= []).push(b);
      if (f.streamFails) return res.writeHead(400).end(`{"error":"no ${b.model}"}`);
      res.writeHead(200, { 'content-type': 'audio/mulaw' });
      return res.end(Buffer.alloc(1600, 0xff));
    }
    res.writeHead(404).end();
  });
  const wss = new WebSocketServer({ server });
  wss.on('connection', (ws, req) => {
    if (req.url.startsWith('/speech-to-text-realtime')) {
      JSON.parse(new URL(req.url, 'http://x').searchParams.get('keyterms') || '[]').map(k => k.trim()); // Saaras refuses anything but a list
      ws.heard = 0;
      f.stt.push(ws);
      ws.send('{"type":"session.begin"}');
      ws.on('message', m => (ws.heard += JSON.parse(m).event === 'audio_input' ? 1 : 0));
      return;
    }
    ws.on('message', raw => {
      const m = JSON.parse(raw);
      if (m.type !== 'text') return;
      f.spoken.push(m.data.text);
      const ms = f.msPerChar ? m.data.text.length * f.msPerChar : 200;
      setTimeout(() => {
        ws.send(JSON.stringify({ type: 'audio', data: { audio: Buffer.alloc(ms * 8, 0xff).toString('base64') } }));
        ws.send('{"type":"event","data":{"event_type":"final"}}');
      }, 15);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  f.port = server.address().port;
  // the shopkeeper speaks
  f.say = async (text, { ws = f.stt.at(-1), ms = 60, lang = 'hi-IN', sure = 0.95 } = {}) => {
    const send = o => ws.send(JSON.stringify(o));
    send({ type: 'vad.speech_start' });
    await wait(ms);
    if (text) send({ type: 'transcript.partial', text });
    send({ type: 'vad.speech_end' });
    await wait(15);
    if (text) send({ type: 'transcript.final', text, language: lang, language_confidence: sure });
  };
  f.close = () => (wss.clients.forEach(c => c.terminate()), server.closeAllConnections(), server.close());
  return f;
}
export async function fakeCarrier(appPort) {
  const c = { dialled: [], sockets: [], frames: [], closed: 0, onDial: () => 'answer' };
  const server = http.createServer(async (req, res) => {
    let s = '';
    for await (const x of req) s += x;
    const b = JSON.parse(s);
    res.setHeader('content-type', 'application/json');
    res.end('{"status":true,"data":{"outbound_queue_id":1}}');
    c.dialled.push(b);
    if (c.onDial(b.customer_number) !== 'answer') return;
    const ws = new WebSocket(b.websocket_url.replace(/^wss:\/\/[^/]+/, `ws://127.0.0.1:${appPort}`));
    ws.on('open', () => ws.send(JSON.stringify({ event: 'start', streamSid: 's', start: { customParameters: b.custom_parameters } })));
    ws.on('message', m => (m = JSON.parse(m)).event === 'media' && c.frames.push(Buffer.from(m.media.payload, 'base64').length));
    ws.on('close', () => c.closed++);
    c.sockets.push(ws);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  c.port = server.address().port;
  c.close = () => (c.sockets.forEach(w => w.terminate()), server.closeAllConnections(), server.close());
  return c;
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function until(fn, ms = 5000, what = 'condition') {
  for (const t = Date.now(); Date.now() - t < ms; await wait(10)) {
    const v = await fn();
    if (v) return v;
  }
  throw new Error(`timed out waiting for ${what}`);
}
