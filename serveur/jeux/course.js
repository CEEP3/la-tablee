// La Course du pouce (et La Course secouée) : on tapote (ou on secoue le téléphone) pour faire avancer son coureur.
// Le téléphone envoie ses pas environ 10 fois par seconde ; le serveur plafonne la cadence et décide des arrivées.
import { ajouter, minuteur, pointsParRang } from './outils.js';

export const DISTANCE = 150;
export const BOUES = [
  [0.3, 0.42],
  [0.66, 0.78],
];

export function fabriquer(mode) {
  const infos =
    mode === 'secoue'
      ? {
          id: 'course-secouee',
          nom: 'La Course secouée',
          emoji: '🫨',
          categorie: 'Courses',
          resume: 'Secoue ton téléphone comme un fou pour faire avancer ton coureur.',
          regle: 'Tiens bien ton téléphone et secoue-le pour courir ! Dans la boue, secoue encore plus fort. Trois manches. (Si ton téléphone ne sent pas les secousses, tu peux tapoter.)',
          min: 1,
          duree: '2 min',
        }
      : {
          id: 'course-pouce',
          nom: 'La Course du pouce',
          emoji: '👍',
          categorie: 'Courses',
          resume: 'Tapote le plus vite possible pour faire avancer ton coureur. Gare à la boue !',
          regle: 'Tapote les boutons le plus vite possible pour avancer. Dans la boue 🟫, il faut alterner gauche et droite. Trois manches, le premier arrivé gagne.',
          min: 1,
          duree: '2 min',
        };

  function creer(ctx) {
    const manches = Number(ctx.options.manches) || 3;
    const e = { i: -1, phase: 'pret', fin: null, depart: null, pos: new Map(), arrivees: [], dernier: new Map(), classement: [], scores: new Map(), minuterie: null, diffusion: null };
    const phase = minuteur(ctx, e);
    const PLAFOND = mode === 'secoue' ? 14 : 16; // pas par seconde au maximum

    function suivante() {
      e.i++;
      if (e.i >= manches) return ctx.fin(e.scores);
      e.pos = new Map(ctx.participants.map((id) => [id, 0]));
      e.arrivees = [];
      e.dernier = new Map();
      e.classement = [];
      e.depart = ctx.maintenant() + ctx.echelle(4000);
      phase('pret', 4000, courir);
    }

    function courir() {
      phase('course', 40000, arrivee);
      ctx.annuler(e.diffusion);
      e.diffusion = ctx.chaque(120, () => ctx.flux({ type: 'positions', p: Object.fromEntries(e.pos) }));
    }

    function arrivee() {
      ctx.annuler(e.diffusion);
      const lignes = ctx.participants.map((id) => {
        const a = e.arrivees.findIndex((x) => x.id === id);
        return { id, score: a >= 0 ? 1e6 - a : e.pos.get(id) || 0, temps: a >= 0 ? e.arrivees[a].temps : null, pos: e.pos.get(id) || 0 };
      });
      e.classement = pointsParRang(lignes, 'score', [100, 70, 50, 35, 25, 15]);
      for (const l of e.classement) ajouter(e.scores, l.id, l.points);
      phase('resultat', 7000, suivante);
    }

    return {
      demarrer: suivante,
      joueursChanges() {
        if (e.phase === 'course' && ctx.actifs().every((id) => e.arrivees.some((a) => a.id === id))) arrivee();
      },
      flux(id, m) {
        if (e.phase !== 'course' || m.a !== 'pas') return;
        const maintenant = ctx.maintenant();
        const prec = e.dernier.get(id) || e.depart;
        const permis = Math.max(1, ((maintenant - prec) / 1000) * PLAFOND + 1);
        e.dernier.set(id, maintenant);
        const n = Math.max(0, Math.min(Number(m.n) || 0, permis));
        const p = Math.min(DISTANCE, (e.pos.get(id) || 0) + n);
        e.pos.set(id, p);
        if (p >= DISTANCE && !e.arrivees.some((a) => a.id === id)) {
          e.arrivees.push({ id, temps: maintenant - e.depart });
          ctx.maj();
          if (ctx.actifs().every((j) => e.arrivees.some((a) => a.id === j))) arrivee();
          else if (e.arrivees.length === 1) {
            // Le premier est arrivé : les autres ont encore 8 secondes.
            ctx.annuler(e.minuterie);
            const delai = Math.max(0, Math.min(e.fin - maintenant, ctx.echelle(8000))); // en vraies millisecondes
            e.fin = maintenant + delai;
            e.minuterie = ctx.apres(delai / ctx.echelle(1), arrivee);
            ctx.maj();
          }
        }
      },
      action(id, m, hote) {
        if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
      },
      vue(id) {
        const v = { phase: e.phase, fin: e.fin, depart: e.depart, num: e.i + 1, total: manches, mode, distance: DISTANCE, boues: BOUES, pos: Object.fromEntries(e.pos), arrivees: e.arrivees, coureurs: ctx.participants };
        if (e.phase === 'resultat') {
          v.classement = e.classement.map((l) => ({ id: l.id, temps: l.temps, pos: l.pos, rang: l.rang, points: l.points }));
          v.scores = Object.fromEntries(e.scores);
        }
        return v;
      },
    };
  }
  return { infos, creer };
}
