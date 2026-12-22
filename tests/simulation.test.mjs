// Partie simulée : 20 robots rejoignent un salon et jouent à chaque jeu du catalogue, minuteries accélérées.
// Vérifie que chaque jeu va jusqu'aux résultats, que le tournoi compte les points et que le serveur ne plante pas.
// Lancement : npm test (le serveur est démarré par le test, sur un port libre).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const NB = Number(process.env.NB_ROBOTS) || 20;
let serveur;
let erreurs = '';

before(async () => {
  serveur = spawn(process.execPath, ['serveur/index.js'], { env: { ...process.env, PORT: String(PORT), TABLEE_ECHELLE: '0.02' }, stdio: ['ignore', 'pipe', 'pipe'] });
  serveur.stderr.on('data', (d) => (erreurs += d));
  await new Promise((ok) => serveur.stdout.on('data', (d) => String(d).includes('écoute') && ok()));
});

after(() => serveur.kill());

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const hasard = (l) => l[Math.floor(Math.random() * l.length)];

function robot(nom) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
  const r = { ws, nom, etat: null, id: null, code: null, deja: new Set(), messages: [], fluxRecus: 0 };
  r.envoyer = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  r.pret = new Promise((ok) => ws.on('open', ok));
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.t === 'bienvenue') {
      r.id = m.id;
      r.code = m.code;
      r.jeton = m.jeton;
    } else if (m.t === 'etat') r.etat = m;
    else if (m.t === 'flux') r.fluxRecus++;
    else if (m.t === 'erreur') r.messages.push(m.message);
  });
  return r;
}

