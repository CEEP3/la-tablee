// La Tablée : l'application des téléphones (et du grand écran).
import { el, vider, reglerHorloge, maintenant, chrono, avatar, joueurBadge, toast, vibrer, formaterNombre } from './outils/ui.js';
import { son, sonActif, basculerSon } from './outils/sons.js';
import { CIRCUITS } from './outils/circuits.js';

const EMOJIS = ['🦊', '🐻', '🐼', '🐸', '🐵', '🦁', '🐯', '🐷', '🐙', '🦄', '🐧', '🐔', '🦖', '🐳', '🦉', '🐝', '🍕', '🌮', '🍩', '🥑', '👽', '🤖', '👻', '🎃'];
const AMBIANCES = [
  { id: 'tout-public', nom: 'Tout public', emoji: '👨‍👩‍👧‍👦', texte: 'Pour toute la famille' },
  { id: 'potes', nom: 'Entre potes', emoji: '🍻', texte: 'Humour plus piquant' },
  { id: 'soiree', nom: 'Soirée (18+)', emoji: '🌶️', texte: 'Coquin, entre adultes' },
];

const app = document.getElementById('app');
const parametres = new URLSearchParams(location.search);
const S = {
  ws: null,
  etat: null,
  moi: null,
  code: null,
  ecran: false,
  catalogue: [],
  connecte: false,
  enAttente: null, // demande d'entrée (créer, rejoindre, écran) à envoyer dès la connexion
  aRejouer: [], // gestes faits pendant une coupure, renvoyés une fois la place reprise
  dernierPong: 0,
  essais: 0,
  meilleurAllerRetour: Infinity,
  jeu: null, // { id, instance, racine }
  ecouteursFlux: new Set(),
  dessins: new Map(),
  demandesDessins: new Map(),
  vue: '',
  menuOuvert: false,
};

const profil = JSON.parse(localStorage.getItem('tablee:profil') || 'null') || { pseudo: '', emoji: EMOJIS[Math.floor(Math.random() * EMOJIS.length)] };
const sauver = () => localStorage.setItem('tablee:profil', JSON.stringify(profil));
// Rangs avec ex-aequo (1, 1, 3…) pour une liste déjà triée par points.
function rangs(liste) {
  let rang = 0;
  return liste.map((j, i) => {
    if (i === 0 || j.points < liste[i - 1].points) rang = i;
    return rang + 1;
  });
}
const medaille = (r) => ['🥇', '🥈', '🥉'][r - 1] || `${r}`;

const salonMemorise = () => JSON.parse(localStorage.getItem('tablee:salon') || 'null');

// ——— Connexion au serveur ———

function urlServeur() {
  const u = new URL('ws', location.href);
  u.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return u.href;
}

function connecter() {
  if (S.ws && S.ws.readyState <= 1) return;
  const ws = new WebSocket(urlServeur());
  S.ws = ws;
  ws.onopen = () => {
    if (S.ws !== ws) return ws.close();
    S.connecte = true;
    S.dernierPong = performance.now();
    S.essais = 0;
    bandeau(null);
    const memo = salonMemorise();
    if (S.enAttente) {
      ws.send(JSON.stringify(S.enAttente));
      S.enAttente = null;
    } else if (S.ecran && S.code) ws.send(JSON.stringify({ t: 'ecran', code: S.code }));
    else if (memo?.jeton) ws.send(JSON.stringify({ t: 'rejoindre', code: memo.code, jeton: memo.jeton, pseudo: profil.pseudo, emoji: profil.emoji }));
    ping();
  };
  ws.onmessage = (ev) => S.ws === ws && recevoir(JSON.parse(ev.data));
  ws.onclose = () => {
    if (S.ws !== ws) return;
    S.connecte = false;
    S.essais++;
    const delai = Math.min(8000, 500 * 2 ** Math.min(S.essais, 4));
    if (S.etat || S.essais > 2)
      bandeau(S.essais > 4 ? 'Impossible de joindre le serveur. Il dort peut-être (extinction de nuit) ou ta connexion est coupée. Nouvel essai…' : 'Connexion perdue, on se reconnecte…');
    setTimeout(connecter, delai);
  };
}

