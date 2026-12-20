// Écran des épreuves éclair (Le Plus Rapide, Le Chrono aveugle, La Tour infernale).
// Le téléphone fait l'épreuve et envoie un score (plus grand = meilleur ; un temps est envoyé en négatif).
import { el, etape, attente, suivant, chrono, vider } from '../outils/ui.js';
import { haut, scoresManche, badge } from './commun.js';

const RATE = -1e9;
const CONSIGNES = {
  vert: 'Touche l’écran dès qu’il devient VERT. Pas avant !',
  compte: 'Compte vite les objets demandés.',
  cibles: 'Touche les 8 cibles le plus vite possible.',
  memoire: 'Retiens l’ordre des couleurs, puis refais-le.',
  calcul: 'Trouve le bon résultat, vite !',
  clic: 'Tapote le gros bouton le plus de fois possible en 5 secondes !',
  chrono: 'Touche « Go », puis « Stop » pile au bon moment. Le chrono disparaît après 3 secondes !',
  tour: 'Touche l’écran pour lâcher le bloc. Empile le plus haut possible !',
};

function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function creer(racine) {
  let nettoyage = [];
  const nettoyer = () => {
    nettoyage.forEach((f) => f());
    nettoyage = [];
  };
  return {
    detruire: nettoyer,
    maj(v, api) {
      const cle = `${v.phase}-${v.num}`;
      etape(racine, cle, (r) => {
        nettoyer();
        r.append(haut(v, v.nom));
        if (v.phase === 'pret') {
          r.append(el('div', { class: 'epreuve neutre' }, el('div', { class: 'enorme' }, v.nom), el('p', { class: 'gros' }, CONSIGNES[v.type]), el('div', {}, 'Prêt ? ', chrono(v.fin, { grand: true }))));
          api.son('pret');
        } else if (v.phase === 'jouer') {
          const zone = el('div', { class: 'zone-epreuve' });
          r.append(zone, el('div', { class: 'infos' }));
          if (api.participant && !v.monResultat) lancer(zone, v, api, (score, label) => api.envoyer({ a: 'score', score, label }), (f) => nettoyage.push(f));
          else zone.append(el('div', { class: 'epreuve neutre' }, el('p', { class: 'gros' }, CONSIGNES[v.type])));
        } else {
          r.append(
            el(
              'section',
              { class: 'carte' },
              el(
                'ol',
                { class: 'scores' },
                v.classement.map((l) => el('li', { class: l.id === api.moi ? 'moi' : '' }, el('span', { class: 'rang' }, `${l.rang}`), badge(api, l.id), el('span', { class: 'petit' }, l.label), el('span', { class: 'pts' }, `+${l.points}`))),
              ),
            ),
            scoresManche(v, api),
            el('div', { class: 'centre' }, suivant(api)),
          );
          if (api.moi && v.classement[0]?.id === api.moi) api.son('fin');
        }
      });
      if (v.phase === 'jouer') {
        if (v.monResultat && !racine.querySelector('.fait')) {
          nettoyer();
          const zone = racine.querySelector('.zone-epreuve');
          vider(zone).append(el('div', { class: 'fait' }, '✅ ', v.monResultat.label || 'Fini !', el('br'), 'On attend les autres…'));
        }
        racine.querySelector('.infos')?.replaceChildren(attente(v.nbFinis, v.nbJoueurs, 'ont fini'));
      }
    },
  };
}

