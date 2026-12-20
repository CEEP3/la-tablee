// Écran commun à La Phrase à trou, au Mot mystère et au Dessin express : écrire (ou dessiner), voter, résultats.
import { el, etape, attente, suivant, chrono } from '../outils/ui.js';
import { creerToile, vueDessin } from '../outils/dessin.js';
import { haut, scoresManche, badge, monGain } from './commun.js';

export function fabriquer(cfg) {
  return function creer(racine) {
    let toile = null;
    let brouillon = null;
    const fermerToile = () => {
      clearInterval(brouillon);
      toile?.detruire();
      toile = null;
    };
    return {
      detruire: fermerToile,
      maj(v, api) {
        const sujet = cfg.sujet(v);
        const reconstruit = etape(racine, `${v.phase}-${v.num}`, (r) => {
          fermerToile();
          r.append(haut(v, cfg.titre), sujet);
          if (v.phase === 'ecrire' && api.participant) {
            if (cfg.dessin) {
              toile = creerToile();
              const envoyerDessin = (a) => api.envoyer({ a, dessin: toile.dessin() });
              brouillon = setInterval(() => toile && !toile.vide() && envoyerDessin('brouillon'), 4000);
              r.append(
                el('div', { class: 'zone-ecrire' }, toile.element, el('button', { class: 'btn btn-principal btn-large', onclick: () => (toile.vide() ? null : (envoyerDessin('rep'), api.son('clic'))) }, 'J’ai fini ✅')),
              );
            } else {
              const champ = el('textarea', { class: 'champ', maxlength: cfg.max, rows: 3, placeholder: cfg.indice });
              r.append(
                el('div', { class: 'zone-ecrire' }, champ, el('button', { class: 'btn btn-principal btn-large', onclick: () => champ.value.trim() && (api.envoyer({ a: 'rep', texte: champ.value }), api.son('clic')) }, 'Envoyer ✅')),
              );
              setTimeout(() => champ.focus(), 50);
            }
            r.append(el('div', { class: 'mien' }));
          }
          if (v.phase === 'voter' || v.phase === 'resultat') r.append(el('p', { class: 'centre' }, v.phase === 'voter' ? cfg.consigneVote : ''), el('div', { class: cfg.dessin ? 'galerie' : 'liste-votes' }));
          if (v.phase === 'resultat') r.append(v.definition ? el('p', { class: 'carte' }, '📖 La vraie définition : ', el('b', {}, v.definition)) : null, monGain(v.gains, api), scoresManche(v, api), el('div', { class: 'centre' }, suivant(api)));
          r.append(el('div', { class: 'infos' }));
        });
        if (v.phase === 'ecrire') {
          const mien = racine.querySelector('.mien');
          const zone = racine.querySelector('.zone-ecrire');
          if (v.aRepondu) {
            if (zone) zone.hidden = true;
            mien?.replaceChildren(el('div', { class: 'fait' }, '✅ C’est envoyé ! ', v.maReponse ? el('i', {}, `« ${v.maReponse} »`) : '', el('br'), 'On attend les autres…'));
          }
          racine.querySelector('.infos').replaceChildren(attente(v.nbReponses, v.nbJoueurs, 'ont fini'));
        }
        if (v.phase === 'voter' || v.phase === 'resultat') {
          const liste = racine.querySelector('.galerie, .liste-votes');
          if (reconstruit || liste.dataset.vote !== String(v.monVote)) {
            liste.dataset.vote = String(v.monVote);
            liste.replaceChildren(
              ...v.options.map((o) => {
                const contenu = cfg.dessin ? dessinDe(o.k) : el('div', { class: 'texte-vote' }, o.texte);
                const pied = [];
                if (v.phase === 'resultat') {
                  pied.push(
                    el('div', { class: 'auteur' }, o.vrai ? '📖 La vraie définition' : ['par ', badge(api, o.auteur)]),
                    o.votants.length ? el('div', { class: 'petit' }, `${o.votants.length} vote${o.votants.length > 1 ? 's' : ''} : `, o.votants.map((id) => api.joueur(id)?.emoji).join(' ')) : null,
                  );
                } else if (o.mienne) pied.push(el('div', { class: 'auteur' }, '(la tienne)'));
                return el(
                  'button',
                  {
                    class: 'vote' + (v.monVote === o.k ? ' choisi' : '') + (o.vrai ? ' gagnant' : ''),
                    style: { flexDirection: 'column', alignItems: 'stretch' },
                    disabled: v.phase !== 'voter' || o.mienne || !api.participant,
                    onclick: () => (api.envoyer({ a: 'vote', k: o.k }), api.son('clic')),
                  },
                  contenu,
                  ...pied,
                );
              }),
            );
            if (cfg.dessin) api.dessins(v.options.map((o) => o.k));
          }
          if (v.phase === 'voter') racine.querySelector('.infos').replaceChildren(attente(v.nbVotes, v.nbJoueurs, 'ont voté'));
        }
        function dessinDe(k) {
          const c = vueDessin(api.dessinConnu(k), { petit: true });
          if (!api.dessinConnu(k)) api.dessins([k]).then(([d]) => c.peindre(d));
          return c;
        }
      },
    };
  };
}
