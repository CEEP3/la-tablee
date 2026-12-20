// Moteur commun de la salle d'arcade (téléphone et grand écran).
// Chaque jeu fournit partie(o) → { etape(dt), dessiner(g), bas(p), bouge(p), haut(p) } ; le moteur s'occupe
// de l'écran plein, du toucher, du compte à rebours, de l'envoi du score, du classement en direct et de la fin.
// Coordonnées du jeu : 1000 de large, o.H de haut (fixé au départ selon l'écran, entre hMin et hMax).
import { el, chrono, formaterNombre } from '../outils/ui.js';

// Hasard « à graine » : même suite de nombres pour tous les joueurs (mêmes parcours, mêmes cibles).
export function hasardGraine(graine) {
  let a = graine >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const borner = (v, a, b) => Math.max(a, Math.min(b, v));

export function arcade(def) {
  return function creer(racine, api0) {
    let api = api0;
    let v = null;
    let jeu = null;
    let o = null;
    let canvas;
    let g;
    let raf = null;
    let tPrec = 0;
    let echelle = 1;
    let decX = 0;
    let decY = 0;
    let dpr = 1;
    let score = 0;
    let dernierEnvoi = 0;
    let envoye = -1;
    let fini = false;
    let lance = false;
    let finLocale = 0; // jeux en temps limité (def.temps, en secondes)
    const dom = {};
    const textes = [];
    const pointeurs = new Map();

    const joue = () => api.participant && !api.ecran;

    function construire() {
      racine.replaceChildren();
      if (!joue()) {
        // Grand écran ou spectateur : le classement en direct.
        dom.liste = el('ol', { class: 'scores arcade-direct' });
        racine.append(
          el(
            'div',
            { class: 'arcade-spectateur' },
            el('div', { class: 'tres-gros' }, def.emoji || '🕹️'),
            el('div', { class: 'centre' }, (dom.chronoSpect = chrono(v.fin, { grand: true }))),
            el('p', { class: 'centre petit' }, 'Chacun joue sur son téléphone : classement en direct'),
            dom.liste,
          ),
        );
        return;
      }
      canvas = el('canvas');
      g = canvas.getContext('2d');
      dom.score = el('div', { class: 'a-score' }, '0');
      dom.info = el('div', { class: 'a-info' });
      dom.chrono = chrono(v.fin);
      dom.annonce = el('div', { class: 'a-annonce' });
      dom.classement = el('div', { class: 'a-classement' });
      dom.fin = el('div', { class: 'a-fin', hidden: true });
      dom.boutons = el('div', { class: 'a-boutons' });
      const zone = el('div', { class: 'arcade', style: { background: def.fond || '#111' } }, canvas, el('div', { class: 'a-hud' }, el('div', {}, dom.score, dom.info), el('div', { class: 'a-droite' }, dom.chrono, dom.classement)), dom.annonce, dom.boutons, dom.fin);
      racine.append(zone);
      const W = window.innerWidth;
      const H = window.innerHeight;
      const hMin = def.hMin || 1800;
      const hMax = def.hMax || 1800;
      o = {
        W: 1000,
        H: borner(Math.round((1000 * H) / W), hMin, hMax),
        facteur: v.facteur,
        hasard: hasardGraine(v.graine),
        couleur: api.joueur(api.moi)?.couleur || '#ffd23f',
        emoji: api.joueur(api.moi)?.emoji || '🙂',
        t: 0,
        get score() {
          return score;
        },
        fixer: (s) => (score = Math.max(0, Math.round(s))),
        ajouter(n, x, y, texte) {
          score = Math.max(0, score + n);
          if (x !== undefined) textes.push({ x, y, t: 0, texte: texte || (n > 0 ? `+${n}` : `${n}`), couleur: n >= 0 ? '#ffd23f' : '#ff5a5f' });
        },
        flotter(texte, x, y, couleur = '#fff') {
          textes.push({ x, y, t: 0, texte, couleur });
        },
        annonce(texte, ms = 1400) {
          dom.annonce.textContent = texte;
          dom.annonce.classList.remove('pop');
          void dom.annonce.offsetWidth;
          dom.annonce.classList.add('pop');
          clearTimeout(dom.minAnnonce);
          dom.minAnnonce = setTimeout(() => (dom.annonce.textContent = ''), ms);
        },
        info(texte) {
          dom.info.textContent = texte;
        },
        bouton(texte, action, classe = '') {
          const b = el('button', { class: 'btn ' + classe }, texte);
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            action();
          });
          dom.boutons.append(b);
          return b;
        },
        son: (n) => api.son(n),
        vibrer: (ms) => api.vibrer(ms),
        fini() {
          if (fini) return;
          fini = true;
          envoyer(true);
          api.son('fin');
          montrerFin();
        },
        get enJeu() {
          return lance && !fini;
        },
      };
      jeu = def.partie(o);
      redimensionner();
      window.addEventListener('resize', redimensionner);
      for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) canvas.addEventListener(t, pointeur);
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      tPrec = performance.now();
      raf = requestAnimationFrame(boucle);
    }

    function redimensionner() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = window.innerWidth;
      const H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      echelle = Math.min(W / o.W, H / o.H);
      decX = (W - o.W * echelle) / 2;
      decY = (H - o.H * echelle) / 2;
    }

    // Toucher → coordonnées du jeu, avec la vitesse et le chemin du doigt (pour les lancers).
    function pointeur(e) {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - decX) / echelle;
      const y = (e.clientY - r.top - decY) / echelle;
      const t = performance.now();
      if (e.type === 'pointerdown') {
        canvas.setPointerCapture?.(e.pointerId);
        const p = { id: e.pointerId, x, y, x0: x, y0: y, t0: t, t, vx: 0, vy: 0, chemin: [{ x, y, t }] };
        pointeurs.set(e.pointerId, p);
        if (lance && !fini) jeu.bas?.(p);
        return;
      }
      const p = pointeurs.get(e.pointerId);
      if (!p) return;
      p.x = x;
      p.y = y;
      p.t = t;
      p.chemin.push({ x, y, t });
      if (p.chemin.length > 60) p.chemin.shift();
      // vitesse sur les 90 dernières millisecondes
      let k = p.chemin.length - 1;
      while (k > 0 && t - p.chemin[k - 1].t < 90) k--;
      const a = p.chemin[Math.max(0, k - 1)];
      const dt = Math.max(16, t - a.t) / 1000;
      p.vx = (x - a.x) / dt;
      p.vy = (y - a.y) / dt;
      if (e.type === 'pointermove') {
        if (lance && !fini) jeu.bouge?.(p);
      } else {
        pointeurs.delete(e.pointerId);
        if (lance && !fini) jeu.haut?.(p);
      }
    }

    function envoyer(estFini = false) {
      if (!estFini && score === envoye) return;
      envoye = score;
      dernierEnvoi = performance.now();
      api.envoyer({ a: 'score', s: score, fini: estFini || undefined });
    }

    function montrerFin() {
      dom.fin.hidden = false;
      dom.fin.replaceChildren(el('div', { class: 'tres-gros' }, '🏁'), el('h2', {}, 'Terminé !'), el('p', { class: 'gros' }, `${formaterNombre(score)} ${def.unite || 'points'}`), el('p', { class: 'petit' }, 'En attente des autres joueurs…'));
    }

    function boucle(t) {
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(1 / 30, (t - tPrec) / 1000);
      tPrec = t;
      const maintenant = api.maintenant();
      if (!lance && v.phase === 'jeu') {
        lance = true;
        if (def.temps) {
          finLocale = maintenant + def.temps * v.facteur * 1000;
          dom.chrono.dataset.fin = finLocale;
        }
        api.son('go');
        o.annonce('GO !', 900);
        jeu.depart?.();
      }
      if (!lance && v.depart) {
        const n = Math.ceil((v.depart - maintenant) / 1000);
        const texte = n > 0 && n <= 3 ? String(n) : '';
        if (texte && dom.annonce.dataset.n !== texte) {
          dom.annonce.dataset.n = texte;
          o.annonce(texte, 900);
          api.son('tic');
        }
      }
      if (lance && !fini && finLocale && maintenant >= finLocale) {
        o.annonce('Temps écoulé !', 1500);
        o.fini();
      }
      if (lance && !fini) {
        o.t += dt;
        jeu.etape(dt);
        if (performance.now() - dernierEnvoi > 400) envoyer();
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr * echelle, 0, 0, dpr * echelle, dpr * decX, dpr * decY);
      g.save();
      jeu.dessiner(g, dt);
      g.restore();
      // Textes qui s'envolent (+10, STRIKE…)
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = textes.length - 1; i >= 0; i--) {
        const x = textes[i];
        x.t += dt;
        if (x.t > 1.1) {
          textes.splice(i, 1);
          continue;
        }
        g.globalAlpha = Math.min(1, 2.2 - x.t * 2);
        g.font = '900 54px system-ui, sans-serif';
        g.lineWidth = 8;
        g.strokeStyle = 'rgba(0,0,0,0.7)';
        g.strokeText(x.texte, x.x, x.y - x.t * 90);
        g.fillStyle = x.couleur;
        g.fillText(x.texte, x.x, x.y - x.t * 90);
      }
      g.globalAlpha = 1;
      dom.score.textContent = formaterNombre(score);
    }

    function majClassement() {
      const lignes = v.joueurs
        .map((id) => ({ id, s: id === api.moi && joue() ? Math.max(score, v.scores[id] || 0) : v.scores[id] || 0, fini: v.finis.includes(id) }))
        .sort((a, b) => b.s - a.s);
      if (!joue()) {
        dom.liste.replaceChildren(
          ...lignes.map((l, i) => {
            const j = api.joueur(l.id);
            return el('li', {}, el('span', { class: 'rang' }, `${i + 1}`), el('span', {}, `${j?.emoji || '🙂'} ${j?.pseudo || '?'}`), el('span', { class: 'pts' }, `${formaterNombre(l.s)}${l.fini ? ' ✅' : ''}`));
          }),
        );
        return;
      }
      if (lignes.length < 2) return dom.classement.replaceChildren();
      const moi = lignes.findIndex((l) => l.id === api.moi);
      const montres = lignes.map((l, i) => [l, i]).filter(([, i]) => i < 3 || i === moi);
      dom.classement.replaceChildren(
        ...montres.map(([l, i]) => el('div', { class: l.id === api.moi ? 'moi' : '' }, `${i + 1}. ${api.joueur(l.id)?.emoji || '🙂'} ${formaterNombre(l.s)}${l.fini ? ' ✅' : ''}`)),
      );
    }

    return {
      maj(nouvelle, a) {
        api = a;
        const premiere = !v;
        v = nouvelle;
        if (premiere) construire();
        if (dom.chronoSpect) dom.chronoSpect.dataset.fin = v.phase === 'jeu' ? v.fin || '' : '';
        if (dom.chrono && !finLocale) dom.chrono.dataset.fin = def.temps ? '' : v.fin || '';
        majClassement();
      },
      detruire() {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', redimensionner);
        jeu?.detruire?.();
      },
    };
  };
}

