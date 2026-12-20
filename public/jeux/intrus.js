// L'Intrus (écran)
import { el, etape, attente, suivant, avatar } from '../outils/ui.js';
import { haut, scoresManche, badge, nomDe } from './commun.js';

export function creer(racine) {
  return {
    maj(v, api) {
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(haut(v, 'L’Intrus'));
        if (v.phase === 'mot') {
          if (api.participant) {
            const carte = el('button', { class: 'epreuve neutre', style: { width: '100%' } }, el('p', { class: 'gros' }, '🤫 Touche pour voir ton mot secret'), el('p', { class: 'petit' }, 'Cache ton écran aux autres !'));
            carte.addEventListener('click', () => {
              carte.replaceChildren(el('p', {}, 'Ton mot :'), el('div', { class: 'enorme' }, v.monMot), el('p', { class: 'petit' }, v.nbIntrus > 1 ? `${v.nbIntrus} intrus parmi vous… peut-être toi ?` : 'Un intrus parmi vous… peut-être toi ?'));
              api.envoyer({ a: 'vu' });
            });
            r.append(carte);
          } else r.append(el('p', { class: 'message' }, '🤫 Chacun regarde son mot secret…'));
          r.append(el('div', { class: 'infos' }));
        } else if (v.phase === 'indices') {
          r.append(
            el('p', { class: 'message' }, 'Chacun son tour, dites UN mot à voix haute pour prouver que vous connaissez le mot secret (sans être trop clair !).'),
            api.participant ? el('p', { class: 'centre' }, 'Ton mot : ', el('b', {}, v.monMot)) : null,
            el('section', { class: 'carte' }, el('h2', {}, 'Ordre de parole'), el('ol', { class: 'scores' }, v.ordre.map((id, i) => el('li', {}, el('span', { class: 'rang' }, i + 1), badge(api, id))))),
            el('div', { class: 'centre' }, api.hote ? el('button', { class: 'btn btn-principal btn-large', onclick: () => api.envoyer({ a: 'au-vote' }) }, 'Passer au vote 🗳️') : null),
          );
        } else if (v.phase === 'vote') {
          r.append(
            el('p', { class: 'message' }, `Qui est l’intrus ? ${api.participant ? '(Ton mot : ' + v.monMot + ')' : ''}`),
            el(
              'div',
              { class: 'cibles' },
              v.candidats
                .filter((id) => id !== api.moi)
                .map((id) => el('button', { class: 'cible', dataset: { id }, onclick: () => api.participant && (api.envoyer({ a: 'vote', cible: id }), api.son('clic')) }, avatar(api.joueur(id), 48), nomDe(api, id))),
            ),
            el('div', { class: 'infos' }),
          );
        } else {
          const res = v.resultat;
          const gagne = res.attrapes.length === res.intrus.length;
          r.append(
            el('div', { class: 'centre tres-gros' }, gagne ? '🎯' : '🕵️'),
            el('p', { class: 'message' }, gagne ? 'L’intrus est démasqué !' : 'L’intrus s’en sort !'),
            el('section', { class: 'carte centre' }, el('p', {}, `Mot des civils : `, el('b', {}, res.civil)), el('p', {}, `Mot de l’intrus : `, el('b', {}, res.autre)), el('div', {}, res.intrus.map((id) => badge(api, id)))),
            el('section', { class: 'carte' }, el('h2', {}, 'Votes'), el('ol', { class: 'scores' }, res.compte.map((c) => el('li', {}, badge(api, c.id), el('span', { class: 'pts' }, `${c.n} vote${c.n > 1 ? 's' : ''}`))))),
            scoresManche(v, api),
            el('div', { class: 'centre' }, suivant(api)),
          );
          api.son(gagne ? 'bon' : 'boum');
        }
      });
      racine.querySelectorAll('.cible').forEach((b) => b.classList.toggle('choisi', b.dataset.id === v.monVote));
      const infos = racine.querySelector('.infos');
      if (infos && v.phase === 'mot') infos.replaceChildren(attente(v.nbVus, v.nbJoueurs, 'ont vu leur mot'));
      if (infos && v.phase === 'vote') infos.replaceChildren(attente(v.nbVotes, v.nbJoueurs, 'ont voté'));
    },
  };
}
