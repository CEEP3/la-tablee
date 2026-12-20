// Parcours dans un vrai navigateur : 4 téléphones + 1 grand écran ouvrent chaque jeu ; on relève les erreurs
// JavaScript et on prend des captures. Lancé dans l'image Playwright, serveur sur BASE.
import { chromium, devices } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:18100/';
const SORTIE = process.env.SORTIE || '/s/captures';
const erreurs = [];
const b = await chromium.launch();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(nom, options) {
  const ctx = await b.newContext(options);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erreurs.push(`${nom} : ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('favicon') && erreurs.push(`${nom} (console) : ${m.text()}`));
  p.on('dialog', (d) => d.accept());
  p.nom = nom;
  return p;
}

const tel = devices['Pixel 7'];
const hote = await page('hôte', { ...tel });
await hote.goto(BASE);
await hote.fill('input[placeholder="Ton prénom ou pseudo"]', 'Cécile');
await hote.screenshot({ path: `${SORTIE}/01-accueil.png` });
await hote.click('text=Créer un salon');
await hote.waitForSelector('.gros-code');
const code = (await hote.textContent('.gros-code')).trim();
console.log('salon', code);

const joueurs = [hote];
for (const nom of ['Mamie', 'Tonton', 'Léa']) {
  const p = await page(nom, { ...tel });
  await p.goto(`${BASE}?c=${code}`);
  await p.fill('input[placeholder="Ton prénom ou pseudo"]', nom);
  await p.click('button:has-text("Rejoindre")');
  await p.waitForSelector('.gros-code');
  joueurs.push(p);
}
const ecran = await page('écran', { viewport: { width: 1280, height: 720 } });
await ecran.goto(`${BASE}?ecran=${code}`);
await ecran.waitForSelector('.gros-code');
await pause(500);
await hote.screenshot({ path: `${SORTIE}/02-salon-hote.png`, fullPage: true });
await joueurs[1].screenshot({ path: `${SORTIE}/03-salon-invite.png` });
await ecran.screenshot({ path: `${SORTIE}/04-salon-ecran.png` });

const catalogue = await (await fetch(`${BASE}catalogue.json`)).json();

async function lancer(id, options = {}) {
  await hote.evaluate(([j, o]) => window.__tablee?.envoyer({ t: 'lancer', jeu: j, options: o }), [id, options]);
}

// Petit accès de test : on passe par l'interface (clic sur la fiche du jeu).
async function lancerParInterface(nom) {
  await hote.click(`.jeu:has-text("${nom}")`);
  await hote.click('text=▶️ Lancer');
}

async function passerIntro() {
  await hote.waitForSelector('text=C’est parti', { timeout: 10000 });
  await hote.click('text=C’est parti');
  await hote.waitForSelector('.jeu-racine', { timeout: 10000, state: 'attached' });
}

async function arreter() {
  await hote.click('button[title="Arrêter le jeu"]');
  await hote.waitForSelector('.gros-code', { timeout: 10000 });
}

let n = 10;
for (const jeu of catalogue) {
  await lancerParInterface(jeu.nom);
  await passerIntro();
  await pause(1200);
  // Quelques actions simples selon le jeu
  if (jeu.id === 'quiz') {
    for (const p of joueurs) await p.click('.choix .btn >> nth=0', { timeout: 800 }).catch(() => {});
    await pause(800);
  }
  if (jeu.id === 'course-pouce') {
    await pause(4200);
    for (let i = 0; i < 30; i++) for (const p of joueurs) await p.click('.boutons-course button >> nth=' + (i % 2), { timeout: 800 }).catch(() => {});
    await pause(300);
  }
  if (jeu.id === 'kart') {
    await pause(5500);
    const z = await joueurs[1].$('.zone.droite');
    const bb = await z.boundingBox();
    await joueurs[1].mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await joueurs[1].mouse.down();
    await pause(1500);
    await joueurs[1].mouse.up();
    await pause(1500);
  }
  if (jeu.id === 'dessin-voyage') {
    for (const p of joueurs) {
      await p.fill('.travail input', 'Un chat qui fait du ski', { timeout: 800 }).catch(() => {});
      await p.click('.travail button:has-text("OK")', { timeout: 800 }).catch(() => {});
    }
    await pause(1500);
    for (const p of joueurs) {
      const t = await p.$('.toile');
      if (!t) continue;
      const bb = await t.boundingBox();
      await p.mouse.move(bb.x + 40, bb.y + 40);
      await p.mouse.down();
      for (let i = 0; i < 12; i++) await p.mouse.move(bb.x + 40 + i * 15, bb.y + 40 + (i % 3) * 30);
      await p.mouse.up();
    }
    await pause(400);
  }
  if (jeu.id === 'devine-dessin') {
    for (const p of joueurs) await p.click('.actions .btn >> nth=0', { timeout: 800 }).catch(() => {});
    await pause(1200);
    for (const p of joueurs) {
      const t = await p.$('.atelier .toile');
      if (!t) continue;
      const bb = await t.boundingBox();
      await p.mouse.move(bb.x + 60, bb.y + 60);
      await p.mouse.down();
      for (let i = 0; i < 20; i++) await p.mouse.move(bb.x + 60 + i * 10, bb.y + 60 + Math.sin(i) * 40);
      await p.mouse.up();
    }
    await pause(1000);
    for (const p of joueurs) {
      await p.fill('.zone-devine input', 'un dessin', { timeout: 800 }).catch(() => {});
      await p.press('.zone-devine input', 'Enter', { timeout: 800 }).catch(() => {});
    }
    await pause(600);
  }
  if (jeu.id === 'plus-rapide' || jeu.id === 'tour-infernale' || jeu.id === 'chrono-aveugle') {
    await pause(4500);
    for (const p of joueurs) await p.click('.zone-epreuve', { position: { x: 100, y: 100 }, timeout: 800 }).catch(() => {});
    await pause(800);
  }
  n++;
  await joueurs[0].screenshot({ path: `${SORTIE}/${n}-${jeu.id}-hote.png` });
  await joueurs[1].screenshot({ path: `${SORTIE}/${n}-${jeu.id}-joueur.png` });
  await ecran.screenshot({ path: `${SORTIE}/${n}-${jeu.id}-ecran.png` });
  await arreter();
  console.log('ok', jeu.id, erreurs.length ? `(${erreurs.length} erreurs)` : '');
}

// Un jeu court jusqu'aux résultats : Le Quiz éclair à 2 questions.
await lancer('quiz', { questions: 2 });
await passerIntro().catch(() => {});
for (let q = 0; q < 2; q++) {
  await pause(600);
  for (const p of joueurs) await p.click('.choix .btn >> nth=1', { timeout: 800 }).catch(() => {});
  await pause(1500);
  await hote.click('text=Suivant ⏭', { timeout: 3000 }).catch(() => {});
}
await hote.waitForSelector('.podium', { timeout: 20000 });
await pause(500);
await hote.screenshot({ path: `${SORTIE}/90-resultats.png`, fullPage: true });
await ecran.screenshot({ path: `${SORTIE}/91-resultats-ecran.png` });

await b.close();
if (erreurs.length) {
  console.log('ERREURS :\n' + [...new Set(erreurs)].join('\n'));
  process.exit(1);
}
console.log('Aucune erreur JavaScript.');
