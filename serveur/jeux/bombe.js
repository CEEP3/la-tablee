// La Bombe : la bombe passe de téléphone en téléphone ; pour la passer, il faut dire à voix haute un mot de la catégorie.
// Elle explose au hasard : celui qui la tient prend un point de pénalité.
import { hasard, minuteur } from './outils.js';

export const infos = {
  id: 'bombe',
  nom: 'La Bombe',
  emoji: '💣',
  categorie: 'Ambiance',
  resume: 'Dis un mot de la catégorie et passe la bombe avant qu’elle n’explose !',
  regle: 'Quand la bombe est sur ton téléphone, dis à voix haute un mot de la catégorie (sans répéter !), puis touche « Passer ». Elle explose au hasard : ne la garde pas ! Les autres peuvent crier si ton mot ne va pas.',
  min: 3,
  duree: '4 min',
};

export function creer(ctx) {
  const categories = ctx.tirer('bombe', 12);
  const manches = Number(ctx.options.manches) || 6;
  const e = { i: -1, phase: 'jeu', fin: null, porteur: null, depuis: 0, passes: 0, explosions: new Map(), dernier: null, minuterie: null, bombe: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= manches) {
      const scores = new Map(ctx.participants.map((id) => [id, -(e.explosions.get(id) || 0)]));
      return ctx.fin(scores, { explosions: Object.fromEntries(e.explosions) });
    }
    const actifs = ctx.actifs();
    e.porteur = e.dernier && actifs.includes(e.dernier) ? e.dernier : hasard(actifs.length ? actifs : ctx.participants);
    e.depuis = ctx.maintenant();
    e.passes = 0;
    e.categorie = categories[e.i % categories.length];
    phase('jeu', null, null);
    ctx.annuler(e.bombe);
    e.bombe = ctx.apres(18000 + Math.random() * 30000, boum);
  }

  function boum() {
    e.explosions.set(e.porteur, (e.explosions.get(e.porteur) || 0) + 1);
    e.dernier = e.porteur;
    phase('boum', 6000, suivante);
  }

  function passer() {
    const autres = ctx.actifs().filter((id) => id !== e.porteur);
    if (!autres.length) return;
    e.porteur = hasard(autres);
    e.depuis = ctx.maintenant();
    e.passes++;
    ctx.maj();
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'jeu' && !ctx.connecte(e.porteur)) passer();
    },
    action(id, m, hote) {
      if (m.a === 'passer' && e.phase === 'jeu' && id === e.porteur && ctx.maintenant() - e.depuis > ctx.echelle(800)) passer();
      else if (m.a === 'suivant' && hote && e.phase === 'boum') suivante();
    },
    vue() {
      return { phase: e.phase, fin: e.fin, num: e.i + 1, total: manches, categorie: e.categorie, porteur: e.porteur, depuis: e.depuis, passes: e.passes, explosions: Object.fromEntries(e.explosions) };
    },
  };
}
