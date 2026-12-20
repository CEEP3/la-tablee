// Le Stand de tir : trois rangées de cibles qui défilent ; on touche pour tirer. Six bouchons, puis on recharge.
import { arcade, emoji } from './arcade.js';

const RANGEES = [
  { y: 520, vitesse: 230 },
  { y: 860, vitesse: -330 },
  { y: 1200, vitesse: 430 },
];
const TYPES = [
  { e: '🦆', p: 10, r: 62, poids: 55 },
  { e: '🎯', p: 25, r: 46, poids: 22 },
  { e: '⭐', p: 50, r: 40, poids: 8 },
  { e: '💣', p: -30, r: 55, poids: 15 },
];
const CHARGEUR = 6;

export const creer = arcade({
  emoji: '🦆',
  fond: '#3c1642',
  unite: 'points',
  temps: 40,
  partie(o) {
    const cibles = [];
    let balles = CHARGEUR;
    let recharge = 0;
    const impacts = [];
    let id = 0;
    let bouton;

    function tirerType() {
      let r = o.hasard() * 100;
      for (const t of TYPES) if ((r -= t.poids) < 0) return t;
      return TYPES[0];
    }
    function ajouterCible(k, x) {
      const rg = RANGEES[k];
      const t = tirerType();
      cibles.push({ id: id++, k, x, y: rg.y, t, tombe: 0 });
    }
    RANGEES.forEach((rg, k) => {
      for (let x = 80; x < 1000; x += 260 + o.hasard() * 120) ajouterCible(k, x);
    });

    function majBouton() {
      bouton.textContent = recharge > 0 ? '⏳ Recharge…' : `🔫 ${'●'.repeat(balles)}${'○'.repeat(CHARGEUR - balles)}  Recharger`;
    }
    bouton = o.bouton('', () => {
      if (recharge > 0 || balles === CHARGEUR) return;
      recharge = 0.8;
      o.son('objet');
      majBouton();
    }, 'btn-large');
    majBouton();

    return {
      bas(p) {
        if (recharge > 0) return;
        if (balles <= 0) {
          o.flotter('Recharge !', p.x, p.y, '#ff5a5f');
          o.son('faux');
          return;
        }
        balles--;
        majBouton();
        o.son('tir');
        impacts.push({ x: p.x, y: p.y, t: 0 });
        // la cible la plus en avant sous le doigt
        const touchees = cibles.filter((c) => !c.tombe && Math.hypot(c.x - p.x, c.y - 40 - p.y) < c.t.r + 18);
        const c = touchees.sort((a, b) => b.k - a.k)[0];
        if (c) {
          c.tombe = 0.01;
          o.ajouter(c.t.p, c.x, c.y - 100);
          o.son(c.t.p > 0 ? 'pop' : 'boum');
          o.vibrer(c.t.p > 0 ? 20 : [80, 40, 80]);
          if (c.t.p > 0) o.etincelles(c.x, c.y - 40, '#ffd23f', 14, 500);
          else {
            o.etincelles(c.x, c.y - 40, '#ff7b00', 40, 900);
            o.flash('#ff4d6d', 0.45);
            o.secousse(26);
          }
          if (c.t.p === 50) {
            o.annonce('⭐ Étoile !', 800);
            o.confettis(c.x, c.y - 40, 50);
          }
        }
      },
      etape(dt) {
        const acc = 1 + Math.min(0.8, o.t / 60);
        for (const c of cibles) {
          c.x += RANGEES[c.k].vitesse * acc * dt;
          if (c.tombe) c.tombe += dt;
        }
        for (let i = cibles.length - 1; i >= 0; i--) {
          const c = cibles[i];
          const sort = RANGEES[c.k].vitesse > 0 ? c.x > 1100 : c.x < -100;
          if (sort || c.tombe > 0.5) cibles.splice(i, 1);
        }
        // de nouvelles cibles entrent par le côté
        RANGEES.forEach((rg, k) => {
          const deRangee = cibles.filter((c) => c.k === k);
          const entree = rg.vitesse > 0 ? -90 : 1090;
          const plusProche = deRangee.reduce((m, c) => Math.min(m, Math.abs(c.x - entree)), 9999);
          if (plusProche > 230 + o.hasard() * 200) ajouterCible(k, entree);
        });
        if (recharge > 0) {
          recharge -= dt;
          if (recharge <= 0) {
            balles = CHARGEUR;
            majBouton();
          }
        }
        for (const x of impacts) x.t += dt;
        while (impacts.length && impacts[0].t > 0.3) impacts.shift();
      },
      dessiner(g) {
        const f = g.createLinearGradient(0, 0, 0, 1800);
        f.addColorStop(0, '#2b0f3a');
        f.addColorStop(1, '#5c2a6b');
        g.fillStyle = f;
        g.fillRect(0, 0, 1000, 1800);
        // rideaux
        g.fillStyle = '#b5179e';
        for (let x = 0; x < 1000; x += 60) {
          g.beginPath();
          g.moveTo(x, 0);
          g.quadraticCurveTo(x + 30, 200, x + 60, 0);
          g.fill();
        }
        // rangées : tringles et vagues
        RANGEES.forEach((rg, k) => {
          g.fillStyle = '#d4a373';
          g.fillRect(0, rg.y + 30, 1000, 16);
          g.fillStyle = k === 1 ? '#219ebc' : '#023047';
          g.beginPath();
          g.moveTo(0, rg.y + 110);
          for (let x = 0; x <= 1000; x += 50) g.lineTo(x, rg.y + 60 + Math.sin((x + o.t * 200 * (k % 2 ? -1 : 1)) / 50) * 12);
          g.lineTo(1000, rg.y + 110);
          g.fill();
        });
        for (const c of cibles) {
          const chute = c.tombe ? Math.min(1, c.tombe * 3) : 0;
          g.save();
          g.translate(c.x, c.y);
          g.scale(1, 1 - chute);
          g.fillStyle = '#8d6e63';
          g.fillRect(-5, 0, 10, 50);
          emoji(g, c.t.e, 0, -40, c.t.r * 2);
          g.restore();
        }
        for (const x of impacts) {
          g.strokeStyle = `rgba(255,230,120,${1 - x.t / 0.3})`;
          g.lineWidth = 6;
          g.beginPath();
          g.arc(x.x, x.y, 20 + x.t * 120, 0, Math.PI * 2);
          g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.font = 'bold 34px system-ui';
        g.textAlign = 'center';
        g.fillText('🦆 10   🎯 25   ⭐ 50   💣 −30', 500, 1450);
      },
    };
  },
});
