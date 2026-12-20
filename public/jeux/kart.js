// Le Grand Prix : course de karts.
// Sur le téléphone du pilote : vue 3D derrière le kart (ou dans le kart), volant à gauche, pédales et objet à droite.
// Sur le grand écran (et si le téléphone ne sait pas faire de 3D) : vue du dessus.
// Le téléphone simule son propre kart (physique, tours, objets reçus) et envoie sa position ~12 fois par seconde.
// Les autres karts arrivent par le serveur et sont lissés à l'affichage.
import { el, toast } from '../outils/ui.js';
import { circuitParId, construire, plusProche, PAS } from '../outils/circuits.js';
import { vue3D } from './kart3d.js';

const VMAX = 340;
const ACCEL = 300;
const FREIN = 560;
const VRECUL = 110;
const ROULE = 150; // ralentissement quand on lâche l'accélérateur
const COURSE_VOLANT = 55; // pixels de glissement du pouce pour braquer à fond
const VHERBE = 150;
const VIRAGE = 2.8;
const LONG = 34;
const LARGE = 22;
const RAYON_TOUCHE = 26;
const OBJETS = { huile: '🛢️', fusee: '🚀', guepe: '🐝', turbo: '⚡', bouclier: '🛡️' };
const NOMS_OBJETS = { huile: 'Flaque d’huile (derrière toi)', fusee: 'Fusée (devant toi)', guepe: 'Guêpe (vise le kart devant)', turbo: 'Turbo !', bouclier: 'Bouclier (8 s)' };
const VIT_PROJ = { fusee: 720, guepe: 600 };
const VIE_PROJ = { fusee: 2.2, guepe: 7, huile: 60 };

// Anciens navigateurs (iOS 15) : pas de roundRect, on dessine un simple rectangle.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) {
    this.rect(x, y, w, h);
  };
}

const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ordinal = (n) => (n === 1 ? '1er' : `${n}e`);

