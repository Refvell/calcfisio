#!/usr/bin/env node
/**
 * CalcFisio — Servidor estático local para pruebas (replica Pretty URLs de Cloudflare Pages)
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const PORT = Number(process.env.PORT || 8080);
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

async function isFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

function safeResolve(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const normalized = path.posix.normalize(decoded);
  const candidate = path.resolve(PUBLIC_DIR, '.' + normalized);
  if (!candidate.startsWith(PUBLIC_DIR)) {
    return null;
  }
  return candidate;
}

async function resolveFile(urlPath) {
  const base = safeResolve(urlPath);
  if (!base) return null;

  if (await isFile(base)) return base;

  const indexCandidate = path.join(base, 'index.html');
  if (await isFile(indexCandidate)) return indexCandidate;

  if (!path.extname(base)) {
    const htmlCandidate = base + '.html';
    if (await isFile(htmlCandidate)) return htmlCandidate;
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const filePath = await resolveFile(req.url || '/');
    if (filePath) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const body = await fs.readFile(filePath);
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(body);
      return;
    }

    const notFoundPath = path.join(PUBLIC_DIR, '404.html');
    const body = await fs.readFile(notFoundPath);
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(body);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Error interno del servidor');
    console.error(err);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`CalcFisio disponible en http://${HOST}:${PORT}/`);
});
