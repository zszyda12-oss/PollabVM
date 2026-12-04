import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const port = Number(process.env.PORT || 3001);
const clients = new Map();
const queue = [];
const chat = [];
const desktop = { screen: 'desktop', note: 'Witaj w PollabVM! To wspólna przestrzeń demonstracyjna.' };
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function cleanName(value) {
  return String(value || 'Gość').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24) || 'Gość';
}
function snapshot() {
  return {
    users: [...clients.values()].map(({ id, name }) => ({ id, name })),
    queue: queue.map((id) => ({ id, name: clients.get(id)?.name || 'Gość' })),
    chat,
    desktop,
  };
}
function broadcast(payload = { type: 'state', state: snapshot() }) {
  const data = JSON.stringify(payload);
  for (const ws of clients.keys()) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}
function sendState() { broadcast(); }

const server = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, connected: clients.size }));
  }
  if (req.url?.startsWith('/ws')) return res.writeHead(426).end('WebSocket required');
  const requested = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = normalize(requested).replace(/^([.][.][/\\])+/, '');
  let file = join(dist, safePath === '/' ? 'index.html' : safePath);
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) file = join(dist, 'index.html');
  res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
  createReadStream(file).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', (ws) => {
  const id = crypto.randomUUID();
  clients.set(ws, { id, name: 'Gość', lastChat: 0 });
  ws.send(JSON.stringify({ type: 'welcome', id, state: snapshot() }));
  sendState();

  ws.on('message', (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    const client = clients.get(ws);
    if (!client || !message || typeof message.type !== 'string') return;

    if (message.type === 'hello') {
      client.name = cleanName(message.name);
    } else if (message.type === 'chat') {
      const text = String(message.text || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 300);
      const now = Date.now();
      if (!text || now - client.lastChat < 700) return;
      client.lastChat = now;
      chat.push({ id: crypto.randomUUID(), name: client.name, text, at: now });
      if (chat.length > 80) chat.shift();
    } else if (message.type === 'queue_join') {
      if (!queue.includes(client.id)) queue.push(client.id);
    } else if (message.type === 'queue_leave') {
      const index = queue.indexOf(client.id);
      if (index !== -1) queue.splice(index, 1);
    } else if (message.type === 'action') {
      if (queue[0] !== client.id) return;
      const action = message.action;
      if (action === 'desktop') desktop.screen = 'desktop';
      else if (action === 'browser') desktop.screen = 'browser';
      else if (action === 'notes') desktop.screen = 'notes';
      else if (action === 'write_note') desktop.note = String(message.value || '').slice(0, 240);
      else return;
    } else {
      return;
    }
    sendState();
  });

  ws.on('close', () => {
    const client = clients.get(ws);
    clients.delete(ws);
    if (client) {
      const index = queue.indexOf(client.id);
      if (index !== -1) queue.splice(index, 1);
    }
    sendState();
  });
});

server.listen(port, '0.0.0.0', () => console.log(`PollabVM listening on ${port}`));