// ——— Petite physique partagée ———

// Choc entre deux disques (masses m, coefficient de rebond e). Renvoie true s'ils se touchaient.
export function chocDisques(a, b, e = 0.92) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const r = a.r + b.r;
  if (d >= r || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const ia = a.fixe ? 0 : 1 / (a.m || 1);
  const ib = b.fixe ? 0 : 1 / (b.m || 1);
  if (ia + ib === 0) return true;
  const recouvre = r - d;
  a.x -= nx * recouvre * (ia / (ia + ib));
  a.y -= ny * recouvre * (ia / (ia + ib));
  b.x += nx * recouvre * (ib / (ia + ib));
  b.y += ny * recouvre * (ib / (ia + ib));
  const rel = ((b.vx || 0) - (a.vx || 0)) * nx + ((b.vy || 0) - (a.vy || 0)) * ny;
  if (rel > 0) return true;
  const j = (-(1 + e) * rel) / (ia + ib);
  if (!a.fixe) {
    a.vx -= j * nx * ia;
    a.vy -= j * ny * ia;
  }
  if (!b.fixe) {
    b.vx += j * nx * ib;
    b.vy += j * ny * ib;
  }
  return true;
}

// Choc d'un disque contre un segment (mur). sv = vitesse du mur au point de contact (batteur de flipper).
// Renvoie la normale (nx, ny) et la vitesse d'impact si choc, sinon null.
export function chocSegment(b, x1, y1, x2, y2, e = 0.7, epaisseur = 0, svx = 0, svy = 0) {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const l2 = sx * sx + sy * sy || 1;
  const t = borner(((b.x - x1) * sx + (b.y - y1) * sy) / l2, 0, 1);
  const px = x1 + sx * t;
  const py = y1 + sy * t;
  let dx = b.x - px;
  let dy = b.y - py;
  let d = Math.hypot(dx, dy);
  const r = b.r + epaisseur;
  if (d >= r) return null;
  if (d === 0) {
    dx = -sy;
    dy = sx;
    d = Math.hypot(dx, dy);
  }
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * r;
  b.y = py + ny * r;
  const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx;
    b.vy -= (1 + e) * vn * ny;
  }
  return { nx, ny, vn: -vn, t };
}