function lancer(zone, v, api, fini, surNettoyage) {
  const alea = hasard(v.params.graine);
  let termine = false;
  const finir = (score, label) => {
    if (termine) return;
    termine = true;
    fini(score, label);
  };
  const t0 = performance.now();
  const ms = () => Math.round(performance.now() - t0);
  const timers = [];
  const plus = (f, d) => timers.push(setTimeout(f, d));
  surNettoyage(() => timers.forEach(clearTimeout));

  switch (v.type) {
    case 'vert': {
      const b = el('div', { class: 'epreuve rouge' }, el('div', { class: 'enorme' }, '✋'), el('p', { class: 'gros' }, 'Attends le vert…'));
      zone.append(b);
      let vertA = null;
      const delai = Math.max(300, v.debut + v.params.attente - api.maintenant());
      plus(() => {
        vertA = performance.now();
        b.className = 'epreuve vert';
        b.replaceChildren(el('div', { class: 'enorme' }, 'TOUCHE !'));
        api.son('go');
      }, delai);
      b.addEventListener('pointerdown', () => {
        if (!vertA) {
          b.className = 'epreuve neutre';
          b.replaceChildren(el('div', { class: 'enorme' }, '😬'), el('p', { class: 'gros' }, 'Faux départ !'));
          api.son('faux');
          return finir(RATE, 'Faux départ');
        }
        const t = Math.round(performance.now() - vertA);
        api.vibrer(30);
        finir(-t, `${t} ms`);
      });
      break;
    }
    case 'compte': {
      const objets = ['🍕', '🐸', '⭐', '🍩', '🎈', '🐝'];
      const cible = objets[Math.floor(alea() * objets.length)];
      const n = 5 + Math.floor(alea() * 9);
      const cases = [];
      for (let i = 0; i < 30; i++) cases.push(i < n ? cible : objets.filter((o) => o !== cible)[Math.floor(alea() * 5)]);
      for (let i = cases.length - 1; i > 0; i--) {
        const j = Math.floor(alea() * (i + 1));
        [cases[i], cases[j]] = [cases[j], cases[i]];
      }
      const options = [n - 2, n - 1, n, n + 1, n + 2].sort(() => alea() - 0.5).slice(0, 4);
      if (!options.includes(n)) options[Math.floor(alea() * 4)] = n;
      zone.append(
        el(
          'div',
          { class: 'epreuve neutre' },
          el('p', { class: 'gros' }, `Combien de ${cible} ?`),
          el('div', { class: 'grille-emoji' }, cases.map((c) => el('span', {}, c))),
          el('div', { class: 'choix', style: { width: '100%' } }, options.map((o) => el('button', { class: 'btn', onclick: () => (o === n ? (api.son('bon'), finir(-ms(), `${(ms() / 1000).toFixed(2)} s`)) : (api.son('faux'), finir(RATE, `Raté (c’était ${n})`))) }, String(o)))),
        ),
      );
      break;
    }
    case 'cibles': {
      const champ = el('div', { class: 'zone-cibles' });
      zone.append(champ);
      let k = 0;
      const suivante = () => {
        if (k >= 8) return finir(-ms(), `${(ms() / 1000).toFixed(2)} s`);
        const b = el('button', { style: { left: 10 + alea() * 80 + '%', top: 10 + alea() * 80 + '%' } }, '🎯');
        b.addEventListener('pointerdown', () => {
          api.son('pop');
          b.remove();
          k++;
          suivante();
        });
        champ.append(b);
      };
      suivante();
      break;
    }
    case 'memoire': {
      const couleurs = ['#e63946', '#3a86ff', '#ffd23f', '#42d77d'];
      const suite = Array.from({ length: 5 }, () => Math.floor(alea() * 4));
      const info = el('p', { class: 'gros' }, 'Regarde bien…');
      const boutons = couleurs.map((c, i) => el('button', { style: { background: c }, disabled: true, onclick: () => taper(i) }));
      zone.append(el('div', { class: 'epreuve neutre' }, info, el('div', { class: 'couleurs-memoire' }, boutons)));
      suite.forEach((c, i) => {
        plus(() => {
          boutons[c].classList.add('allume');
          api.son('tic');
        }, 500 + i * 650);
        plus(() => boutons[c].classList.remove('allume'), 500 + i * 650 + 450);
      });
      let debut = 0;
      let pos = 0;
      plus(() => {
        info.textContent = 'À toi ! Refais la suite.';
        boutons.forEach((b) => (b.disabled = false));
        debut = performance.now();
      }, 500 + suite.length * 650);
      function taper(i) {
        if (i !== suite[pos]) {
          api.son('faux');
          return finir(RATE, 'Mauvaise couleur');
        }
        api.son('clic');
        pos++;
        if (pos === suite.length) {
          const t = Math.round(performance.now() - debut);
          finir(-t, `${(t / 1000).toFixed(2)} s`);
        }
      }
      break;
    }
    case 'calcul': {
      const a = 2 + Math.floor(alea() * 9);
      const b = 2 + Math.floor(alea() * 9);
      const c = 1 + Math.floor(alea() * 20);
      const juste = a * b + c;
      const options = [juste, juste + 1 + Math.floor(alea() * 3), juste - 1 - Math.floor(alea() * 3), juste + 10].sort(() => alea() - 0.5);
      zone.append(
        el(
          'div',
          { class: 'epreuve neutre' },
          el('div', { class: 'enorme' }, `${a} × ${b} + ${c}`),
          el('div', { class: 'choix', style: { width: '100%' } }, options.map((o) => el('button', { class: 'btn', onclick: () => (o === juste ? (api.son('bon'), finir(-ms(), `${(ms() / 1000).toFixed(2)} s`)) : (api.son('faux'), finir(RATE, `Raté (${juste})`))) }, String(o)))),
        ),
      );
      break;
    }
    case 'clic': {
      let n = 0;
      let parti = false;
      const compteur = el('div', { class: 'enorme' }, '0');
      const b = el('div', { class: 'epreuve vert' }, compteur, el('p', { class: 'gros' }, 'TAPE ! TAPE ! TAPE !'));
      zone.append(b);
      b.addEventListener('pointerdown', () => {
        if (termine) return;
        if (!parti) {
          parti = true;
          plus(() => finir(n, `${n} tapes`), 5000);
        }
        n++;
        compteur.textContent = String(n);
        if (n % 5 === 0) api.son('tic');
      });
      break;
    }
    case 'chrono': {
      const cible = v.params.cible / 1000;
      const affichage = el('div', { class: 'enorme' }, '0.0');
      const bouton = el('button', { class: 'btn btn-principal btn-large' }, 'Go ▶️');
      zone.append(el('div', { class: 'epreuve neutre' }, el('p', { class: 'gros' }, `Arrête le chrono à `, el('b', {}, `${cible} secondes`)), affichage, bouton));
      let debut = null;
      let raf = null;
      const tourner = () => {
        const t = (performance.now() - debut) / 1000;
        affichage.textContent = t < 3 ? t.toFixed(1) : '?.?';
        affichage.style.opacity = t < 3 ? 1 : 0.3;
        raf = requestAnimationFrame(tourner);
      };
      surNettoyage(() => cancelAnimationFrame(raf));
      bouton.addEventListener('click', () => {
        if (!debut) {
          debut = performance.now();
          bouton.textContent = 'Stop ⏹️';
          api.son('go');
          tourner();
        } else {
          cancelAnimationFrame(raf);
          const t = performance.now() - debut;
          const ecart = Math.round(Math.abs(t - v.params.cible));
          affichage.textContent = (t / 1000).toFixed(2) + ' s';
          affichage.style.opacity = 1;
          finir(-ecart, `${(t / 1000).toFixed(2)} s (écart ${(ecart / 1000).toFixed(2)})`);
        }
      });
      break;
    }
    case 'tour':
      tour(zone, alea, api, finir, surNettoyage);
      break;
  }
}

