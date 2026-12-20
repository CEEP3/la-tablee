// Essai du Bowling chacun son tour : deux téléphones sur la même piste. Celui dont c'est le tour lance ;
// l'autre doit voir la boule rouler. On joue jusqu'aux résultats. Lancé dans l'image Playwright.
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:18100/';
const SORTIE = process.env.SORTIE || '/s/captures';
const erreurs = [];
const b = await chromium.launch();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(nom) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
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
const ecran = await page('écran');
await ecran.goto(`${BASE}?ecran=${code}`);

// Geste rapide envoyé d'un coup (la 3D sans carte graphique rend les gestes de Playwright trop lents).
async function lancer(p, dx) {
  const vp = p.viewportSize();
  await p.evaluate(([x0, y0, x1, y1]) => {
    const cv = document.querySelector('.arcade canvas:not(.a-3d)');
    const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true }));
    ev('pointerdown', x0, y0);
    for (let i = 1; i <= 6; i++) ev('pointermove', x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6);
    ev('pointerup', x1, y1);
  }, [vp.width / 2, vp.height * 0.85, vp.width / 2 + dx, vp.height * 0.45]);
}

await a.evaluate(() => window.__tablee.envoyer({ t: 'lancer', jeu: 'bowling-tour', options: { longueur: 'court' } }));
await a.click('text=C’est parti', { timeout: 10000 });
await a.waitForSelector('.arcade canvas', { timeout: 10000 });
await pause(4500);
let captures = 0;
for (let k = 0; k < 40; k++) {
  if (await a.$('text=Classement du jeu')) break;
  const infos = await Promise.all([a, c].map((p) => p.textContent('.a-info').catch(() => '')));
  const qui = infos[0].startsWith('À toi') ? a : infos[1].startsWith('À toi') ? c : null;
  if (qui) {
    await pause(1500);
    await lancer(qui, (k % 3) * 15 - 15);
    if (captures < 2) {
      await pause(1200);
      captures++;
      await a.screenshot({ path: `${SORTIE}/t-${captures}-A.png` });
      await c.screenshot({ path: `${SORTIE}/t-${captures}-B.png` });
      await ecran.screenshot({ path: `${SORTIE}/t-${captures}-ecran.png` });
    }
  }
  await pause(2500);
  console.log(k, infos.join(' | '));
}
await a.waitForSelector('text=Classement du jeu', { timeout: 60000 });
await a.screenshot({ path: `${SORTIE}/t-resultats.png`, fullPage: true });
console.log(erreurs.length ? erreurs.join('\n') : 'Aucune erreur JavaScript.');
await b.close();
