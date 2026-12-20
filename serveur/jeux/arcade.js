// La salle d'arcade : chacun joue sa partie sur son téléphone, tous en même temps (de 1 à 20 joueurs).
// Le téléphone fait la physique et compte les points ; le serveur garde le chrono, les scores en direct
// (bornés à un maximum plausible) et le classement final. Tout le monde a la même « graine » :
// mêmes parcours, mêmes cibles, même disposition.
import { minuteur } from './outils.js';

export const LONGUEURS = { court: 0.6, normal: 1, long: 1.6 };

// d : { id, nom, emoji, resume, regle, duree (texte), temps (ms, plafond de la partie en « normal »), max, unite }
export function fabriquerArcade(d) {
  const infos = {
    id: d.id,
    nom: d.nom,
    emoji: d.emoji,
    categorie: 'Arcade',
    resume: d.resume,
    regle: d.regle,
    min: 1,
    duree: d.duree,
    unite: d.unite || 'pts',
    pleinEcran: true,
    arcade: true,
  };

  function creer(ctx) {
    const longueur = LONGUEURS[ctx.options.longueur] ? ctx.options.longueur : 'normal';
    const facteur = LONGUEURS[longueur];
    const e = {
      phase: 'pret',
      fin: null,
      depart: null,
      minuterie: null,
      graine: 1 + Math.floor(Math.random() * 2147483000),
      scores: new Map(),
      finis: new Set(),
      majPrevue: null,
      fini: false,
    };
    const phase = minuteur(ctx, e);

    function terminer() {
      if (e.fini) return;
      e.fini = true;
      ctx.fin(new Map(ctx.participants.map((id) => [id, e.scores.get(id) || 0])), { arcade: { unite: infos.unite } });
    }

    function verifierTousFinis() {
      const restants = ctx.participants.filter((id) => ctx.connecte(id) && !e.finis.has(id));
      if (e.phase === 'jeu' && restants.length === 0) {
        // Petit délai : le dernier joueur voit son score final avant les résultats.
        ctx.annuler(e.minuterie);
        e.minuterie = ctx.apres(2500, terminer);
      }
    }

    // Les scores changent souvent : on regroupe les mises à jour (deux par seconde au plus).
    function majBientot() {
      if (e.majPrevue) return;
      e.majPrevue = ctx.apres(500, () => {
        e.majPrevue = null;
        ctx.maj();
      });
    }

    return {
      demarrer() {
        e.depart = ctx.maintenant() + ctx.echelle(3500);
        phase('pret', 3500, () => {
          phase('jeu', d.temps * facteur + 5000, terminer);
        });
      },
      joueursChanges: verifierTousFinis,
      action(id, m) {
        if (!ctx.participants.includes(id) || e.fini) return;
        if (m.a === 'score' && e.phase === 'jeu' && !e.finis.has(id)) {
          const s = Math.round(Number(m.s));
          if (!Number.isFinite(s)) return;
          e.scores.set(id, Math.max(0, Math.min(d.max * facteur + 1000, s)));
          if (m.fini) {
            e.finis.add(id);
            ctx.maj();
            verifierTousFinis();
          } else majBientot();
        }
      },
      vue() {
        return {
          phase: e.phase,
          fin: e.fin,
          depart: e.depart,
          graine: e.graine,
          longueur,
          facteur,
          scores: Object.fromEntries(e.scores),
          finis: [...e.finis],
          joueurs: ctx.participants,
        };
      },
    };
  }

  return { infos, creer };
}
