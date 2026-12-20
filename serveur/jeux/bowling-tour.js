// Le Bowling chacun son tour : de vraies parties à plusieurs, par pistes de 2 à 4 joueurs.
// Celui qui lance fait la physique sur son téléphone et la diffuse (~15 fois par seconde) : les autres
// regardent sa boule en direct, en 3D. Le serveur tient les feuilles de score et l'ordre de passage.
import { melanger, minuteur } from './outils.js';
import { LONGUEURS } from './arcade.js';

const TOUR = 45000; // temps maximum pour un tour (deux boules)
const CARREAUX = { court: 3, normal: 5, long: 10 };

export function totalBowling(lancers, n) {
  let s = 0;
  let i = 0;
  for (let f = 0; f < n && i < lancers.length; f++) {
    const a = lancers[i];
    const b = lancers[i + 1] ?? 0;
    const c = lancers[i + 2] ?? 0;
    if (a === 10) {
      s += 10 + b + c;
      i += 1;
    } else if (a + b === 10) {
      s += 10 + c;
      i += 2;
    } else {
      s += a + b;
      i += 2;
    }
  }
  return s;
}

// Où en est un joueur : partie finie ? carreau en cours terminé ? quilles debout avant la prochaine boule ?
export function etatJoueur(lancers, n) {
  let i = 0;
  for (let f = 0; f < n - 1; f++) {
    if (i >= lancers.length) return { fini: false, carreau: f, debout: 10, nouvelle: true, debutCarreau: true };
    if (lancers[i] === 10) {
      i += 1;
      continue;
    }
    if (i + 1 >= lancers.length) return { fini: false, carreau: f, debout: 10 - lancers[i], nouvelle: false, debutCarreau: false };
    i += 2;
  }
  const d = lancers.slice(i);
  const f = n - 1;
  if (d.length === 0) return { fini: false, carreau: f, debout: 10, nouvelle: true, debutCarreau: true };
  if (d.length === 1) return d[0] === 10 ? { fini: false, carreau: f, debout: 10, nouvelle: true } : { fini: false, carreau: f, debout: 10 - d[0], nouvelle: false };
  if (d.length === 2) {
    if (d[0] === 10) return d[1] === 10 ? { fini: false, carreau: f, debout: 10, nouvelle: true } : { fini: false, carreau: f, debout: 10 - d[1], nouvelle: false };
    if (d[0] + d[1] === 10) return { fini: false, carreau: f, debout: 10, nouvelle: true };
  }
  return { fini: true, carreau: n, debout: 0, nouvelle: true };
}

