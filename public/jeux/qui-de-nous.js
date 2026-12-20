// Qui de nous ? (écran)
import { el, etape, attente, suivant, avatar } from '../outils/ui.js';
import { haut, scoresManche, badge, uneFois } from './commun.js';

export function creer(racine) {
  const sons = new Set();
  return {
    maj(v, api) {
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(haut(v, 'Qui de nous ?'), el('div', { class: 'question' }, v.q));
        if (v.phase === 'vote') {
          r.append(
            el(
              'div',
              { class: 'cibles' },
              v.candidats.map((id) =>
                el('button', { class: 'cible', dataset: { id }, onclick: () => api.participant && (api.envoyer({ a: 'vote', cible: id }), api.son('clic'), api.vibrer(20)) }, avatar(api.joueur(id), 48), api.joueur(id)?.pseudo || '?'),
              ),
            ),
            el('div', { class: 'infos' }),
          );
        } else {
          const max = v.resultat.compte[0]?.n || 1;
          r.append(
            el(
              'div',
              { class: 'liste-votes' },
              v.resultat.compte.map((c) =>
                el(
                  'div',
                  { class: 'vote' + (v.resultat.elus.includes(c.id) ? ' gagnant' : '') },
                  badge(api, c.id),
                  el('div', { style: { flex: 1, height: '10px', background: '#e4dcff', borderRadius: '99px', overflow: 'hidden' } }, el('div', { style: { width: (100 * c.n) / max + '%', height: '100%', background: '#ff4f8b' } })),
                  el('span', { class: 'compte' }, c.n),
                ),
              ),
            ),
            api.participant ? el('p', { class: 'centre gros' }, v.resultat.elus.includes(v.monVote) ? '✅ Comme la majorité : +100' : '🙃 Pas comme la majorité') : null,
            scoresManche(v, api),
            el('div', { class: 'centre' }, suivant(api)),
          );
          uneFois(sons, v.num, () => api.son(v.resultat.elus.includes(v.monVote) ? 'bon' : 'pop'));
        }
      });
      racine.querySelectorAll('.cible').forEach((b) => b.classList.toggle('choisi', b.dataset.id === v.monVote));
      const infos = racine.querySelector('.infos');
      if (infos) infos.replaceChildren(attente(v.nbVotes, v.nbJoueurs, 'ont voté'));
    },
  };
}