function envoyer(m) {
  if (S.ws?.readyState === 1) S.ws.send(JSON.stringify(m));
  else {
    // Coupure : à la reconnexion, on reprend d'abord sa place dans le salon. Les gestes du jeu attendent
    // quelques secondes ; les positions en direct (flux) seraient périmées, on les oublie.
    if (['creer', 'rejoindre', 'ecran'].includes(m.t)) S.enAttente = m;
    else if (m.t !== 'flux') S.aRejouer.push({ m, quand: performance.now() });
    connecter();
  }
}

function rejouerGestes() {
  const gestes = S.aRejouer.filter((g) => performance.now() - g.quand < 8000);
  S.aRejouer = [];
  for (const g of gestes) envoyer(g.m);
}

// Connexion morte sans prévenir (changement de réseau, sortie de veille) : on en ouvre une autre.
function verifierConnexion() {
  const ws = S.ws;
  if (ws?.readyState !== 1 || performance.now() - S.dernierPong < 20000) return;
  S.ws = null;
  S.connecte = false;
  ws.close();
  bandeau('Connexion perdue, on se reconnecte…');
  connecter();
}

function ping() {
  if (S.ws?.readyState === 1) S.ws.send(JSON.stringify({ t: 'ping', e: performance.now() }));
}
setInterval(() => {
  verifierConnexion();
  ping();
}, 8000);

function recevoir(m) {
  switch (m.t) {
    case 'pong': {
      S.dernierPong = performance.now();
      const allerRetour = performance.now() - m.e;
      if (allerRetour <= S.meilleurAllerRetour * 1.5) {
        S.meilleurAllerRetour = Math.min(S.meilleurAllerRetour, allerRetour);
        reglerHorloge(m.h + allerRetour / 2 - Date.now());
      }
      return;
    }
    case 'bienvenue':
      S.moi = m.id;
      S.code = m.code;
      S.ecran = !!m.ecran;
      if (!m.ecran) localStorage.setItem('tablee:salon', JSON.stringify({ code: m.code, jeton: m.jeton }));
      history.replaceState(null, '', location.pathname + (m.ecran ? `?ecran=${m.code}` : `?c=${m.code}`));
      rejouerGestes();
      return;
    case 'etat':
      S.etat = m;
      rendre();
      return;
    case 'flux':
      if (m.type === 'dessins') {
        for (const [k, d] of Object.entries(m.d)) {
          S.dessins.set(k, d);
          S.demandesDessins.get(k)?.forEach((f) => f(d));
          S.demandesDessins.delete(k);
        }
      }
      for (const f of S.ecouteursFlux) f(m);
      S.jeu?.instance?.flux?.(m);
      return;
    case 'erreur':
      if (m.code === 'inconnu' || m.code === 'ferme' || m.code === 'sans-salon') {
        localStorage.removeItem('tablee:salon');
        S.etat = null;
        S.code = null;
        history.replaceState(null, '', location.pathname);
        rendre();
      }
      toast(m.message, 4000);
      return;
    case 'exclu':
      localStorage.removeItem('tablee:salon');
      S.etat = null;
      toast('Tu as quitté le salon.');
      rendre();
      return;
    case 'remplace':
      S.ws = null;
      bandeau('Tu joues maintenant sur un autre onglet ou appareil.');
      return;
  }
}

function bandeau(texte) {
  let b = document.getElementById('bandeau');
  if (!texte) return b?.remove();
  if (!b) {
    b = el('div', { id: 'bandeau' });
    document.body.append(b);
  }
  b.textContent = texte;
}

// ——— Outils donnés aux jeux ———

function joueur(id) {
  return S.etat?.salon.joueurs.find((j) => j.id === id) || null;
}

function demanderDessins(cles) {
  const manquants = cles.filter((k) => !S.dessins.has(k) && !S.demandesDessins.has(k));
  if (manquants.length) {
    for (const k of manquants) S.demandesDessins.set(k, []);
    envoyer({ t: 'jeu', a: 'dessins', cles: manquants });
  }
  return Promise.all(
    cles.map((k) => (S.dessins.has(k) ? Promise.resolve(S.dessins.get(k)) : new Promise((ok) => (S.demandesDessins.get(k) || S.demandesDessins.set(k, []).get(k)).push(ok)))),
  );
}

