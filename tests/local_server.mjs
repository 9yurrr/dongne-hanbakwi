#!/usr/bin/env node
/**
 * 로컬 확인용 서버 — 정적 빌드(out/) + Netlify Function(/api/genrank)을 한 프로세스로 띄운다.
 *
 *   node tests/local_server.mjs [--port 4173] [--dir out] [--no-key]
 *
 *   --no-key : 핸들러에서 GENRANK_API_KEY 를 비워 스냅샷 폴백 경로를 확인한다.
 *   (배포 환경에서는 Netlify Functions 가 같은 핸들러를 /api/genrank 로 서빙한다)
 */

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}
const PORT = Number(arg('--port', process.env.PORT || 4173));
const OUT_DIR = path.resolve(ROOT, arg('--dir', 'out'));
const NO_KEY = argv.includes('--no-key');

if (NO_KEY) {
  process.env.GENRANK_API_KEY = '';
  delete process.env.GENRANK_API_KEY;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
};

/** URL pathname → out 안의 파일 경로 (경로 이탈 방지) */
function resolveStatic(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }
  const rel = decoded.replace(/^\/+/, '');
  const candidates = [];
  if (decoded.endsWith('/')) {
    candidates.push(path.join(OUT_DIR, rel, 'index.html'));
  } else {
    candidates.push(path.join(OUT_DIR, rel));
    candidates.push(path.join(OUT_DIR, rel, 'index.html'));
    candidates.push(path.join(OUT_DIR, `${rel}.html`));
  }
  for (const file of candidates) {
    const resolved = path.resolve(file);
    if (resolved !== OUT_DIR && !resolved.startsWith(OUT_DIR + path.sep)) continue;
    try {
      if (fs.statSync(resolved).isFile()) return resolved;
    } catch {
      /* try next */
    }
  }
  return null;
}

const { default: genrankHandler } = await import('../netlify/functions/genrank.mjs');

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

    if (url.pathname === '/api/genrank' || url.pathname === '/api/genrank/') {
      const request = new Request(url.toString(), { method: req.method, headers: req.headers });
      const response = await genrankHandler(request);
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
      res.end(await response.text());
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const file = resolveStatic(url.pathname);
    if (!file) {
      const notFound = path.join(OUT_DIR, '404.html');
      if (fs.existsSync(notFound)) {
        res.writeHead(404, { 'Content-Type': MIME['.html'] });
        res.end(await fsp.readFile(notFound));
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
      }
      return;
    }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(await fsp.readFile(file));
  } catch (err) {
    console.error('[local_server] error:', err?.message || err);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`local_server: http://127.0.0.1:${PORT} (out=${OUT_DIR}, key=${NO_KEY ? 'off' : 'on'})`);
});
