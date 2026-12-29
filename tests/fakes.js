// Free stand-ins for Sarvam and the phone carrier. They speak the documented message shapes; nothing here leaves this machine.
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

export async function fakeSarvam() {
  const f = { stt: [], chats: [], spoken: [], judge: () => ({ done: 0.95, hold: 0.02 }), reply: () => 'ठीक है।', read: () => ({}), firstWordMs: 20 };
  const server = http.createServer(async (req, res) => {
    let s = '';
    for await (const c of req) s += c;
    const json = o => (res.writeHead(200, { 'content-type': 'application/json' }), res.end(JSON.stringify(o)));
    if (req.url === '/speech-to-text') return (f.heard ||= []).push(s), json(f.hear?.() || { transcript: 'mixer grinder', language_code: 'en-IN' });
    const b = JSON.parse(s || '{}');
    // Managed Agents: f.agent(text or tool results) gives { say } or { calls: [[name, arguments]] }
    if (req.url === '/v2/agents') return (f.agents ||= []).push(b), json({ id: 'agent-1' });
    if (/^\/v2\/agents\/agent-1\/(versions|deploy)$/.test(req.url)) return json({});
    if (req.url === '/v1/conversations') return (f.labels ||= []).push(req.headers['x-panja-origin']), json({ id: 'talk-' + (f.talks = (f.talks || 0) + 1) });
    if (req.url === '/v1/responses' || req.url.endsWith('/tool-results')) {
      (f.asked ||= []).push(b);
      const o = f.agent(b.message?.parts[0].text ?? b.results, b), send = x => res.write(`data: ${JSON.stringify(x)}\n\n`);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      for (const w of (o.say || '').split(/(?<= )/)) if (w) send({ type: 'text-delta', id: 't1', delta: w });
      if (o.after) send({ type: 'text-delta', id: 't2', delta: o.after });
      if (o.calls) send({ type: 'data-function-call-request', data: { requestId: 'r' + f.asked.length, calls: o.calls.map(([name, args], i) => ({ toolCallId: 't' + i, name, arguments: args })) } });
      return res.end('data: [DONE]\n\n');
    }
    if (req.url === '/text-lid') return json(f.lid?.(b.input) || { language_code: 'en-IN', script_code: 'Latn' });
    if (req.url === '/v2/embeddings') return (f.embedded ||= []).push(b.input), json({ data: b.input.map((t, index) => ({ index, embedding: ['rice', 'phone', 'shoe'].map(w => (t.toLowerCase().includes(w) ? 1 : 0.01)) })) });
    if (req.url === '/v2/systemone') {
      const answers = {};
      const j = f.judge(b.state);
      for (const [k, q] of Object.entries(b.questions)) answers[k] = k === 'lang' ? { type: 'choice', choice: f.lang?.(b.state) || Object.keys(q.criteria)[0], confidence: f.lang ? 0.95 : 0.1 } : k === 'who' ? { type: 'choice', choice: f.who?.(b.state) || 'person', confidence: 0.95 } : q.type === 'noul' ? { type: 'noul', noul: j[k] ?? 0.5 } : { type: 'choice', choice: Object.keys(q.criteria)[0], confidence: 0.1 };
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
      f.streaming = (f.streaming || 0) + 1;
      res.on('close', () => f.streaming--);
      if (f.streaming > (f.streamMax || 99)) return res.writeHead(429).end('{"error":"too many"}');
      if (f.streamSlow) await wait(f.streamSlow);
      if (f.streamFails === true || (f.streamFails && f.streamFails === b.model)) return res.writeHead(400).end(`{"error":"no ${b.model}"}`);
      res.writeHead(200, { 'content-type': 'audio/mulaw' });
      return res.end(Buffer.alloc(1600, 0xff));
    }
    res.writeHead(404).end();
  });
  const wss = new WebSocketServer({ server });
  wss.on('connection', (ws, req) => {
    if (req.url.startsWith('/speech-to-text-realtime')) {
      ws.heard = 0;
      ws.settings = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
      f.stt.push(ws);
      ws.send('{"type":"session.begin"}');
      ws.on('message', m => ((m = JSON.parse(m)), m.event === 'config.update' && Object.assign(ws.settings, m), (ws.heard += m.event === 'audio_input' ? 1 : 0)));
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
// Vobiz: takes a call order, asks the app what to do when "they" pick up, and opens the sound socket it is told to
export async function fakeVobiz(appPort) {
  const v = { dialled: [], calls: new Map(), hungUp: [], keys: new Set(), app: 'theirs', apps: [{ app_id: 'theirs', app_name: 'before' }], onDial: () => 'answer' };
  const local = u => u.replace(/^(http|ws)s:\/\/[^/]+/, `$1://127.0.0.1:${appPort}`);
  v.tell = async (url, fields) => {
    const r = await fetch(local(url), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields) });
    return { status: r.status, xml: await r.text() };
  };
  // do what the XML says
  v.obey = (uuid, xml) => {
    const c = { uuid, xml, got: [], sound: 0, closed: false };
    v.calls.set(uuid, c);
    const url = xml.match(/<Stream [^>]*>([^<]+)<\/Stream>/)?.[1];
    if (!url) return c;
    if (url.includes('&')) throw new Error('a bare & is not XML');
    c.ws = new WebSocket(local(url));
    c.ws.on('open', () => c.ws.send(JSON.stringify({ sequenceNumber: 0, event: 'start', start: { callId: uuid, streamId: 's-' + uuid, tracks: ['inbound'], mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000 } }, extra_headers: '{}' })));
    c.ws.on('message', m => {
      c.got.push((m = JSON.parse(m)));
      if (m.event === 'playAudio') c.sound += Buffer.from(m.media.payload, 'base64').length;
    });
    c.ws.on('close', () => (c.closed = true));
    c.ws.on('error', () => (c.closed = true));
    c.speak = b => c.ws.send(JSON.stringify({ event: 'media', streamId: 's-' + uuid, media: { track: 'inbound', payload: b.toString('base64') } }));
    return c;
  };
  const server = http.createServer(async (req, res) => {
    let s = '';
    for await (const x of req) s += x;
    v.keys.add(`${req.headers['x-auth-id']}:${req.headers['x-auth-token']}`);
    const json = o => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(o));
    if (/\/numbers\?/.test(req.url)) return json({ items: [{ e164: '+910000000000', status: 'active', application_id: v.app }] });
    if (/\/numbers\/%2B910000000000\/application$/.test(req.url)) return (v.app = req.method === 'DELETE' ? undefined : JSON.parse(s).application_id), json({});
    if (/\/Application\//.test(req.url)) return req.method === 'GET' ? json({ objects: v.apps }) : (v.apps.push({ app_id: 'ours', ...JSON.parse(s) }), json({ app_id: 'ours' }));
    if (req.method === 'DELETE') return v.hungUp.push(req.url.split('/').at(-2)), res.writeHead(204).end();
    if (v.onDial(JSON.parse(s).to) === 'refuse') return res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: `cannot ring ${JSON.parse(s).to}` }));
    const b = JSON.parse(s), uuid = 'out-' + (v.dialled.length + 1);
    v.dialled.push({ ...b, path: req.url });
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Call fired', request_uuid: uuid }));
    const f = { From: b.from, To: b.to, CallUUID: uuid, Direction: 'outbound' }, what = v.onDial(b.to);
    if (what === 'answer') v.obey(uuid, (await v.tell(b.answer_url, { ...f, Event: 'StartApp', CallStatus: 'in-progress' })).xml);
    if (what === 'busy') v.tell(b.hangup_url, { ...f, Event: 'Hangup', CallStatus: 'busy' });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  v.port = server.address().port;
  v.close = () => (v.calls.forEach(c => c.ws?.terminate()), server.closeAllConnections(), server.close());
  return v;
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function until(fn, ms = 5000, what = 'condition') {
  for (const t = Date.now(); Date.now() - t < ms; await wait(10)) {
    const v = await fn();
    if (v) return v;
  }
  throw new Error(`timed out waiting for ${what}`);
}
