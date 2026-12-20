// Essai des duels en direct : deux téléphones à la même table (air hockey puis ping-pong).
// Chacun bouge sa raquette ; on vérifie que celui qui n'est pas l'arbitre reçoit bien la partie. Lancé dans l'image Playwright.
import { chromium, devices } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:18100/';
const SORTIE = process.env.SORTIE || '/s/captures';
const erreurs = [];
const b = await chromium.launch();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(nom) {
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erreurs.push(`${nom} : ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && erreurs.push(`${nom} (console) : ${m.text()}`));
  p.on('dialog', (d) => d.accept());
  return p;
}
const a = await page('A');
await a.goto(BASE);
await a.fill('input[placeholder="Ton prénom ou pseudo"]', 'Alice');
await a.click('text=Créer un salon');
await a.waitForSelector('.gros-code');
const code = (await a.textContent('.gros-code')).trim();
const c = await page('B');
await c.goto(`${BASE}?c=${code}`);
await c.fill('input[placeholder="Ton prénom ou pseudo"]', 'Bob');
await c.click('text=Rejoindre');
await a.waitForSelector('text=Bob', { timeout: 10000 });

const vp = a.viewportSize();
async function glisser(p, x0, y0, x1, y1) {
  await p.mouse.move(x0, y0);
  await p.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await p.mouse.move(x0 + ((x1 - x0) * i) / 10, y0 + ((y1 - y0) * i) / 10);
    await pause(25);
  }
  await p.mouse.up();
}
for (const jeu of ['hockey-duel', 'ping-pong']) {
  await a.evaluate((id) => window.__tablee.envoyer({ t: 'lancer', jeu: id, options: { longueur: 'court' } }), jeu);
  await a.click('text=C’est parti', { timeout: 10000 });
  await a.waitForSelector('.arcade canvas', { timeout: 10000 });
  await c.waitForSelector('.arcade canvas', { timeout: 10000 });
  await pause(4500);
  for (let i = 0; i < 6; i++) {
    await Promise.all([
      glisser(a, vp.width * 0.3, vp.height * 0.85, vp.width * 0.7, vp.height * 0.7),
      glisser(c, vp.width * 0.7, vp.height * 0.8, vp.width * 0.3, vp.height * 0.65),
    ]);
    await pause(400);
  }
  await a.screenshot({ path: `${SORTIE}/d-${jeu}-A.png` });
  await c.screenshot({ path: `${SORTIE}/d-${jeu}-B.png` });
  const infos = await Promise.all([a, c].map((p) => p.textContent('.a-info')));
  console.log('ok', jeu, infos.join(' | '));
  await a.click('button[title="Arrêter le jeu"]');
  await a.waitForSelector('.gros-code', { timeout: 10000 });
}
console.log(erreurs.length ? erreurs.join('\n') : 'Aucune erreur JavaScript.');
await b.close();