export const bowlingTour = {
  infos: {
    id: 'bowling-tour',
    nom: 'Bowling chacun son tour',
    emoji: '🎳',
    categorie: 'Arcade',
    resume: 'Une vraie partie de bowling à plusieurs : on lance chacun son tour, les autres regardent en 3D.',
    regle: 'Les joueurs sont répartis par pistes de 2 à 4. À ton tour, glisse le doigt de côté pour placer la boule, puis vers le haut pour la lancer (finis le geste en courbe pour l’effet). Pendant ce temps, les autres voient ta boule rouler en direct sur leur téléphone. Strike = 10 + les deux boules suivantes, spare = 10 + la suivante. 45 secondes maximum par tour.',
    min: 1,
    duree: '5 à 15 min',
    unite: 'pts',
    pleinEcran: true,
    arcade: true,
  },
  creer(ctx) {
    const longueur = LONGUEURS[ctx.options.longueur] ? ctx.options.longueur : 'normal';
    const facteur = LONGUEURS[longueur];
    const N = CARREAUX[longueur];
    const ordre = melanger(ctx.participants);
    const nbPistes = Math.max(1, Math.ceil(ordre.length / 4));
    const pistes = Array.from({ length: nbPistes }, () => ({ joueurs: [], lancers: new Map(), actif: null, tour: 0, echeance: null, minuterie: null }));
    ordre.forEach((id, i) => pistes[i % nbPistes].joueurs.push(id));
    for (const p of pistes) for (const id of p.joueurs) p.lancers.set(id, []);
    const e = { phase: 'pret', fin: null, depart: null, minuterie: null, graine: 1 + Math.floor(Math.random() * 2147483000), fini: false };
    const phase = minuteur(ctx, e);
    const pisteDe = (id) => pistes.find((p) => p.joueurs.includes(id));
    const etat = (p, id) => etatJoueur(p.lancers.get(id), N);

    function terminer() {
      if (e.fini) return;
      e.fini = true;
      for (const p of pistes) ctx.annuler(p.minuterie);
      const scores = new Map();
      for (const p of pistes) for (const id of p.joueurs) scores.set(id, totalBowling(p.lancers.get(id), N));
      ctx.fin(scores, { arcade: { unite: 'pts' } });
    }

    // Joueur suivant sur la piste (dans l'ordre, en sautant ceux qui ont fini ou qui sont partis).
    function suivant(p) {
      ctx.annuler(p.minuterie);
      p.minuterie = null;
      const k = p.joueurs.indexOf(p.actif);
      p.actif = null;
      for (let j = 1; j <= p.joueurs.length; j++) {
        const id = p.joueurs[(k + j + p.joueurs.length) % p.joueurs.length];
        if (!etat(p, id).fini && ctx.connecte(id)) {
          p.actif = id;
          break;
        }
      }
      if (p.actif) {
        p.echeance = ctx.maintenant() + ctx.echelle(TOUR);
        p.minuterie = ctx.apres(TOUR, () => tempsEcoule(p));
      } else p.echeance = null;
      p.tour++;
      if (pistes.every((x) => !x.actif)) {
        ctx.maj();
        e.minuterie = ctx.apres(3000, terminer);
      }
    }

    // Trop long (ou parti) : les boules restantes du carreau comptent zéro.
    function tempsEcoule(p) {
      const id = p.actif;
      if (!id) return;
      const l = p.lancers.get(id);
      const carreau = etat(p, id).carreau;
      while (!etat(p, id).fini && etat(p, id).carreau === carreau) l.push(0);
      suivant(p);
      ctx.maj();
    }

    return {
      demarrer() {
        e.depart = ctx.maintenant() + ctx.echelle(3500);
        phase('pret', 3500, () => {
          for (const p of pistes) {
            p.actif = p.joueurs[p.joueurs.length - 1];
            suivant(p);
          }
          phase('jeu', N * 4 * TOUR + 30000, terminer);
        });
      },
      joueursChanges() {
        for (const p of pistes) if (p.actif && !ctx.connecte(p.actif)) tempsEcoule(p);
        ctx.maj();
      },
      action(id, m) {
        const p = pisteDe(id);
        if (!p || e.fini || e.phase !== 'jeu' || m.a !== 'lancer' || p.actif !== id || m.tour !== p.tour) return;
        const st = etat(p, id);
        const n = Math.round(Number(m.n));
        if (!Number.isFinite(n) || n < 0 || n > st.debout) return;
        p.lancers.get(id).push(n);
        const apres = etat(p, id);
        if (apres.fini || apres.carreau !== st.carreau) suivant(p);
        else p.tour++; // même joueur, boule suivante
        ctx.maj();
      },
      flux(id, m) {
        const p = pisteDe(id);
        if (!p || p.actif !== id || e.phase !== 'jeu') return;
        const nombres = (x, n) => (Array.isArray(x) ? x.slice(0, n).map((v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0)) : []);
        ctx.flux({ type: 'bowling', piste: pistes.indexOf(p), b: nombres(m.b, 5), q: nombres(m.q, 40) });
      },
      vue() {
        const scores = {};
        const finis = [];
        for (const p of pistes)
          for (const id of p.joueurs) {
            scores[id] = totalBowling(p.lancers.get(id), N);
            if (etat(p, id).fini) finis.push(id);
          }
        return {
          phase: e.phase,
          fin: e.fin,
          depart: e.depart,
          graine: e.graine,
          longueur,
          facteur,
          scores,
          finis,
          joueurs: ctx.participants,
          carreaux: N,
          pistes: pistes.map((p) => {
            const st = p.actif ? etat(p, p.actif) : null;
            return { joueurs: p.joueurs, lancers: Object.fromEntries(p.lancers), actif: p.actif, tour: p.tour, echeance: p.echeance, debout: st?.debout ?? 10, nouvelle: st?.nouvelle ?? true };
          }),
        };
      },
    };
  },
};
