// Mime en équipes : deux équipes, un mimeur à la fois ; son équipe a 60 s pour deviner un maximum de mots.
import { melanger, minuteur } from './outils.js';

export const infos = {
  id: 'mime',
  nom: 'Mime en équipes',
  emoji: '🎭',
  categorie: 'Ambiance',
  resume: 'Deux équipes, 60 secondes : mime un maximum de mots pour ton équipe.',
  regle: 'Deux équipes. Le mimeur voit un mot sur son téléphone et le mime, sans parler ! Son équipe crie ses réponses. « Trouvé » quand c’est bon, « Passer » si c’est trop dur. L’équipe adverse voit le mot pour surveiller.',
  min: 4,
  duree: '8 min',
};

export function creer(ctx) {
  const melange = melanger(ctx.participants);
  const equipes = [melange.filter((_, i) => i % 2 === 0), melange.filter((_, i) => i % 2 === 1)];
  const toursParEquipe = Number(ctx.options.tours) || 3;
  const mots = [];
  const e = { t: -1, phase: 'pret', fin: null, mimeur: null, equipe: 0, mot: null, trouves: [], passes: [], totaux: [0, 0], k: 0, minuterie: null };
  const phase = minuteur(ctx, e);

  function motSuivant() {
    if (e.k >= mots.length) mots.push(...ctx.tirer('mime', 5));
    e.mot = mots[e.k++];
  }

  function suivante() {
    e.t++;
    if (e.t >= toursParEquipe * 2) {
      const scores = new Map();
      equipes.forEach((eq, i) => eq.forEach((id) => scores.set(id, e.totaux[i] * 100)));
      return ctx.fin(scores, { equipes, totaux: e.totaux });
    }
    e.equipe = e.t % 2;
    const eq = equipes[e.equipe];
    const candidats = eq.filter((id) => ctx.connecte(id));
    const rang = Math.floor(e.t / 2);
    e.mimeur = (candidats.length ? candidats : eq)[rang % (candidats.length || eq.length)];
    e.trouves = [];
    e.passes = [];
    motSuivant();
    phase('pret', 20000, mimer);
  }

  function mimer() {
    phase('mime', 60000, bilan);
  }

  function bilan() {
    e.totaux[e.equipe] += e.trouves.length;
    phase('bilan', 7000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase !== 'bilan' && !ctx.connecte(e.mimeur)) {
        const remplacant = equipes[e.equipe].find((id) => ctx.connecte(id));
        if (remplacant) {
          e.mimeur = remplacant;
          ctx.maj();
        }
      }
    },
    action(id, m, hote) {
      if (id === e.mimeur) {
        if (m.a === 'go' && e.phase === 'pret') mimer();
        else if (m.a === 'trouve' && e.phase === 'mime') {
          e.trouves.push(e.mot);
          motSuivant();
          ctx.maj();
        } else if (m.a === 'passer' && e.phase === 'mime') {
          e.passes.push(e.mot);
          motSuivant();
          ctx.maj();
        }
      }
      if (m.a === 'suivant' && hote && e.phase === 'bilan') suivante();
    },
    vue(id) {
      const v = { phase: e.phase, fin: e.fin, num: e.t + 1, total: toursParEquipe * 2, equipes, equipe: e.equipe, mimeur: e.mimeur, trouves: e.trouves, passes: e.passes, totaux: e.totaux };
      const adversaire = id && !equipes[e.equipe].includes(id);
      if ((id === e.mimeur || adversaire) && e.phase === 'mime') v.mot = e.mot;
      return v;
    },
  };
}
