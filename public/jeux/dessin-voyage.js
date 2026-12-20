// Le Dessin qui voyage (écran)
import { el, etape, attente, chrono, vider } from '../outils/ui.js';
import { creerToile, vueDessin } from '../outils/dessin.js';
import { badge, monGain, scoresManche } from './commun.js';
import { titreManche } from '../outils/ui.js';

const TITRES = { ecrire: '✍️ Écris une phrase', dessiner: '🎨 Dessine', deviner: '🤔 Devine le dessin', album: '📖 L’album', vote: '🗳️ Vote', resultat: '🏆 Résultats' };

export function creer(racine) {
  let toile = null;
  let brouillon = null;
  const fermer = () => {
    clearInterval(brouillon);
    toile?.detruire();
    toile = null;
  };
  return {
    detruire: fermer,
    maj(v, api) {
      const cle = v.phase === 'album' ? `album-${v.album.c}` : `${v.phase}-${v.etape}`;
      const reconstruit = etape(racine, cle, (r) => {
        fermer();
        r.append(titreManche(TITRES[v.phase], ['ecrire', 'dessiner', 'deviner'].includes(v.phase) ? v.etape : null, v.etapes), el('div', { class: 'centre' }, chrono(v.fin)));
        const travail = el('div', { class: 'travail' });
        r.append(travail, el('div', { class: 'infos' }));
        if (!api.participant || !['ecrire', 'dessiner', 'deviner'].includes(v.phase)) return;
        if (v.phase === 'ecrire') {
          const champ = el('input', { class: 'champ', maxlength: 80, placeholder: v.idee ? `Ex. : ${v.idee}` : 'Une phrase drôle à dessiner', enterkeyhint: 'send' });
          const valider = () => api.envoyer({ a: 'rep', texte: champ.value.trim() || v.idee });
          champ.addEventListener('keydown', (e) => e.key === 'Enter' && valider());
          travail.append(el('p', { class: 'centre' }, 'Écris une phrase (drôle !) que le joueur suivant devra dessiner.'), el('div', { class: 'saisie' }, champ, el('button', { class: 'btn btn-principal', onclick: valider }, 'OK')), el('button', { class: 'btn btn-discret', onclick: () => (champ.value = v.idee) }, '💡 Une idée ?'));
          setTimeout(() => champ.focus(), 50);
        }
        if (v.phase === 'dessiner') {
          toile = creerToile();
          brouillon = setInterval(() => toile && !toile.vide() && api.envoyer({ a: 'brouillon', dessin: toile.dessin() }), 4000);
          travail.append(el('div', { class: 'question' }, v.aDessiner), toile.element, el('button', { class: 'btn btn-principal btn-large', onclick: () => !toile.vide() && api.envoyer({ a: 'rep', dessin: toile.dessin() }) }, 'J’ai fini ✅'));
        }
        if (v.phase === 'deviner') {
          const c = vueDessin(api.dessinConnu(v.aDeviner));
          api.dessins([v.aDeviner]).then(([d]) => c.peindre(d));
          const champ = el('input', { class: 'champ', maxlength: 80, placeholder: 'Qu’est-ce que c’est ?', enterkeyhint: 'send' });
          const valider = () => champ.value.trim() && api.envoyer({ a: 'rep', texte: champ.value });
          champ.addEventListener('keydown', (e) => e.key === 'Enter' && valider());
          travail.append(c, el('div', { class: 'saisie' }, champ, el('button', { class: 'btn btn-principal', onclick: valider }, 'OK')));
        }
      });
      const travail = racine.querySelector('.travail');
      const infos = racine.querySelector('.infos');
      if (['ecrire', 'dessiner', 'deviner'].includes(v.phase)) {
        if (v.fait && !travail.querySelector('.fait')) {
          fermer();
          vider(travail).append(el('div', { class: 'fait' }, '✅ Envoyé ! On attend les autres…'));
        }
        if (!api.participant && reconstruit) travail.append(el('p', { class: 'message' }, 'Les phrases et les dessins voyagent de téléphone en téléphone…'));
        infos.replaceChildren(attente(v.nbFaits, v.nbJoueurs, 'ont fini'));
      }
      if (v.phase === 'album') {
        const a = v.album;
        if (reconstruit) travail.append(el('p', { class: 'centre' }, ['La chaîne de ', badge(api, a.proprio)]), el('div', { class: 'album' }));
        const album = travail.querySelector('.album');
        while (album.children.length < a.etapes.length) {
          const e = a.etapes[album.children.length];
          const bloc = el('div', { class: 'etape' }, el('div', { class: 'auteur' }, badge(api, e.auteur)));
          if (e.type === 'texte') bloc.append(el('div', { class: 'texte-album' }, e.texte));
          else {
            const c = vueDessin(api.dessinConnu(e.k));
            api.dessins([e.k]).then(([d]) => c.peindre(d));
            bloc.append(c);
          }
          album.append(bloc);
          api.son('pop');
          setTimeout(() => bloc.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50);
        }
        infos.replaceChildren(
          api.hote
            ? el(
                'div',
                { class: 'ligne' },
                el('button', { class: 'btn', onclick: () => api.envoyer({ a: 'precedent' }) }, '⏮'),
                el('button', { class: 'btn btn-principal', onclick: () => api.envoyer({ a: 'suivant' }) }, 'Suivant ⏭'),
              )
            : '',
        );
      }
      if (v.phase === 'vote' || v.phase === 'resultat') {
        if (reconstruit || travail.dataset.vote !== String(v.monVote)) {
          travail.dataset.vote = String(v.monVote);
          const mien = v.joueurs.indexOf(api.moi);
          vider(travail).append(
            el('p', { class: 'centre' }, v.phase === 'vote' ? 'Quelle chaîne était la plus drôle ?' : ''),
            el(
              'div',
              { class: 'liste-votes' },
              v.chaines.map((ch) =>
                el(
                  'button',
                  { class: 'vote' + (v.monVote === ch.c ? ' choisi' : ''), style: { flexDirection: 'column', alignItems: 'stretch' }, disabled: v.phase !== 'vote' || ch.c === mien || !api.participant, onclick: () => api.envoyer({ a: 'vote', c: ch.c }) },
                  el('div', { class: 'auteur' }, badge(api, ch.proprio)),
                  el('div', {}, `« ${ch.debut} »`),
                  el('div', {}, '➜ ', el('b', {}, `« ${ch.finale} »`)),
                  v.compte ? el('div', { class: 'compte' }, `${v.compte[ch.c] || 0} vote(s)`) : null,
                ),
              ),
            ),
          );
          if (v.phase === 'resultat') travail.append(monGain(v.gains, api), scoresManche(v, api));
        }
        infos.replaceChildren(v.phase === 'vote' ? attente(v.nbVotes, v.nbJoueurs, 'ont voté') : '');
      }
    },
  };
}
