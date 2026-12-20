// Essai de la salle d'arcade : un pilote + un grand écran ; pour chaque jeu, quelques gestes (lancers, tapes,
// lance-pierres), une capture, puis arrêt. Relève les erreurs JavaScript. Lancé dans l'image Playwright.
import { chromium, devices } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:18100/';
const SORTIE = process.env.SORTIE || '/s/captures';
const SEUL = process.env.JEU || '';
const erreurs = [];
const b = await chromium.launch();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(nom, options) {
  const ctx = await b.newContext(options);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erreurs.push(`${nom} : ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && erreurs.push(`${nom} (console) : ${m.text()}`));
  p.on('dialog', (d) => d.accept());
  return p;
}
const tel = await page('joueur', { ...devices['Pixel 7'] });
await tel.goto(BASE);
await tel.fill('input[placeholder="Ton prénom ou pseudo"]', 'Cécile');
await tel.click('text=Créer un salon');
await tel.waitForSelector('.gros-code');
const code = (await tel.textContent('.gros-code')).trim();
const ecran = await page('écran', { viewport: { width: 1280, height: 720 } });
await ecran.goto(`${BASE}?ecran=${code}`);
await ecran.waitForSelector('.gros-code');

const catalogue = (await (await fetch(`${BASE}catalogue.json`)).json()).filter((j) => j.categorie === 'Arcade' && (!SEUL || j.id === SEUL));
const vp = tel.viewportSize();
const X = (x) => (x / 1000) * vp.width; // coordonnées approximatives du jeu → écran (largeur)
// Geste envoyé d'un coup dans la page (en 3D sans carte graphique, les gestes de Playwright sont trop lents).
async function glisserVite(x0, y0, x1, y1) {
  await tel.evaluate(([x0, y0, x1, y1]) => {
    const c = document.querySelector('.arcade canvas:not(.a-3d)');
    const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true }));
    ev('pointerdown', x0, y0);
    for (let i = 1; i <= 6; i++) ev('pointermove', x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6);
    ev('pointerup', x1, y1);
  }, [x0, y0, x1, y1]);
}
async function glisser(x0, y0, x1, y1, ms = 120, pas = 8) {
  await tel.mouse.move(x0, y0);
  await tel.mouse.down();
  for (let i = 1; i <= pas; i++) {
    await tel.mouse.move(x0 + ((x1 - x0) * i) / pas, y0 + ((y1 - y0) * i) / pas);
    await pause(ms / pas);
  }
  await tel.mouse.up();
}
const H = vp.height;
for (const jeu of catalogue) {
  await tel.evaluate((id) => window.__tablee.envoyer({ t: 'lancer', jeu: id, options: { longueur: 'court' } }), jeu.id);
  await tel.click('text=C’est parti', { timeout: 10000 });
  await tel.waitForSelector('.arcade canvas', { timeout: 10000 });
  await pause(4200); // compte à rebours
  const cx = vp.width / 2;
  for (let i = 0; i < 4; i++) {
    if (['bowling', 'bowling-tour'].includes(jeu.id)) await glisserVite(cx + (i - 1.5) * 10, H * 0.86, cx + (i - 1.5) * 25, H * 0.45);
    else if (['roule-boule', 'anneaux', 'chevaux'].includes(jeu.id)) await glisser(cx + (i - 1.5) * 20, H * 0.88, cx + (i - 1.5) * 30, H * 0.6 - i * 40, 110);
    else if (['basket', 'chamboule', 'penalty', 'curling'].includes(jeu.id)) await glisser(cx + (i - 1.5) * 10, H * 0.86, cx + (i - 1.5) * 25, H * 0.45, 140);
    else if (['billard', 'minigolf'].includes(jeu.id)) await glisser(cx, H * 0.6, cx + 20 - i * 10, H * 0.8, 200);
    else if (jeu.id === 'flechettes') await glisser(cx, H * 0.6, cx, H * 0.45, 300);
    else if (jeu.id === 'flipper') {
      await tel.mouse.click(cx, H * 0.5);
      await pause(700);
      await tel.mouse.click(X(250), H * 0.8);
      await tel.mouse.click(X(750), H * 0.8);
    } else if (['casse-briques', 'air-hockey', 'peche', 'hockey-duel', 'ping-pong'].includes(jeu.id)) await glisser(X(300), H * 0.8, X(700), H * 0.75, 400);
    else for (let k = 0; k < 6; k++) await tel.mouse.click(X(200 + ((k * 300) % 900)), H * (0.3 + (k % 4) * 0.15));
    await pause(Number(process.env.ATTENTE) || 900);
    if (process.env.ATTENTE) await tel.screenshot({ path: `${SORTIE}/a-${jeu.id}-${i}.png` });
  }
  await tel.screenshot({ path: `${SORTIE}/a-${jeu.id}.png` });
  await ecran.screenshot({ path: `${SORTIE}/a-${jeu.id}-ecran.png` });
  console.log('ok', jeu.id);
  await tel.click('button[title="Arrêter le jeu"]');
  await tel.waitForSelector('.gros-code', { timeout: 10000 });
}
// Une partie courte jusqu'aux résultats (le jongleur : on laisse tomber trois ballons).
await tel.evaluate(() => window.__tablee.envoyer({ t: 'lancer', jeu: 'jongle', options: { longueur: 'court' } }));
await tel.click('text=C’est parti', { timeout: 10000 });
await tel.waitForSelector('.arcade canvas');
await pause(4200);
for (let i = 0; i < 3; i++) {
  await tel.mouse.click(vp.width / 2, H * 0.5);
  await pause(3500);
}
await tel.waitForSelector('text=Classement du jeu', { timeout: 20000 });
await tel.screenshot({ path: `${SORTIE}/a-resultats.png`, fullPage: true });
console.log(erreurs.length ? erreurs.join('\n') : 'Aucune erreur JavaScript.');
await b.close();
