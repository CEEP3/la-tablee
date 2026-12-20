// Le Flipper : moitié gauche de l'écran = batteur gauche, moitié droite = batteur droit, toucher pour lancer la bille.
import { arcade, chocSegment, rondRect } from './arcade.js';

const GRAV = 1500;
const RB = 20;
const LONG = 165;
const REPOS = 0.5;
const HAUT = -0.45;
// Lumières de la guirlande (le long de l'arche du haut)
const ARCHE = Array.from({ length: 21 }, (_, i) => {
  const a = Math.PI + ((i + 0.5) / 21) * Math.PI;
  return [500 + Math.cos(a) * 405, 480 + Math.sin(a) * 405];
});
const FLECHES = [
  { x: 380, y: 1110, couleur: '#ff4d8d' },
  { x: 500, y: 1125, couleur: '#3ad1e6' },
  { x: 620, y: 1110, couleur: '#7bf1a8' },
];
const MULTI = [0, 1, 2, 3].map((i) => ({ x: 335 + i * 110, y: 1270 }));

// Forme effilée d'un batteur (rond à l'axe, plus fin au bout)
function batteur(g, x1, y1, x2, y2, nx, ny, r1, r2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.beginPath();
  g.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2);
  g.lineTo(x2 + nx * -r2, y2 + ny * -r2);
  g.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
  g.closePath();
}