// Ce que fait un robot en voyant l'état du jeu (une fois par phase), ou à chaque « tic » pour les jeux en continu.
function agir(r, tic) {
  const j = r.etat?.jeu;
  if (!j?.demarre || !j.vue || !j.participant) return;
  const v = j.vue;
  const moi = r.id;
  const hote = r.etat.salon.hote === moi;
  const cle = `${j.id}|${v.phase}|${v.num ?? v.etape ?? ''}|${v.album ? v.album.c + '-' + v.album.s : ''}`;
  const unique = (f) => {
    if (!r.deja.has(cle)) {
      r.deja.add(cle);
      f();
    }
  };
  const jeu = (m) => r.envoyer({ t: 'jeu', ...m });
  const dessin = { traits: [{ c: '#ff4f8b', w: 8, p: [100, 100, 500, 500, 900, 120] }] };
  // Salle d'arcade : chaque robot envoie quelques scores, puis termine (un sur cinq oublie, pour tester le chrono).
  // Bowling chacun son tour : quand c'est son tour, le robot lance (et diffuse un peu de « physique »).
  if (v.pistes) {
    const p = v.pistes.find((x) => x.actif === moi);
    if (v.phase === 'jeu' && p && r.tourBowling !== `${j.id}/${p.tour}`) {
      r.tourBowling = `${j.id}/${p.tour}`;
      r.envoyer({ t: 'flux', b: [500, 900, 1, 0], q: Array(40).fill(3) });
      r.envoyer({ t: 'jeu', a: 'lancer', n: Math.floor(Math.random() * (p.debout + 1)), tour: p.tour });
      r.envoyer({ t: 'jeu', a: 'lancer', n: 11, tour: p.tour }); // tricheur : doit être refusé
    }
    return;
  }
  if (j.vue.joueurs && j.vue.graine !== undefined) {
    if (v.phase === 'jeu' && tic && !r.arcadeFini) {
      r.as = (r.as || 0) + Math.floor(Math.random() * 30);
      r.envoyer({ t: 'jeu', a: 'score', s: r.as, autre: Math.floor(r.as / 2) });
      // duels : état de la table et raquette envoyés au téléphone d'en face (avec des valeurs farfelues)
      if (v.tables) r.envoyer({ t: 'flux', e: [500, 900, 'x', null, 1e9], m: [1, 2, 3, 4, 5, 6], ev: 'c'.repeat(50) });
      if (Math.random() < 0.15 && moi.charCodeAt(moi.length - 1) % 5) {
        r.arcadeFini = j.id;
        r.envoyer({ t: 'jeu', a: 'score', s: r.as + 1e9, fini: true }); // score absurde : doit être plafonné
      }
    }
    if (r.arcadeFini && r.arcadeFini !== j.id) r.arcadeFini = null;
    return;
  }
  switch (j.id) {
    case 'quiz':
      if (v.phase === 'question') unique(() => jeu({ a: 'rep', c: Math.floor(Math.random() * v.choix.length) }));
      break;
    case 'juste-nombre':
      if (v.phase === 'question') unique(() => jeu({ a: 'rep', v: String(Math.floor(Math.random() * 3000)) }));
      break;
    case 'qui-de-nous':
      if (v.phase === 'vote') unique(() => jeu({ a: 'vote', cible: hasard(v.candidats) }));
      break;
    case 'majorite':
      if (v.phase === 'ecrire') unique(() => jeu({ a: 'rep', texte: hasard(['La fraise', 'fraises', 'Cerise', 'framboise']) }));
      break;
    case 'phrase-a-trou':
    case 'mot-mystere':
    case 'dessin-express':
      if (v.phase === 'ecrire')
        unique(() => (j.id === 'dessin-express' ? jeu({ a: 'rep', dessin }) : jeu({ a: 'rep', texte: 'Réponse de ' + r.nom })));
      if (v.phase === 'voter')
        unique(() => {
          if (j.id === 'dessin-express') jeu({ a: 'dessins', cles: v.options.map((o) => o.k) });
          const o = v.options.filter((x) => !x.mienne);
          if (o.length) jeu({ a: 'vote', k: hasard(o).k });
        });
      break;
    case 'plus-rapide':
    case 'chrono-aveugle':
    case 'tour-infernale':
      if (v.phase === 'jouer') unique(() => jeu({ a: 'score', score: -Math.floor(200 + Math.random() * 800), label: 'test' }));
      break;
    case 'course-pouce':
    case 'course-secouee':
      if (v.phase === 'course' && tic) r.envoyer({ t: 'flux', a: 'pas', n: 6 });
      break;
    case 'dessin-voyage':
      if (['ecrire', 'deviner'].includes(v.phase) && !v.fait) unique(() => jeu({ a: 'rep', texte: 'Un chat qui danse ' + r.nom }));
      if (v.phase === 'deviner') unique(() => jeu({ a: 'dessins', cles: [v.aDeviner] }));
      if (v.phase === 'dessiner' && !v.fait) unique(() => jeu({ a: 'rep', dessin }));
      if (v.phase === 'vote') unique(() => jeu({ a: 'vote', c: (v.joueurs.indexOf(moi) + 1) % v.joueurs.length }));
      break;
    case 'devine-dessin':
      if (v.phase === 'choix' && v.dessinateur === moi) unique(() => jeu({ a: 'choisir', k: 1 }));
      if (v.phase === 'dessin' && v.dessinateur === moi && tic) r.envoyer({ t: 'flux', a: 'seg', n: 0, c: '#000000', w: 6, p: [10, 10, 20, 20] });
      if (v.phase === 'dessin' && v.dessinateur !== moi) unique(() => jeu({ a: 'devine', texte: hasard(['chat', 'maison', 'un truc']) }));
      break;
    case 'intrus':
      if (v.phase === 'mot') unique(() => jeu({ a: 'vu' }));
      if (v.phase === 'indices' && hote) unique(() => jeu({ a: 'au-vote' }));
      if (v.phase === 'vote') unique(() => jeu({ a: 'vote', cible: hasard(v.candidats.filter((c) => c !== moi)) }));
      break;
    case 'bombe':
      if (v.phase === 'jeu' && v.porteur === moi && tic) jeu({ a: 'passer' });
      break;
    case 'curseur':
      if (v.phase === 'indice' && v.devin === moi) unique(() => jeu({ a: 'indice', texte: 'Un exemple' }));
      if (v.phase === 'placer' && v.devin !== moi) unique(() => jeu({ a: 'placer', p: Math.random() * 100 }));
      break;
    case 'mime':
      if (v.phase === 'pret' && v.mimeur === moi) unique(() => jeu({ a: 'go' }));
      if (v.phase === 'mime' && v.mimeur === moi && tic && Math.random() < 0.3) jeu({ a: hasard(['trouve', 'passer']) });
      break;
    case 'kart':
      if (v.phase === 'course' && tic) {
        r.km = (r.km || 0) + 1;
        r.envoyer({ t: 'flux', a: 'pos', x: 500 + r.km, y: 500, an: 0, v: 300, p: r.km / 40, f: 0 });
        if (r.km === 2) r.envoyer({ t: 'flux', a: 'boite', i: 0 });
        if (r.km % 12 === 0) r.envoyer({ t: 'flux', a: 'tour', n: r.km / 12 });
      }
      break;
  }
  if (hote && ['reponse', 'resultat', 'revele', 'bilan', 'boum'].includes(v.phase)) unique(() => jeu({ a: 'suivant' }));
}

