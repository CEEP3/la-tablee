// Le Grand Prix en 3D, sur le téléphone du pilote : caméra derrière le kart ou dans le kart.
// Ne fait que dessiner : la physique, les objets et les tours restent dans kart.js.
// Si le téléphone ne sait pas faire de 3D (WebGL), on renvoie null et kart.js garde la vue du dessus.

const EMOJIS = new Map();

export async function vue3D(canvas, c, infosCoureur) {
  let T;
  let rendu;
  try {
    T = await import('../vendor/trois.js');
    rendu = new T.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  rendu.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  const theme = c.def.theme;
  const L = c.largeur;
  const scene = new T.Scene();
  scene.background = new T.Color(theme.ciel);
  scene.fog = new T.Fog(theme.ciel, 450, 2100);
  const camera = new T.PerspectiveCamera(70, 1, 2, 2600);
  scene.add(new T.HemisphereLight(0xffffff, theme.sol, 1.4));
  const soleil = new T.DirectionalLight(0xffffff, 1.4);
  soleil.position.set(0.4, 1, 0.3);
  scene.add(soleil);

  // ——— Textures dessinées à la volée ———
  function texture(l, h, dessin, repete = true) {
    const cv = document.createElement('canvas');
    cv.width = l;
    cv.height = h;
    dessin(cv.getContext('2d'), l, h);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    if (repete) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  function grain(g, l, h, base, autre, n) {
    g.fillStyle = base;
    g.fillRect(0, 0, l, h);
    g.fillStyle = autre;
    let graine = 12345;
    const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      g.globalAlpha = 0.12 + hasard() * 0.2;
      g.fillRect(hasard() * l, hasard() * h, 1 + hasard() * 2, 1 + hasard() * 2);
    }
    g.globalAlpha = 1;
  }
  function emoji(e) {
    if (!EMOJIS.has(e)) {
      EMOJIS.set(e, texture(128, 128, (g) => {
        g.font = '100px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(e, 64, 72);
      }, false));
    }
    return EMOJIS.get(e);
  }
  const sprite = (e, taille) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: emoji(e), alphaTest: 0.4 }));
    s.scale.set(taille, taille, 1);
    return s;
  };

  // ——— Sol ———
  const cadre = c.cadre;
  const largeurSol = (cadre.maxX - cadre.minX) + 4000;
  const hauteurSol = (cadre.maxY - cadre.minY) + 4000;
  const texSol = texture(256, 256, (g, l, h) => grain(g, l, h, theme.sol, theme.sol2, 2500));
  texSol.repeat.set(largeurSol / 300, hauteurSol / 300);
  const sol = new T.Mesh(new T.PlaneGeometry(largeurSol, hauteurSol), new T.MeshLambertMaterial({ map: texSol }));
  sol.rotation.x = -Math.PI / 2;
  sol.position.set((cadre.minX + cadre.maxX) / 2, 0, (cadre.minY + cadre.maxY) / 2);
  scene.add(sol);

  // ——— Ruban qui suit la ligne centrale, entre deux décalages (de / a), à une hauteur donnée ———
  function ruban(de, a, hauteur, vParUnite, materiau) {
    const n = c.n;
    const pos = new Float32Array((n + 1) * 2 * 3);
    const uv = new Float32Array((n + 1) * 2 * 2);
    const index = [];
    for (let k = 0; k <= n; k++) {
      const i = k % n;
      const nx = -Math.sin(c.ang[i]);
      const ny = Math.cos(c.ang[i]);
      pos.set([c.x[i] + nx * de, hauteur, c.y[i] + ny * de, c.x[i] + nx * a, hauteur, c.y[i] + ny * a], k * 6);
      const v = k * 10 * vParUnite;
      uv.set([0, v, 1, v], k * 4);
      if (k < n) {
        const b = k * 2;
        index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    materiau.side = T.DoubleSide;
    const m = new T.Mesh(geo, materiau);
    scene.add(m);
    return m;
  }
  const texPiste = texture(128, 256, (g, l, h) => {
    grain(g, l, h, theme.piste, '#000', 1800);
    g.fillStyle = theme.ligne;
    g.globalAlpha = 0.75;
    g.fillRect(l / 2 - 3, 0, 6, h / 2);
    g.globalAlpha = 1;
  });
  ruban(-L / 2, L / 2, 0.6, 1 / 160, new T.MeshLambertMaterial({ map: texPiste }));
  const texBord = texture(16, 64, (g, l, h) => {
    g.fillStyle = theme.bord1;
    g.fillRect(0, 0, l, h / 2);
    g.fillStyle = theme.bord2;
    g.fillRect(0, h / 2, l, h / 2);
  });
  const matBord = new T.MeshLambertMaterial({ map: texBord });
  ruban(L / 2, L / 2 + 16, 1.2, 1 / 50, matBord);
  ruban(-L / 2 - 16, -L / 2, 1.2, 1 / 50, matBord.clone());

  // Ligne de départ en damier, et une arche au-dessus.
  const texDamier = texture(64, 256, (g) => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      g.fillRect(j * 16, i * 16, 16, 16);
    }
  }, false);
  const depart = new T.Mesh(new T.PlaneGeometry(24, L), new T.MeshBasicMaterial({ map: texDamier }));
  depart.rotation.x = -Math.PI / 2;
  depart.rotation.z = -c.ang[0];
  depart.position.set(c.x[0], 1.5, c.y[0]);
  scene.add(depart);
  const arche = new T.Group();
  const matArche = new T.MeshLambertMaterial({ color: theme.bord1 });
  for (const cote of [-1, 1]) {
    const pilier = new T.Mesh(new T.BoxGeometry(8, 90, 8), matArche);
    pilier.position.set(0, 45, cote * (L / 2 + 22));
    arche.add(pilier);
  }
  const bandeau = new T.Mesh(new T.BoxGeometry(10, 22, L + 52), new T.MeshLambertMaterial({ map: texDamier }));
  bandeau.position.y = 92;
  arche.add(bandeau);
  arche.position.set(c.x[0], 0, c.y[0]);
  arche.rotation.y = -c.ang[0];
  scene.add(arche);

  // Décor : les mêmes objets que la vue du dessus, debout, en plus grand.
  for (const d of c.deco) {
    const taille = d.t * 2.4;
    const s = sprite(d.e, taille);
    s.position.set(d.x, taille * 0.42, d.y);
    scene.add(s);
  }

  // ——— Boîtes à objets ———
  const texBoite = texture(64, 64, (g) => {
    g.fillStyle = 'rgba(190,140,255,0.9)';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 58, 58);
    g.fillStyle = '#fff';
    g.font = 'bold 44px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 32, 35);
  }, false);
  const matBoite = new T.MeshLambertMaterial({ map: texBoite, transparent: true, opacity: 0.9 });
  const geoBoite = new T.BoxGeometry(22, 22, 22);
  const boites = c.boites.map((b) => {
    const m = new T.Mesh(geoBoite, matBoite);
    m.position.set(b.x, 20, b.y);
    scene.add(m);
    return m;
  });

  // ——— Karts ———
  const geoRoue = new T.CylinderGeometry(6, 6, 5, 12);
  geoRoue.rotateX(Math.PI / 2);
  const matRoue = new T.MeshLambertMaterial({ color: 0x222222 });
  const matSiege = new T.MeshLambertMaterial({ color: 0x333333 });
  const matBouclier = new T.MeshBasicMaterial({ color: 0x3ad1e6, transparent: true, opacity: 0.3 });
  const matFlamme = new T.MeshBasicMaterial({ color: 0xff8c00, transparent: true, opacity: 0.85 });
  const karts = new Map();

  function etiquette(texte) {
    const t = texture(256, 64, (g) => {
      g.font = 'bold 34px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 7;
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.strokeText(texte, 128, 34);
      g.fillStyle = '#fff';
      g.fillText(texte, 128, 34);
    }, false);
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
    s.scale.set(48, 12, 1);
    s.renderOrder = 10;
    return s;
  }

  function nouveauKart(id, moi) {
    const j = infosCoureur(id);
    const kart = new T.Group();
    const corps = new T.Group(); // penche dans les virages
    kart.add(corps);
    const matCorps = new T.MeshLambertMaterial({ color: j.couleur });
    const caisse = new T.Mesh(new T.BoxGeometry(30, 7, 20), matCorps);
    caisse.position.y = 7;
    corps.add(caisse);
    const nez = new T.Mesh(new T.BoxGeometry(10, 5, 14), matCorps);
    nez.position.set(18, 6, 0);
    corps.add(nez);
    const aileron = new T.Mesh(new T.BoxGeometry(4, 3, 24), matSiege);
    aileron.position.set(-16, 14, 0);
    corps.add(aileron);
    const siege = new T.Mesh(new T.BoxGeometry(8, 10, 12), matSiege);
    siege.position.set(-6, 13, 0);
    corps.add(siege);
    for (const [x, z] of [[-11, -12], [11, -12], [-11, 12], [11, 12]]) {
      const r = new T.Mesh(geoRoue, matRoue);
      r.position.set(x, 6, z);
      kart.add(r);
    }
    const pilote = sprite(j.emoji, moi ? 18 : 26);
    pilote.position.set(-2, moi ? 21 : 25, 0);
    corps.add(pilote);
    const bouclier = new T.Mesh(new T.SphereGeometry(28, 16, 12), matBouclier);
    bouclier.position.y = 12;
    kart.add(bouclier);
    const flamme = new T.Mesh(new T.ConeGeometry(5, 22, 8), matFlamme);
    flamme.rotation.z = Math.PI / 2;
    flamme.position.set(-26, 8, 0);
    kart.add(flamme);
    if (!moi) {
      const nom = etiquette(j.pseudo);
      nom.position.y = 46;
      kart.add(nom);
    }
    scene.add(kart);
    const k = { kart, corps, bouclier, flamme, pilote };
    karts.set(id, k);
    return k;
  }

  function placerKart(id, o, moi, braquage = 0) {
    const k = karts.get(id) || nouveauKart(id, moi);
    k.vu = true;
    k.kart.position.set(o.x, 0, o.y);
    k.kart.rotation.y = -o.a;
    k.corps.rotation.x = braquage * 0.12;
    k.corps.rotation.y = -braquage * 0.12;
    k.bouclier.visible = !!(o.f & 4);
    k.flamme.visible = !!(o.f & 2);
    if (k.flamme.visible) k.flamme.scale.set(1, 0.8 + Math.random() * 0.5, 1);
    return k;
  }

  // ——— Projectiles ———
  const geoFlaque = new T.CircleGeometry(24, 20);
  geoFlaque.rotateX(-Math.PI / 2);
  const matFlaque = new T.MeshBasicMaterial({ color: 0x151515, transparent: true, opacity: 0.85 });
  const vus = new Map();
  function placerProjectile(p) {
    let m = vus.get(p.id);
    if (!m) {
      if (p.o === 'huile') {
        m = new T.Mesh(geoFlaque, matFlaque);
        m.position.y = 1.8;
      } else {
        m = sprite(p.o === 'fusee' ? '🚀' : '🐝', 30);
        m.position.y = 14;
      }
      scene.add(m);
      vus.set(p.id, m);
    }
    m.vu = true;
    m.position.x = p.x;
    m.position.z = p.y;
  }

  let camA = null;
  const cam = new T.Vector3();
  const vise = new T.Vector3();

  return {
    redimensionner(W, H) {
      rendu.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    },
    rendre({ moi, moiId, autres, projectiles, boiteVisible, mode, braquage, dt }) {
      const t = performance.now() / 1000;
      for (const k of karts.values()) k.vu = false;
      for (const [id, o] of autres) if (id !== moiId) placerKart(id, o, false);
      const f = (moi.turbo > 0 ? 2 : 0) | (moi.bouclier > 0 ? 4 : 0);
      const mien = placerKart(moiId, { x: moi.x, y: moi.y, a: moi.a, f }, true, braquage);
      mien.kart.visible = mode !== 'cockpit';
      for (const [id, k] of karts) {
        if (id !== moiId) k.kart.visible = k.vu;
      }
      boites.forEach((m, i) => {
        m.visible = boiteVisible(i);
        m.rotation.y = t * 1.6 + i;
        m.position.y = 20 + Math.sin(t * 3 + i) * 3;
      });
      for (const m of vus.values()) m.vu = false;
      for (const p of projectiles.values()) placerProjectile(p);
      for (const [id, m] of vus) {
        if (!m.vu) {
          scene.remove(m);
          vus.delete(id);
        }
      }

      // Caméra : elle suit le kart avec un léger retard (et ne tourne pas avec lui quand il part en toupie).
      if (camA === null) camA = moi.a;
      if (moi.spin <= 0) {
        const ecart = Math.atan2(Math.sin(moi.a - camA), Math.cos(moi.a - camA));
        camA += ecart * Math.min(1, dt * (mode === 'cockpit' ? 14 : 6));
      }
      const ca = Math.cos(camA);
      const sa = Math.sin(camA);
      const vitesse = Math.hypot(moi.vx, moi.vy);
      if (mode === 'cockpit') {
        cam.set(moi.x - ca * 4, 21, moi.y - sa * 4);
        vise.set(moi.x + ca * 120, 15, moi.y + sa * 120);
      } else {
        const recul = 92 + vitesse * 0.04;
        cam.set(moi.x - ca * recul, 46, moi.y - sa * recul);
        vise.set(moi.x + ca * 90, 6, moi.y + sa * 90);
      }
      camera.position.copy(cam);
      camera.lookAt(vise);
      if (mode === 'cockpit') camera.rotateZ(-braquage * 0.05);
      const fov = 68 + Math.min(14, vitesse / 30) + (moi.turbo > 0 ? 6 : 0);
      if (Math.abs(camera.fov - fov) > 0.2) {
        camera.fov += (fov - camera.fov) * Math.min(1, dt * 5);
        camera.updateProjectionMatrix();
      }
      rendu.render(scene, camera);
    },
    detruire() {
      rendu.dispose();
    },
  };
}
