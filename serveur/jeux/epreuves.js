// Moteur des épreuves éclair : tout le monde joue la même épreuve en même temps sur son téléphone,
// le téléphone mesure (temps de réaction, écart au chrono, hauteur de tour…) et envoie un score.
// Plus le score est grand, mieux c'est (un temps est envoyé en négatif). -1e9 = raté.
import { ajouter, minuteur, pointsParRang, texte } from './outils.js';

export const DUREES = { vert: 12000, compte: 15000, cibles: 15000, memoire: 18000, calcul: 12000, clic: 9000, chrono: 25000, tour: 50000 };
export const NOMS = {
  vert: 'Attends le vert',
  compte: 'Compte vite',
  cibles: 'Les cibles',
  memoire: 'Mémoire des couleurs',
  calcul: 'Calcul éclair',
  clic: 'Mitraillette',
  chrono: 'Chrono aveugle',
  tour: 'La Tour infernale',
};

// Paramètres tirés par le serveur, identiques pour tout le monde.
function parametres(type) {
  const graine = Math.floor(Math.random() * 1e9);
  const p = { graine };
  if (type === 'vert') p.attente = 1500 + Math.floor(Math.random() * 4000);
  if (type === 'chrono') p.cible = [5000, 7000, 10000, 12000, 15000][Math.floor(Math.random() * 5)];
  return p;
}

export function creerEpreuves(ctx, types) {
  const e = { i: -1, phase: 'pret', fin: null, debut: null, type: null, params: null, resultats: new Map(), classement: [], scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= types.length) return ctx.fin(e.scores);
    e.type = types[e.i];
    e.params = parametres(e.type);
    e.resultats = new Map();
    e.classement = [];
    phase('pret', 4000, jouer);
  }

  function jouer() {
    e.debut = ctx.maintenant();
    phase('jouer', DUREES[e.type], revele);
  }

  function revele() {
    const lignes = ctx.participants.map((id) => {
      const r = e.resultats.get(id);
      return { id, score: r ? r.score : -2e9, label: r ? r.label : 'pas de réponse' };
    });
    e.classement = pointsParRang(lignes, 'score');
    for (const l of e.classement) {
      if (l.score <= -1e9) l.points = 0;
      ajouter(e.scores, l.id, l.points);
    }
    phase('resultat', 7000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'jouer' && ctx.actifs().every((id) => e.resultats.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'score' && e.phase === 'jouer' && !e.resultats.has(id)) {
        let score = Number(m.score);
        if (!Number.isFinite(score)) return;
        score = Math.max(-1e9, Math.min(1e6, score));
        // Un temps de réaction humain ne descend pas sous 100 ms : en dessous, c'est un départ anticipé.
        if (e.type === 'vert' && score > -100) score = -1e9;
        if (e.type === 'clic' && score > 120) score = 120;
        e.resultats.set(id, { score, label: texte(m.label, 28) });
        if (ctx.actifs().every((j) => e.resultats.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
    },
    vue(id) {
      const v = {
        phase: e.phase,
        fin: e.fin,
        debut: e.debut,
        num: e.i + 1,
        total: types.length,
        type: e.type,
        nom: NOMS[e.type],
        params: e.phase === 'pret' ? null : e.params,
        nbFinis: e.resultats.size,
        nbJoueurs: ctx.participants.length,
      };
      if (id) v.monResultat = e.resultats.get(id) || null;
      if (e.phase === 'resultat') {
        v.classement = e.classement.map((l) => ({ id: l.id, label: l.label, rang: l.rang, points: l.points }));
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
