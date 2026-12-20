// Le bowling en 3D (Three.js) : la piste, les quilles, la boule, et une caméra qui suit la boule
// puis s'arrête devant les quilles pour voir le carnage. La physique reste dans bowling.js (vue de dessus) :
// x du jeu → X, y du jeu → Z (vers le joueur), et la hauteur en Y.
// Renvoie null si le téléphone ne sait pas faire de 3D (on garde alors la vue du dessus).

const HQ = 138; // hauteur d'une quille
const PROFIL = [[0, 0], [11, 0], [15, 7], [21, 22], [24, 38], [22, 52], [15, 66], [11.5, 78], [12.5, 90], [13.5, 102], [11, 116], [7, 128], [3, 135], [0, 138]];

export async function sceneBowling(canvas, couleur) {
  let T;
  let rendu;
  try {
    T = await import('../vendor/trois.js');
    rendu = new T.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  rendu.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  rendu.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  scene.background = new T.Color('#0d0718');
  scene.fog = new T.Fog('#0d0718', 1800, 4200);
  const camera = new T.PerspectiveCamera(52, 1, 5, 6000);
  scene.add(new T.HemisphereLight('#ffe8d0', '#2a1640', 1.1));
  const soleil = new T.DirectionalLight('#ffffff', 1.4);
  soleil.position.set(200, 900, 1200);
  scene.add(soleil);
  // projecteurs au-dessus des quilles
  for (const x of [-180, 180]) {
    const spot = new T.PointLight('#fff2d6', 2.2, 900, 1.2);
    spot.position.set(x, 380, 330);
    scene.add(spot);
  }

  function texture(l, h, dessin, repete = false) {
    const cv = document.createElement('canvas');
    cv.width = l;
    cv.height = h;
    dessin(cv.getContext('2d'), l, h);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    if (repete) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  // ——— Piste en bois : planches, flèches, points, ligne de faute ———
  const LONG = 1900; // de z = 0 (fond) à z = 1900 (zone d'élan)
  const texPiste = texture(256, 2048, (g, l, h) => {
    const k = h / LONG;
    for (let i = 0; i < 20; i++) {
      const teinte = 30 + ((i * 7) % 5) * 2;
      g.fillStyle = `hsl(${teinte}, 62%, ${66 + ((i * 13) % 7)}%)`;
      g.fillRect((i * l) / 20, 0, l / 20 + 1, h);
      g.fillStyle = 'rgba(90,50,20,0.18)';
      g.fillRect((i * l) / 20, 0, 1, h);
    }
    // reflet verni
    const vernis = g.createLinearGradient(0, 0, l, 0);
    vernis.addColorStop(0, 'rgba(255,255,255,0)');
    vernis.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    vernis.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = vernis;
    g.fillRect(0, 0, l, h);
    g.fillStyle = '#7a1e10';
    for (let i = 0; i < 7; i++) {
      const x = l * (0.14 + i * 0.12);
      const y = (1180 - Math.abs(i - 3) * 30) * k;
      g.beginPath();
      g.moveTo(x, y - 26);
      g.lineTo(x - 8, y + 8);
      g.lineTo(x + 8, y + 8);
      g.fill();
    }
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(l * (0.1 + i * 0.1), 1350 * k, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#c0392b';
    g.fillRect(0, 1440 * k, l, 6);
    // zone d'élan plus claire
    g.fillStyle = 'rgba(255,240,210,0.25)';
    g.fillRect(0, 1446 * k, l, h - 1446 * k);
  });
  const piste = new T.Mesh(new T.PlaneGeometry(500, LONG), new T.MeshStandardMaterial({ map: texPiste, roughness: 0.25, metalness: 0.05 }));
  piste.rotation.x = -Math.PI / 2;
  piste.position.set(0, 0, LONG / 2);
  scene.add(piste);

  // Pistes voisines (même texture, un peu plus sombres) pour l'ambiance
  for (const dx of [-720, 720, -1440, 1440]) {
    const v = new T.Mesh(new T.PlaneGeometry(500, LONG), new T.MeshStandardMaterial({ map: texPiste, roughness: 0.4, color: '#9a8f88' }));
    v.rotation.x = -Math.PI / 2;
    v.position.set(dx, 0, LONG / 2);
    scene.add(v);
  }
  // Sol, gouttières, séparateurs lumineux
  const sol = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: '#1a1028', roughness: 0.9 }));
  sol.rotation.x = -Math.PI / 2;
  sol.position.set(0, -12, 1500);
  scene.add(sol);
  const matGouttiere = new T.MeshStandardMaterial({ color: '#4a4f5c', metalness: 0.6, roughness: 0.35, side: T.DoubleSide });
  for (const dx of [-720, 0, 720]) {
    for (const cote of [-1, 1]) {
      const gout = new T.Mesh(new T.CylinderGeometry(28, 28, LONG - 450, 16, 1, true, 0, Math.PI), matGouttiere);
      gout.rotation.x = Math.PI / 2;
      gout.rotation.y = Math.PI / 2;
      gout.position.set(dx + cote * 278, 0, (LONG - 450) / 2);
      scene.add(gout);
    }
    for (const cote of [-1, 1]) {
      const sep = new T.Mesh(new T.BoxGeometry(30, 14, LONG), new T.MeshStandardMaterial({ color: '#2b2440' }));
      sep.position.set(dx + cote * 322, 2, LONG / 2);
      scene.add(sep);
      const neon = new T.Mesh(new T.BoxGeometry(6, 4, LONG), new T.MeshBasicMaterial({ color: cote < 0 ? '#ff4d8d' : '#3ad1e6' }));
      neon.position.set(dx + cote * 322, 11, LONG / 2);
      scene.add(neon);
    }
  }
  // Fond : fosse noire, cache décoré au-dessus des quilles
  const fosse = new T.Mesh(new T.BoxGeometry(2400, 500, 40), new T.MeshBasicMaterial({ color: '#050208' }));
  fosse.position.set(0, 100, -20);
  scene.add(fosse);
  const texCache = texture(1024, 256, (g, l, h) => {
    const f = g.createLinearGradient(0, 0, l, h);
    f.addColorStop(0, '#3a0ca3');
    f.addColorStop(0.5, '#7209b7');
    f.addColorStop(1, '#f72585');
    g.fillStyle = f;
    g.fillRect(0, 0, l, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${0.15 + (i % 5) * 0.08})`;
      g.beginPath();
      g.arc((i * 97) % l, (i * 53) % h, 2 + (i % 4), 0, Math.PI * 2);
      g.fill();
    }
    g.font = '900 120px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.strokeStyle = '#ffd23f';
    g.strokeText('LA TABLÉE', l / 2, h / 2 + 6);
    g.fillStyle = '#fff';
    g.fillText('LA TABLÉE', l / 2, h / 2 + 6);
  });
  for (const dx of [-720, 0, 720]) {
    const cache = new T.Mesh(new T.PlaneGeometry(680, 170), new T.MeshBasicMaterial({ map: texCache, color: dx ? '#888' : '#fff' }));
    cache.position.set(dx, 340, 30);
    scene.add(cache);
  }

  // ——— Quilles ———
  const geoQuille = new T.LatheGeometry(PROFIL.map(([r, y]) => new T.Vector2(r, y)), 28);
  const matQuille = new T.MeshStandardMaterial({ color: '#fbfbf6', roughness: 0.25, metalness: 0.02 });
  const matBande = new T.MeshStandardMaterial({ color: '#d62828', roughness: 0.3 });
  const geoBande = new T.TorusGeometry(12.3, 1.8, 8, 28);
  const geoOmbre = new T.CircleGeometry(1, 24);
  geoOmbre.rotateX(-Math.PI / 2);
  const matOmbre = new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false });
  const reserve = [];
  for (let i = 0; i < 10; i++) {
    const q = new T.Group();
    const corps = new T.Group();
    corps.add(new T.Mesh(geoQuille, matQuille));
    for (const y of [93, 100]) {
      const b = new T.Mesh(geoBande, matBande);
      b.rotation.x = Math.PI / 2;
      b.position.y = y;
      corps.add(b);
    }
    corps.rotation.order = 'YXZ';
    q.add(corps);
    const ombre = new T.Mesh(geoOmbre, matOmbre);
    ombre.scale.setScalar(26);
    ombre.position.y = 0.5;
    q.add(ombre);
    q.corps = corps;
    q.ombre = ombre;
    q.chute = 0;
    scene.add(q);
    reserve.push(q);
  }

  // ——— Boule ———
  const texBoule = (couleur) => texture(512, 256, (g, l, h) => {
    const f = g.createLinearGradient(0, 0, l, h);
    f.addColorStop(0, couleur);
    f.addColorStop(0.5, '#ffffff');
    f.addColorStop(0.55, couleur);
    f.addColorStop(1, '#111');
    g.fillStyle = f;
    g.fillRect(0, 0, l, h);
    g.globalAlpha = 0.35;
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = i % 2 ? '#fff' : '#000';
      g.lineWidth = 6 + (i % 4) * 4;
      g.beginPath();
      g.moveTo((i * 61) % l, 0);
      g.bezierCurveTo(l * 0.3, h * 0.4, l * 0.7, h * 0.6, (i * 113) % l, h);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#0a0a0a';
    for (const [x, y] of [[0.47, 0.35], [0.53, 0.35], [0.5, 0.48]]) {
      g.beginPath();
      g.ellipse(x * l, y * h, 10, 14, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
  const boule = new T.Mesh(new T.SphereGeometry(40, 40, 28), new T.MeshStandardMaterial({ map: texBoule(couleur), roughness: 0.12, metalness: 0.25 }));
  scene.add(boule);
  const ombreBoule = new T.Mesh(geoOmbre, matOmbre);
  ombreBoule.scale.setScalar(44);
  scene.add(ombreBoule);
  let roule = 0;
  let precZ = null;
  let precX = null;

  const cam = { x: 0, y: 215, z: 1990, vx: 0, vy: 40, vz: 350 };

  return {
    redimensionner(W, H) {
      rendu.setSize(W, H, false);
      camera.aspect = W / H;
      // téléphone en hauteur : on élargit le champ pour voir toute la largeur de la piste
      const vertical = (2 * Math.atan(Math.tan((38 * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
      camera.fov = Math.min(74, Math.max(50, vertical));
      camera.updateProjectionMatrix();
    },
    rendre({ b, quilles, dt }) {
      // quilles : tombées = elles basculent dans le sens où elles partent
      reserve.forEach((q, i) => {
        const p = quilles[i];
        q.visible = !!p && p.y > 50;
        if (!q.visible) return;
        q.position.set(p.x - 500, 0, p.y);
        if (p.tombee) q.chute = Math.min(1, q.chute + dt * 4);
        else q.chute = 0;
        q.corps.rotation.y = -(p.ang || 0);
        q.corps.rotation.z = -q.chute * (Math.PI / 2 - 0.15);
        q.corps.position.y = q.chute * 18;
        q.ombre.visible = q.chute < 0.5;
      });
      // boule (dans la gouttière, elle descend un peu)
      const gout = b.gouttiere ? -18 : 0;
      const enFosse = b.y < 90;
      boule.visible = !enFosse;
      boule.position.set(b.x - 500, 40 + gout, b.y);
      if (precZ !== null) {
        roule += (precZ - b.y) / 40;
        boule.rotation.x = -roule;
        boule.rotation.z = (b.x - precX) / 40 + boule.rotation.z;
      }
      precZ = b.y;
      precX = b.x;
      ombreBoule.position.set(b.x - 500, 0.6 + gout, b.y);
      ombreBoule.visible = !enFosse;
      // caméra : derrière la boule, puis elle s'arrête et regarde les quilles
      let voulu;
      if (b.etat === 'pret') voulu = { x: (b.x - 500) * 0.6, y: 215, z: b.y + 430, vx: (b.x - 500) * 0.25, vy: 20, vz: 300 };
      else if (b.etat === 'roule' && b.y > 900) voulu = { x: (b.x - 500) * 0.8, y: 140, z: b.y + 340, vx: (b.x - 500) * 0.5, vy: 30, vz: b.y - 600 };
      else voulu = { x: 0, y: 230, z: 1200, vx: 0, vy: 40, vz: 280 };
      const k = Math.min(1, dt * (b.etat === 'roule' ? 9 : 3.5));
      for (const c of Object.keys(cam)) cam[c] += (voulu[c] - cam[c]) * k;
      camera.position.set(cam.x, cam.y, cam.z);
      camera.lookAt(cam.vx, cam.vy, cam.vz);
      rendu.render(scene, camera);
    },
    // Couleur de la boule (celle du joueur qui lance).
    couleurBoule(c) {
      if (c === couleur) return;
      couleur = c;
      boule.material.map.dispose();
      boule.material.map = texBoule(c);
      boule.material.needsUpdate = true;
    },
    // Position à l'écran (0 → 1) d'un point du jeu.
    projeter(x, y, h) {
      const v = new T.Vector3(x - 500, h, y).project(camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    detruire() {
      rendu.dispose();
    },
  };
}