function api() {
  const e = S.etat;
  return {
    moi: S.moi,
    hote: !!S.moi && e.salon.hote === S.moi,
    ecran: S.ecran,
    participant: !!e.jeu?.participant,
    etat: e,
    joueur,
    joueurs: e.salon.joueurs,
    envoyer: (m) => envoyer({ t: 'jeu', ...m }),
    flux: (m) => envoyer({ t: 'flux', ...m }),
    surFlux: (f) => {
      S.ecouteursFlux.add(f);
      return () => S.ecouteursFlux.delete(f);
    },
    dessins: demanderDessins,
    dessinConnu: (k) => S.dessins.get(k),
    maintenant,
    son,
    vibrer,
  };
}

// ——— Écrans ———

// Pendant un jeu (et sur le grand écran), l'écran de l'appareil ne se met pas en veille.
let veille = null;
let veilleDemandee = false;
async function gererVeille() {
  const phase = S.etat?.salon.phase;
  const garder = !!S.etat && (S.ecran || phase === 'jeu' || phase === 'resultats') && document.visibilityState === 'visible';
  if (garder && !veille && !veilleDemandee && navigator.wakeLock) {
    veilleDemandee = true;
    try {
      const v = await navigator.wakeLock.request('screen');
      veille = v;
      v.addEventListener('release', () => veille === v && (veille = null));
    } catch {
      // refusé (batterie faible) : tant pis
    }
    veilleDemandee = false;
  } else if (!garder && veille) {
    const v = veille;
    veille = null;
    v.release().catch(() => {});
  }
}

function rendre() {
  const e = S.etat;
  gererVeille();
  if (!e) return ecranAccueil();
  const s = e.salon;
  if (s.phase === 'jeu' && e.jeu) return ecranJeu();
  fermerJeu();
  if (s.phase === 'resultats' && s.resultat) return ecranResultats();
  return ecranSalle();
}

function changerVue(nom) {
  if (S.vue === nom) return false;
  S.vue = nom;
  vider(app);
  app.className = 'vue-' + nom + (S.ecran ? ' grand-ecran' : '');
  window.scrollTo(0, 0);
  return true;
}

function entete(...droite) {
  return el(
    'header',
    { class: 'entete' },
    el('div', { class: 'logo' }, '🍽️ ', el('b', {}, 'La Tablée')),
    el('div', { class: 'entete-droite' }, ...droite, boutonSon()),
  );
}

function boutonSon() {
  const b = el('button', { class: 'icone', title: 'Son', onclick: () => (b.textContent = basculerSon() ? '🔊' : '🔇') }, sonActif() ? '🔊' : '🔇');
  return b;
}

