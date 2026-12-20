// La Tablée : un seul processus Node qui sert les pages du jeu et le temps réel (WebSocket sur /ws).
// Les salons vivent en mémoire : rien n'est écrit sur le disque, tout disparaît au redémarrage ou après 24 h.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Salons } from './salons.js';
import { LISTE_JEUX } from './jeux/index.js';

const ici = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(ici, '..', 'public');
const PORT = Number(process.env.PORT) || 8080;
const require = createRequire(import.meta.url);
const FICHIERS_EN_PLUS = {
  '/vendor/qrcode.js': require.resolve('qrcode-generator/qrcode.js'),
  '/vendor/trois.js': path.resolve(ici, '..', 'vendor', 'trois.js'), // construit par `npm run construire`
};
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const COMPRESSIBLES = new Set(['.html', '.js', '.css', '.json', '.svg', '.webmanifest']);
const compresses = new Map(); // chemin -> { etag, gz } : chaque fichier n'est compressé qu'une fois

const salons = new Salons();
const CATALOGUE = JSON.stringify(LISTE_JEUX.map((j) => j.infos));

async function servirFichier(req, res) {
  let url;
  try {
    url = new URL(req.url, 'http://x');
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (url.pathname === '/sante') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, ...salons.compter() }));
    return;
  }
  if (url.pathname === '/catalogue.json') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(CATALOGUE);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  let chemin = FICHIERS_EN_PLUS[url.pathname];
  if (!chemin) {
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    chemin = path.resolve(PUBLIC, '.' + path.posix.normalize(p));
    if (!chemin.startsWith(PUBLIC + path.sep)) {
      res.writeHead(403).end();
      return;
    }
  }
  try {
    const infos = await stat(chemin);
    if (!infos.isFile()) throw new Error('pas un fichier');
    const etag = `"${infos.size.toString(36)}-${Math.floor(infos.mtimeMs).toString(36)}"`;
    const entetes = {
      'Content-Type': TYPES[path.extname(chemin)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      ETag: etag,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    };
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, entetes).end();
      return;
    }
    let contenu = await readFile(chemin);
    if (COMPRESSIBLES.has(path.extname(chemin)) && contenu.length > 1024) {
      entetes.Vary = 'Accept-Encoding';
      if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        let c = compresses.get(chemin);
        if (!c || c.etag !== etag) {
          c = { etag, gz: gzipSync(contenu, { level: 9 }) };
          compresses.set(chemin, c);
        }
        contenu = c.gz;
        entetes['Content-Encoding'] = 'gzip';
      }
    }
    res.writeHead(200, entetes);
    res.end(req.method === 'HEAD' ? undefined : contenu);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Page introuvable');
  }
}

const serveur = http.createServer((req, res) => {
  servirFichier(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });

serveur.on('upgrade', (req, socket, tete) => {
  const chemin = (req.url || '').split('?')[0];
  if (!chemin.endsWith('/ws')) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, tete, (ws) => {
    const transmis = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '');
    const ip = transmis.split(',')[0].trim() || req.socket.remoteAddress || '?';
    salons.connexion(ws, ip);
  });
});

serveur.listen(PORT, () => {
  console.log(`La Tablée écoute sur le port ${PORT}`);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    salons.fermerTout();
    serveur.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
