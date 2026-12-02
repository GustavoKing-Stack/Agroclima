import http from 'node:http';
import { readFile } from 'node:fs/promises';
const allowed = new Set(['index.html', 'style.css', 'app.js', 'data.mjs', 'ml.mjs', 'ai.js', 'gemini.js', 'firebase-config.js', 'model.json']);
const types = { json: 'application/json', html: 'text/html', css: 'text/css', js: 'application/javascript', mjs: 'application/javascript' };
http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  if (!allowed.has(name)) { res.writeHead(404); res.end('Não encontrado'); return; }
  try {
    const bytes = await readFile(new URL('./public/' + name, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[name.split('.').pop()] + '; charset=utf-8' });
    res.end(bytes);
  } catch { res.writeHead(500); res.end('Erro ao ler arquivo'); }
}).listen(8080, '127.0.0.1', () => console.log('Abra http://localhost:8080. Para encerrar: Ctrl+C.'));
