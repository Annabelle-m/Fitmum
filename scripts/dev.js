// Serveur local sans dépendance : sert public/ et les routes de api/, comme Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..', 'public');
const port = process.env.PORT || 3000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};
// Mêmes en-têtes de sécurité qu'en ligne.
const config = JSON.parse(await readFile(join(root, '..', 'vercel.json'), 'utf8'));
const security = Object.fromEntries(config.headers[0].headers.map((h) => [h.key, h.value]));

const routes = {
  '/api/repas': (await import('../api/repas.js')).POST,
  '/api/coach': (await import('../api/coach.js')).POST,
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (routes[pathname] && req.method === 'POST') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(`http://${req.headers.host}${req.url}`, {
      method: 'POST',
      headers: req.headers,
      body: Buffer.concat(chunks),
    });
    const out = await routes[pathname](request);
    res.writeHead(out.status, { 'Content-Type': 'application/json' });
    return res.end(await out.text());
  }
  try {
    const file = join(root, normalize(pathname === '/' ? '/index.html' : pathname));
    const data = await readFile(file);
    res.writeHead(200, { ...security, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404).end('Introuvable');
  }
}).listen(port, () => console.log(`Fitmum : http://localhost:${port}`));
