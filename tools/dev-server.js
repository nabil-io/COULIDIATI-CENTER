#!/usr/bin/env node
/* COULIDIATI CENTER — serveur de développement local (NON Netlify).
 * Sert les fichiers statiques + route /api/* vers netlify/functions/api
 * et /produit/* vers og, avec un store Netlify Blobs simulé en mémoire.
 * Usage : node tools/dev-server.js [port]   (ne pas utiliser en production !)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.join(__dirname, '..');
const PORT = parseInt(process.argv[2] || '8888', 10);

// ---- Blobs simulé ----
const mem = new Map();
const fakeStore = {
  async get(k, opts) { if (!mem.has(k)) return null; const v = mem.get(k); if (opts && opts.type === 'json') return typeof v === 'string' ? JSON.parse(v) : v; if (opts && opts.type === 'arrayBuffer') return v; return typeof v === 'string' ? v : v.toString('utf8'); },
  async setJSON(k, v) { mem.set(k, JSON.stringify(v)); },
  async set(k, v) { mem.set(k, v); },
  async delete(k) { mem.delete(k); },
  async getWithMetadata(k) { if (!mem.has(k)) return null; return { data: mem.get(k), metadata: mem.get(k + '::meta') || {} }; },
};
const origLoad = Module._load;
Module._load = function (request) { if (request === '@netlify/blobs') return { getStore: () => fakeStore }; return origLoad.apply(this, arguments); };

const apiHandler = require(path.join(ROOT, 'netlify/functions/api.js')).handler;
const ogHandler = require(path.join(ROOT, 'netlify/functions/og.js')).handler;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json' };

function readBody(req) { return new Promise((resolve) => { const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => resolve(Buffer.concat(chunks))); }); }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let p = decodeURIComponent(url.pathname);
  try {
    // ---- API ----
    if (p.startsWith('/api/')) {
      const body = await readBody(req);
      const headers = {}; Object.keys(req.headers).forEach((k) => { headers[k] = req.headers[k]; });
      const event = { httpMethod: req.method, path: p, body: body.length ? body.toString('utf8') : null, isBase64Encoded: false, headers, queryStringParameters: Object.fromEntries(url.searchParams) };
      // upload : passer le corps brut base64
      if (p === '/api/upload') { event.body = body.toString('base64'); event.isBase64Encoded = true; }
      const out = await apiHandler(event);
      res.writeHead(out.statusCode || 200, out.headers || {});
      res.end(out.isBase64Encoded ? Buffer.from(out.body, 'base64') : out.body);
      return;
    }
    // ---- produit OG ----
    if (p.startsWith('/produit/')) {
      const out = await ogHandler({ httpMethod: 'GET', path: p, headers: {}, queryStringParameters: {} });
      res.writeHead(out.statusCode || 200, out.headers || {}); res.end(out.body); return;
    }
    // ---- statique ----
    if (p.endsWith('/')) p += 'index.html';
    let file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(file).pipe(res);
  } catch (e) { res.writeHead(500); res.end('server error'); }
});

server.listen(PORT, () => console.log(`COULIDIATI CENTER dev server: http://localhost:${PORT}  (Blobs simulé, NON production)`));
