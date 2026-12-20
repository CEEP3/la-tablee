// La Course du pouce / La Course secouée (écran) : couloirs de course et gros boutons.
import { el, etape, chrono, suivant, avatar } from '../outils/ui.js';
import { haut, scoresManche, badge } from './commun.js';

export function creer(racine, api0) {
  let pos = {};
  let monPas = 0; // pas comptés localement, envoyés par paquets
  let aEnvoyer = 0;
  let dernierCote = null;
  let envoi = null;
  let capteur = null;
  let enBoue = false;
  const arreter = () => {
    clearInterval(envoi);
    envoi = null;
    if (capteur) window.removeEventListener('devicemotion', capteur);
    capteur = null;
  };

  function dansBoue(v, p) {
    const f = p / v.distance;
    return v.boues.some(([a, b]) => f >= a && f <= b);
  }

  function dessinerCouloirs(v) {
    const piste = racine.querySelector('.piste-course');
    if (!piste) return;
    for (const id of v.coureurs) {
      const c = piste.querySelector(`[data-id="${id}"] .coureur`);
      if (c) c.style.left = `${4 + (92 * Math.min(v.distance, pos[id] || 0)) / v.distance}%`;
    }
  }

  return {
    detruire: arreter,
    flux(m) {
      if (m.type !== 'positions') return;
      pos = m.p;
      if (api0.moi && pos[api0.moi] !== undefined) monPas = Math.max(monPas, pos[api0.moi]);
      const v = racine.vue;
      if (v) dessinerCouloirs(v);
      const moi = api0.moi;
      if (v && moi) {
        const boue = dansBoue(v, monPas);
        if (boue !== enBoue) {
          enBoue = boue;
          racine.querySelector('.boutons-course')?.classList.toggle('boue', boue);
          const aide = racine.querySelector('.aide-boue');
          if (aide) aide.textContent = boue ? (v.mode === 'secoue' ? '🟫 Boue ! Secoue plus fort !' : '🟫 Boue ! Alterne gauche / droite !') : '';
        }
      }
    },
    maj(v, api) {
      api0 = api;
      racine.vue = v;
      const reconstruit = etape(racine, `${v.phase}-${v.num}`, (r) => {
        arreter();
        r.append(haut(v, v.mode === 'secoue' ? 'Course secouée' : 'Course du pouce'));
        if (v.phase !== 'resultat') {
          pos = v.pos || {};
          monPas = 0;
          aEnvoyer = 0;
          dernierCote = null;
          enBoue = false;
          r.append(
            el(
              'div',
              { class: 'piste-course' },
              v.coureurs.map((id) =>
                el(
                  'div',
                  { class: 'couloir' + (id === api.moi ? ' moi' : ''), dataset: { id } },
                  v.boues.map(([a, b]) => el('div', { class: 'boue', style: { left: `${4 + 92 * a}%`, width: `${92 * (b - a)}%` } })),
                  el('div', { class: 'arrivee' }),
                  el('span', { class: 'coureur' }, api.joueur(id)?.emoji || '🏃'),
                ),
              ),
            ),
          );
          if (v.phase === 'pret') r.append(el('div', { class: 'centre' }, el('p', { class: 'gros' }, 'À vos marques…'), chrono(v.depart, { grand: true })));
          if (api.participant && v.phase === 'course') {
            r.append(el('p', { class: 'centre aide-boue gros' }));
            if (v.mode === 'secoue') {
              r.append(el('p', { class: 'centre gros' }, '📳 SECOUE TON TÉLÉPHONE !'), el('div', { class: 'boutons-course' }, bouton('👈', 'g'), bouton('👉', 'd')));
              brancherSecousses();
            } else r.append(el('div', { class: 'boutons-course' }, bouton('👈', 'g'), bouton('👉', 'd')));
            envoi = setInterval(() => {
              if (aEnvoyer > 0) {
                api0.flux({ a: 'pas', n: aEnvoyer });
                aEnvoyer = 0;
              }
            }, 100);
            api.son('go');
          }
          if (api.participant && v.phase === 'pret' && v.mode === 'secoue') r.append(el('button', { class: 'btn btn-large', onclick: autoriserCapteur }, '📳 Autoriser les secousses'));
          r.append(el('div', { class: 'infos' }));
        } else {
          r.append(
            el(
              'section',
              { class: 'carte' },
              el(
                'ol',
                { class: 'scores' },
                v.classement.map((l) =>
                  el('li', { class: l.id === api.moi ? 'moi' : '' }, el('span', { class: 'rang' }, `${l.rang}`), badge(api, l.id), el('span', { class: 'petit' }, l.temps ? `${(l.temps / 1000).toFixed(2)} s` : `${Math.round((100 * l.pos) / v.distance)} %`), el('span', { class: 'pts' }, `+${l.points}`)),
                ),
              ),
            ),
            scoresManche(v, api),
            el('div', { class: 'centre' }, suivant(api)),
          );
        }
      });
      if (!reconstruit) dessinerCouloirs(v);
      const moiArrive = v.arrivees?.find((a) => a.id === api.moi);
      if (moiArrive && racine.querySelector('.boutons-course')) {
        arreter();
        racine.querySelector('.boutons-course').replaceWith(el('div', { class: 'fait' }, `🏁 Arrivé ${v.arrivees.indexOf(moiArrive) + 1}${v.arrivees.indexOf(moiArrive) ? 'e' : 'er'} en ${(moiArrive.temps / 1000).toFixed(2)} s !`));
        api.son('fin');
      }
      const infos = racine.querySelector('.infos');
      if (infos && v.phase === 'course') infos.replaceChildren(el('div', { class: 'centre' }, v.arrivees.length ? ['Fin dans ', chrono(v.fin)] : ''));
    },
  };

  function pas(cote, poids = 1) {
    const v = racine.vue;
    if (!v || v.phase !== 'course') return;
    if (dansBoue(v, monPas) && v.mode !== 'secoue') {
      if (cote === dernierCote) return; // dans la boue, il faut alterner
    }
    dernierCote = cote;
    const n = dansBoue(v, monPas) && v.mode === 'secoue' ? poids * 0.5 : poids;
    monPas += n;
    aEnvoyer += n;
    if (api0.moi) {
      pos[api0.moi] = monPas;
      dessinerCouloirs(v);
    }
  }

  function bouton(texte, cote) {
    const b = el('button', {}, texte);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pas(cote);
      api0.vibrer(8);
    });
    return b;
  }

  async function autoriserCapteur() {
    try {
      if (typeof DeviceMotionEvent?.requestPermission === 'function') await DeviceMotionEvent.requestPermission();
    } catch {
      /* refusé : on tapotera */
    }
  }

  function brancherSecousses() {
    let precedent = 0;
    let dernier = 0;
    capteur = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a) return;
      const force = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
      const t = performance.now();
      if (Math.abs(force - precedent) > 14 && t - dernier > 70) {
        dernier = t;
        pas(dernier % 2 ? 'g' : 'd', 1.5);
      }
      precedent = force;
    };
    window.addEventListener('devicemotion', capteur);
  }
}
