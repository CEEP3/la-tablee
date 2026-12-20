// Le Flipper : moitié gauche de l'écran = batteur gauche, moitié droite = batteur droit, toucher pour lancer la bille.
import { arcade, chocSegment } from './arcade.js';

const GRAV = 1500;
const RB = 20;
const LONG = 165;
const REPOS = 0.5;
const HAUT = -0.45;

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
      { x: 330, y: 580, r: 50, flash: 0 },
      { x: 670, y: 580, r: 50, flash: 0 },
      { x: 500, y: 790, r: 55, flash: 0 },
    ];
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
      dessiner(g) {
        const f = g.createLinearGradient(0, 0, 0, 1800);
        f.addColorStop(0, '#1b2a6b');
        f.addColorStop(1, '#0b1026');
        g.fillStyle = f;
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.font = '900 120px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`×${mult}`, 500, 1180);
        g.lineCap = 'round';
        g.strokeStyle = '#3ad1e6';
        g.shadowColor = '#3ad1e6';
        g.shadowBlur = 14;
        g.lineWidth = 10;
        for (const m of murs) {
          g.beginPath();
          g.moveTo(m.x1, m.y1);
          g.lineTo(m.x2, m.y2);
          g.stroke();
        }
        g.shadowBlur = 0;
        for (const c of couloirs) {
          g.fillStyle = c.allume ? '#ffd23f' : 'rgba(255,255,255,0.15)';
          g.beginPath();
          g.arc(c.x, c.y, 16, 0, Math.PI * 2);
          g.fill();
        }
        for (const c of champis) {
          g.fillStyle = c.flash ? '#fff' : '#ff4d8d';
          g.beginPath();
          g.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = c.flash ? '#ffd23f' : '#ffd1e3';
          g.beginPath();
          g.arc(c.x, c.y, c.r * 0.55, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#8a1c4a';
          g.font = 'bold 26px system-ui';
          g.fillText('100', c.x, c.y + 2);
        }
        for (const l of lancePierres) {
          g.strokeStyle = l.flash ? '#fff' : '#ff9f1c';
          g.lineWidth = 16;
          g.beginPath();
          g.moveTo(l.x1, l.y1);
          g.lineTo(l.x2, l.y2);
          g.stroke();
        }
        for (const c of cibles) {
          if (c.baissee) continue;
          g.strokeStyle = '#ffd23f';
          g.lineWidth = 20;
          g.beginPath();
          g.moveTo(c.x - 35, c.y);
          g.lineTo(c.x + 35, c.y);
          g.stroke();
        }
        for (const bt of batteurs) {
          const t = bout(bt);
          g.strokeStyle = '#fff';
          g.lineWidth = 30;
          g.beginPath();
          g.moveTo(bt.px, bt.py);
          g.lineTo(t.x, t.y);
          g.stroke();
          g.strokeStyle = o.couleur;
          g.lineWidth = 12;
          g.stroke();
        }
        // Lanceur
        g.fillStyle = '#555';
        g.fillRect(880, 1745, 50, 14);
        // Bille
        const r = g.createRadialGradient(b.x - 7, b.y - 7, 2, b.x, b.y, RB);
        r.addColorStop(0, '#fff');
        r.addColorStop(1, '#8a8fa3');
        g.fillStyle = r;
        g.beginPath();
        g.arc(b.x, b.y, RB, 0, Math.PI * 2);
        g.fill();
        if (b.etat === 'attente') {
          g.fillStyle = 'rgba(255,255,255,0.9)';
          g.font = 'bold 42px system-ui';
          g.fillText('Touche l’écran pour lancer la bille', 470, 1680);
        }
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.font = 'bold 34px system-ui';
        g.fillText('◀ batteur gauche', 230, 1760);
        g.fillText('batteur droit ▶', 700, 1790);
      },
    };
  },
});

