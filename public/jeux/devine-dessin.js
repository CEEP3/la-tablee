// Devine mon dessin (écran) : dessin en direct, propositions des joueurs.
import { el, etape, chrono, suivant, toast } from '../outils/ui.js';
import { creerToile, dessiner, trait } from '../outils/dessin.js';
import { badge, monGain, scoresManche } from './commun.js';
import { titreManche } from '../outils/ui.js';

export function creer(racine, api0) {
  let api = api0;
  let toile = null;
  let vueLive = null; // { canvas, traits }
  const fermer = () => {
    toile?.detruire();
    toile = null;
    vueLive = null;
  };

  function peindreLive() {
    if (!vueLive) return;
    const c = vueLive.canvas;
    const taille = Math.round((c.clientWidth || 300) * (window.devicePixelRatio || 1));
    if (c.width !== taille) {
      c.width = taille;
      c.height = taille;
    }
    dessiner(c.getContext('2d'), { traits: vueLive.traits }, taille);
  }

  return {
    detruire: fermer,
    flux(m) {
      if (m.type === 'presque') toast(`« ${m.texte} » : presque !`);
      if (!vueLive) return;
      if (m.type === 'seg') {
        let t = vueLive.traits[m.n];
        if (!t) t = vueLive.traits[m.n] = { c: m.c, w: m.w, p: [] };
        const avant = t.p.length;
        t.p.push(...m.p);
        const c = vueLive.canvas;
        trait(c.getContext('2d'), t, c.width, avant);
      } else if (m.type === 'dessin') {
        vueLive.traits = m.d.traits;
        peindreLive();
      } else if (m.type === 'effacer') {
        vueLive.traits = [];
        peindreLive();
      }
    },
    maj(v, a) {
      api = a;
      const dessinateur = v.dessinateur === api.moi;
      etape(racine, `${v.phase}-${v.num}`, (r) => {
        fermer();
        r.append(titreManche('Devine mon dessin', v.num, v.total), el('div', { class: 'centre' }, chrono(v.fin)));
        if (v.phase === 'choix') {
          if (dessinateur) r.append(el('p', { class: 'message' }, 'Choisis le mot que tu vas dessiner :'), el('div', { class: 'actions' }, v.propositions.map((p, k) => el('button', { class: 'btn btn-large', onclick: () => api.envoyer({ a: 'choisir', k }) }, p))));
          else r.append(el('p', { class: 'message' }, [badge(api, v.dessinateur), ' choisit un mot…']));
        }
        if (v.phase === 'dessin') {
          r.append(el('div', { class: 'masque' }));
          if (dessinateur) {
            toile = creerToile({
              surSegment: (n, t, p) => api.flux({ a: 'seg', n, c: t.c, w: t.w, p }),
              surAnnuler: () => api.flux({ a: 'annuler' }),
              surEffacer: () => api.flux({ a: 'effacer' }),
            });
            r.append(el('p', { class: 'centre petit' }, 'Pas de lettres ni de chiffres !'), toile.element);
          } else {
            const c = el('canvas', { class: 'toile lecture' });
            vueLive = { canvas: c, traits: [] };
            r.append(c);
            requestAnimationFrame(peindreLive);
            api.envoyer({ a: 'dessins' });
            if (api.participant) {
              const champ = el('input', { class: 'champ', maxlength: 40, placeholder: 'Ta proposition…', enterkeyhint: 'send', autocomplete: 'off' });
              const valider = () => {
                if (!champ.value.trim()) return;
                api.envoyer({ a: 'devine', texte: champ.value });
                champ.value = '';
              };
              champ.addEventListener('keydown', (e) => e.key === 'Enter' && valider());
              r.append(el('div', { class: 'saisie zone-devine' }, champ, el('button', { class: 'btn btn-principal', onclick: valider }, '➤')));
            }
          }
          r.append(el('div', { class: 'fil' }));
        }
        if (v.phase === 'revele') {
          r.append(el('p', { class: 'centre' }, 'Le mot était'), el('div', { class: 'grande-reponse' }, v.mot), monGain(v.gains, api), scoresManche(v, api), el('div', { class: 'centre' }, suivant(api)));
          api.son('fin');
        }
      });
      if (v.phase === 'dessin') {
        const m = racine.querySelector('.masque');
        m.textContent = v.masque;
        const fil = racine.querySelector('.fil');
        const n = Number(fil.dataset.n || 0);
        const nouveaux = Math.min(v.fil.length, v.nbFil - n);
        for (const f of nouveaux > 0 ? v.fil.slice(-nouveaux) : []) {
          fil.prepend(el('div', { class: f.trouve ? 'trouve' : '' }, `${api.joueur(f.id)?.emoji || ''} ${api.joueur(f.id)?.pseudo || '?'} : `, f.trouve ? 'a trouvé ! 🎉' : f.texte));
          if (f.trouve) api.son(f.id === api.moi ? 'bon' : 'pop');
        }
        fil.dataset.n = String(v.nbFil);
        if (v.trouves.includes(api.moi)) racine.querySelector('.zone-devine')?.replaceWith(el('div', { class: 'fait' }, '🎉 Trouvé ! Regarde les autres chercher…'));
      }
    },
  };
}
