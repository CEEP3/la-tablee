// Mime en équipes (écran)
import { el, etape, chrono, suivant } from '../outils/ui.js';
import { badge } from './commun.js';
import { titreManche } from '../outils/ui.js';

const NOMS = ['🔵 Équipe bleue', '🟠 Équipe orange'];

export function creer(racine) {
  return {
    maj(v, api) {
      const mimeur = v.mimeur === api.moi;
      const monEquipe = v.equipes[0].includes(api.moi) ? 0 : v.equipes[1].includes(api.moi) ? 1 : -1;
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        r.append(
          titreManche(NOMS[v.equipe], v.num, v.total),
          el('div', { class: 'centre gros' }, `🔵 ${v.totaux[0]}  —  ${v.totaux[1]} 🟠`),
          el('div', { class: 'centre' }, chrono(v.fin, { grand: v.phase === 'mime' })),
        );
        if (v.phase === 'pret') {
          r.append(el('p', { class: 'message' }, ['Au tour de ', badge(api, v.mimeur), ` de mimer pour ${NOMS[v.equipe]} !`]));
          if (mimeur) r.append(el('button', { class: 'btn btn-principal btn-large', style: { height: '20vh', fontSize: '1.8rem' }, onclick: () => api.envoyer({ a: 'go' }) }, 'Je suis prêt ! ▶️'));
          if (monEquipe >= 0) r.append(el('p', { class: 'centre' }, `Tu es dans l’${NOMS[monEquipe].slice(3)}.`));
        }
        if (v.phase === 'mime') r.append(el('div', { class: 'zone-mime' }));
        if (v.phase === 'bilan') {
          r.append(
            el('p', { class: 'message' }, `${v.trouves.length} mot${v.trouves.length > 1 ? 's' : ''} trouvé${v.trouves.length > 1 ? 's' : ''} !`),
            el('section', { class: 'carte' }, el('p', {}, '✅ ', v.trouves.join(', ') || '—'), el('p', {}, '↷ ', v.passes.join(', ') || '—')),
            el('div', { class: 'centre' }, suivant(api)),
          );
          api.son('fin');
        }
        r.append(
          el(
            'section',
            { class: 'carte' },
            v.equipes.map((eq, i) => el('div', {}, el('b', {}, NOMS[i]), el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '4px 0 8px' } }, eq.map((id) => badge(api, id))))),
          ),
        );
      });
      const zone = racine.querySelector('.zone-mime');
      if (zone) {
        if (mimeur) {
          if (zone.dataset.mot !== v.mot) {
            zone.dataset.mot = v.mot;
            zone.replaceChildren(
              el('div', { class: 'epreuve neutre' }, el('p', {}, 'Mime sans parler :'), el('div', { class: 'enorme' }, v.mot), el('p', {}, `${v.trouves.length} trouvé${v.trouves.length > 1 ? 's' : ''}`)),
              el('div', { class: 'boutons-course' }, el('button', { style: { background: '#42d77d', height: '18vh', fontSize: '1.6rem' }, onclick: () => (api.envoyer({ a: 'trouve' }), api.son('bon'), api.vibrer(30)) }, 'Trouvé ✅'), el('button', { style: { background: '#8a84a3', height: '18vh', fontSize: '1.6rem' }, onclick: () => (api.envoyer({ a: 'passer' }), api.son('pop')) }, 'Passer ↷')),
            );
          }
        } else if (v.mot) {
          zone.replaceChildren(el('p', { class: 'message' }, '👀 Tu surveilles l’équipe adverse. Le mot : ', el('b', {}, v.mot)), el('p', { class: 'centre' }, `${v.trouves.length} trouvé${v.trouves.length > 1 ? 's' : ''}`));
        } else {
          zone.replaceChildren(el('p', { class: 'message' }, ['🗣️ Devinez ce que mime ', badge(api, v.mimeur), ' !']), el('p', { class: 'centre gros' }, `${v.trouves.length} trouvé${v.trouves.length > 1 ? 's' : ''}`));
        }
      }
    },
  };
}
