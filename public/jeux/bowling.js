// Le Bowling : la boule suit le doigt, on la lâche en glissant vers le haut. Une fin de geste en courbe donne de l'effet.
import { arcade, borner, chocDisques, freiner } from './arcade.js';

const X1 = 250; // bords de la piste
const X2 = 750;
const RB = 40; // rayon de la boule (assez grosse pour ne pas passer entre deux quilles)
const RQ = 24; // rayon d'une quille
const YB = 1560; // position de départ de la boule
const YFAUTE = 1440;
const RANGEES = [[0], [-55, 55], [-110, 0, 110], [-165, -55, 55, 165]];
const ORIGINES = RANGEES.flatMap((r, k) => r.map((dx) => ({ x: 500 + dx, y: 450 - k * 95 })));

export function totalBowling(lancers, n) {
  let s = 0;
  let i = 0;
  for (let f = 0; f < n && i < lancers.length; f++) {
    const a = lancers[i];
    const b = lancers[i + 1] ?? 0;
    const c = lancers[i + 2] ?? 0;
    if (a === 10) {
      s += 10 + b + c;
      i += 1;
    } else if (a + b === 10) {
      s += 10 + c;
      i += 2;
    } else {
      s += a + b;
      i += 2;
    }
  }
  return s;
}

export const creer = arcade({
  emoji: '🎳',
  fond: '#2b1b10',
  unite: 'points',
  partie(o) {
    const N = Math.max(3, Math.round(5 * o.facteur));
    const lancers = [];
    const marques = []; // par carreau : liste de symboles
    let carreau = 0;
    let boule = 0; // numéro de la boule dans le carreau
    let quilles = [];
    const b = { x: 500, y: YB, vx: 0, vy: 0, r: RB, m: 7, effet: 0, etat: 'pret', gouttiere: false, t: 0 };
    let doigt = null;

    function rack() {
      quilles = ORIGINES.map((q) => ({ x: q.x, y: q.y, ox: q.x, oy: q.y, vx: 0, vy: 0, r: RQ, m: 1, tombee: false, ang: 0, cetteFois: false }));
    }
    function remettre(touteLaRangee) {
      if (touteLaRangee) rack();
      else quilles = quilles.filter((q) => !q.tombee).map((q) => ({ ...q, x: q.ox, y: q.oy, vx: 0, vy: 0 }));
      Object.assign(b, { x: 500, y: YB, vx: 0, vy: 0, effet: 0, etat: 'pret', gouttiere: false, t: 0 });
    }
    rack();
    o.info(`Carreau 1/${N}`);

    function fin() {
      const tombees = quilles.filter((q) => q.tombee && q.cetteFois).length;
      for (const q of quilles) q.cetteFois = false;
      lancers.push(tombees);
      marques[carreau] = marques[carreau] || [];
      const m = marques[carreau];
      const debout = quilles.filter((q) => !q.tombee).length;
      const dernier = carreau === N - 1;
      let symbole = tombees ? String(tombees) : '–';
      const premier = m.length === 0 || (dernier && (m[m.length - 1] === 'X' || m[m.length - 1] === '/'));
      if (tombees === 10 && premier) {
        symbole = 'X';
        o.annonce('STRIKE ! 🎳');
        o.son('fin');
        o.vibrer([60, 40, 60]);
      } else if (debout === 0) {
        symbole = '/';
        o.annonce('SPARE !');
        o.son('bon');
      } else if (b.gouttiere && !tombees) o.annonce('Gouttière…', 1000);
      else o.flotter(`${tombees} quille${tombees > 1 ? 's' : ''}`, 500, 600);
      m.push(symbole);
      o.fixer(totalBowling(lancers, N));
      // Suite : carreau suivant, deuxième boule, ou boules de bonus au dernier carreau.
      let suivant = false;
      let nouvelleRangee = false;
      if (!dernier) {
        if (symbole === 'X' || m.length === 2) suivant = true;
        nouvelleRangee = suivant;
      } else {
        const bonus = m[0] === 'X' || m[1] === '/' || m[1] === 'X';
        if (m.length === 3 || (m.length === 2 && !bonus)) {
          o.fini();
          return;
        }
        nouvelleRangee = debout === 0;
      }
      if (suivant) {
        carreau++;
        if (carreau >= N) return o.fini();
        boule = 0;
      } else boule++;
      o.info(`Carreau ${carreau + 1}/${N}`);
      setTimeout(() => remettre(nouvelleRangee), 700);
      b.etat = 'attente';
    }

    function etape(dt) {
      if (b.etat === 'roule') {
        b.t += dt;
        const pas = 5;
        const h = dt / pas;
        for (let s = 0; s < pas; s++) {
          if (!b.gouttiere) {
            if (b.y < 1050) b.vx += b.effet * 700 * h; // la boule « mord » dans la deuxième moitié
            if (b.x < X1 || b.x > X2) {
              b.gouttiere = true;
              b.x = b.x < X1 ? X1 - 25 : X2 + 25;
              b.vx = 0;
            }
          }
          b.x += b.vx * h;
          b.y += b.vy * h;
          for (const q of quilles) {
            q.x += q.vx * h;
            q.y += q.vy * h;
            if (!b.gouttiere && chocDisques(b, q, 0.6)) o.son(q.tombee ? 'clic' : 'pop');
          }
          for (let i = 0; i < quilles.length; i++) for (let j = i + 1; j < quilles.length; j++) chocDisques(quilles[i], quilles[j], 0.75);
          for (const q of quilles) {
            freiner(q, h, 260, 1.2);
            if (!q.tombee && (Math.hypot(q.x - q.ox, q.y - q.oy) > 12 || Math.hypot(q.vx, q.vy) > 80)) {
              q.tombee = true;
              q.cetteFois = true;
              q.ang = Math.atan2(q.vy, q.vx);
            }
          }
        }
        const calme = quilles.every((q) => Math.hypot(q.vx, q.vy) < 15);
        if ((b.y < 60 && calme) || b.t > 5) fin();
      }
    }

    return {
      bas(p) {
        if (b.etat !== 'pret' || p.y < YFAUTE - 250) return;
        doigt = p.id;
      },
      bouge(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        b.x = borner(p.x, X1 + RB, X2 - RB);
        b.y = borner(p.y, YFAUTE + RB, 1700);
      },
      haut(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        doigt = null;
        if (p.vy > -450) {
          b.y = YB;
          return;
        }
        const v = borner(-p.vy * 0.85, 650, 2300);
        const ang = borner(Math.atan2(p.vx, -p.vy), -0.22, 0.22);
        b.vx = v * Math.sin(ang);
        b.vy = -v * Math.cos(ang);
        // effet : différence entre la direction de la fin du geste et celle du geste entier
        const c = p.chemin;
        const milieu = c[Math.floor(c.length * 0.5)] || c[0];
        const debut = c[0];
        const dFin = Math.atan2(p.x - milieu.x, -(p.y - milieu.y) || -1);
        const dTout = Math.atan2(p.x - debut.x, -(p.y - debut.y) || -1);
        b.effet = borner((dFin - dTout) * 2.2, -1, 1);
        b.etat = 'roule';
        b.t = 0;
        o.son('tir');
        o.vibrer(20);
      },
      dessiner(g) {
        // Piste en bois
        const bois = g.createLinearGradient(X1, 0, X2, 0);
        bois.addColorStop(0, '#d9a066');
        bois.addColorStop(0.5, '#f0c48a');
        bois.addColorStop(1, '#d9a066');
        g.fillStyle = '#1a0f08';
        g.fillRect(0, 0, 1000, o.H);
        g.fillStyle = '#3a3a44';
        g.fillRect(X1 - 50, 100, 50, 1700);
        g.fillRect(X2, 100, 50, 1700);
        g.fillStyle = bois;
        g.fillRect(X1, 100, X2 - X1, 1700);
        g.strokeStyle = 'rgba(120,70,30,0.25)';
        g.lineWidth = 2;
        for (let x = X1 + 25; x < X2; x += 25) {
          g.beginPath();
          g.moveTo(x, 100);
          g.lineTo(x, 1800);
          g.stroke();
        }
        g.fillStyle = '#0b0705';
        g.fillRect(X1 - 50, 0, X2 - X1 + 100, 100);
        // Flèches et ligne de faute
        g.fillStyle = 'rgba(140,40,20,0.7)';
        for (let i = 0; i < 7; i++) {
          const x = X1 + 70 + i * 60;
          const y = 1180 - Math.abs(i - 3) * 30;
          g.beginPath();
          g.moveTo(x, y - 22);
          g.lineTo(x - 10, y + 10);
          g.lineTo(x + 10, y + 10);
          g.fill();
        }
        g.fillStyle = '#c0392b';
        g.fillRect(X1, YFAUTE, X2 - X1, 6);
        // Quilles
        for (const q of quilles) {
          g.save();
          g.translate(q.x, q.y);
          if (q.tombee) {
            g.rotate(q.ang);
            g.fillStyle = 'rgba(0,0,0,0.25)';
            g.beginPath();
            g.ellipse(4, 6, 40, 16, 0, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#eee';
            g.beginPath();
            g.ellipse(0, 0, 40, 15, 0, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#d62828';
            g.fillRect(10, -14, 8, 28);
          } else {
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.beginPath();
            g.arc(5, 7, RQ, 0, Math.PI * 2);
            g.fill();
            const r = g.createRadialGradient(-6, -6, 2, 0, 0, RQ);
            r.addColorStop(0, '#fff');
            r.addColorStop(1, '#cfcfcf');
            g.fillStyle = r;
            g.beginPath();
            g.arc(0, 0, RQ, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#d62828';
            g.lineWidth = 5;
            g.beginPath();
            g.arc(0, 0, RQ - 7, 0, Math.PI * 2);
            g.stroke();
          }
          g.restore();
        }
        // Boule
        if (b.y > -40) {
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.beginPath();
          g.arc(b.x + 6, b.y + 8, RB, 0, Math.PI * 2);
          g.fill();
          const r = g.createRadialGradient(b.x - 12, b.y - 12, 4, b.x, b.y, RB);
          r.addColorStop(0, '#fff');
          r.addColorStop(0.25, o.couleur);
          r.addColorStop(1, '#111');
          g.fillStyle = r;
          g.beginPath();
          g.arc(b.x, b.y, RB, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#111';
          for (const [dx, dy] of [[-8, -10], [8, -10], [0, 6]]) {
            g.beginPath();
            g.arc(b.x + dx, b.y + dy, 5, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (b.etat === 'pret') {
          g.fillStyle = 'rgba(255,255,255,0.8)';
          g.font = 'bold 40px system-ui';
          g.textAlign = 'center';
          g.fillText('↑ Glisse vers le haut pour lancer', 500, 1380);
        }
        // Feuille de score
        const l = 1000 / N;
        for (let f = 0; f < N; f++) {
          g.fillStyle = f === carreau ? 'rgba(255,210,63,0.9)' : 'rgba(255,255,255,0.85)';
          g.fillRect(f * l + 4, 1715, l - 8, 75);
          g.fillStyle = '#222';
          g.font = 'bold 30px system-ui';
          g.textAlign = 'center';
          g.fillText((marques[f] || []).join(' '), f * l + l / 2, 1745);
          g.font = 'bold 26px system-ui';
          g.fillText(f < carreau || (f === carreau && b.etat === 'attente') ? String(totalBowling(lancers.slice(0), f + 1)) : '', f * l + l / 2, 1775);
        }
      },
      etape,
    };
  },
});
