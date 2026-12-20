// Petits sons fabriqués dans le navigateur (aucun fichier audio) : bips, fanfares, explosions.
let ctx = null;
let actif = localStorage.getItem('tablee:son') !== 'non';

export function sonActif() {
  return actif;
}
export function basculerSon() {
  actif = !actif;
  localStorage.setItem('tablee:son', actif ? 'oui' : 'non');
  return actif;
}

function audio() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Les navigateurs n'autorisent le son qu'après un premier toucher.
window.addEventListener('pointerdown', () => audio(), { once: true, passive: true });

function note(freq, debut, duree, type = 'sine', volume = 0.15, glisse = null) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + debut;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}

function bruit(duree, volume = 0.3) {
  const a = audio();
  if (!a) return;
  const n = Math.floor(a.sampleRate * duree);
  const tampon = a.createBuffer(1, n, a.sampleRate);
  const d = tampon.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = volume;
  s.buffer = tampon;
  s.connect(g).connect(a.destination);
  s.start();
}

const SONS = {
  clic: () => note(660, 0, 0.06, 'triangle', 0.08),
  bon: () => {
    note(660, 0, 0.12, 'triangle');
    note(990, 0.1, 0.2, 'triangle');
  },
  faux: () => note(220, 0, 0.3, 'sawtooth', 0.08, 140),
  tic: () => note(1200, 0, 0.03, 'square', 0.05),
  go: () => note(880, 0, 0.4, 'square', 0.1),
  pret: () => note(440, 0, 0.15, 'square', 0.08),
  fin: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.3, 'triangle', 0.12)),
  boum: () => {
    bruit(0.8, 0.5);
    note(90, 0, 0.6, 'sine', 0.3, 40);
  },
  objet: () => [880, 1100, 1320].forEach((f, i) => note(f, i * 0.05, 0.08, 'square', 0.05)),
  tir: () => note(700, 0, 0.25, 'sawtooth', 0.07, 200),
  aie: () => note(400, 0, 0.4, 'triangle', 0.15, 120),
  turbo: () => note(200, 0, 0.6, 'sawtooth', 0.06, 900),
  pop: () => note(500, 0, 0.08, 'sine', 0.12, 900),
  tour: () => [784, 988].forEach((f, i) => note(f, i * 0.1, 0.15, 'triangle', 0.1)),
};

export function son(nom) {
  if (!actif) return;
  try {
    SONS[nom]?.();
  } catch {
    /* son indisponible */
  }
}
