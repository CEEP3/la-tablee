// Le réseau d'un duel (air hockey, ping-pong) : l'arbitre fait la physique et envoie l'état ~20 fois par seconde,
// l'autre téléphone envoie sa raquette ~30 fois par seconde. Chacun se voit en bas de l'écran : pour celui
// qui n'est pas l'arbitre, on retourne la table (x → 1000 − x, y → symetrie − y).
export function reseauDuel(o, symetrie) {
  let envoiEtat = 0;
  let envoiRaquette = 0;
  const r = {
    recu: null, // dernier état de l'arbitre : { e, t }
    raquette: null, // dernière raquette adverse : { x, y, t }
    surEvenement: null,
    get chef() {
      return o.duel?.chef ?? true;
    },
    // Pas d'adversaire (nombre impair) ou adversaire parti : un robot joue à sa place.
    get robot() {
      const d = o.duel;
      return !d || !d.adversaire || !d.present || (r.chef && r.raquette && performance.now() - r.raquette.t > 4000);
    },
    get nom() {
      const d = o.duel;
      return r.robot ? '🤖 Robot' : `${d.joueur?.emoji || '🙂'} ${d.joueur?.pseudo || '?'}`;
    },
    // Monde (vu par l'arbitre) ↔ ma vue : la même opération dans les deux sens.
    vue(x, y) {
      return r.chef ? { x, y } : { x: 1000 - x, y: symetrie - y };
    },
    etat(dt, e, ev) {
      envoiEtat += dt;
      if (!ev && envoiEtat < 0.05) return;
      envoiEtat = 0;
      if (o.duel?.adversaire) o.versAdversaire({ e, ev });
    },
    maRaquette(dt, x, y) {
      envoiRaquette += dt;
      if (envoiRaquette < 0.033) return;
      envoiRaquette = 0;
      o.versAdversaire({ m: [x, y] });
    },
    evenement(ev, e) {
      envoiEtat = 1;
      r.etat(0, e, ev);
    },
    recevoir(m) {
      if (m.type !== 'duel') return;
      const t = performance.now();
      if (m.e) r.recu = { e: m.e, t };
      if (m.m) r.raquette = { x: m.m[0], y: m.m[1], t };
      if (m.ev) r.surEvenement?.(m.ev);
    },
    // Âge de l'état reçu (pour prolonger la trajectoire de la balle), en secondes, borné.
    age() {
      return r.recu ? Math.min(0.15, (performance.now() - r.recu.t) / 1000) : 0;
    },
  };
  return r;
}
