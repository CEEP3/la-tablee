// Essai du Grand Prix en 3D : un hôte, un pilote ; on accélère, on braque au volant, on change de caméra.
// Lancé dans l'image Playwright, serveur sur BASE ; captures dans SORTIE.
import { chromium, devices } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:18100/';
const SORTIE = process.env.SORTIE || '/s/captures';
const erreurs = [];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(nom) {
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erreurs.push(`${nom} : ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && erreurs.push(`${nom} (console) : ${m.text()}`));
  return p;
}
const hote = await page('hôte');
await hote.goto(BASE);
await hote.fill('input[placeholder="Ton prénom ou pseudo"]', 'Cécile');
await hote.click('text=Créer un salon');
await hote.waitForSelector('.gros-code');
const code = (await hote.textContent('.gros-code')).trim();
const pilote = await page('pilote');
await pilote.goto(`${BASE}?c=${code}`);
await pilote.fill('input[placeholder="Ton prénom ou pseudo"]', 'Mamie');
await pilote.click('button:has-text("Rejoindre")');
await pilote.waitForSelector('.gros-code');
await hote.evaluate((c) => window.__tablee.envoyer({ t: 'lancer', jeu: 'kart', options: { circuit: c } }), process.env.CIRCUIT || 'boucle');
await hote.click('text=C’est parti', { timeout: 10000 });
await pilote.waitForSelector('.kart.en-3d', { timeout: 15000 });
console.log('3D active');
await pause(800);
await pilote.screenshot({ path: `${SORTIE}/k1-grille.png` });
await pause(5000);
const boite = async (sel) => {
  const bb = await (await pilote.$(sel)).boundingBox();
  return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 };
};
// Gaz (doigt 1) + volant (doigt 2) avec des événements tactiles multipoints.
const cdp = await pilote.context().newCDPSession(pilote);
const gaz = await boite('.pedale.gaz');
const vol = await (await pilote.$('.zone-volant')).boundingBox();
const doigts = (dx) => [{ x: gaz.x, y: gaz.y, id: 1 }, ...(dx === null ? [] : [{ x: vol.x + vol.width / 2 + dx, y: vol.y + vol.height * 0.6, id: 2 }])];
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: doigts(null) });
await pause(2500);
await pilote.screenshot({ path: `${SORTIE}/k2-ligne-droite.png` });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: doigts(0) });
for (let dx = 0; dx <= 50; dx += 10) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: doigts(dx) });
  await pause(60);
}
await pause(900);
await pilote.screenshot({ path: `${SORTIE}/k3-virage.png` });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: doigts(0) });
await pause(1500);
await pilote.click('.camera');
await pause(1200);
await pilote.screenshot({ path: `${SORTIE}/k4-cockpit.png` });
await pilote.click('.camera');
await pause(8000); // les robots ont le temps de lancer des objets
await pilote.screenshot({ path: `${SORTIE}/k5-plus-loin.png` });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const etat = await pilote.evaluate(() => document.querySelector('.kart .tour')?.textContent);
console.log('tour affiché :', etat);
console.log(erreurs.length ? erreurs.join('\n') : 'Aucune erreur JavaScript.');
await b.close();
