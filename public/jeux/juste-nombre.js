// Le Juste Nombre (écran)
import { el, etape, attente, suivant, formaterNombre } from '../outils/ui.js';
import { haut, scoresManche, badge } from './commun.js';

export function creer(racine) {
  return {
    maj(v, api) {
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(haut(v, v.phase === 'question' ? 'Estimation' : 'Réponse'), el('div', { class: 'question' }, v.q));
        if (v.phase === 'question' && api.participant) {
          const champ = el('input', { class: 'champ', inputmode: 'decimal', placeholder: v.unite ? `en ${v.unite}` : 'Ton nombre', enterkeyhint: 'send' });
          const valider = () => {
            if (!champ.value.trim()) return;
            api.envoyer({ a: 'rep', v: champ.value });
            api.son('clic');
            champ.blur();
          };
          champ.addEventListener('keydown', (e) => e.key === 'Enter' && valider());
          r.append(el('div', { class: 'saisie' }, champ, el('button', { class: 'btn btn-principal', onclick: valider }, 'Valider')), el('div', { class: 'mien' }));
          setTimeout(() => champ.focus(), 50);
        }
        if (v.phase === 'reponse') {
          r.append(
            el('div', { class: 'grande-reponse' }, `${formaterNombre(v.bonne)} ${v.unite}`),
            v.info ? el('p', { class: 'centre petit' }, v.info) : null,
            el(
              'section',
              { class: 'carte' },
              el(
                'ol',
                { class: 'scores' },
                v.classement.map((l) => el('li', { class: l.id === api.moi ? 'moi' : '' }, el('span', { class: 'rang' }, `${l.rang}`), badge(api, l.id), el('span', {}, formaterNombre(l.v)), el('span', { class: 'pts' }, `+${l.points}`))),
              ),
            ),
            scoresManche(v, api),
            el('div', { class: 'centre' }, suivant(api)),
          );
          if (api.moi && v.classement[0]?.id === api.moi) api.son('bon');
        }
        r.append(el('div', { class: 'infos' }));
      });
      const mien = racine.querySelector('.mien');
      if (mien) mien.replaceChildren(v.maReponse !== null ? el('p', { class: 'centre' }, `Ta réponse : `, el('b', {}, formaterNombre(v.maReponse)), ' (tu peux encore changer)') : '');
      const infos = racine.querySelector('.infos');
      if (v.phase === 'question') infos.replaceChildren(attente(v.nbReponses, v.nbJoueurs));
    },
  };
}
