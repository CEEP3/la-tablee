// Le Dessin qui voyage : chacun écrit une phrase, le suivant la dessine, le suivant devine le dessin, et ainsi de suite.
// À la fin, on découvre chaque chaîne étape par étape, puis on vote pour la plus drôle.
import { ajouter, hasard, minuteur, normaliser, distance, texte } from './outils.js';
import { validerDessin, envoyerDessins } from './dessins.js';

export const infos = {
  id: 'dessin-voyage',
  nom: 'Le Dessin qui voyage',
  emoji: '🔄',
  categorie: 'Dessin',
  resume: 'Une phrase devient un dessin, qui devient une phrase, qui devient un dessin… Fous rires garantis.',
  regle: 'Écris une phrase. Elle passe à ton voisin qui la dessine, puis au suivant qui devine le dessin, et ainsi de suite. À la fin, on regarde comment chaque phrase s’est transformée et on vote pour la chaîne la plus drôle.',
  min: 3,
  duree: '10 min',
};

const DUREES = { ecrire: 45000, dessiner: 80000, deviner: 40000 };

export function creer(ctx) {
  const joueurs = ctx.participants;
  const N = joueurs.length;
  let etapes = Math.min(N, Number(ctx.options.etapes) || 5);
  if (etapes % 2 === 0) etapes--; // on finit toujours par une phrase
  etapes = Math.max(3, etapes);
  // chaines[c][r] = { type, auteur, texte | dessin }
  const chaines = joueurs.map(() => []);
  const idees = ctx.tirer('phrasesDepart', N * 2);
  const e = { r: -1, phase: 'ecrire', fin: null, faits: new Set(), brouillons: new Map(), album: { c: 0, s: 0 }, votes: new Map(), gains: new Map(), scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);
  const typeDe = (r) => (r === 0 ? 'ecrire' : r % 2 === 1 ? 'dessiner' : 'deviner');
  const auteurDe = (c, r) => joueurs[(c + r) % N];
  const chaineDe = (id, r) => (joueurs.indexOf(id) - r + N * etapes) % N;
  const cle = (c, r) => `c${c}-r${r}`;

  function suivante() {
    e.r++;
    if (e.r >= etapes) return album();
    e.faits = new Set();
    e.brouillons = new Map();
    phase(typeDe(e.r), DUREES[typeDe(e.r)], completer);
  }

  // Fin du temps : on remplit ce qui manque (brouillon du dessin, ou phrase vide).
  function completer() {
    for (let c = 0; c < N; c++) {
      if (chaines[c][e.r]) continue;
      const auteur = auteurDe(c, e.r);
      const t = typeDe(e.r);
      if (t === 'dessiner') chaines[c][e.r] = { type: 'dessin', auteur, dessin: e.brouillons.get(auteur) || { traits: [] } };
      else chaines[c][e.r] = { type: 'texte', auteur, texte: t === 'ecrire' ? hasard(idees) : '(…)' };
    }
    suivante();
  }

  function album() {
    // Points de fidélité : un devineur qui retrouve la phrase dessinée marque, le dessinateur aussi.
    for (const ch of chaines) {
      for (let r = 2; r < ch.length; r += 2) {
        const a = normaliser(ch[r - 2].texte);
        const b = normaliser(ch[r].texte);
        if (a && b && (a === b || distance(a, b) <= Math.max(2, Math.floor(a.length / 8)))) {
          ajouter(e.scores, ch[r].auteur, 100);
          ajouter(e.scores, ch[r - 1].auteur, 100);
        }
      }
    }
    e.album = { c: 0, s: 0 };
    phase('album', 3500, avancer);
  }

  function avancer() {
    if (e.album.s < etapes - 1) e.album.s++;
    else if (e.album.c < N - 1) e.album = { c: e.album.c + 1, s: 0 };
    else return phase('vote', 40000, compter);
    phase('album', e.album.s === etapes - 1 ? 6000 : 3500, avancer);
  }

  function compter() {
    for (const c of e.votes.values()) {
      for (const etape of chaines[c]) ajouter(e.gains, etape.auteur, 50);
    }
    for (const [id, g] of e.gains) ajouter(e.scores, id, g);
    const compte = new Map();
    for (const c of e.votes.values()) compte.set(c, (compte.get(c) || 0) + 1);
    e.compte = Object.fromEntries(compte);
    phase('resultat', 10000, () => ctx.fin(e.scores));
  }

  function tousFaits() {
    return ctx.actifs().every((id) => e.faits.has(id));
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (['ecrire', 'dessiner', 'deviner'].includes(e.phase) && tousFaits()) completer();
      if (e.phase === 'vote' && ctx.actifs().every((id) => e.votes.has(id))) compter();
    },
    action(id, m, hote) {
      const t = typeDe(e.r);
      if ((m.a === 'rep' || m.a === 'brouillon') && e.phase === t && !e.faits.has(id)) {
        const c = chaineDe(id, e.r);
        if (t === 'dessiner') {
          const d = validerDessin(m.dessin);
          if (!d) return;
          if (m.a === 'brouillon') return void e.brouillons.set(id, d);
          chaines[c][e.r] = { type: 'dessin', auteur: id, dessin: d };
        } else {
          if (m.a === 'brouillon') return;
          const s = texte(m.texte, 80);
          if (!s) return;
          chaines[c][e.r] = { type: 'texte', auteur: id, texte: s };
        }
        e.faits.add(id);
        if (tousFaits()) completer();
        else ctx.maj();
      } else if (m.a === 'dessins') {
        envoyerDessins(ctx, id, m.cles, (k) => {
          const x = /^c(\d+)-r(\d+)$/.exec(k);
          if (!x) return null;
          const [c, r] = [Number(x[1]), Number(x[2])];
          // On ne donne un dessin qu'à celui qui doit le deviner, ou à tout le monde pendant l'album.
          const visible = ['album', 'vote', 'resultat'].includes(e.phase) || (e.phase === 'deviner' && r === e.r - 1 && auteurDe(c, e.r) === id);
          return visible ? chaines[c]?.[r]?.dessin : null;
        });
      } else if (m.a === 'vote' && e.phase === 'vote') {
        const c = Number(m.c);
        if (!Number.isInteger(c) || c < 0 || c >= N || c === joueurs.indexOf(id)) return;
        e.votes.set(id, c);
        if (ctx.actifs().every((j) => e.votes.has(j))) compter();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'album') avancer();
      else if (m.a === 'precedent' && hote && e.phase === 'album') {
        if (e.album.s > 0) e.album.s--;
        else if (e.album.c > 0) e.album = { c: e.album.c - 1, s: etapes - 1 };
        phase('album', 6000, avancer);
      }
    },
    vue(id) {
      const v = { phase: e.phase, fin: e.fin, etape: e.r + 1, etapes, nbFaits: e.faits.size, nbJoueurs: N, joueurs };
      const t = typeDe(e.r);
      if (id && e.phase === t) {
        const c = chaineDe(id, e.r);
        v.fait = e.faits.has(id);
        if (t === 'ecrire') v.idee = idees[joueurs.indexOf(id) % idees.length];
        if (t === 'dessiner') v.aDessiner = chaines[c][e.r - 1]?.texte ?? '';
        if (t === 'deviner') v.aDeviner = cle(c, e.r - 1);
      }
      if (['album', 'vote', 'resultat'].includes(e.phase)) {
        const vueChaine = (c, jusqua) =>
          chaines[c].slice(0, jusqua + 1).map((x, r) => (x.type === 'texte' ? { type: 'texte', auteur: x.auteur, texte: x.texte } : { type: 'dessin', auteur: x.auteur, k: cle(c, r) }));
        if (e.phase === 'album') {
          v.album = { c: e.album.c, s: e.album.s, proprio: joueurs[e.album.c], etapes: vueChaine(e.album.c, e.album.s) };
        } else {
          v.chaines = chaines.map((_, c) => ({ c, proprio: joueurs[c], debut: chaines[c][0].texte, finale: chaines[c][chaines[c].length - 1].texte }));
          if (id) v.monVote = e.votes.get(id) ?? null;
          v.nbVotes = e.votes.size;
        }
      }
      if (e.phase === 'resultat') {
        v.compte = e.compte;
        v.gains = Object.fromEntries(e.gains);
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