// La Tour infernale : un bloc glisse, on le lâche ; seul ce qui tient sur la tour reste.
function tour(zone, alea, api, finir, surNettoyage) {
  const c = el('canvas', { class: 'tour-canvas' });
  const info = el('p', { class: 'centre gros' }, 'Touche pour lâcher le bloc');
  zone.append(c, info);
  const ctx = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  let W = 0;
  let H = 0;
  let hauteurBloc = 0;
  const blocs = [];
  let mobile = null;
  let fini = false;
  let raf = null;
  let tombant = null;
  const couleurs = ['#ff4f8b', '#ffd23f', '#3ad1e6', '#42d77d', '#a66cff', '#ff8c42'];
  const debut = performance.now();
  function init() {
    W = c.clientWidth;
    H = c.clientHeight;
    c.width = W * dpr;
    c.height = H * dpr;
    hauteurBloc = Math.max(18, H / 18);
    blocs.push({ x: W * 0.2, w: W * 0.6 });
    nouveau();
    boucle();
  }
  function nouveau() {
    const dernier = blocs[blocs.length - 1];
    const vitesse = (W / 1.6) * (1 + blocs.length * 0.06);
    mobile = { x: alea() < 0.5 ? -dernier.w : W, w: dernier.w, v: vitesse * (alea() < 0.5 ? 1 : -1) };
    if (mobile.x >= W) mobile.v = -Math.abs(mobile.v);
    else mobile.v = Math.abs(mobile.v);
  }
  let precedent = performance.now();
  function boucle() {
    const t = performance.now();
    const dt = Math.min(0.05, (t - precedent) / 1000);
    precedent = t;
    if (!fini && mobile) {
      mobile.x += mobile.v * dt;
      if (mobile.x + mobile.w > W + mobile.w * 0.3 && mobile.v > 0) mobile.v *= -1;
      if (mobile.x < -mobile.w * 0.3 && mobile.v < 0) mobile.v *= -1;
      if (t - debut > 35000) terminer();
    }
    if (tombant) {
      tombant.y += tombant.vy * dt;
      tombant.vy += 900 * dt;
      if (tombant.y > H * 2) tombant = null;
    }
    dessiner();
    raf = requestAnimationFrame(boucle);
  }
  surNettoyage(() => cancelAnimationFrame(raf));
  function dessiner() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const decalage = Math.max(0, (blocs.length + 1) * hauteurBloc - H * 0.6);
    const yDe = (i) => H - (i + 1) * hauteurBloc + decalage;
    blocs.forEach((b, i) => {
      ctx.fillStyle = couleurs[i % couleurs.length];
      ctx.fillRect(b.x, yDe(i), b.w, hauteurBloc - 2);
    });
    if (mobile && !fini) {
      ctx.fillStyle = couleurs[blocs.length % couleurs.length];
      ctx.fillRect(mobile.x, yDe(blocs.length), mobile.w, hauteurBloc - 2);
    }
    if (tombant) {
      ctx.fillStyle = '#888';
      ctx.fillRect(tombant.x, tombant.y, tombant.w, hauteurBloc - 2);
    }
    ctx.fillStyle = '#1d1238';
    ctx.font = `bold ${Math.round(hauteurBloc * 1.4)}px system-ui`;
    ctx.fillText(String(blocs.length - 1), 12, hauteurBloc * 1.6);
  }
  function lacher() {
    if (fini || !mobile) return;
    const dernier = blocs[blocs.length - 1];
    const gauche = Math.max(dernier.x, mobile.x);
    const droite = Math.min(dernier.x + dernier.w, mobile.x + mobile.w);
    const decalage = Math.max(0, (blocs.length + 1) * hauteurBloc - H * 0.6);
    const y = H - (blocs.length + 1) * hauteurBloc + decalage;
    if (droite - gauche <= 2) {
      tombant = { x: mobile.x, w: mobile.w, y, vy: 0 };
      api.son('faux');
      return terminer();
    }
    if (mobile.x < gauche) tombant = { x: mobile.x, w: gauche - mobile.x, y, vy: 0 };
    else if (mobile.x + mobile.w > droite) tombant = { x: droite, w: mobile.x + mobile.w - droite, y, vy: 0 };
    const parfait = Math.abs(mobile.x - dernier.x) < 4;
    blocs.push(parfait ? { x: dernier.x, w: dernier.w } : { x: gauche, w: droite - gauche });
    api.son(parfait ? 'bon' : 'pop');
    api.vibrer(15);
    nouveau();
  }
  function terminer() {
    if (fini) return;
    fini = true;
    const n = blocs.length - 1;
    info.textContent = `🏗️ ${n} étage${n > 1 ? 's' : ''} !`;
    finir(n, `${n} étage${n > 1 ? 's' : ''}`);
  }
  c.addEventListener('pointerdown', lacher);
  requestAnimationFrame(init);
}
