// La toile de dessin (au doigt) et l'affichage des dessins.
// Coordonnées enregistrées de 0 à 1000 dans un carré, pour que le dessin s'affiche pareil sur tous les écrans.
import { el } from './ui.js';

export const COULEURS = ['#222222', '#ffffff', '#e63946', '#ff8c42', '#ffd23f', '#42d77d', '#3a86ff', '#a66cff', '#8d5524', '#ff8fab'];
const TAILLES = [6, 14, 30];

export function dessiner(ctx, d, taille) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, taille, taille);
  for (const t of d?.traits || []) trait(ctx, t, taille);
}

export function trait(ctx, t, taille, depuis = 0) {
  const k = taille / 1000;
  ctx.strokeStyle = t.c;
  ctx.fillStyle = t.c;
  ctx.lineWidth = Math.max(1, t.w * k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const p = t.p;
  if (p.length === 2 || (depuis === 0 && p.length <= 2)) {
    ctx.beginPath();
    ctx.arc(p[0] * k, p[1] * k, (t.w * k) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  const d = Math.max(0, depuis - 2);
  ctx.moveTo(p[d] * k, p[d + 1] * k);
  for (let i = d + 2; i < p.length; i += 2) ctx.lineTo(p[i] * k, p[i + 1] * k);
  ctx.stroke();
}

// Un dessin affiché (lecture seule).
export function vueDessin(d, options = {}) {
  const c = el('canvas', { class: 'toile lecture' + (options.petit ? ' petite' : '') });
  const peindre = () => {
    const taille = Math.round((c.clientWidth || 300) * (window.devicePixelRatio || 1));
    c.width = taille;
    c.height = taille;
    dessiner(c.getContext('2d'), d, taille);
  };
  requestAnimationFrame(peindre);
  c.peindre = (nouveau) => {
    if (nouveau !== undefined) d = nouveau;
    peindre();
  };
  return c;
}

// La toile où l'on dessine, avec sa barre d'outils.
// options.surSegment(n, trait, nouveauxPoints) : appelé pendant le tracé (pour le direct de « Devine mon dessin »).
export function creerToile(options = {}) {
  const traits = [];
  let couleur = COULEURS[0];
  let epaisseur = TAILLES[0];
  let enCours = null;
  let envoyes = 0;
  const c = el('canvas', { class: 'toile' });
  const ctx = c.getContext('2d');
  let taille = 300;

  function redessiner() {
    dessiner(ctx, { traits }, taille);
  }
  function dimensionner() {
    const t = Math.round((c.clientWidth || 300) * (window.devicePixelRatio || 1));
    if (t && t !== taille) {
      taille = t;
      c.width = taille;
      c.height = taille;
      redessiner();
    }
  }
  const obs = new ResizeObserver(dimensionner);
  obs.observe(c);
  requestAnimationFrame(() => {
    taille = 0;
    dimensionner();
  });

  function point(ev) {
    const r = c.getBoundingClientRect();
    return [Math.round(((ev.clientX - r.left) / r.width) * 1000), Math.round(((ev.clientY - r.top) / r.height) * 1000)].map((v) => Math.max(0, Math.min(1000, v)));
  }

  c.addEventListener('pointerdown', (ev) => {
    if (options.bloque?.()) return;
    ev.preventDefault();
    c.setPointerCapture(ev.pointerId);
    const [x, y] = point(ev);
    enCours = { c: couleur, w: epaisseur, p: [x, y] };
    envoyes = 0;
    traits.push(enCours);
    trait(ctx, enCours, taille);
    pousser();
  });
  c.addEventListener('pointermove', (ev) => {
    if (!enCours) return;
    ev.preventDefault();
    const evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev];
    for (const e of evs) {
      const [x, y] = point(e);
      const p = enCours.p;
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 4) continue;
      p.push(x, y);
      if (p.length > 2990) break;
    }
    trait(ctx, enCours, taille, Math.max(0, enCours.p.length - 6));
  });
  const finir = () => {
    if (!enCours) return;
    pousser(true);
    enCours = null;
    options.surChangement?.();
  };
  c.addEventListener('pointerup', finir);
  c.addEventListener('pointercancel', finir);

  // Envoi en direct des morceaux de trait, environ 8 fois par seconde.
  let minuterie = null;
  function pousser(force) {
    if (!options.surSegment || !enCours) return;
    const t = enCours;
    const n = traits.indexOf(t);
    const envoyer = () => {
      minuterie = null;
      if (t.p.length > envoyes) {
        options.surSegment(n, t, t.p.slice(envoyes));
        envoyes = t.p.length;
      }
    };
    if (force) {
      clearTimeout(minuterie);
      envoyer();
    } else if (!minuterie) minuterie = setTimeout(() => (enCours === t ? (envoyer(), pousser()) : null), 120);
  }

  const palette = el(
    'div',
    { class: 'palette' },
    COULEURS.map((col) =>
      el('button', {
        class: 'pastille' + (col === couleur ? ' choisie' : ''),
        style: { background: col },
        'aria-label': 'Couleur',
        onclick: (ev) => {
          couleur = col;
          palette.querySelectorAll('.pastille').forEach((b) => b.classList.remove('choisie'));
          ev.currentTarget.classList.add('choisie');
        },
      }),
    ),
  );
  const tailles = el(
    'div',
    { class: 'tailles' },
    TAILLES.map((t, i) =>
      el(
        'button',
        {
          class: 'taille' + (t === epaisseur ? ' choisie' : ''),
          'aria-label': 'Épaisseur',
          onclick: (ev) => {
            epaisseur = t;
            tailles.querySelectorAll('.taille').forEach((b) => b.classList.remove('choisie'));
            ev.currentTarget.classList.add('choisie');
          },
        },
        el('span', { style: { width: 6 + i * 7 + 'px', height: 6 + i * 7 + 'px' } }),
      ),
    ),
    el(
      'button',
      {
        class: 'outil',
        onclick: () => {
          traits.pop();
          redessiner();
          options.surAnnuler?.();
          options.surChangement?.();
        },
      },
      '↩️',
    ),
    el(
      'button',
      {
        class: 'outil',
        onclick: () => {
          if (!traits.length || !confirm('Tout effacer ?')) return;
          traits.length = 0;
          redessiner();
          options.surEffacer?.();
          options.surChangement?.();
        },
      },
      '🗑️',
    ),
  );

  return {
    element: el('div', { class: 'atelier' }, c, el('div', { class: 'outils' }, palette, tailles)),
    dessin: () => ({ traits: traits.map((t) => ({ c: t.c, w: t.w, p: t.p.slice() })) }),
    vide: () => traits.length === 0,
    detruire: () => obs.disconnect(),
  };
}
