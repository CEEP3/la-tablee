// Le Curseur (écran)
import { el, etape, attente, suivant } from '../outils/ui.js';
import { haut, scoresManche, badge, monGain } from './commun.js';

export function creer(racine) {
  return {
    maj(v, api) {
      const devin = v.devin === api.moi;
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(haut(v, 'Le Curseur'), el('div', { class: 'echelle' }, el('span', {}, `⬅️ ${v.gauche}`), el('span', {}, `${v.droite} ➡️`)));
        const reglette = el('div', { class: 'reglette' });
        r.append(reglette);
        if (v.cible !== undefined) reglette.append(el('div', { class: 'repere cible', style: { left: v.cible + '%' } }));
        if (v.phase === 'indice') {
          if (devin) {
            const champ = el('input', { class: 'champ', maxlength: 50, placeholder: 'Un exemple qui tombe sur la cible', enterkeyhint: 'send' });
            const valider = () => champ.value.trim() && api.envoyer({ a: 'indice', texte: champ.value });
            champ.addEventListener('keydown', (e) => e.key === 'Enter' && valider());
            r.append(
              el('p', { class: 'centre' }, 'La cible jaune est secrète. Écris un exemple qui s’y place sur l’échelle (ex. : « une soupe tiède » pour Froid → Chaud).'),
              el('div', { class: 'saisie' }, champ, el('button', { class: 'btn btn-principal', onclick: valider }, 'Envoyer')),
            );
          } else r.append(el('p', { class: 'message' }, [badge(api, v.devin), ' cherche un exemple…']));
        }
        if (v.phase === 'placer') {
          r.append(el('div', { class: 'question' }, `« ${v.indice} »`), el('p', { class: 'centre petit' }, ['indice de ', badge(api, v.devin)]));
          if (!devin && api.participant) {
            let p = v.maPlace ?? 50;
            const mien = el('div', { class: 'repere mien', style: { left: p + '%' } });
            reglette.append(mien);
            const placer = (ev) => {
              const rect = reglette.getBoundingClientRect();
              p = Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100));
              mien.style.left = p + '%';
            };
            reglette.addEventListener('pointerdown', (ev) => {
              reglette.setPointerCapture(ev.pointerId);
              placer(ev);
            });
            reglette.addEventListener('pointermove', (ev) => ev.buttons && placer(ev));
            r.append(el('button', { class: 'btn btn-principal btn-large', onclick: () => (api.envoyer({ a: 'placer', p }), api.son('clic')) }, 'Valider ma position'), el('div', { class: 'mien' }));
          }
          r.append(el('div', { class: 'infos' }));
        }
        if (v.phase === 'resultat') {
          for (const [id, p] of Object.entries(v.places)) reglette.append(el('span', { class: 'pion', style: { left: p + '%' } }, api.joueur(id)?.emoji || '•'));
          r.append(el('div', { class: 'question' }, `« ${v.indice} »`), monGain(v.gains, api), scoresManche(v, api), el('div', { class: 'centre' }, suivant(api)));
        }
      });
      const mien = racine.querySelector('.mien');
      if (mien) mien.replaceChildren(v.maPlace !== null && v.maPlace !== undefined ? el('p', { class: 'centre petit' }, '✅ Position envoyée (tu peux la changer)') : '');
      const infos = racine.querySelector('.infos');
      if (infos) infos.replaceChildren(attente(v.nbPlaces, v.nbJoueurs, 'ont placé le curseur'));
    },
  };
}