// Frottement : ralentit un disque (décélération constante + amortissement), l'arrête sous un seuil.
export function freiner(b, dt, decel, amorti = 0) {
  const v = Math.hypot(b.vx, b.vy);
  if (v < 1) {
    b.vx = 0;
    b.vy = 0;
    return 0;
  }
  const nv = Math.max(0, (v - decel * dt) * (1 - amorti * dt));
  b.vx *= nv / v;
  b.vy *= nv / v;
  return nv;
}

// Lance-pierre : tirer en arrière depuis le point d'appui ; renvoie la direction et la force (0 à 1).
export function lancePierre(p, max = 380) {
  const dx = p.x0 - p.x;
  const dy = p.y0 - p.y;
  const d = Math.hypot(dx, dy);
  return { nx: d ? dx / d : 0, ny: d ? dy / d : -1, force: Math.min(1, d / max), d };
}

// Dessine la flèche de visée d'un lance-pierre.
export function dessinerVisee(g, x, y, nx, ny, force, couleur = '#fff') {
  const l = 60 + force * 340;
  g.save();
  g.strokeStyle = couleur;
  g.globalAlpha = 0.85;
  g.lineWidth = 8;
  g.setLineDash([18, 14]);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + nx * l, y + ny * l);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = `hsl(${120 - force * 120}, 90%, 55%)`;
  g.beginPath();
  g.arc(x + nx * l, y + ny * l, 16, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function rondRect(g, x, y, l, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + l, y, x + l, y + h, r);
  g.arcTo(x + l, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + l, y, r);
  g.closePath();
}

export function emoji(g, e, x, y, taille) {
  g.font = `${taille}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(e, x, y);
}
