// Le Quiz éclair (écran)
import { el, etape, attente, suivant } from '../outils/ui.js';
import { haut, scoresManche, uneFois } from './commun.js';

export function creer(racine, api0) {
  const sons = new Set();
  return {
    maj(v, api) {
      const peutJouer = api.participant && v.maReponse === null && v.phase === 'question';
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(
          haut(v, v.phase === 'question' ? 'Question' : 'Réponse'),
          el('div', { class: 'theme' }, v.theme),
          el('div', { class: 'question' }, v.q),
          el(
            'div',
            { class: 'choix' },
            v.choix.map((c, i) => el('button', { class: 'btn', dataset: { i }, onclick: () => peutJouerMaintenant() && (api.envoyer({ a: 'rep', c: i }), api.son('clic'), api.vibrer(20)) }, c)),
          ),
          el('div', { class: 'infos' }),
        );
        if (v.phase === 'reponse') uneFois(sons, v.num, () => api.son(v.maReponse === v.bonne ? 'bon' : 'faux'));
      });
      function peutJouerMaintenant() {
        return api.participant && racine.dataset.repondu !== String(v.num) && v.phase === 'question';
      }
      if (v.maReponse !== null && v.maReponse !== undefined) racine.dataset.repondu = String(v.num);
      const boutons = racine.querySelectorAll('.choix .btn');
      boutons.forEach((b, i) => {
        b.classList.toggle('choisie', v.maReponse === i);
        if (v.phase === 'reponse') {
          b.classList.toggle('bonne', i === v.bonne);
          b.classList.toggle('fausse', i !== v.bonne);
          b.textContent = `${v.choix[i]} · ${v.repartition[i]}`;
        }
        b.disabled = !peutJouer && v.phase === 'question' && !api.ecran && v.maReponse !== null && v.maReponse !== i;
      });
      const infos = racine.querySelector('.infos');
      infos.replaceChildren();
      if (v.phase === 'question') infos.append(attente(v.nbReponses, v.nbJoueurs));
      else {
        const g = api.moi ? v.gains[api.moi] : null;
        if (api.participant) infos.append(el('p', { class: 'centre gros' }, g ? `✅ +${g}` : v.maReponse === null ? '⏰ Trop tard !' : '❌ Raté !'));
        infos.append(scoresManche(v, api), el('div', { class: 'centre' }, suivant(api)));
      }
    },
  };
}