// Accueil : pseudo, emoji, créer ou rejoindre.
function ecranAccueil() {
  changerVue('accueil');
  vider(app);
  const codeLien = (parametres.get('c') || '').toUpperCase().slice(0, 4);
  const codeEcran = (parametres.get('ecran') || '').toUpperCase().slice(0, 4);
  if (codeEcran && !S.ecranDemande) {
    S.ecranDemande = true;
    S.ecran = true;
    S.code = codeEcran;
    envoyer({ t: 'ecran', code: codeEcran });
    app.append(el('p', { class: 'centre' }, 'Connexion de l’écran commun…'));
    return;
  }
  const pseudo = el('input', { class: 'champ', maxlength: 16, placeholder: 'Ton prénom ou pseudo', value: profil.pseudo, autocomplete: 'nickname' });
  const code = el('input', { class: 'champ code', maxlength: 4, placeholder: 'CODE', value: codeLien, autocapitalize: 'characters', autocomplete: 'off', inputmode: 'text' });
  code.addEventListener('input', () => (code.value = code.value.toUpperCase().replace(/[^A-Z]/g, '')));
  const grille = el(
    'div',
    { class: 'choix-emoji' },
    EMOJIS.map((em) =>
      el(
        'button',
        {
          class: 'emoji' + (em === profil.emoji ? ' choisi' : ''),
          onclick: (ev) => {
            profil.emoji = em;
            sauver();
            grille.querySelectorAll('.emoji').forEach((b) => b.classList.remove('choisi'));
            ev.currentTarget.classList.add('choisi');
            son('clic');
          },
        },
        em,
      ),
    ),
  );
  const verifier = () => {
    profil.pseudo = pseudo.value.trim();
    sauver();
    if (!profil.pseudo) {
      pseudo.focus();
      toast('Choisis d’abord ton prénom ou un pseudo 🙂');
      return false;
    }
    return true;
  };
  const rejoindre = () => {
    if (!verifier()) return;
    if (code.value.length !== 4) return toast('Le code fait 4 lettres.');
    envoyer({ t: 'rejoindre', code: code.value, pseudo: profil.pseudo, emoji: profil.emoji });
  };
  app.append(
    entete(),
    el(
      'main',
      { class: 'accueil' },
      el('h1', { class: 'titre' }, 'La Tablée'),
      el('p', { class: 'sous-titre' }, 'Des mini-jeux à plusieurs, chacun sur son téléphone : dessins, karts, quiz, bluff, et une salle d’arcade (bowling, fléchettes, flipper, billard…). De 1 à 20 joueurs.'),
      el('section', { class: 'carte' }, el('label', {}, 'Qui es-tu ?'), pseudo, grille),
      el(
        'section',
        { class: 'carte' },
        el('label', {}, codeLien ? 'On t’a invité dans ce salon :' : 'Rejoindre un salon'),
        el('div', { class: 'ligne' }, code, el('button', { class: 'btn btn-principal', onclick: rejoindre }, 'Rejoindre')),
        el('div', { class: 'ou' }, 'ou'),
        el(
          'button',
          {
            class: 'btn btn-large' + (codeLien ? '' : ' btn-principal'),
            onclick: () => verifier() && envoyer({ t: 'creer', pseudo: profil.pseudo, emoji: profil.emoji }),
          },
          '✨ Créer un salon',
        ),
      ),
      el(
        'details',
        { class: 'carte discret' },
        el('summary', {}, '📺 Afficher le jeu sur une télé ou un PC'),
        el('p', {}, 'Ouvre cette page sur l’écran commun, tape le code du salon : il affichera la piste des courses, les dessins et les scores pour tout le monde.'),
        el(
          'button',
          {
            class: 'btn',
            onclick: () => {
              if (code.value.length !== 4) return toast('Tape d’abord le code du salon (4 lettres).');
              S.ecran = true;
              S.code = code.value;
              envoyer({ t: 'ecran', code: code.value });
            },
          },
          'Devenir l’écran commun',
        ),
      ),
      el('p', { class: 'petit centre' }, 'Gratuit, sans compte, sans pub. Les salons s’effacent au bout de 24 h. ', el('a', { href: 'infos.html' }, 'Infos et confidentialité')),
    ),
  );
  if (codeLien && !profil.pseudo) pseudo.focus();
}

function lienSalon() {
  return new URL(`?c=${S.code}`, location.href.split('?')[0]).href;
}

function qrCode(texte, taille = 200) {
  const q = window.qrcode?.(0, 'M');
  if (!q) return el('div');
  q.addData(texte);
  q.make();
  const n = q.getModuleCount();
  const c = el('canvas', { class: 'qr', width: taille, height: taille });
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, taille, taille);
  const marge = 2;
  const k = taille / (n + marge * 2);
  x.fillStyle = '#111';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(Math.floor((j + marge) * k), Math.floor((i + marge) * k), Math.ceil(k), Math.ceil(k));
  return c;
}

