// Le Jongleur : garder le ballon en l'air en le touchant. Toucher à gauche l'envoie à droite, et inversement.
import { arcade, emoji } from './arcade.js';

const R = 85;

export const creer = arcade({
  emoji: '🤹',
  fond: '#264653',
  unite: 'points',
  temps: 75,
  partie(o) {
    let essais = 3;
    let touches = 0;
    let record = 0;
    const b = { x: 500, y: 900, vx: 0, vy: 0, rot: 0, enJeu: false };
    let vent = 0;
    o.info(`Ballons : ${'⚽'.repeat(essais)}`);

    function remettre() {
      Object.assign(b, { x: 500, y: 900, vx: 0, vy: 0, enJeu: false });
      touches = 0;
      vent = 0;
    }

    return {
      bas(p) {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d > R * 1.6) return;
        if (!b.enJeu) b.enJeu = true;
        const gravite = 2000 + Math.min(1600, touches * 45);
        const dx = (b.x - p.x) / (R * 1.6);
        b.vy = -Math.sqrt(2 * gravite * (650 + o.hasard() * 150));
        b.vx = dx * 900 + (o.hasard() - 0.5) * 120;
        touches++;
        o.ajouter(10, b.x, b.y - 140);
        o.son(touches % 10 === 0 ? 'bon' : 'pop');
        o.onde(b.x, b.y, '#fff', R * 1.6);
        if (touches % 10 === 0) o.confettis(b.x, b.y, 50);
        o.vibrer(12);
        if (touches === 10) o.annonce('Ça chauffe !', 800);
        if (touches === 25) o.annonce('🔥 Incroyable !', 900);
        if (touches > 15) vent = Math.sin(o.t * 0.7) * Math.min(500, (touches - 15) * 25);
      },
      etape(dt) {
        if (!b.enJeu) return;
        const gravite = 2000 + Math.min(1600, touches * 45);
        b.vy += gravite * dt;
        b.vx += vent * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vx * dt * 0.02;
        if (b.x < R) (b.x = R), (b.vx = Math.abs(b.vx) * 0.8);
        if (b.x > 1000 - R) (b.x = 1000 - R), (b.vx = -Math.abs(b.vx) * 0.8);
        if (b.y < R + 140) (b.y = R + 140), (b.vy = Math.abs(b.vy) * 0.5);
        if (b.y > 1800 + R) {
          essais--;
          record = Math.max(record, touches);
          o.son('aie');
          o.vibrer([80, 40, 80]);
          if (essais <= 0) {
            o.info(`Record : ${record} touches`);
            return o.fini();
          }
          o.annonce(`${touches} touches ! Ballon suivant`, 1200);
          o.info(`Ballons : ${'⚽'.repeat(essais)} · record ${record}`);
          remettre();
        }
      },
      dessiner(g) {
        const f = g.createLinearGradient(0, 0, 0, 1800);
        f.addColorStop(0, '#264653');
        f.addColorStop(1, '#2a9d8f');
        g.fillStyle = f;
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.font = '900 300px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(touches), 500, 1000);
        if (vent) {
          g.fillStyle = 'rgba(255,255,255,0.5)';
          g.font = 'bold 40px system-ui';
          g.fillText(vent > 0 ? '💨 Vent →' : '← Vent 💨', 500, 260);
        }
        const ombre = Math.max(0.2, 1 - (1700 - b.y) / 1500);
        g.fillStyle = `rgba(0,0,0,${0.25 * ombre})`;
        g.beginPath();
        g.ellipse(b.x, 1720, R * ombre, 20 * ombre, 0, 0, Math.PI * 2);
        g.fill();
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        emoji(g, '⚽', 0, 0, R * 2.1);
        g.restore();
        if (!b.enJeu) {
          g.fillStyle = 'rgba(255,255,255,0.9)';
          g.font = 'bold 40px system-ui';
          g.fillText('Touche le ballon pour commencer', 500, 1150);
        }
      },
    };
  },
});
