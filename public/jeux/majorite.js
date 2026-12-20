// La Majorité (écran)
import { el, etape, attente, suivant } from '../outils/ui.js';
import { haut, scoresManche, badge } from './commun.js';

export function creer(racine) {
  return {
    maj(v, api) {
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(haut(v, 'La Majorité'), el('div', { class: 'question' }, v.q));
        if (v.phase === 'ecrire' && api.participant) {
          const champ = el('input', { class: 'champ', maxlength: 30, placeholder: 'Ta réponse', enterkeyhint: 'send', autocomplete: 'off' });
          const valider = () => {
            if (!champ.value.trim()) return;
            api.envoyer({ a: 'rep', texte: champ.value });
            api.son('clic');
          };
          champ.addEventListener('keydown', (e) => e.key === 'Enter' && valider());
          r.append(el('div', { class: 'saisie' }, champ, el('button', { class: 'btn btn-principal', onclick: valider }, 'Valider')), el('div', { class: 'mien' }));
          setTimeout(() => champ.focus(), 50);
        }
        if (v.phase === 'resultat') {
          r.append(
            el(
              'div',
              { class: 'liste-votes' },
              v.groupes.map((g) =>
                el(
                  'div',
                  { class: 'vote' + (g.ids.includes(api.moi) ? ' choisi' : '') + (g.points ? '' : ' seul') },
                  el('div', {}, el('div', { class: 'texte-vote' }, el('b', {}, g.texte)), el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' } }, g.ids.map((id) => badge(api, id)))),
                  el('span', { class: 'compte' }, g.points ? `+${g.points}` : '0'),
                ),
              ),
            ),
            scoresManche(v, api),
            el('div', { class: 'centre' }, suivant(api)),
          );
        }
        r.append(el('div', { class: 'infos' }));
      });
      const mien = racine.querySelector('.mien');
      if (mien) mien.replaceChildren(v.maReponse ? el('p', { class: 'centre' }, 'Ta réponse : ', el('b', {}, v.maReponse), ' (modifiable)') : '');
      if (v.phase === 'ecrire') racine.querySelector('.infos').replaceChildren(attente(v.nbReponses, v.nbJoueurs));
    },
  };
}