// Le salon : joueurs, ambiance, choix du jeu, tournoi.
function ecranSalle() {
  changerVue('salle');
  vider(app);
  const s = S.etat.salon;
  const hote = s.hote === S.moi;
  const nomHote = joueur(s.hote)?.pseudo || '…';
  const partager = async () => {
    const url = lienSalon();
    try {
      if (navigator.share) await navigator.share({ title: 'La Tablée', text: `Rejoins ma partie de La Tablée ! Code ${S.code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Lien copié !');
      }
    } catch {
      /* partage annulé */
    }
  };
  const blocCode = el(
    'section',
    { class: 'carte bloc-code' },
    el('div', {}, el('div', { class: 'petit' }, 'Code du salon'), el('div', { class: 'gros-code' }, S.code), el('div', { class: 'petit' }, lienSalon().replace(/^https?:\/\//, ''))),
    qrCode(lienSalon(), S.ecran ? 260 : 150),
    S.ecran ? null : el('button', { class: 'btn', onclick: partager }, '📤 Inviter'),
  );
  const joueurs = el(
    'section',
    { class: 'carte' },
    el('h2', {}, `Joueurs (${s.joueurs.filter((j) => j.connecte).length})`),
    el(
      'div',
      { class: 'joueurs' },
      s.joueurs.map((j) =>
        el(
          'button',
          {
            class: 'joueur' + (j.connecte ? '' : ' absent') + (j.id === S.moi ? ' moi' : ''),
            onclick: () => hote && j.id !== S.moi && menuJoueur(j),
          },
          avatar(j, S.ecran ? 64 : 48),
          el('span', { class: 'nom' }, (j.id === s.hote ? '👑 ' : '') + j.pseudo),
          s.nbJeux ? el('span', { class: 'pts' }, `${j.points} pts`) : null,
        ),
      ),
    ),
    s.joueurs.length < 2 ? el('p', { class: 'petit' }, 'Invite les autres avec le code, le QR code ou le bouton « Inviter ».') : null,
  );
  const tournoi = s.nbJeux
    ? el(
        'section',
        { class: 'carte' },
        el('h2', {}, `🏆 Tournoi de la soirée · ${s.nbJeux} jeu${s.nbJeux > 1 ? 'x' : ''}`),
        el(
          'ol',
          { class: 'scores' },
          (() => {
            const tries = [...s.joueurs].sort((a, b) => b.points - a.points);
            const r = rangs(tries);
            return tries.map((j, i) => el('li', {}, el('span', { class: 'rang' }, medaille(r[i])), joueurBadge(j, { petit: true }), el('span', { class: 'pts' }, `${j.points}`)));
          })(),
        ),
        hote ? el('button', { class: 'btn btn-discret', onclick: () => confirm('Remettre le tournoi à zéro ?') && envoyer({ t: 'remettre-a-zero' }) }, 'Remettre à zéro') : null,
      )
    : null;

  const ambiance = AMBIANCES.find((a) => a.id === s.ambiance);
  const blocAmbiance = el(
    'section',
    { class: 'carte' },
    el('h2', {}, 'Ambiance'),
    hote
      ? el(
          'div',
          { class: 'ambiances' },
          AMBIANCES.map((a) =>
            el(
              'button',
              {
                class: 'ambiance' + (a.id === s.ambiance ? ' choisie' : ''),
                onclick: () => {
                  if (a.id === 'soiree' && s.ambiance !== 'soiree' && !confirm('Ambiance « Soirée » : contenus coquins, réservés aux adultes. Tout le monde autour de la table a bien 18 ans ou plus ?')) return;
                  envoyer({ t: 'ambiance', valeur: a.id });
                },
              },
              el('span', { class: 'gros' }, a.emoji),
              el('b', {}, a.nom),
              el('span', { class: 'petit' }, a.texte),
            ),
          ),
        )
      : el('p', {}, `${ambiance.emoji} ${ambiance.nom} — ${ambiance.texte}`),
  );

  const parCategorie = new Map();
  for (const j of S.catalogue) {
    if (!parCategorie.has(j.categorie)) parCategorie.set(j.categorie, []);
    parCategorie.get(j.categorie).push(j);
  }
  const nb = s.joueurs.filter((j) => j.connecte).length;
  const catalogue = el(
    'section',
    { class: 'carte' },
    el('h2', {}, hote ? 'Choisis un jeu' : `${nomHote} choisit le jeu…`),
    hote ? el('button', { class: 'btn btn-principal btn-large', onclick: () => envoyer({ t: 'lancer', jeu: 'surprise' }) }, '🎲 Jeu surprise') : null,
    [...parCategorie].map(([cat, jeux]) =>
      el(
        'div',
        {},
        el('h3', {}, cat),
        el(
          'div',
          { class: 'jeux' },
          jeux.map((j) =>
            el(
              'button',
              { class: 'jeu' + (nb < j.min ? ' grise' : ''), onclick: () => ficheJeu(j, hote) },
              el('span', { class: 'jeu-emoji' }, j.emoji),
              el('b', {}, j.nom),
              el('span', { class: 'petit' }, j.resume),
              el('span', { class: 'jeu-infos' }, `⏱ ${j.duree}` + (j.min > 1 ? ` · ${j.min} joueurs min.` : '')),
            ),
          ),
        ),
      ),
    ),
  );

  if (S.ecran) {
    app.append(el('div', { class: 'ecran-salle' }, el('div', {}, blocCode, tournoi), el('div', {}, joueurs, el('p', { class: 'centre gros' }, `${nomHote} choisit le jeu…`))));
    return;
  }
  app.append(
    entete(el('button', { class: 'icone', title: 'Quitter le salon', onclick: () => confirm('Quitter le salon ?') && (envoyer({ t: 'quitter' }), localStorage.removeItem('tablee:salon'), (S.etat = null), rendre()) }, '🚪')),
    el('main', { class: 'salle' }, blocCode, joueurs, tournoi, blocAmbiance, catalogue),
  );
}

function menuJoueur(j) {
  const fond = el('div', { class: 'fond', onclick: (ev) => ev.target === fond && fond.remove() });
  fond.append(
    el(
      'div',
      { class: 'feuille' },
      el('div', { class: 'centre' }, avatar(j, 64), el('h2', {}, j.pseudo)),
      el('button', { class: 'btn btn-large', onclick: () => (envoyer({ t: 'donner-hote', id: j.id }), fond.remove()) }, '👑 Lui donner la main (hôte)'),
      el('button', { class: 'btn btn-large danger', onclick: () => confirm(`Retirer ${j.pseudo} du salon ?`) && (envoyer({ t: 'exclure', id: j.id }), fond.remove()) }, '🚫 Retirer du salon'),
      el('button', { class: 'btn btn-discret', onclick: () => fond.remove() }, 'Fermer'),
    ),
  );
  document.body.append(fond);
}

function ficheJeu(j, hote) {
  const options = {};
  const fond = el('div', { class: 'fond', onclick: (ev) => ev.target === fond && fond.remove() });
  let reglages = null;
  if (j.id === 'kart') {
    options.circuit = 'hasard';
    options.robots = 'oui';
    reglages = el(
      'div',
      {},
      el('h3', {}, 'Circuit'),
      el(
        'div',
        { class: 'circuits' },
        [{ id: 'hasard', nom: '🎲 Au hasard', resume: '' }, ...CIRCUITS].map((c) =>
          el(
            'button',
            {
              class: 'circuit' + (c.id === 'hasard' ? ' choisi' : ''),
              onclick: (ev) => {
                options.circuit = c.id;
                fond.querySelectorAll('.circuit').forEach((b) => b.classList.remove('choisi'));
                ev.currentTarget.classList.add('choisi');
              },
            },
            el('b', {}, c.nom),
            c.resume ? el('span', { class: 'petit' }, c.resume) : null,
          ),
        ),
      ),
      el(
        'label',
        { class: 'case' },
        el('input', { type: 'checkbox', checked: true, onchange: (ev) => (options.robots = ev.target.checked ? 'oui' : 'non') }),
        ' Compléter avec des robots s’il y a moins de 4 pilotes',
      ),
    );
  }
  if (j.arcade) {
    options.longueur = 'normal';
    reglages = el(
      'div',
      {},
      el('h3', {}, 'Durée de la partie'),
      el(
        'div',
        { class: 'circuits' },
        [
          ['court', '⚡ Courte', 'Pour enchaîner les jeux'],
          ['normal', '🙂 Normale', ''],
          ['long', '🏆 Longue', 'Pour les vrais champions'],
        ].map(([id, nom, texte]) =>
          el(
            'button',
            {
              class: 'circuit' + (id === 'normal' ? ' choisi' : ''),
              onclick: (ev) => {
                options.longueur = id;
                fond.querySelectorAll('.circuit').forEach((b) => b.classList.remove('choisi'));
                ev.currentTarget.classList.add('choisi');
              },
            },
            el('b', {}, nom),
            texte ? el('span', { class: 'petit' }, texte) : null,
          ),
        ),
      ),
    );
  }
  fond.append(
    el(
      'div',
      { class: 'feuille' },
      el('div', { class: 'centre' }, el('div', { class: 'tres-gros' }, j.emoji), el('h2', {}, j.nom)),
      j.arcade ? el('p', { class: 'petit' }, '🕹️ Tout le monde joue en même temps, chacun sur son téléphone, de 1 à 20 joueurs. Le meilleur score gagne.') : null,
      el('p', {}, j.regle),
      el('p', { class: 'petit' }, `⏱ ${j.duree}` + (j.min > 1 ? ` · à partir de ${j.min} joueurs` : '')),
      hote ? reglages : null,
      hote ? el('button', { class: 'btn btn-principal btn-large', onclick: () => (envoyer({ t: 'lancer', jeu: j.id, options }), fond.remove()) }, '▶️ Lancer') : el('p', { class: 'petit' }, 'Seul l’hôte (👑) lance les jeux.'),
      el('button', { class: 'btn btn-discret', onclick: () => fond.remove() }, 'Fermer'),
    ),
  );
  document.body.append(fond);
}

// Écran d'un jeu : présentation (règle), puis le module du jeu.
async function ecranJeu() {
  const e = S.etat;
  const j = e.jeu;
  const infos = S.catalogue.find((x) => x.id === j.id) || { nom: j.id, emoji: '🎮', regle: '' };
  const hote = e.salon.hote === S.moi;
  if (!j.demarre) {
    fermerJeu();
    if (!changerVue('intro-' + j.id + '-' + j.intro)) return;
    son('pret');
    app.append(
      entete(),
      el(
        'main',
        { class: 'intro' },
        el('div', { class: 'tres-gros rebond' }, infos.emoji),
        el('h1', {}, infos.nom),
        el('p', { class: 'regle' }, infos.regle),
        j.participant || S.ecran ? null : el('p', { class: 'carte' }, '⏳ Partie en cours : tu joueras au prochain jeu.'),
        el('div', { class: 'centre' }, 'Ça commence dans ', chrono(j.intro, { grand: true })),
        hote ? el('button', { class: 'btn btn-principal btn-large', onclick: () => envoyer({ t: 'passer-intro' }) }, 'C’est parti ! 🚀') : null,
      ),
    );
    return;
  }
  if (changerVue('jeu-' + j.id)) {
    fermerJeu();
    if (infos.pleinEcran) app.classList.add('plein-ecran');
    const racine = el('div', { class: 'jeu-racine' });
    const barre = el(
      'div',
      { class: 'barre-jeu' },
      el('span', {}, `${infos.emoji} ${infos.nom}`),
      el('span', { class: 'barre-droite' }, j.participant || S.ecran ? null : el('span', { class: 'spectateur' }, '👀 Spectateur'), boutonSon(), hote ? el('button', { class: 'icone', title: 'Arrêter le jeu', onclick: () => confirm('Arrêter ce jeu et revenir au salon ?') && envoyer({ t: 'arreter' }) }, '⏹️') : null),
    );
    app.append(barre, racine);
    S.jeu = { id: j.id, racine, instance: null, chargement: true };
    try {
      const module = await import(`./jeux/${j.id}.js`);
      if (S.jeu?.racine !== racine) return;
      S.jeu.instance = module.creer(racine, api());
      S.jeu.chargement = false;
    } catch (err) {
      console.error(err);
      racine.append(el('p', { class: 'carte' }, 'Ce jeu n’a pas pu se charger. Recharge la page.'));
      return;
    }
  }
  if (S.jeu?.instance && S.etat.jeu?.vue) {
    try {
      S.jeu.instance.maj(S.etat.jeu.vue, api());
    } catch (err) {
      console.error(err);
    }
  }
}

function fermerJeu() {
  if (S.jeu) {
    try {
      S.jeu.instance?.detruire?.();
    } catch {
      /* rien */
    }
    S.jeu = null;
    S.ecouteursFlux.clear();
    S.dessins.clear();
    S.demandesDessins.clear();
  }
}

// Résultats d'un jeu + tournoi.
function ecranResultats() {
  const s = S.etat.salon;
  const r = s.resultat;
  if (!changerVue('resultats-' + s.nbJeux)) return;
  son('fin');
  const hote = s.hote === S.moi;
  const lignes = r.classement;
  const podium = el(
    'div',
    { class: 'podium' },
    [1, 0, 2].map((i) => {
      const l = lignes[i];
      if (!l) return el('div', { class: 'marche vide' });
      const j = joueur(l.id);
      return el('div', { class: `marche m${l.rang}` }, avatar(j, i === 0 ? 72 : 56), el('b', {}, j?.pseudo || '?'), el('div', { class: 'socle' }, ['🥇', '🥈', '🥉'][l.rang - 1] || l.rang));
    }),
  );
  const details = [];
  if (r.details?.course) {
    details.push(
      el(
        'section',
        { class: 'carte' },
        el('h2', {}, `🏁 ${r.details.circuit}`),
        el(
          'ol',
          { class: 'scores' },
          r.details.course.map((c) => {
            const j = c.robot ? { ...c.robot, couleur: '#888' } : joueur(c.id);
            return el('li', {}, el('span', { class: 'rang' }, `${c.rang}`), joueurBadge(j, { petit: true }), el('span', { class: 'pts' }, c.temps ? `${(c.temps / 1000).toFixed(1)} s` : 'pas fini'));
          }),
        ),
      ),
    );
  }
  if (r.details?.titres?.length) {
    details.push(
      el(
        'section',
        { class: 'carte' },
        el('h2', {}, '🎖️ Les élus de la tablée'),
        r.details.titres.map((t) => el('div', { class: 'titre-elu' }, joueurBadge(joueur(t.id), { petit: true }), el('ul', {}, t.liste.map((q) => el('li', {}, q))))),
      ),
    );
  }
  if (r.details?.totaux) {
    details.push(el('section', { class: 'carte centre' }, el('h2', {}, 'Équipes'), el('p', { class: 'gros' }, `🔵 ${r.details.totaux[0]}  —  ${r.details.totaux[1]} 🟠`)));
  }
  app.append(
    S.ecran ? null : entete(),
    el(
      'main',
      { class: 'resultats' },
      el('h1', { class: 'centre' }, `${r.emoji} ${r.nom}`),
      podium,
      el(
        'section',
        { class: 'carte' },
        el('h2', {}, 'Classement du jeu'),
        el(
          'ol',
          { class: 'scores' },
          lignes.map((l) => el('li', { class: l.id === S.moi ? 'moi' : '' }, el('span', { class: 'rang' }, `${l.rang}`), joueurBadge(joueur(l.id), { petit: true }), r.details?.arcade ? el('span', { class: 'petit' }, `${formaterNombre(l.score)} ${r.unite}`) : null, el('span', { class: 'pts' }, `+${l.gain} 🏆`))),
        ),
      ),
      details,
      el(
        'section',
        { class: 'carte' },
        el('h2', {}, '🏆 Tournoi de la soirée'),
        el(
          'ol',
          { class: 'scores' },
          (() => {
            const tries = [...s.joueurs].sort((a, b) => b.points - a.points);
            const r = rangs(tries);
            return tries.map((j, i) => el('li', { class: j.id === S.moi ? 'moi' : '' }, el('span', { class: 'rang' }, medaille(r[i])), joueurBadge(j, { petit: true }), el('span', { class: 'pts' }, `${j.points}`)));
          })(),
        ),
      ),
      hote
        ? el(
            'div',
            { class: 'actions' },
            el('button', { class: 'btn btn-principal btn-large', onclick: () => envoyer({ t: 'lancer', jeu: 'surprise' }) }, '🎲 Jeu surprise'),
            el('button', { class: 'btn btn-large', onclick: () => envoyer({ t: 'lancer', jeu: r.jeu, options: {} }) }, '🔁 Rejouer'),
            el('button', { class: 'btn btn-large', onclick: () => envoyer({ t: 'retour' }) }, '🏠 Retour au salon'),
          )
        : el('p', { class: 'centre petit' }, 'L’hôte choisit la suite…'),
    ),
    pluieConfettis(),
  );
}

// Une pluie de confettis (une seule fois, à l'arrivée sur les résultats).
function pluieConfettis() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const couleurs = ['#ff4d8d', '#ffd23f', '#3ad1e6', '#7bf1a8', '#9b5de5', '#ff9f1c'];
  return el(
    'div',
    { class: 'pluie-confettis', 'aria-hidden': 'true' },
    Array.from({ length: 60 }, (_, i) =>
      el('i', { style: { left: `${(i * 37) % 100}%`, background: couleurs[i % couleurs.length], animationDelay: `${((i * 13) % 20) / 10}s`, animationDuration: `${2.6 + ((i * 7) % 10) / 6}s` } }),
    ),
  );
}

// ——— Démarrage ———

async function demarrer() {
  try {
    S.catalogue = await (await fetch('catalogue.json')).json();
  } catch {
    S.catalogue = [];
  }
  const memo = salonMemorise();
  const codeLien = (parametres.get('c') || '').toUpperCase();
  if (codeLien && memo?.code && memo.code !== codeLien) localStorage.removeItem('tablee:salon');
  rendre();
  connecter();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

document.addEventListener('visibilitychange', () => {
  gererVeille();
  if (document.visibilityState !== 'visible') return;
  if (!S.ws || S.ws.readyState > 1) return connecter();
  // Retour de veille : on vérifie que la connexion répond encore, sinon on la refait vite.
  const avant = S.dernierPong;
  ping();
  setTimeout(() => {
    if (S.dernierPong !== avant) return;
    S.dernierPong = -Infinity;
    verifierConnexion();
  }, 4000);
});

demarrer();

// Accès pour les tests automatiques (navigateur sans interface).
window.__tablee = { envoyer, etat: () => S.etat };
