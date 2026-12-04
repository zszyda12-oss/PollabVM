import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const port = Number(process.env.PORT || 3001);
const submissionsFile = join(root, 'data', 'submissions.json');
mkdirSync(join(root, 'data'), { recursive: true });
if (!existsSync(submissionsFile)) writeFileSync(submissionsFile, '[]');

const clients = new Map();
const queue = [];
const chat = [];
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function cleanText(value, max = 80) {
  return String(value || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max);
}
function isAllowedUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname;
  } catch { return false; }
}
function getSubmissions() {
  try { return JSON.parse(readFileSync(submissionsFile, 'utf8')); } catch { return []; }
}
function saveSubmissions(value) { writeFileSync(submissionsFile, JSON.stringify(value, null, 2)); }
function snapshot() {
  return {
    users: [...clients.values()].map(({ id, name }) => ({ id, name })),
    queue: queue.map((id) => ({ id, name: clients.get(id)?.name || 'Gość' })),
    chat,
    novncUrl: cleanText(process.env.NOVNC_URL || '/novnc/vnc.html', 400),
    submissions: getSubmissions().filter((item) => item.status === 'approved').map(({ name, description, url }) => ({ name, description, url })),
  };
}
function broadcast(payload = { type: 'state', state: snapshot() }) {
  const data = JSON.stringify(payload);
  for (const ws of clients.keys()) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}

const server = createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0];
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, connected: clients.size }));
  }
  if (pathname === '/api/submissions' && req.method === 'POST') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { body += chunk; if (body.length > 4000) req.destroy(); });
    req.on('end', () => {
      try {
        const input = JSON.parse(body);
        const name = cleanText(input.name, 50);
        const description = cleanText(input.description, 300);
        const url = cleanText(input.url, 400);
        if (!name || !description || !isAllowedUrl(url)) {
          res.writeHead(400, { 'content-type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Podaj nazwę, opis i poprawny adres HTTP(S).' }));
        }
        const submissions = getSubmissions();
        const item = { id: crypto.randomUUID(), name, description, url, status: 'pending', createdAt: Date.now() };
        submissions.push(item);
        saveSubmissions(submissions);
        res.writeHead(201, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, id: item.id }));
      } catch {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Nieprawidłowe dane.' }));
      }
    });
    return;
  }
  if (req.url?.startsWith('/ws')) return res.writeHead(426).end('WebSocket required');
  const requested = decodeURIComponent(pathname);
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
  broadcast();

  ws.on('message', (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    const client = clients.get(ws);
    if (!client || !message || typeof message.type !== 'string') return;

    if (message.type === 'hello') client.name = cleanText(message.name, 24) || 'Gość';
    else if (message.type === 'chat') {
      const text = cleanText(message.text, 300);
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
    } else return;
    broadcast();
  });

  ws.on('close', () => {
    const client = clients.get(ws);
    clients.delete(ws);
    if (client) {
      const index = queue.indexOf(client.id);
      if (index !== -1) queue.splice(index, 1);
    }
    broadcast();
  });
});

server.listen(port, '0.0.0.0', () => console.log(`PollabVM listening on ${port}`));