export const creer = arcade({
  emoji: '🕹️',
  fond: '#0b1026',
  unite: 'points',
  partie(o) {
    const N = Math.max(2, Math.round(3 * o.facteur));
    let billes = N;
    let mult = 1;
    const murs = [];
    const seg = (x1, y1, x2, y2, e = 0.45) => murs.push({ x1, y1, x2, y2, e });
    seg(60, 1300, 60, 480);
    let prec = null;
    for (let i = 0; i <= 28; i++) {
      const a = Math.PI + (i / 28) * Math.PI;
      const p = [500 + Math.cos(a) * 440, 480 + Math.sin(a) * 440];
      if (prec) seg(prec[0], prec[1], p[0], p[1], 0.3);
      prec = p;
    }
    seg(940, 480, 940, 1760);
    seg(870, 640, 870, 1760);
    seg(870, 1760, 940, 1760);
    seg(60, 1300, 300, 1532);
    seg(870, 1300, 700, 1532);
    seg(440, 280, 440, 370);
    seg(560, 280, 560, 370);
    const champis = [
      { x: 330, y: 580, r: 50, flash: 0, couleur: '#ff2e7e', clair: '#ff9cc4' },
      { x: 670, y: 580, r: 50, flash: 0, couleur: '#1fb6ff', clair: '#9fe0ff' },
      { x: 500, y: 790, r: 55, flash: 0, couleur: '#9b5de5', clair: '#d3b8ff' },
    ];
    let plateau = null; // le décor fixe, dessiné une seule fois
    let fete = 0; // jeu de lumières (multiplicateur, cibles)
    let alerte = 0; // bille perdue
    const traine = [];

    // Le décor fixe : fond illustré, inserts éteints, rails chromés, tablier.
    function dessinerPlateau() {
      const k = Math.min(2, ((window.devicePixelRatio || 1) * window.innerWidth) / 1000) || 1;
      const cv = document.createElement('canvas');
      cv.width = Math.round(1000 * k);
      cv.height = Math.round(1800 * k);
      const g = cv.getContext('2d');
      g.scale(k, k);
      // fond : nébuleuse violette et bleue
      const f = g.createLinearGradient(0, 0, 0, 1800);
      f.addColorStop(0, '#1a0b3d');
      f.addColorStop(0.5, '#0f1a4d');
      f.addColorStop(1, '#07091c');
      g.fillStyle = f;
      g.fillRect(0, 0, 1000, 1800);
      for (const [x, y, r, c] of [[250, 400, 420, '#ff2e7e'], [800, 900, 460, '#1fb6ff'], [400, 1250, 380, '#9b5de5']]) {
        const n = g.createRadialGradient(x, y, 0, x, y, r);
        n.addColorStop(0, c + '55');
        n.addColorStop(1, c + '00');
        g.fillStyle = n;
        g.fillRect(0, 0, 1000, 1800);
      }
      // étoiles (toujours les mêmes, d'un téléphone à l'autre)
      let graine = 7;
      const h = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 160; i++) {
        g.fillStyle = `rgba(255,255,255,${0.2 + h() * 0.6})`;
        g.beginPath();
        g.arc(80 + h() * 800, 100 + h() * 1500, h() * 2.4 + 0.4, 0, Math.PI * 2);
        g.fill();
      }
      // planète à anneaux au centre du plateau
      const pl = g.createRadialGradient(470, 1150, 10, 500, 1180, 150);
      pl.addColorStop(0, '#ffb86b');
      pl.addColorStop(0.6, '#e85d75');
      pl.addColorStop(1, '#3a1458');
      g.fillStyle = pl;
      g.beginPath();
      g.arc(500, 1180, 140, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,210,63,0.55)';
      g.lineWidth = 10;
      g.beginPath();
      g.ellipse(500, 1180, 250, 55, -0.25, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 0.18;
      g.fillStyle = '#fff';
      g.font = '900 64px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('COSMO', 500, 960);
      g.globalAlpha = 1;
      // emplacements des inserts éteints
      const insert = (x, y, r) => {
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.25)';
        g.lineWidth = 3;
        g.stroke();
      };
      for (const c of couloirs) insert(c.x, c.y, 26);
      for (const m of MULTI) insert(m.x, m.y, 32);
      for (const fl of FLECHES) {
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath();
        g.moveTo(fl.x, fl.y - 32);
        g.lineTo(fl.x - 24, fl.y + 18);
        g.lineTo(fl.x + 24, fl.y + 18);
        g.closePath();
        g.fill();
        g.strokeStyle = fl.couleur + '88';
        g.lineWidth = 3;
        g.stroke();
      }
      insert(500, 1440, 30);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.font = 'bold 16px system-ui';
      g.fillText('SAUVÉE', 500, 1484);
      for (const [x, y] of ARCHE) insert(x, y, 9);
      // couloir du lanceur : flèches
      for (let y = 760; y < 1700; y += 120) {
        g.fillStyle = 'rgba(255,210,63,0.25)';
        g.beginPath();
        g.moveTo(905, y - 20);
        g.lineTo(890, y + 10);
        g.lineTo(920, y + 10);
        g.fill();
      }
      // tablier
      const tab = g.createLinearGradient(0, 1600, 0, 1800);
      tab.addColorStop(0, '#2a1458');
      tab.addColorStop(1, '#0b0620');
      g.fillStyle = tab;
      g.beginPath();
      g.moveTo(60, 1300);
      g.lineTo(300, 1532);
      g.lineTo(300, 1800);
      g.lineTo(60, 1800);
      g.closePath();
      g.moveTo(870, 1300);
      g.lineTo(700, 1532);
      g.lineTo(700, 1800);
      g.lineTo(870, 1800);
      g.closePath();
      g.fill();
      // rails chromés
      g.lineCap = 'round';
      for (const [lw, c] of [[16, '#1c1f2b'], [10, '#9aa1b8'], [3, '#ffffff']]) {
        g.strokeStyle = c;
        g.lineWidth = lw;
        for (const m of murs) {
          g.beginPath();
          g.moveTo(m.x1, m.y1);
          g.lineTo(m.x2, m.y2);
          g.stroke();
        }
      }
      // néon le long des rails extérieurs
      g.globalCompositeOperation = 'lighter';
      g.shadowColor = '#3ad1e6';
      g.shadowBlur = 25;
      g.strokeStyle = 'rgba(58,209,230,0.35)';
      g.lineWidth = 4;
      for (const m of murs) {
        g.beginPath();
        g.moveTo(m.x1, m.y1);
        g.lineTo(m.x2, m.y2);
        g.stroke();
      }
      g.shadowBlur = 0;
      g.globalCompositeOperation = 'source-over';
      return cv;
    }
    const lancePierres = [
      { x1: 150, y1: 1170, x2: 262, y2: 1420, flash: 0 },
      { x1: 850, y1: 1170, x2: 738, y2: 1420, flash: 0 },
    ];
    const cibles = [380, 500, 620].map((x) => ({ x, y: 1020, baissee: false }));
    let ciblesRemise = 0;
    const couloirs = [380, 500, 620].map((x) => ({ x, y: 330, allume: false, dedans: false }));
    const batteurs = [
      { px: 320, py: 1545, sens: 1, a: REPOS, w: 0, appui: new Set() },
      { px: 680, py: 1545, sens: -1, a: REPOS, w: 0, appui: new Set() },
    ];
    const b = { x: 905, y: 1720, vx: 0, vy: 0, r: RB, etat: 'attente', depuis: 0, sauvee: false };
    o.info(`Billes : ${'⚪'.repeat(billes)}`);

    const pts = (n, x, y) => o.ajouter(n * mult, x, y);

    function lancer() {
      if (b.etat !== 'attente') return;
      b.etat = 'jeu';
      b.vx = 0;
      b.vy = -(2250 + o.hasard() * 250);
      b.depuis = o.t;
      o.son('turbo');
    }

    function perdue() {
      if (!b.sauvee && o.t - b.depuis < 4) {
        b.sauvee = true;
        o.annonce('Bille sauvée !', 1000);
      } else {
        billes--;
        b.sauvee = false;
        if (billes <= 0) {
          o.info('');
          return o.fini();
        }
        o.annonce(billes === 1 ? 'Dernière bille !' : 'Bille perdue', 1100);
        alerte = 1.2;
        o.son('aie');
      }
      Object.assign(b, { x: 905, y: 1720, vx: 0, vy: 0, etat: 'attente' });
      o.info(`Billes : ${'⚪'.repeat(billes)} · ×${mult}`);
    }

    function bout(bt) {
      const ang = bt.sens === 1 ? bt.a : Math.PI - bt.a;
      return { x: bt.px + Math.cos(ang) * LONG, y: bt.py + Math.sin(ang) * LONG, ang };
    }

    function physique(h) {
      for (const bt of batteurs) {
        const voulu = bt.appui.size ? HAUT : REPOS;
        const avant = bt.a;
        if (bt.a > voulu) bt.a = Math.max(voulu, bt.a - 24 * h);
        else if (bt.a < voulu) bt.a = Math.min(voulu, bt.a + 13 * h);
        bt.w = (bt.a - avant) / h;
      }
      if (b.etat !== 'jeu') return;
      b.vy += GRAV * h;
      const v = Math.hypot(b.vx, b.vy);
      if (v > 2700) {
        b.vx *= 2700 / v;
        b.vy *= 2700 / v;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      for (const m of murs) chocSegment(b, m.x1, m.y1, m.x2, m.y2, m.e, 5);
      for (const c of champis) {
        const d = Math.hypot(b.x - c.x, b.y - c.y);
        if (d < c.r + RB) {
          const nx = (b.x - c.x) / d;
          const ny = (b.y - c.y) / d;
          b.x = c.x + nx * (c.r + RB);
          b.y = c.y + ny * (c.r + RB);
          b.vx = nx * 1050;
          b.vy = ny * 1050;
          c.flash = 0.15;
          pts(100, c.x, c.y - 70);
          o.etincelles(b.x, b.y, c.couleur || '#ff4d8d', 14, 600);
          o.onde(c.x, c.y, '#fff', c.r + 40);
          o.secousse(5);
          o.son('pop');
        }
      }
      for (const l of lancePierres) {
        const r = chocSegment(b, l.x1, l.y1, l.x2, l.y2, 0.5, 6);
        if (r && r.vn > 150) {
          b.vx += r.nx * 650;
          b.vy += r.ny * 650;
          l.flash = 0.12;
          pts(10, b.x, b.y - 40);
          o.son('clic');
        }
      }
      for (const c of cibles) {
        if (c.baissee) continue;
        if (chocSegment(b, c.x - 35, c.y, c.x + 35, c.y, 0.5, 8)) {
          c.baissee = true;
          pts(50, c.x, c.y - 50);
          o.son('objet');
          if (cibles.every((x) => x.baissee)) {
            pts(500, 500, 950);
            o.annonce('Cibles : +500 !');
            fete = 1.2;
            o.confettis(500, 1020, 70);
            ciblesRemise = 2;
          }
        }
      }
      for (const c of couloirs) {
        const dedans = Math.abs(b.x - c.x) < 45 && Math.abs(b.y - c.y) < 45;
        if (dedans && !c.dedans && !c.allume) {
          c.allume = true;
          pts(25, c.x, c.y + 60);
          if (couloirs.every((x) => x.allume)) {
            mult = Math.min(5, mult + 1);
            o.annonce(`Multiplicateur ×${mult} !`);
            fete = 2.5;
            o.pluie(100);
            o.flash('#ffd23f', 0.3);
            o.son('fin');
            for (const x of couloirs) x.allume = false;
            o.info(`Billes : ${'⚪'.repeat(billes)} · ×${mult}`);
          }
        }
        c.dedans = dedans;
      }
      for (const bt of batteurs) {
        const t = bout(bt);
        const ox = b.x - bt.px;
        const oy = b.y - bt.py;
        const angW = bt.sens === 1 ? bt.w : -bt.w;
        // vitesse du batteur au point le plus proche de la bille
        const svx = -angW * oy;
        const svy = angW * ox;
        const r = chocSegment(b, bt.px, bt.py, t.x, t.y, 0.3, 13, svx, svy);
        if (r && Math.abs(bt.w) > 1 && r.vn > 100) o.vibrer(10);
      }
      if (b.y > 1850) perdue();
      else if (b.x > 870 && b.y > 1690 && Math.hypot(b.vx, b.vy) < 60) Object.assign(b, { x: 905, y: 1720, vx: 0, vy: 0, etat: 'attente' });
    }

    function appui(p, oui) {
      const bt = batteurs[p.x < 500 ? 0 : 1];
      if (oui) {
        bt.appui.add(p.id);
        o.son('clic');
      } else for (const x of batteurs) x.appui.delete(p.id);
    }

    return {
      bas(p) {
        if (b.etat === 'attente') lancer();
        appui(p, true);
      },
      haut(p) {
        appui(p, false);
      },
      etape(dt) {
        const pas = 8;
        for (let i = 0; i < pas; i++) physique(dt / pas);
        for (const c of champis) c.flash = Math.max(0, c.flash - dt);
        for (const l of lancePierres) l.flash = Math.max(0, l.flash - dt);
        if (ciblesRemise > 0) {
          ciblesRemise -= dt;
          if (ciblesRemise <= 0) for (const c of cibles) c.baissee = false;
        }
      },
      dessiner(g, dt = 1 / 60) {
        const t = performance.now() / 1000;
        if (!plateau) plateau = dessinerPlateau();
        g.drawImage(plateau, 0, 0, 1000, 1800);
        if (fete > 0) fete -= dt;
        if (alerte > 0) alerte -= dt;
        const lueur = (x, y, r, couleur, a = 1) => {
          const d = g.createRadialGradient(x, y, 0, x, y, r);
          d.addColorStop(0, couleur);
          d.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = a;
          g.fillStyle = d;
          g.fillRect(x - r, y - r, r * 2, r * 2);
          g.globalAlpha = 1;
        };
        g.globalCompositeOperation = 'lighter';
        // Guirlande de lumières le long de l'arche : chenillard, arc-en-ciel en fête, rouge quand la bille tombe
        for (let i = 0; i < ARCHE.length; i++) {
          const [x, y] = ARCHE[i];
          let a = 0.15 + 0.85 * Math.max(0, Math.cos((i / ARCHE.length) * Math.PI * 6 - t * 5));
          let c = i % 2 ? '#3ad1e6' : '#ff4d8d';
          if (fete > 0) {
            c = `hsl(${(i * 25 + t * 400) % 360}, 100%, 60%)`;
            a = 1;
          } else if (alerte > 0) {
            c = '#ff2020';
            a = Math.sin(t * 25) > 0 ? 1 : 0.2;
          }
          lueur(x, y, 26, c, a);
        }
        // Couloirs du haut (T, A, B) : allumés = gagnés ; sinon, ils clignotent doucement pour attirer la bille
        couloirs.forEach((c, i) => {
          const a = c.allume ? 1 : 0.25 + 0.2 * Math.sin(t * 4 + i);
          lueur(c.x, c.y, c.allume ? 70 : 40, '#ffd23f', a);
        });
        // Flèches vers les cibles, multiplicateur, bille sauvée
        FLECHES.forEach((f, i) => lueur(f.x, f.y, 46, f.couleur, cibles[i].baissee ? 1 : 0.25 + 0.6 * Math.max(0, Math.sin(t * 6 - i))));
        MULTI.forEach((m, i) => lueur(m.x, m.y, 50, '#ffd23f', mult >= i + 2 ? 1 : 0.12));
        if (b.etat === 'jeu' && !b.sauvee && o.t - b.depuis < 4) lueur(500, 1440, 70, '#7bf1a8', Math.sin(t * 12) > 0 ? 1 : 0.3);
        g.globalCompositeOperation = 'source-over';
        // Textes des inserts (par-dessus la lumière)
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '900 34px system-ui';
        couloirs.forEach((c, i) => {
          g.fillStyle = c.allume ? '#3a2500' : 'rgba(255,255,255,0.55)';
          g.fillText('TAB'[i], c.x, c.y + 1);
        });
        g.font = '900 30px system-ui';
        MULTI.forEach((m, i) => {
          g.fillStyle = mult >= i + 2 ? '#3a2500' : 'rgba(255,255,255,0.35)';
          g.fillText(`×${i + 2}`, m.x, m.y + 1);
        });
        // Lance-pierres : plastique translucide + caoutchouc qui s'illumine au choc
        for (const l of lancePierres) {
          const tri = l.x1 < 500 ? [[l.x1, l.y1], [l.x2, l.y2], [l.x1 + 4, l.y2 - 70]] : [[l.x1, l.y1], [l.x2, l.y2], [l.x1 - 4, l.y2 - 70]];
          const pl = g.createLinearGradient(l.x1, l.y1, l.x2, l.y2);
          pl.addColorStop(0, l.flash ? '#fff' : 'rgba(255,159,28,0.85)');
          pl.addColorStop(1, l.flash ? '#ffd23f' : 'rgba(255,77,141,0.85)');
          g.fillStyle = pl;
          g.beginPath();
          g.moveTo(...tri[0]);
          g.lineTo(...tri[1]);
          g.lineTo(...tri[2]);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.5)';
          g.lineWidth = 3;
          g.stroke();
          g.lineCap = 'round';
          g.strokeStyle = l.flash ? '#fff' : '#1b1b1b';
          g.lineWidth = 14;
          g.beginPath();
          g.moveTo(l.x1, l.y1);
          g.lineTo(l.x2, l.y2);
          g.stroke();
          if (l.flash) {
            g.globalCompositeOperation = 'lighter';
            lueur((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, 120, '#ff9f1c');
            g.globalCompositeOperation = 'source-over';
          }
        }
        // Cibles tombantes : petits blocs en relief ; baissées = une simple fente
        for (const c of cibles) {
          if (c.baissee) {
            g.fillStyle = '#05070f';
            g.fillRect(c.x - 36, c.y - 4, 72, 8);
            continue;
          }
          g.fillStyle = 'rgba(0,0,0,0.4)';
          g.fillRect(c.x - 34, c.y + 6, 72, 18);
          const cb = g.createLinearGradient(0, c.y - 16, 0, c.y + 16);
          cb.addColorStop(0, '#fff3b0');
          cb.addColorStop(0.5, '#ffd23f');
          cb.addColorStop(1, '#b8860b');
          g.fillStyle = cb;
          rondRect(g, c.x - 36, c.y - 16, 72, 30, 6);
          g.fill();
          g.fillStyle = '#7a4a00';
          g.beginPath();
          g.arc(c.x, c.y - 1, 7, 0, Math.PI * 2);
          g.fill();
        }
        // Champignons : jupe lumineuse, anneau chromé, chapeau bombé ; ils gonflent quand on les touche
        for (const c of champis) {
          const k = 1 + c.flash * 1.2;
          const r = c.r * k;
          g.globalCompositeOperation = 'lighter';
          lueur(c.x, c.y, r * 2.1, c.couleur, c.flash ? 1 : 0.45 + 0.15 * Math.sin(t * 3 + c.x));
          g.globalCompositeOperation = 'source-over';
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.beginPath();
          g.ellipse(c.x + 8, c.y + 12, r * 1.05, r, 0, 0, Math.PI * 2);
          g.fill();
          const anneau = g.createLinearGradient(c.x - r, c.y - r, c.x + r, c.y + r);
          anneau.addColorStop(0, '#ffffff');
          anneau.addColorStop(0.5, '#8d93a8');
          anneau.addColorStop(1, '#2a2e3d');
          g.fillStyle = anneau;
          g.beginPath();
          g.arc(c.x, c.y, r, 0, Math.PI * 2);
          g.fill();
          const chapeau = g.createRadialGradient(c.x - r * 0.3, c.y - r * 0.35, r * 0.05, c.x, c.y, r * 0.85);
          chapeau.addColorStop(0, '#ffffff');
          chapeau.addColorStop(0.35, c.flash ? '#fff6c0' : c.clair);
          chapeau.addColorStop(1, c.flash ? '#ffd23f' : c.couleur);
          g.fillStyle = chapeau;
          g.beginPath();
          g.arc(c.x, c.y, r * 0.82, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = 'rgba(0,0,0,0.55)';
          g.font = `900 ${Math.round(24 * k)}px system-ui`;
          g.fillText('100', c.x, c.y + 3);
        }
        // Batteurs : forme effilée, couleur du joueur, caoutchouc blanc, axe chromé
        for (const bt of batteurs) {
          const tb = bout(bt);
          const nx = -Math.sin(tb.ang);
          const ny = Math.cos(tb.ang);
          g.fillStyle = 'rgba(0,0,0,0.4)';
          batteur(g, bt.px + 8, bt.py + 12, tb.x + 8, tb.y + 12, nx, ny, 26, 13);
          g.fill();
          const fb = g.createLinearGradient(bt.px - nx * 26, bt.py - ny * 26, bt.px + nx * 26, bt.py + ny * 26);
          fb.addColorStop(0, '#fff');
          fb.addColorStop(0.45, o.couleur);
          fb.addColorStop(1, '#222');
          g.fillStyle = fb;
          batteur(g, bt.px, bt.py, tb.x, tb.y, nx, ny, 26, 13);
          g.fill();
          g.strokeStyle = '#fafafa';
          g.lineWidth = 5;
          g.stroke();
          const ax = g.createRadialGradient(bt.px - 4, bt.py - 4, 1, bt.px, bt.py, 11);
          ax.addColorStop(0, '#fff');
          ax.addColorStop(1, '#555');
          g.fillStyle = ax;
          g.beginPath();
          g.arc(bt.px, bt.py, 10, 0, Math.PI * 2);
          g.fill();
        }
        // Ressort du lanceur (il se comprime pendant l'attente)
        const comp = b.etat === 'attente' ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
        g.strokeStyle = '#c9ccd6';
        g.lineWidth = 4;
        g.beginPath();
        for (let i = 0; i <= 10; i++) g.lineTo(i % 2 ? 890 : 920, 1745 + i * (3.5 - comp * 1.5));
        g.stroke();
        g.fillStyle = '#e63946';
        rondRect(g, 880, 1736 + comp * 10, 50, 12, 4);
        g.fill();
        // Traînée puis bille chromée
        traine.push({ x: b.x, y: b.y });
        if (traine.length > 8) traine.shift();
        const vit = Math.hypot(b.vx, b.vy);
        if (b.etat === 'jeu' && vit > 900) {
          g.globalCompositeOperation = 'lighter';
          traine.forEach((p, i) => {
            g.globalAlpha = (i / traine.length) * 0.35;
            g.fillStyle = o.couleur;
            g.beginPath();
            g.arc(p.x, p.y, RB * (0.4 + (0.6 * i) / traine.length), 0, Math.PI * 2);
            g.fill();
          });
          g.globalAlpha = 1;
          g.globalCompositeOperation = 'source-over';
        }
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath();
        g.ellipse(b.x + 6, b.y + 9, RB, RB * 0.9, 0, 0, Math.PI * 2);
        g.fill();
        const r = g.createRadialGradient(b.x - 7, b.y - 8, 1, b.x, b.y, RB);
        r.addColorStop(0, '#ffffff');
        r.addColorStop(0.3, '#dfe3ee');
        r.addColorStop(0.65, '#6b7088');
        r.addColorStop(0.85, '#c7a6ff');
        r.addColorStop(1, '#262a3a');
        g.fillStyle = r;
        g.beginPath();
        g.arc(b.x, b.y, RB, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath();
        g.ellipse(b.x - 7, b.y - 9, 5, 3, -0.6, 0, Math.PI * 2);
        g.fill();
        // Tablier : billes restantes
        g.font = '900 30px system-ui';
        g.fillStyle = '#ffd23f';
        g.fillText(`BILLES ${'●'.repeat(Math.max(0, billes))}`, 470, 1700);
        if (b.etat === 'attente') {
          g.fillStyle = `rgba(255,255,255,${0.65 + 0.35 * Math.sin(t * 5)})`;
          g.font = 'bold 40px system-ui';
          g.fillText('Touche l’écran pour lancer la bille', 470, 1645);
        }
        g.fillStyle = 'rgba(255,255,255,0.4)';
        g.font = 'bold 30px system-ui';
        g.fillText('◀ batteur gauche', 230, 1775);
        g.fillText('batteur droit ▶', 690, 1775);
      },
    };
  },
});