export function creer(racine, api0) {
  let api = api0;
  let v = null;
  let c = null;
  let theme = null;
  let canvas;
  let g;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let piste = null;
  let raf = null;
  let tPrec = performance.now();
  let camA = -Math.PI / 2;
  let dernierEnvoi = 0;
  let annonceFin = 0;
  const commandes = { volant: 0, gaz: false, frein: false, clavierG: false, clavierD: false, clavierH: false, clavierB: false };
  let braquage = 0;
  let trois = null;
  let canvas3d = null;
  let mode = localStorage.getItem('tablee:kart-camera') === 'cockpit' ? 'cockpit' : 'derriere';
  let mini = null;
  const autres = new Map();
  const projectiles = new Map();
  const boitesLocales = new Map(); // i -> prise jusqu'à (prévision locale)
  let boitesServeur = [];
  let dom = {};
  const moi = { x: 0, y: 0, a: 0, vx: 0, vy: 0, idx: 0, tours: 0, cp: 0, parti: false, spin: 0, turbo: 0, bouclier: 0, objet: null, roulette: 0, arrive: false, place: 0, debutTour: 0, prog: 0 };

  const participant = () => api.participant && !api.ecran;
  const vue = () => !participant();

  function init() {
    c = construire(circuitParId(v.circuit));
    theme = c.def.theme;
    piste = new Path2D();
    piste.moveTo(c.x[0], c.y[0]);
    for (let i = 1; i < c.n; i++) piste.lineTo(c.x[i], c.y[i]);
    piste.closePath();
    racine.replaceChildren();
    canvas = el('canvas');
    g = canvas.getContext('2d');
    dom.place = el('div', { class: 'place' });
    dom.tour = el('div', { class: 'tour' });
    dom.annonce = el('div', { class: 'annonce' });
    dom.classement = el('div', { class: 'classement-live' });
    dom.objet = el('button', { class: 'objet vide', 'aria-label': 'Lancer l’objet' }, '❔');
    const conteneur = el('div', { class: 'kart' }, canvas, el('div', { class: 'hud' }, dom.place, dom.tour), dom.classement, dom.annonce);
    if (participant()) {
      canvas3d = el('canvas', { class: 'vue3d' });
      mini = el('canvas', { class: 'mini-carte' });
      dom.bouton = el('div', { class: 'volant-bouton' }, el('div', { class: 'volant-dessin' }));
      const zoneVolant = el('div', { class: 'zone-volant' }, dom.bouton, el('span', { class: 'legende' }, '◀ Tourner ▶'));
      dom.gaz = el('button', { class: 'pedale gaz', 'aria-label': 'Accélérer' }, el('b', {}, '▲'), el('span', {}, 'Gaz'));
      dom.frein = el('button', { class: 'pedale frein', 'aria-label': 'Freiner ou reculer' }, el('b', {}, '▼'), el('span', {}, 'Frein'));
      dom.camera = el('button', { class: 'camera', 'aria-label': 'Changer de caméra' }, mode === 'cockpit' ? '👀' : '🎥');
      dom.volantCockpit = el('div', { class: 'volant-cockpit' }, el('div', { class: 'volant-dessin' }));
      conteneur.prepend(canvas3d);
      conteneur.append(mini, dom.volantCockpit, zoneVolant, el('div', { class: 'zone-droite' }, dom.objet, dom.frein, dom.gaz), dom.camera);
      conteneur.classList.toggle('cockpit', mode === 'cockpit');
      brancherVolant(zoneVolant);
      brancherBouton(dom.gaz, 'gaz');
      brancherBouton(dom.frein, 'frein');
      dom.objet.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        utiliserObjet();
      });
      dom.camera.addEventListener('click', () => {
        mode = mode === 'cockpit' ? 'derriere' : 'cockpit';
        localStorage.setItem('tablee:kart-camera', mode);
        dom.camera.textContent = mode === 'cockpit' ? '👀' : '🎥';
        conteneur.classList.toggle('cockpit', mode === 'cockpit');
        toast(mode === 'cockpit' ? '👀 Vue dans le kart' : '🎥 Vue derrière le kart', 1200);
      });
      vue3D(canvas3d, c, infosCoureur).then((v3) => {
        if (!v3 || !raf) return;
        trois = v3;
        conteneur.classList.add('en-3d');
        redimensionner();
      });
      const g0 = c.grille[v.grille[api.moi]] || c.grille[0];
      Object.assign(moi, { x: g0.x, y: g0.y, a: g0.a, vx: 0, vy: 0, idx: g0.k, tours: 0, cp: 0, parti: false, spin: 0, turbo: 0, bouclier: 0, objet: v.monObjet || null, arrive: false, prog: (g0.k - c.n) / c.n });
      camA = g0.a;
    }
    racine.append(conteneur);
    redimensionner();
    window.addEventListener('resize', redimensionner);
    window.addEventListener('keydown', clavier);
    window.addEventListener('keyup', clavier);
    tPrec = performance.now();
    raf = requestAnimationFrame(boucle);
  }

  // Volant : on pose le pouce n'importe où à gauche, puis on le glisse à gauche ou à droite.
  function brancherVolant(zone) {
    let doigt = null;
    let x0 = 0;
    const lacher = (e) => {
      if (e.pointerId !== doigt) return;
      doigt = null;
      commandes.volant = 0;
      zone.classList.remove('appui');
      dom.bouton.style.transform = '';
    };
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (doigt !== null) return;
      doigt = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);
      x0 = e.clientX;
      zone.classList.add('appui');
      const r = zone.getBoundingClientRect();
      dom.bouton.style.left = `${e.clientX - r.left}px`;
      dom.bouton.style.top = `${e.clientY - r.top}px`;
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== doigt) return;
      let dx = e.clientX - x0;
      // Le point de départ suit le pouce s'il dépasse la course : on peut repartir dans l'autre sens tout de suite.
      if (dx > COURSE_VOLANT) {
        x0 = e.clientX - COURSE_VOLANT;
        dx = COURSE_VOLANT;
      } else if (dx < -COURSE_VOLANT) {
        x0 = e.clientX + COURSE_VOLANT;
        dx = -COURSE_VOLANT;
      }
      commandes.volant = dx / COURSE_VOLANT;
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, lacher);
  }

  function brancherBouton(bouton, cle) {
    const actifs = new Set();
    const maj = () => {
      commandes[cle] = actifs.size > 0;
      bouton.classList.toggle('appui', actifs.size > 0);
    };
    bouton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      bouton.setPointerCapture?.(e.pointerId);
      actifs.add(e.pointerId);
      maj();
      if (cle === 'gaz') api.vibrer?.(8);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      bouton.addEventListener(t, (e) => {
        actifs.delete(e.pointerId);
        maj();
      });
    }
    bouton.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function clavier(e) {
    const bas = e.type === 'keydown';
    if (e.key === 'ArrowLeft') commandes.clavierG = bas;
    else if (e.key === 'ArrowRight') commandes.clavierD = bas;
    else if (e.key === 'ArrowUp') commandes.clavierH = bas;
    else if (e.key === 'ArrowDown') commandes.clavierB = bas;
    else if (e.key === ' ' && bas) utiliserObjet();
    else return;
    e.preventDefault();
  }

  function redimensionner() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = racine.clientWidth || window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = H + 'px';
    if (trois) trois.redimensionner(W, H);
    if (mini) {
      mini.width = 96 * dpr;
      mini.height = 96 * dpr;
    }
  }

  // ——— Objets ———

  function utiliserObjet() {
    if (!moi.objet || moi.roulette > 0 || moi.arrive || v?.phase !== 'course') return;
    const o = moi.objet;
    moi.objet = null;
    majObjet();
    const ca = Math.cos(moi.a);
    const sa = Math.sin(moi.a);
    if (o === 'turbo') {
      moi.turbo = 1.6;
      api.son('turbo');
    } else if (o === 'bouclier') {
      moi.bouclier = 8;
      api.son('objet');
    } else {
      api.son('tir');
    }
    const derriere = o === 'huile';
    api.flux({ a: 'lancer', o, x: Math.round(moi.x + (derriere ? -ca : ca) * 34), y: Math.round(moi.y + (derriere ? -sa : sa) * 34), an: moi.a });
  }

  function majObjet() {
    dom.objet.textContent = moi.roulette > 0 ? Object.values(OBJETS)[Math.floor(performance.now() / 90) % 5] : moi.objet ? OBJETS[moi.objet] : '❔';
    dom.objet.classList.toggle('vide', !moi.objet && moi.roulette <= 0);
    dom.objet.classList.toggle('roule', moi.roulette > 0);
  }

  // Position d'un projectile : la fusée et la guêpe suivent la piste, la guêpe fonce ensuite sur sa cible.
  function avancerProjectile(p, dt) {
    const age = (api.maintenant() - p.h) / 1000;
    if (p.o === 'huile') return;
    if (p.idx === undefined) {
      const pp = plusProche(c, p.x, p.y);
      p.idx = pp.i;
      p.fidx = pp.i;
      const nx = -Math.sin(c.ang[pp.i]);
      const ny = Math.cos(c.ang[pp.i]);
      p.decal = (p.x - c.x[pp.i]) * nx + (p.y - c.y[pp.i]) * ny;
      // rattrapage si le projectile est reçu en retard
      dt = Math.min(1, Math.max(dt, age));
    }
    const cible = p.cible ? (p.cible === api.moi ? moi : autres.get(p.cible)) : null;
    if (p.o === 'guepe' && cible && (p.chasse || Math.hypot(cible.x - p.x, cible.y - p.y) < 260)) {
      p.chasse = true;
      const voulu = Math.atan2(cible.y - p.y, cible.x - p.x);
      p.an += Math.max(-5 * dt, Math.min(5 * dt, angle(voulu - p.an)));
      p.x += Math.cos(p.an) * VIT_PROJ.guepe * dt;
      p.y += Math.sin(p.an) * VIT_PROJ.guepe * dt;
      return;
    }
    p.fidx = (p.fidx + (VIT_PROJ[p.o] * dt) / PAS) % c.n;
    const i = Math.floor(p.fidx);
    p.decal *= Math.max(0, 1 - dt * 1.5);
    const nx = -Math.sin(c.ang[i]);
    const ny = Math.cos(c.ang[i]);
    p.x = c.x[i] + nx * p.decal;
    p.y = c.y[i] + ny * p.decal;
    p.an = c.ang[i];
  }

  function etreTouche(p) {
    projectiles.delete(p.id);
    api.flux({ a: 'touche', id: p.id });
    if (moi.bouclier > 0) {
      moi.bouclier = 0;
      api.son('pop');
      return;
    }
    moi.spin = 1.25;
    api.son('aie');
    api.vibrer([80, 40, 80]);
  }

  // ——— Physique de mon kart ———

  function physique(dt) {
    const maintenant = api.maintenant();
    if (moi.roulette > 0) {
      moi.roulette -= dt;
      if (moi.roulette <= 0) api.son('objet');
      majObjet();
    }
    moi.turbo = Math.max(0, moi.turbo - dt);
    moi.bouclier = Math.max(0, moi.bouclier - dt);
    const enCourse = v.phase === 'course' && maintenant >= v.depart && !moi.arrive;
    const ca = Math.cos(moi.a);
    const sa = Math.sin(moi.a);
    let avant = moi.vx * ca + moi.vy * sa;
    let cote = -moi.vx * sa + moi.vy * ca;
    const pp = plusProche(c, moi.x, moi.y, moi.idx);
    moi.idx = pp.i;
    const surHerbe = pp.d > c.largeur / 2 + 4;
    let vmax = surHerbe ? VHERBE : VMAX;
    if (moi.turbo > 0) {
      vmax = VMAX * 1.65;
      avant = Math.max(avant, VMAX * 1.3);
    }
    if (moi.spin > 0) {
      moi.spin -= dt;
      moi.a += 11 * dt;
      avant *= Math.max(0, 1 - 3 * dt);
    } else if (enCourse || moi.arrive) {
      const voulu = Math.max(-1, Math.min(1, commandes.volant + (commandes.clavierD ? 1 : 0) - (commandes.clavierG ? 1 : 0)));
      braquage += (voulu - braquage) * Math.min(1, dt * 12);
      const gaz = commandes.gaz || commandes.clavierH || moi.turbo > 0;
      const frein = (commandes.frein || commandes.clavierB) && !gaz;
      if (moi.arrive) avant *= Math.max(0, 1 - 1.2 * dt);
      else if (frein) avant = avant > 5 ? Math.max(0, avant - FREIN * dt) : Math.max(-VRECUL, avant - 200 * dt);
      else if (gaz) {
        if (avant < 0) avant = Math.min(0, avant + FREIN * dt);
        else if (avant < vmax) avant = Math.min(vmax, avant + ACCEL * dt);
        else avant = Math.max(vmax, avant - 420 * dt);
      } else if (avant > vmax) avant = Math.max(vmax, avant - 420 * dt);
      else avant -= Math.sign(avant) * Math.min(Math.abs(avant), ROULE * dt);
      // On braque moins à l'arrêt, et le volant s'inverse en marche arrière comme une vraie voiture.
      moi.a += braquage * VIRAGE * dt * Math.min(1, Math.abs(avant) / 110) * Math.sign(avant);
    } else {
      avant = 0;
    }
    const adherence = c.def.glisse ? 2.2 : 9;
    cote *= Math.exp(-adherence * dt);
    const na = Math.cos(moi.a);
    const nb = Math.sin(moi.a);
    moi.vx = na * avant - nb * cote;
    moi.vy = nb * avant + na * cote;
    moi.x += moi.vx * dt;
    moi.y += moi.vy * dt;

    // Mur invisible loin de la piste : on ne se perd jamais.
    const p2 = plusProche(c, moi.x, moi.y, moi.idx);
    const limite = c.largeur / 2 + 130;
    if (p2.d > limite) {
      const cx = c.x[p2.i];
      const cy = c.y[p2.i];
      const k = limite / p2.d;
      moi.x = cx + (moi.x - cx) * k;
      moi.y = cy + (moi.y - cy) * k;
      moi.vx *= 0.5;
      moi.vy *= 0.5;
    }

    // Les autres karts poussent.
    for (const [, o] of autres) {
      const dx = moi.x - o.x;
      const dy = moi.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < LONG * 0.9) {
        const pousse = (LONG * 0.9 - d) / 2;
        moi.x += (dx / d) * pousse;
        moi.y += (dy / d) * pousse;
      }
    }

    if (!enCourse) return;

    // Boîtes à objets.
    c.boites.forEach((b, i) => {
      const libre = (boitesServeur[i] || 0) <= maintenant && (boitesLocales.get(i) || 0) <= maintenant;
      if (libre && Math.hypot(b.x - moi.x, b.y - moi.y) < 34) {
        boitesLocales.set(i, maintenant + 3000);
        if (!moi.objet && moi.roulette <= 0) api.flux({ a: 'boite', i });
        api.son('pop');
      }
    });

    // Projectiles et flaques.
    for (const p of projectiles.values()) {
      const age = (maintenant - p.h) / 1000;
      if (p.par === api.moi && age < 0.8) continue;
      if (Math.hypot(p.x - moi.x, p.y - moi.y) < RAYON_TOUCHE) etreTouche(p);
    }

    // Points de contrôle et tours.
    const ctrl = c.controles;
    const proche = (k) => {
      const d = Math.abs(moi.idx - k);
      return Math.min(d, c.n - d) < 14;
    };
    if (proche(ctrl[moi.cp])) {
      if (moi.cp === 0) {
        if (moi.parti) {
          moi.tours++;
          api.flux({ a: 'tour', n: moi.tours });
          if (moi.tours >= v.tours) {
            moi.arrive = true;
            api.son('fin');
          } else {
            annonce(moi.tours === v.tours - 1 ? 'Dernier tour !' : `Tour ${moi.tours + 1}`);
            api.son('tour');
          }
        }
        moi.parti = true;
      }
      moi.cp = (moi.cp + 1) % 4;
    }
    let frac = moi.idx / c.n;
    if (moi.parti && moi.cp === 1 && frac > 0.75) frac -= 1;
    moi.prog = moi.tours + (moi.parti ? frac : frac - 1);
  }

  function annonce(texte, duree = 1500) {
    dom.annonce.textContent = texte;
    clearTimeout(dom.annonceMinuterie);
    dom.annonceMinuterie = setTimeout(() => (dom.annonce.textContent = ''), duree);
  }

  // ——— Boucle ———

  function boucle(t) {
    const dt = Math.min(0.05, (t - tPrec) / 1000);
    tPrec = t;
    if (v) {
      const maintenant = api.maintenant();
      if (participant()) {
        physique(dt);
        if (t - dernierEnvoi > 80 && v.phase === 'course') {
          dernierEnvoi = t;
          const f = (moi.spin > 0 ? 1 : 0) | (moi.turbo > 0 ? 2 : 0) | (moi.bouclier > 0 ? 4 : 0) | (moi.arrive ? 8 : 0);
          api.flux({ a: 'pos', x: Math.round(moi.x), y: Math.round(moi.y), an: Math.round(moi.a * 100) / 100, v: Math.round(Math.hypot(moi.vx, moi.vy)), p: Math.round(moi.prog * 1000) / 1000, f });
        }
      }
      for (const o of autres.values()) {
        const age = Math.min(0.25, (maintenant - o.h) / 1000);
        const cx = o.tx + Math.cos(o.ta) * o.v * age;
        const cy = o.ty + Math.sin(o.ta) * o.v * age;
        const k = Math.min(1, dt * 12);
        o.x += (cx - o.x) * k;
        o.y += (cy - o.y) * k;
        o.a += angle(o.ta - o.a) * k;
      }
      for (const p of projectiles.values()) {
        avancerProjectile(p, dt);
        const age = (maintenant - p.h) / 1000;
        if (age > VIE_PROJ[p.o]) projectiles.delete(p.id);
        else if (p.cible && p.cible.startsWith('r')) {
          const r = autres.get(p.cible);
          if (r && Math.hypot(r.x - p.x, r.y - p.y) < RAYON_TOUCHE) projectiles.delete(p.id);
        }
      }
      // Compte à rebours.
      const reste = (v.depart - maintenant) / 1000;
      if (v.phase === 'grille' || (reste > -1 && reste < 4)) {
        const n = Math.ceil(reste);
        const texte = n > 3 ? '' : n > 0 ? String(n) : 'GO !';
        if (dom.annonce.dataset.compte !== texte) {
          dom.annonce.dataset.compte = texte;
          dom.annonce.textContent = texte;
          if (texte) api.son(texte === 'GO !' ? 'go' : 'tic');
        }
      } else if (dom.annonce.dataset.compte) {
        dom.annonce.dataset.compte = '';
        dom.annonce.textContent = '';
      }
      if (trois && participant()) {
        trois.rendre({ moi, moiId: api.moi, autres, projectiles, boiteVisible, mode, braquage, dt });
        dessinerMini();
        dom.volantCockpit.firstChild.style.transform = `rotate(${braquage * 100}deg)`;
        dom.bouton.firstChild.style.transform = `rotate(${braquage * 100}deg)`;
      } else dessiner(dt);
      hud();
    }
    raf = requestAnimationFrame(boucle);
  }

  function classement() {
    const liste = v.coureurs.map(({ id: k }) => {
      const arrivee = v.arrivees.findIndex((a) => a.id === k);
      const p = k === api.moi && participant() ? moi.prog : autres.get(k)?.p ?? -1;
      return { id: k, cle: arrivee >= 0 ? 1e6 - arrivee : p };
    });
    return liste.sort((a, b) => b.cle - a.cle).map((x) => x.id);
  }

  function infosCoureur(id) {
    return v.coureurs.find((k) => k.id === id) || { pseudo: '?', emoji: '❔', couleur: '#888' };
  }

  function hud() {
    const ordre = classement();
    if (participant()) {
      const place = ordre.indexOf(api.moi) + 1;
      if (moi.arrive) {
        const a = v.arrivees.findIndex((x) => x.id === api.moi);
        dom.place.textContent = a >= 0 ? `🏁 ${ordinal(a + 1)}` : '🏁';
      } else dom.place.textContent = place ? ordinal(place) : '';
      dom.tour.textContent = `Tour ${Math.min(v.tours, moi.tours + 1)}/${v.tours}`;
      majObjet();
    } else {
      dom.place.textContent = '';
      dom.tour.textContent = `${c.def.nom} · ${v.tours} tours`;
    }
    const cle = ordre.join(',') + v.arrivees.length;
    if (dom.classement.dataset.cle !== cle) {
      dom.classement.dataset.cle = cle;
      const max = vue() ? 20 : 6;
      dom.classement.replaceChildren(
        ...ordre.slice(0, max).map((id, i) => {
          const j = infosCoureur(id);
          return el('div', { style: id === api.moi ? { background: 'rgba(255,210,63,0.6)' } : {} }, `${i + 1}. ${j.emoji} ${vue() ? j.pseudo : ''}`);
        }),
      );
    }
    if (v.phase === 'course' && v.arrivees.length && !annonceFin) {
      annonceFin = 1;
      if (!moi.arrive) toast('🏁 Un pilote a fini ! Plus que 30 secondes…', 3000);
    }
  }

  // ——— Dessin ———

  function dessiner() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = theme.sol;
    g.fillRect(0, 0, canvas.width, canvas.height);
    let echelle;
    let rotation = 0;
    let cx;
    let cy;
    let ox;
    let oy;
    if (participant()) {
      echelle = (Math.min(W, H * 0.7) / 560) * dpr;
      if (moi.spin <= 0) camA += angle(moi.a - camA) * Math.min(1, 0.12 + Math.hypot(moi.vx, moi.vy) / 4000);
      rotation = -camA - Math.PI / 2;
      cx = moi.x + Math.cos(camA) * 90;
      cy = moi.y + Math.sin(camA) * 90;
      ox = (W / 2) * dpr;
      oy = H * 0.62 * dpr;
    } else {
      const cadre = c.cadre;
      echelle = Math.min((W * dpr) / (cadre.maxX - cadre.minX), (H * dpr * 0.92) / (cadre.maxY - cadre.minY));
      cx = (cadre.minX + cadre.maxX) / 2;
      cy = (cadre.minY + cadre.maxY) / 2;
      ox = (W / 2) * dpr;
      oy = H * 0.52 * dpr;
    }
    g.setTransform(echelle, 0, 0, echelle, 0, 0);
    g.translate(ox / echelle, oy / echelle);
    g.rotate(rotation);
    g.translate(-cx, -cy);

    // Décor
    const rayonVue = (Math.max(W, H) * dpr) / echelle;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const d of c.deco) {
      if (Math.abs(d.x - cx) > rayonVue || Math.abs(d.y - cy) > rayonVue) continue;
      dessinerDroit(d.x, d.y, rotation, () => {
        g.font = `${d.t}px system-ui`;
        g.fillText(d.e, 0, 0);
      });
    }
    // Piste : bordure à damier, bitume, ligne centrale
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = theme.bord1;
    g.lineWidth = c.largeur + 26;
    g.stroke(piste);
    g.strokeStyle = theme.bord2;
    g.setLineDash([26, 26]);
    g.stroke(piste);
    g.setLineDash([]);
    g.strokeStyle = theme.piste;
    g.lineWidth = c.largeur;
    g.stroke(piste);
    g.strokeStyle = theme.ligne;
    g.globalAlpha = 0.5;
    g.lineWidth = 4;
    g.setLineDash([30, 40]);
    g.stroke(piste);
    g.setLineDash([]);
    g.globalAlpha = 1;
    // Ligne de départ
    g.save();
    g.translate(c.x[0], c.y[0]);
    g.rotate(c.ang[0]);
    const n = 10;
    const cote = c.largeur / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      g.fillRect(-cote + j * cote, -c.largeur / 2 + i * cote, cote, cote);
    }
    g.restore();
    // Boîtes à objets
    const maintenant = api.maintenant();
    const tourne = (performance.now() / 600) % (Math.PI * 2);
    c.boites.forEach((b, i) => {
      if (!boiteVisible(i)) return;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(tourne);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.strokeStyle = '#a66cff';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(-13, -13, 26, 26, 6);
      g.fill();
      g.stroke();
      g.restore();
      dessinerDroit(b.x, b.y, rotation, () => {
        g.fillStyle = '#a66cff';
        g.font = 'bold 18px system-ui';
        g.fillText('?', 0, 1);
      });
    });
    // Projectiles et flaques
    for (const p of projectiles.values()) {
      if (p.o === 'huile') {
        g.fillStyle = 'rgba(20,20,20,0.85)';
        g.beginPath();
        g.ellipse(p.x, p.y, 24, 17, 0.4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(120,80,200,0.5)';
        g.beginPath();
        g.ellipse(p.x - 5, p.y - 4, 8, 5, 0.4, 0, Math.PI * 2);
        g.fill();
      } else {
        dessinerDroit(p.x, p.y, rotation, () => {
          g.font = '30px system-ui';
          g.fillText(OBJETS[p.o], 0, 0);
        });
      }
    }
    // Karts
    const tous = [];
    for (const [id, o] of autres) if (!(participant() && id === api.moi)) tous.push({ id, x: o.x, y: o.y, a: o.a, f: o.f });
    if (participant()) tous.push({ id: api.moi, x: moi.x, y: moi.y, a: moi.a, f: (moi.turbo > 0 ? 2 : 0) | (moi.bouclier > 0 ? 4 : 0), moi: true });
    for (const k of tous) dessinerKart(k, rotation, echelle);

    // Mini-carte (pour le pilote)
    if (participant()) miniCarte();
  }

  function boiteVisible(i) {
    const maintenant = api.maintenant();
    return (boitesServeur[i] || 0) <= maintenant && (boitesLocales.get(i) || 0) <= maintenant;
  }

  // Mini-carte de la vue 3D, sur son propre petit canevas.
  function dessinerMini() {
    const m = mini.getContext('2d');
    const cadre = c.cadre;
    const t = mini.width;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, t, t);
    const k = (t * 0.92) / Math.max(cadre.maxX - cadre.minX, cadre.maxY - cadre.minY);
    const ox = (t - (cadre.maxX - cadre.minX) * k) / 2 - cadre.minX * k;
    const oy = (t - (cadre.maxY - cadre.minY) * k) / 2 - cadre.minY * k;
    m.setTransform(k, 0, 0, k, ox, oy);
    m.strokeStyle = 'rgba(0,0,0,0.45)';
    m.lineWidth = 9 / k;
    m.stroke(piste);
    m.strokeStyle = '#fff';
    m.lineWidth = 4 / k;
    m.stroke(piste);
    for (const [id, o] of autres) {
      m.fillStyle = infosCoureur(id).couleur;
      m.beginPath();
      m.arc(o.x, o.y, 4 / k, 0, Math.PI * 2);
      m.fill();
    }
    m.fillStyle = '#ffd23f';
    m.strokeStyle = '#000';
    m.lineWidth = 1.5 / k;
    m.beginPath();
    m.arc(moi.x, moi.y, 6 / k, 0, Math.PI * 2);
    m.fill();
    m.stroke();
  }

  function dessinerDroit(x, y, rotation, f) {
    g.save();
    g.translate(x, y);
    g.rotate(-rotation);
    f();
    g.restore();
  }

  function dessinerKart(k, rotation, echelle) {
    const j = infosCoureur(k.id);
    g.save();
    g.translate(k.x, k.y);
    g.rotate(k.a);
    if (k.f & 2) {
      g.fillStyle = 'rgba(255,140,0,0.8)';
      g.beginPath();
      g.moveTo(-LONG / 2, -6);
      g.lineTo(-LONG / 2 - 22 - Math.random() * 10, 0);
      g.lineTo(-LONG / 2, 6);
      g.fill();
    }
    g.fillStyle = '#222';
    for (const [dx, dy] of [[-11, -12], [9, -12], [-11, 12], [9, 12]]) g.fillRect(dx - 5, dy - 3, 10, 6);
    g.fillStyle = j.couleur;
    g.beginPath();
    g.roundRect(-LONG / 2, -LARGE / 2, LONG, LARGE, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillRect(LONG / 2 - 9, -LARGE / 2 + 4, 5, LARGE - 8);
    if (k.moi) {
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();
    dessinerDroit(k.x, k.y, rotation, () => {
      if (k.f & 4) {
        g.strokeStyle = 'rgba(58,209,230,0.9)';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(0, 0, 28, 0, Math.PI * 2);
        g.stroke();
      }
      const taille = vue() ? Math.max(22, 14 / (echelle / dpr)) : 22;
      g.font = `${taille}px system-ui`;
      g.fillText(j.emoji, 0, -2);
      if (!k.moi) {
        g.font = `bold ${vue() ? taille * 0.55 : 11}px system-ui`;
        g.fillStyle = '#fff';
        g.strokeStyle = 'rgba(0,0,0,0.7)';
        g.lineWidth = 3;
        g.strokeText(j.pseudo, 0, -taille);
        g.fillText(j.pseudo, 0, -taille);
      }
    });
  }

  function miniCarte() {
    const cadre = c.cadre;
    const taille = 92 * dpr;
    const k = taille / Math.max(cadre.maxX - cadre.minX, cadre.maxY - cadre.minY);
    const x0 = 10 * dpr;
    const y0 = 104 * dpr;
    g.setTransform(k, 0, 0, k, x0 - cadre.minX * k, y0 - cadre.minY * k);
    g.globalAlpha = 0.75;
    g.strokeStyle = '#fff';
    g.lineWidth = 3 / k;
    g.stroke(piste);
    for (const [id, o] of autres) {
      g.fillStyle = infosCoureur(id).couleur;
      g.beginPath();
      g.arc(o.x, o.y, 4 / k, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(moi.x, moi.y, 6 / k, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }

  // ——— Messages du serveur ———

  return {
    detruire() {
      cancelAnimationFrame(raf);
      raf = null;
      trois?.detruire();
      window.removeEventListener('resize', redimensionner);
      window.removeEventListener('keydown', clavier);
      window.removeEventListener('keyup', clavier);
    },
    flux(m) {
      if (!c) return;
      if (m.type === 'karts') {
        for (const [id, x, y, a, vit, p, f] of m.k) {
          if (participant() && id === api.moi) continue;
          let o = autres.get(id);
          if (!o) {
            o = { x, y, a };
            autres.set(id, o);
          }
          Object.assign(o, { tx: x, ty: y, ta: a, v: vit, p, f, h: m.h });
        }
      } else if (m.type === 'boites') {
        boitesServeur = m.b;
      } else if (m.type === 'objet-recu') {
        moi.objet = m.o;
        moi.roulette = 1;
        toast(`${OBJETS[m.o]} ${NOMS_OBJETS[m.o]}`, 1800);
      } else if (m.type === 'projectile') {
        projectiles.set(m.p.id, { ...m.p });
      } else if (m.type === 'touche') {
        projectiles.delete(m.id);
        if (m.par === api.moi && m.victime !== api.moi) {
          toast('🎯 Touché !', 1200);
          api.son('bon');
        }
      }
    },
    maj(nouvelle, a) {
      api = a;
      const premiere = !v;
      v = nouvelle;
      if (premiere) init();
      boitesServeur = v.boites || boitesServeur;
      if (premiere) for (const p of v.projectiles || []) projectiles.set(p.id, { ...p });
      if (participant() && !moi.objet && v.monObjet && moi.roulette <= 0) moi.objet = v.monObjet;
    },
  };
}