test(`${NB} robots jouent à tous les jeux`, { timeout: 600_000 }, async () => {
  const catalogue = await (await fetch(`http://127.0.0.1:${PORT}/catalogue.json`)).json();
  assert.ok(catalogue.length >= 15, 'catalogue complet');

  const robots = [];
  const hote = robot('Hôte');
  robots.push(hote);
  await hote.pret;
  hote.envoyer({ t: 'creer', pseudo: 'Hôte', emoji: '🦊' });
  while (!hote.code) await pause(10);
  for (let i = 1; i < NB; i++) {
    const r = robot('R' + i);
    robots.push(r);
    await r.pret;
    r.envoyer({ t: 'rejoindre', code: hote.code, pseudo: 'Robot ' + i, emoji: '🐸' });
  }
  while (robots.some((r) => !r.id)) await pause(10);
  await pause(100);
  assert.equal(hote.etat.salon.joueurs.length, NB);

  const boucle = setInterval(() => robots.forEach((r) => agir(r, true)), 40);
  for (const r of robots) r.ws.on('message', () => agir(r, false));

  try {
    for (const jeu of catalogue) {
      const debut = Date.now();
      hote.envoyer({ t: 'lancer', jeu: jeu.id, options: {} });
      while (hote.etat.salon.phase !== 'jeu') await pause(10);
      while (hote.etat.salon.phase !== 'resultats') {
        if (Date.now() - debut > 90_000) assert.fail(`${jeu.id} ne se termine pas (phase ${hote.etat.jeu?.vue?.phase})`);
        await pause(20);
      }
      const res = hote.etat.salon.resultat;
      assert.equal(res.jeu, jeu.id);
      assert.equal(res.classement.length, NB, `${jeu.id} : tout le monde est classé`);
      if (jeu.categorie === 'Arcade') assert.ok(res.classement.every((l) => l.score < 1e6), `${jeu.id} : scores plafonnés`);
      console.log(`  ✔ ${jeu.nom} terminé en ${((Date.now() - debut) / 1000).toFixed(1)} s`);
      hote.envoyer({ t: 'retour' });
      while (hote.etat.salon.phase !== 'salle') await pause(10);
    }
    const total = hote.etat.salon.joueurs.reduce((s, j) => s + j.points, 0);
    assert.ok(total > 0, 'le tournoi a des points');

    // Reconnexion : un robot coupe puis revient avec son jeton ; il garde sa place et ses points.
    const r = robots[3];
    const points = hote.etat.salon.joueurs.find((j) => j.id === r.id).points;
    r.ws.close();
    await pause(150);
    assert.equal(hote.etat.salon.joueurs.find((j) => j.id === r.id).connecte, false);
    const retour = await new Promise((ok) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
      ws.on('open', () => ws.send(JSON.stringify({ t: 'rejoindre', code: hote.code, jeton: r.jeton })));
      ws.on('message', (d) => {
        const m = JSON.parse(d);
        if (m.t === 'bienvenue') ok({ ws, id: m.id });
      });
    });
    assert.equal(retour.id, r.id, 'même place après reconnexion');
    await pause(150);
    const j = hote.etat.salon.joueurs.find((x) => x.id === r.id);
    assert.equal(j.connecte, true);
    assert.equal(j.points, points);
    retour.ws.close();

    // Un téléphone qui décroche juste avant le départ joue quand même ; il retrouve la partie en revenant.
    await pause(150);
    assert.equal(hote.etat.salon.joueurs.find((x) => x.id === r.id).connecte, false);
    hote.envoyer({ t: 'lancer', jeu: 'quiz', options: {} });
    while (hote.etat.salon.phase !== 'jeu') await pause(10);
    assert.ok(hote.etat.jeu.participants.includes(r.id), 'inscrit malgré la coupure');
    while (hote.etat.salon.phase !== 'resultats') await pause(20);
    assert.equal(hote.etat.salon.resultat.classement.length, NB, 'classé avec les autres');

    // Salon plein : un 21e joueur est refusé poliment… sauf s'il prend la place d'un joueur parti.
    const refus = await new Promise((ok) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
      ws.on('open', () => ws.send(JSON.stringify({ t: 'rejoindre', code: hote.code, pseudo: 'En trop' })));
      ws.on('message', (d) => {
        const m = JSON.parse(d);
        if (m.t === 'bienvenue' || m.t === 'erreur') {
          ws.close();
          ok(m.t);
        }
      });
    });
    assert.equal(refus, 'bienvenue', 'prend la place du joueur parti');
  } finally {
    clearInterval(boucle);
    for (const r of robots) r.ws.close();
  }
  await pause(200);
  assert.equal(erreurs.trim(), '', 'aucune erreur côté serveur');
});
