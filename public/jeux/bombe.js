// La Bombe (écran)
import { el, etape, suivant, avatar } from '../outils/ui.js';
import { badge, nomDe } from './commun.js';
import { titreManche } from '../outils/ui.js';

export function creer(racine) {
  let tic = null;
  const arreter = () => clearTimeout(tic);
  return {
    detruire: arreter,
    maj(v, api) {
      const cle = `${v.phase}-${v.num}-${v.porteur}-${v.passes}`;
      etape(racine, cle, (r) => {
        arreter();
        r.append(titreManche('La Bombe', v.num, v.total), el('div', { class: 'categorie' }, v.categorie));
        if (v.phase === 'jeu') {
          const moi = v.porteur === api.moi;
          r.append(
            el('div', { class: 'bombe tremble' }, '💣'),
            el('p', { class: 'centre gros' }, moi ? 'C’est toi ! Dis un mot, puis passe-la !' : ['La bombe est chez ', badge(api, v.porteur)]),
            moi ? el('button', { class: 'btn btn-principal btn-large', style: { height: '22vh', fontSize: '2rem' }, onclick: () => (api.envoyer({ a: 'passer' }), api.son('pop'), api.vibrer(30)) }, 'Passer ➡️') : null,
          );
          if (moi) api.vibrer([60, 40, 60]);
          // Tic-tac qui accélère (sans révéler quand elle explosera).
          let delai = 700;
          const tourner = () => {
            api.son('tic');
            delai = Math.max(140, delai * 0.96);
            tic = setTimeout(tourner, delai);
          };
          tourner();
        } else {
          r.append(el('div', { class: 'bombe' }, '💥'), el('p', { class: 'message' }, ['BOUM ! ', badge(api, v.porteur), ' a explosé !']));
          api.son('boum');
          api.vibrer(400);
        }
        const liste = Object.entries(v.explosions).sort((a, b) => b[1] - a[1]);
        if (liste.length) r.append(el('section', { class: 'carte' }, el('h2', {}, '💥 Explosions'), el('ol', { class: 'scores' }, liste.map(([id, n]) => el('li', {}, badge(api, id), el('span', { class: 'pts' }, '💥'.repeat(n)))))));
        if (v.phase === 'boum') r.append(el('div', { class: 'centre' }, suivant(api)));
      });
    },
  };
}
