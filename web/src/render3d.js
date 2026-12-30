// 3D-отрисовка станции на Three.js. Знает про Sim, ничего не знает про интерфейс.
(function (root) {
  'use strict';
  const T = root.THREE;
  const TAU = Math.PI * 2;

  // ---------- оформление станций ----------
  const STYLES = {
    col: { floorA: '#cfc8bb', floorB: '#bdb5a6', col: 0xe9e2d6, colTop: 0xd8cfbf, wall: '#8a3b33', shape: 'round' },
    komso: { floorA: '#d8c9a8', floorB: '#a8473a', col: 0xf3e6c0, colTop: 0xd9b860, wall: '#c9a24a', shape: 'round', chandelier: true },
    kropot: { floorA: '#e2dcd0', floorB: '#9c958a', col: 0xf2efe8, colTop: 0xf2efe8, wall: '#cfc6b5', shape: 'lotus' },
    pyl: { floorA: '#c9c3b9', floorB: '#a59d92', col: 0xd7c2b5, wall: '#8f6b5f', shape: 'pylon' },
    majolica: { floorA: '#cfc8bb', floorB: '#9aa6b8', col: 0xf4f1ea, wall: '#f4f1ea', shape: 'pylon', panel: ['#2d5fa8', '#6d9be0'] },
    oktyabr: { floorA: '#e0d8c8', floorB: '#b1a796', col: 0xf1ede4, wall: '#efe9dc', shape: 'pylon', lamps: true },
    kiev: { floorA: '#d4ccbd', floorB: '#8f8577', col: 0xece3d0, wall: '#e8dcc0', shape: 'pylon', panel: ['#c0392b', '#e6b422', '#2e8b57', '#3a6ea5'] },
    novoslob: { floorA: '#d0c8bb', floorB: '#7a6f63', col: 0xe6dfd2, wall: '#d6cfc2', shape: 'pylon', glass: true },
    vault: { floorA: '#d9d3c7', floorB: '#7b8a96', col: 0xe8e4dc, wall: '#c8c2b6', shape: 'round' },
    belorus: { floorA: '#efe9df', floorB: '#b8312f', floorC: '#262626', col: 0xf5f2ec, colTop: 0xf5f2ec, wall: '#e9e3d8', shape: 'round' },
    mayak: { floorA: '#e8e6e2', floorB: '#4a4a4a', col: 0xd77a8a, colTop: 0xcfd6de, wall: '#cfd6de', shape: 'arch' },
    teatr: { floorA: '#d9d1c4', floorB: '#7d2e2e', col: 0xdedad3, wall: '#7d2e2e', shape: 'pylon', panel: ['#d9b44a', '#5b8bd9', '#d95b5b'] },
    novokuz: { floorA: '#d3cbbd', floorB: '#666058', col: 0xded6c6, wall: '#bfb4a2', shape: 'pylon', lamps: true },
    revol: { floorA: '#c7bfb2', floorB: '#7a3b30', col: 0xb8695a, wall: '#9c4a3c', shape: 'pylon', statues: true },
    arbat: { floorA: '#e6dfcf', floorB: '#b08d57', col: 0xf2eadb, colTop: 0xc9a24a, wall: '#e0d4bb', shape: 'round', chandelier: true },
    park: { floorA: '#d6d0c6', floorB: '#5c6b7a', col: 0xd9d4cc, wall: '#a6a19a', shape: 'pylon', lamps: true },
    open: { floorA: '#a7a39c', floorB: '#8f8b84', col: 0x9aa3b5, wall: '#6f7a85', shape: 'pylon', outdoor: true },
    elektro: { floorA: '#d8d2c6', floorB: '#7d766c', col: 0xe7e1d6, wall: '#c9c1b2', shape: 'pylon', lamps: true },
    kitai: { floorA: '#cfc7b8', floorB: '#8a7f70', col: 0xd8cbb7, colTop: 0xb7a58a, wall: '#b5a58c', shape: 'round' },
    pushkin: { floorA: '#e8e2d6', floorB: '#9c8a6e', col: 0xf4efe4, wall: '#efe7d6', shape: 'pylon', chandelier: true },
    kuzn: { floorA: '#d6cfc3', floorB: '#6b6156', col: 0xcfc6b8, colTop: 0xb8ad9c, wall: '#b8ad9c', shape: 'round' },
    m2: { floorA: '#6e6f6c', floorB: '#585956', col: 0x7d7f7c, wall: '#4d4f4c', shape: 'pylon', dark: true },
    m2gold: { floorA: '#7a7064', floorB: '#4a4038', col: 0xb89a5a, colTop: 0xd9b860, wall: '#6a5e4c', shape: 'round', dark: true, chandelier: true }
  };

  // ---------- текстуры ----------
  const texCache = {};
  function canvasTex(key, w, h, draw, repeat) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    texCache[key] = t; return t;
  }
  function speckle(x, w, h, a, n) {
    for (let i = 0; i < n; i++) {
      x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`;
      x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  }
  const TX = {
    floor: (st) => canvasTex('floor' + st.floorA + st.floorB + (st.floorC || ''), 256, 256, (x, w, h) => {
      x.fillStyle = st.floorA; x.fillRect(0, 0, w, h);
      if (st.floorC) { // орнамент
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 4 === 0) { x.fillStyle = (i * j) % 3 ? st.floorB : st.floorC; x.fillRect(i * 32 + 10, j * 32 + 10, 12, 12); }
      } else {
        const a = new T.Color(st.floorA), b = new T.Color(st.floorB);
        x.fillStyle = '#' + a.clone().lerp(b, 0.45).getHexString();
        x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
        x.fillStyle = '#' + a.clone().lerp(b, 0.8).getHexString();
        x.fillRect(56, 56, 16, 16); x.fillRect(184, 184, 16, 16); x.fillRect(184, 56, 16, 16); x.fillRect(56, 184, 16, 16);
      }
      speckle(x, w, h, 0.12, 2600);
      x.strokeStyle = 'rgba(60,50,40,.3)'; x.lineWidth = 3;
      for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); }
    }, true),
    marble: (col) => canvasTex('marble' + col, 256, 256, (x, w, h) => {
      x.fillStyle = col; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2;
      for (let i = 0; i < 14; i++) { x.beginPath(); let px = Math.random() * w, py = 0; x.moveTo(px, py); while (py < h) { px += (Math.random() - 0.5) * 40; py += 20; x.lineTo(px, py); } x.stroke(); }
      x.strokeStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 6; i++) { x.beginPath(); let px = Math.random() * w, py = 0; x.moveTo(px, py); while (py < h) { px += (Math.random() - 0.5) * 30; py += 16; x.lineTo(px, py); } x.stroke(); }
      speckle(x, w, h, 0.08, 1200);
    }, true),
    edge: () => canvasTex('edge', 64, 256, (x, w, h) => {
      x.fillStyle = '#d9d4ca'; x.fillRect(0, 0, w, h); speckle(x, w, h, 0.15, 500);
      x.fillStyle = '#f2c94c'; x.fillRect(w - 10, 0, 10, h);
      x.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(12 + j * 14, 8 + i * 16, 3, 0, TAU); x.fill(); }
    }, true),
    exitSign: () => canvasTex('exitSign', 512, 128, (x, w, h) => {
      x.fillStyle = '#0d4f9e'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff'; x.font = '800 54px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('ВЫХОД В ГОРОД', w / 2, h / 2 + 3);
    }),
    stripes: (down) => canvasTex('stripes' + down, 64, 128, (x, w, h) => {
      x.fillStyle = down ? '#4a3434' : '#3d4250'; x.fillRect(0, 0, w, h);
      x.fillStyle = down ? '#6a4848' : '#5a6072'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 16, w, 7);
      x.fillStyle = down ? '#ff7a59' : '#ffd34d';
      for (const oy of [0, 64]) { x.beginPath(); x.moveTo(10, 40 + oy); x.lineTo(32, 18 + oy); x.lineTo(54, 40 + oy); x.lineTo(54, 50 + oy); x.lineTo(32, 28 + oy); x.lineTo(10, 50 + oy); x.fill(); }
    }, true),
    tape: () => canvasTex('tape', 128, 32, (x, w, h) => {
      for (let i = -2; i < 10; i++) { x.fillStyle = i % 2 ? '#e8352d' : '#f4f4f4'; x.beginPath(); x.moveTo(i * 16, h); x.lineTo(i * 16 + 16, h); x.lineTo(i * 16 + 32, 0); x.lineTo(i * 16 + 16, 0); x.fill(); }
    }, true),
    arrow: (col) => canvasTex('arrow' + col, 128, 128, (x) => {
      x.fillStyle = col; x.beginPath();
      x.moveTo(64, 8); x.lineTo(116, 62); x.lineTo(82, 62); x.lineTo(82, 118); x.lineTo(46, 118); x.lineTo(46, 62); x.lineTo(12, 62); x.closePath(); x.fill();
    }),
    signFace: () => canvasTex('signFace', 128, 128, (x, w, h) => {
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 64, 62, 0, TAU); x.fill();
      x.fillStyle = '#0d4f9e'; x.beginPath(); x.arc(64, 64, 55, 0, TAU); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(64, 18); x.lineTo(102, 62); x.lineTo(78, 62); x.lineTo(78, 108); x.lineTo(50, 108); x.lineTo(50, 62); x.lineTo(26, 62); x.closePath(); x.fill();
    }),
    ring: () => canvasTex('ring', 128, 128, (x, w, h) => {
      const g = x.createRadialGradient(64, 64, 30, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,.95)'); g.addColorStop(0.8, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }),
    glow: () => canvasTex('glow', 64, 64, (x, w, h) => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }),
    emoji: (e) => canvasTex('emoji' + e, 96, 96, (x, w, h) => {
      x.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(e, w / 2, h / 2 + 6);
    }),
    bubble: (e, col) => canvasTex('bubble' + e + col, 128, 128, (x) => {
      x.fillStyle = col; x.beginPath(); x.arc(64, 58, 50, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(50, 100); x.lineTo(64, 124); x.lineTo(78, 100); x.fill();
      x.font = '60px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#fff'; x.fillText(e, 64, 62);
    }),
    danger: () => canvasTex('danger', 128, 128, (x) => {
      x.fillStyle = '#ff3b3b'; x.beginPath(); x.arc(64, 58, 50, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(50, 100); x.lineTo(64, 124); x.lineTo(78, 100); x.fill();
      x.fillStyle = '#fff'; x.font = '900 76px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 64, 62);
    }),
    trainSide: () => canvasTex('trainSide', 512, 128, (x, w, h) => {
      x.fillStyle = '#2f62a8'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e4262c'; x.fillRect(0, 92, w, 12);
      for (let i = 0; i < 6; i++) { const g = x.createLinearGradient(0, 18, 0, 70); g.addColorStop(0, '#fff6d8'); g.addColorStop(1, '#ffd98a'); x.fillStyle = g; x.fillRect(14 + i * 84, 20, 62, 46); }
    }),
    trainRoof: () => canvasTex('trainRoof', 128, 512, (x, w, h) => {
      x.fillStyle = '#9fb0c4'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#7f90a6'; for (let i = 0; i < 6; i++) x.fillRect(30, 30 + i * 80, 68, 40);
      x.fillStyle = '#3c64a8'; x.fillRect(0, 0, 12, h); x.fillRect(w - 12, 0, 12, h);
    }),
    transferSign: () => canvasTex('transferSign', 512, 128, (x, w, h) => {
      x.fillStyle = '#f2a900'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1b1b1b'; x.font = '800 56px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('⇄ ПЕРЕХОД', w / 2, h / 2 + 3);
    }),
    snow: () => canvasTex('snow', 32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }),
    serviceDoor: () => canvasTex('svc', 128, 128, (x, w, h) => {
      x.fillStyle = '#6c7480'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#58606b'; x.fillRect(14, 10, w - 28, h - 10);
      x.fillStyle = '#f2c94c'; x.fillRect(22, 30, w - 44, 22);
      x.fillStyle = '#222'; x.font = '700 14px system-ui'; x.textAlign = 'center'; x.fillText('СЛУЖЕБНЫЙ', 64, 46);
      x.fillStyle = '#c9ced6'; x.beginPath(); x.arc(96, 84, 6, 0, TAU); x.fill();
    })
  };

  const MAT = {};
  function mat(key, make) { return MAT[key] || (MAT[key] = make()); }
  const std = (o) => new T.MeshStandardMaterial(o);

  // ---------- человечки ----------
  const G = {
    body: new T.CapsuleGeometry(0.16, 0.2, 6, 12),
    head: new T.SphereGeometry(0.15, 18, 14),
    hair: new T.SphereGeometry(0.155, 18, 10, 0, TAU, 0, Math.PI * 0.5),
    eye: new T.SphereGeometry(0.035, 10, 8),
    pupil: new T.SphereGeometry(0.02, 8, 6),
    leg: new T.CapsuleGeometry(0.045, 0.12, 3, 6),
    arm: new T.CapsuleGeometry(0.04, 0.16, 3, 6),
    shoe: new T.BoxGeometry(0.08, 0.05, 0.13),
    ushanka: new T.CylinderGeometry(0.16, 0.17, 0.12, 14),
    flap: new T.BoxGeometry(0.05, 0.12, 0.1),
    cap: new T.CylinderGeometry(0.15, 0.16, 0.05, 16),
    capTop: new T.CylinderGeometry(0.17, 0.15, 0.06, 16),
    visor: new T.BoxGeometry(0.14, 0.015, 0.09),
    pack: new T.BoxGeometry(0.2, 0.22, 0.1),
    bag: new T.BoxGeometry(0.06, 0.16, 0.14),
    helmet: new T.SphereGeometry(0.165, 16, 10, 0, TAU, 0, Math.PI * 0.5),
    scarf: new T.TorusGeometry(0.1, 0.035, 6, 14),
    disc: new T.CircleGeometry(0.5, 24)
  };
  const M = {
    skin: [0xf1c27d, 0xe0ac69, 0xffdbac, 0xc68642].map(c => std({ color: c, roughness: 0.7 })),
    hair: [0x3b2a1a, 0x7a4b20, 0x222222, 0xc9a26b, 0x8a3b1c].map(c => std({ color: c, roughness: 0.85 })),
    grey: std({ color: 0xe6e6e6, roughness: 0.8 }),
    white: std({ color: 0xffffff, roughness: 0.4 }),
    black: std({ color: 0x111111, roughness: 0.4 }),
    pants: [0x2b2f3a, 0x3d4a5c, 0x4a3b2c, 0x1f2a44].map(c => std({ color: c, roughness: 0.85 })),
    shoe: std({ color: 0x1a1a1a, roughness: 0.6 }),
    fur: std({ color: 0x5a4632, roughness: 1 }),
    redCap: std({ color: 0xc81e1e, roughness: 0.5 }),
    navy: std({ color: 0x1d2f63, roughness: 0.6 }),
    orange: std({ color: 0xff7a1a, roughness: 0.5 }),
    yellow: std({ color: 0xffc81a, roughness: 0.5 })
  };

  function person(color, look, kind, simple) {
    const g = new T.Group();
    const inner = new T.Group(); g.add(inner);
    const coat = std({ color, roughness: 0.65 });
    const skin = M.skin[look % M.skin.length];
    const pants = M.pants[(look >> 2) % M.pants.length];
    const body = new T.Mesh(G.body, coat); body.position.y = 0.42; body.castShadow = true; inner.add(body);
    const head = new T.Mesh(G.head, skin); head.position.y = 0.78; head.castShadow = true; inner.add(head);
    if (simple) {
      const l1 = new T.Group(), l2 = new T.Group();
      for (const [lg, sx] of [[l1, -1], [l2, 1]]) { lg.position.set(0.075 * sx, 0.25, 0); const leg = new T.Mesh(G.leg, pants); leg.position.y = -0.1; lg.add(leg); inner.add(lg); }
      const hr = new T.Mesh(G.hair, M.hair[look % M.hair.length]); hr.position.y = 0.8; inner.add(hr);
      inner.scale.setScalar(1.35);
      g.userData = { inner, coat, l1, l2, a1: new T.Group(), a2: new T.Group(), base: new T.Color(color) };
      return g;
    }
    // глаза смотрят вперёд (+z)
    for (const s of [-1, 1]) {
      const e = new T.Mesh(G.eye, M.white); e.position.set(0.055 * s, 0.8, 0.125); inner.add(e);
      const p = new T.Mesh(G.pupil, M.black); p.position.set(0.055 * s, 0.8, 0.15); inner.add(p);
    }
    const hat = look % 7;
    if (kind === 'granny') {
      const sc = new T.Mesh(G.hair, std({ color: [0xc0392b, 0x8e44ad, 0x2e86c1][look % 3], roughness: 0.8 })); sc.position.y = 0.79; sc.scale.set(1.08, 1.1, 1.08); sc.rotation.x = -0.4; inner.add(sc);
    } else if (hat === 0) { // ушанка
      const u = new T.Mesh(G.ushanka, M.fur); u.position.y = 0.9; inner.add(u);
      for (const s of [-1, 1]) { const f = new T.Mesh(G.flap, M.fur); f.position.set(0.15 * s, 0.8, 0); inner.add(f); }
    } else if (hat === 1) { // кепка
      const c = new T.Mesh(G.cap, coat); c.position.y = 0.9; inner.add(c);
      const v = new T.Mesh(G.visor, coat); v.position.set(0, 0.885, 0.15); inner.add(v);
    } else {
      const hr = new T.Mesh(G.hair, M.hair[look % M.hair.length]); hr.position.y = 0.8; hr.rotation.x = -0.35; inner.add(hr);
    }
    const acc = (look >> 3) % 5;
    if (acc === 0) { const b = new T.Mesh(G.pack, std({ color: [0x2c3e50, 0x16a085, 0xd35400][look % 3] })); b.position.set(0, 0.48, -0.17); b.castShadow = true; inner.add(b); }
    if (acc === 1) { const b = new T.Mesh(G.bag, std({ color: 0x6b3e1f })); b.position.set(0.2, 0.36, 0); inner.add(b); }
    if (acc === 2) { const s = new T.Mesh(G.scarf, std({ color: [0xe74c3c, 0xf1c40f, 0x3498db][look % 3] })); s.rotation.x = Math.PI / 2; s.position.y = 0.62; inner.add(s); }
    if (kind === 'scooter') {
      const deck = new T.Mesh(new T.BoxGeometry(0.14, 0.03, 0.5), std({ color: 0x222831 })); deck.position.set(0, 0.03, 0.05); inner.add(deck);
      const stem = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.6, 6), std({ color: 0x9aa3b5, metalness: 0.7 })); stem.position.set(0, 0.33, 0.27); inner.add(stem);
      const bar = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.3, 6), std({ color: 0x9aa3b5 })); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.62, 0.27); inner.add(bar);
      const box = new T.Mesh(new T.BoxGeometry(0.26, 0.24, 0.2), std({ color: 0xffd21a })); box.position.set(0, 0.5, -0.2); box.castShadow = true; inner.add(box);
    }
    if (kind === 'tourist') {
      const mp = new T.Mesh(new T.PlaneGeometry(0.3, 0.22), std({ color: 0xf5e6a8, side: T.DoubleSide })); mp.position.set(0, 0.55, 0.2); mp.rotation.x = -0.6; inner.add(mp);
      const cam = new T.Mesh(new T.BoxGeometry(0.1, 0.07, 0.05), M.black); cam.position.set(0, 0.6, 0.17); inner.add(cam);
    }
    if (kind === 'phones') {
      const hp = new T.Mesh(new T.TorusGeometry(0.16, 0.025, 6, 16, Math.PI), std({ color: 0xe84393 })); hp.position.y = 0.8; hp.rotation.y = Math.PI / 2; inner.add(hp);
      for (const s of [-1, 1]) { const cup = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.04, 10), std({ color: 0xe84393 })); cup.rotation.z = Math.PI / 2; cup.position.set(0.16 * s, 0.78, 0); inner.add(cup); }
    }
    const l1 = new T.Group(), l2 = new T.Group();
    for (const [lg, s] of [[l1, -1], [l2, 1]]) {
      lg.position.set(0.075 * s, 0.25, 0);
      const leg = new T.Mesh(G.leg, pants); leg.position.y = -0.1; lg.add(leg);
      const sh = new T.Mesh(G.shoe, M.shoe); sh.position.set(0, -0.2, 0.025); lg.add(sh);
      inner.add(lg);
    }
    const a1 = new T.Group(), a2 = new T.Group();
    for (const [ar, s] of [[a1, -1], [a2, 1]]) {
      ar.position.set(0.2 * s, 0.56, 0);
      const arm = new T.Mesh(G.arm, coat); arm.position.y = -0.12; ar.add(arm);
      const hand = new T.Mesh(G.eye, skin); hand.position.y = -0.24; hand.scale.setScalar(1.3); ar.add(hand);
      inner.add(ar);
    }
    inner.scale.setScalar(kind === 'granny' ? 1.25 : kind === 'fast' ? 1.32 : 1.38);
    g.userData = { inner, coat, l1, l2, a1, a2, base: new T.Color(color) };
    return g;
  }
  function staff() {
    const m = person(0x1d2f63, 9, 'normal');
    const ud = m.userData;
    const c = new T.Mesh(G.capTop, M.redCap); c.position.y = 0.92; ud.inner.add(c);
    const v = new T.Mesh(G.visor, M.black); v.position.set(0, 0.9, 0.15); ud.inner.add(v);
    return m;
  }

  // ---------- рендерер ----------
  function Renderer3D(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.quality = opts.quality || 'high';
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.toneMapping = T.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.15;
    this.r.shadowMap.enabled = this.quality === 'high';
    this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x0e1122);
    this.cam = new T.PerspectiveCamera(32, 1, 0.1, 100);
    this.hemi = new T.HemisphereLight(0xfff3df, 0x5a6078, 1.5); this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffefd2, 2.3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0015;
    this.scene.add(this.sun, this.sun.target);
    this.world = new T.Group(); this.scene.add(this.world);
    this.pax = new Map(); this.staffM = []; this.fx = [];
    this.w = 1; this.h = 1; this.camShake = 0;
    this.amb = { tod: 'day', winter: false };
  }
  const P = Renderer3D.prototype;
  // время суток и сезон
  const TOD = {
    morning: { sky: 0xf7c9a0, hemi: [0xffe6c8, 0x5a5f78, 1.35], sun: [0xffd2a0, 2.1], exp: 1.1 },
    day: { sky: 0x9fd0ff, hemi: [0xfff3df, 0x5a6078, 1.5], sun: [0xffefd2, 2.3], exp: 1.15 },
    evening: { sky: 0xe39a6c, hemi: [0xffd8b8, 0x4a4f68, 1.25], sun: [0xffb070, 1.9], exp: 1.08 },
    night: { sky: 0x101830, hemi: [0xbfcaff, 0x2a2e45, 0.95], sun: [0xc8d4ff, 1.2], exp: 1.0 }
  };
  P.setAmbience = function (a) { this.amb = Object.assign({}, this.amb, a); if (this.G) this.applyAmbience(); };
  P.applyAmbience = function () {
    const st = this.st || {}, t = TOD[this.amb.tod] || TOD.day;
    let hemi = t.hemi, sun = t.sun;
    if (!st.outdoor) { hemi = [0xfff3df, 0x5a6078, this.amb.tod === 'night' ? 1.25 : 1.5]; sun = [0xffefd2, this.amb.tod === 'night' ? 1.8 : 2.3]; }
    if (st.dark) { hemi = [0xc8ffd8, 0x2a2e35, 0.8]; sun = [0xd8e8ff, 1.2]; }
    this.hemi.color.set(hemi[0]); this.hemi.groundColor.set(hemi[1]); this.hemi.intensity = hemi[2];
    this.sun.color.set(sun[0]); this.sun.intensity = sun[1];
    this.r.toneMappingExposure = st.outdoor ? t.exp : 1.15;
    this.scene.background = new T.Color(st.outdoor ? t.sky : st.dark ? 0x07090c : 0x0e1122);
    // снег на наземной станции
    if (this.snow) { this.world.remove(this.snow); this.snow = null; }
    if (st.outdoor && this.amb.winter) {
      const n = 400, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * (this.G.w + 2); pos[i * 3 + 1] = Math.random() * 5; pos[i * 3 + 2] = (Math.random() - 0.5) * (this.G.h + 2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
      this.snow = new T.Points(g, new T.PointsMaterial({ map: TX.snow(), size: 0.12, transparent: true, depthWrite: false, color: 0xffffff }));
      this.world.add(this.snow);
    }
  };
  P.wx = function (x) { return x - this.G.w / 2 + 0.5; };
  P.wz = function (y) { return y - this.G.h / 2 + 0.5; };

  P.setGame = function (Gm) {
    this.G = Gm;
    this.st = STYLES[Gm.def.style] || STYLES.col;
    this.scene.remove(this.world);
    this.world = new T.Group(); this.scene.add(this.world);
    this.pax.clear(); this.staffM = []; this.fx = [];
    this.dyn = { gates: [], convs: [], exits: [] };
    this.placed = {}; this.placedVer = -1; this.mapVer = -1;
    this.buildStatic();
    this.buildTrains();
    for (const k of Gm.ctrls) { const m = staff(); this.world.add(m); this.staffM.push(m); }
    this.pathDots = new T.InstancedMesh(new T.CircleGeometry(0.07, 10), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), 120);
    this.pathDots.count = 0; this.pathDots.renderOrder = 3; this.world.add(this.pathDots);
    this.hintGroup = new T.Group(); this.world.add(this.hintGroup); this.hintShown = null;
    this.placedGroup = new T.Group(); this.world.add(this.placedGroup);
    const s = Math.max(Gm.w, Gm.h) * 0.75;
    this.sun.position.set(-4, 14, 5); this.sun.target.position.set(0, 0, 0);
    const sc = this.sun.shadow.camera; sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix();
    this.fit();
    this.applyAmbience();
  };

  P.buildStatic = function () {
    const Gm = this.G, st = this.st;
    if (this.staticGroup) this.world.remove(this.staticGroup);
    const grp = new T.Group(); this.staticGroup = grp; this.world.add(grp);
    const Mx = new T.Matrix4();
    const cells = { floor: [], wall: [], col: [], rail: [], bench: [] };
    for (let y = 0; y < Gm.h; y++) for (let x = 0; x < Gm.w; x++) {
      const c = Gm.map[y][x];
      if (c === '=') cells.rail.push([x, y]);
      else if (c === '#' || c === 'S') cells.wall.push([x, y]);
      else if (c === 'P') cells.floor.push([x, y]);
      else { cells.floor.push([x, y]); if (c === 'o') cells.col.push([x, y]); if (c === 'n') cells.bench.push([x, y]); }
    }
    const isRail = (x, y) => Gm.map[y] && Gm.map[y][x] === '=';
    // пол
    const floorTex = TX.floor(st).clone(); floorTex.needsUpdate = true; floorTex.repeat.set(0.5, 0.5);
    const fl = new T.InstancedMesh(new T.BoxGeometry(1, 0.1, 1), std({ map: TX.floor(st), roughness: 0.45, metalness: 0.05 }), cells.floor.length);
    cells.floor.forEach(([x, y], i) => { Mx.makeTranslation(this.wx(x), -0.05, this.wz(y)); fl.setMatrixAt(i, Mx); });
    fl.receiveShadow = true; grp.add(fl);
    // кромка платформы у путей
    const edgeMat = std({ map: TX.edge(), roughness: 0.6 });
    for (const [x, y] of cells.floor) {
      for (const [dx, dy, rot] of [[-1, 0, Math.PI], [1, 0, 0], [0, 1, -Math.PI / 2], [0, -1, Math.PI / 2]]) {
        if (!isRail(x + dx, y + dy)) continue;
        const e = new T.Mesh(new T.PlaneGeometry(0.28, 1), edgeMat);
        e.rotation.x = -Math.PI / 2; e.rotation.z = rot === 0 ? Math.PI : rot === Math.PI ? 0 : rot;
        e.position.set(this.wx(x) + dx * 0.36, 0.006, this.wz(y) + dy * 0.36);
        e.receiveShadow = true; grp.add(e);
      }
    }
    // стены (торцы зала, вестибюль) и пилоны
    const wallH = 0.75;
    const wallMat = std({ map: TX.marble(st.wall), roughness: 0.3, metalness: 0.05 });
    const pylonMat = std({ map: TX.marble('#' + new T.Color(st.col).multiplyScalar(0.85).getHexString()), roughness: 0.3 });
    const topMat = mat('wallTop', () => std({ color: 0x3e3a38, roughness: 0.7 }));
    const walls = cells.wall.filter(([x, y]) => Gm.map[y][x] === '#');
    // отдельно стоящий кусок стены внутри зала рисуем как пилон
    const solid = (x, y) => !Gm.map[y] || x < 0 || x >= Gm.w || Gm.map[y][x] === '#' || Gm.map[y][x] === 'S';
    const isPylon = ([x, y]) => y > 0 && y < Gm.h - 1 && x > 0 && x < Gm.w - 1 && !solid(x - 1, y) && !solid(x + 1, y);
    const wl = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), wallMat, walls.length);
    const pl = new T.InstancedMesh(new T.BoxGeometry(0.92, 1, 0.98), pylonMat, walls.length);
    const wt = new T.InstancedMesh(new T.BoxGeometry(1, 0.05, 1), topMat, walls.length);
    const pylTop = std({ color: st.glass ? 0xbfe6ff : st.col, emissive: st.glass ? 0x4aa8ff : 0x000000, emissiveIntensity: st.glass ? 0.35 : 0, roughness: 0.35 });
    const pt = new T.InstancedMesh(new T.BoxGeometry(0.96, 0.05, 1.0), pylTop, walls.length);
    let ti = 0, pti = 0;
    let wi = 0, pi = 0;
    walls.forEach(([x, y], i) => {
      const py = isPylon([x, y]);
      const hh = py ? 1.05 : wallH;
      Mx.makeTranslation(this.wx(x), hh / 2, this.wz(y)); Mx.scale(new T.Vector3(1, hh, 1));
      if (py) pl.setMatrixAt(pi++, Mx); else wl.setMatrixAt(wi++, Mx);
      Mx.makeTranslation(this.wx(x), hh + 0.025, this.wz(y)); if (py) pt.setMatrixAt(pti++, Mx); else wt.setMatrixAt(ti++, Mx);
      // украшения пилонов: панно, витражи
      if (py && (st.panel || st.glass)) {
        for (const s of [-1, 1]) {
          const nx = x + s; if (!Gm.map[y] || Gm.map[y][nx] === '#' || isRail(nx, y)) continue;
          const col = st.glass ? ['#ff5a5a', '#ffd34d', '#4dc3ff', '#7dff9a'][(x + y) % 4] : st.panel[(x * 3 + y) % st.panel.length];
          const panel = new T.Mesh(new T.PlaneGeometry(0.7, 0.55), new T.MeshStandardMaterial({ color: col, emissive: st.glass ? col : 0x000000, emissiveIntensity: st.glass ? 0.9 : 0, roughness: 0.3 }));
          panel.position.set(this.wx(x) + s * 0.465, 0.62, this.wz(y)); panel.rotation.y = s * Math.PI / 2; grp.add(panel);
        }
      }
      if (st.statues && py) {
        // бронзовые фигуры у пилонов, как на Площади Революции
        for (const sx of [-1, 1]) {
          const nx = x + sx; if (solid(nx, y) || isRail(nx, y)) continue;
          const bronze = mat('bronze', () => std({ color: 0x8a5a2b, metalness: 0.85, roughness: 0.35 }));
          const f = new T.Group(); f.position.set(this.wx(x) + sx * 0.42, 1.05, this.wz(y));
          const b = new T.Mesh(new T.CapsuleGeometry(0.09, 0.14, 4, 8), bronze); b.position.y = 0.17; f.add(b);
          const hd = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), bronze); hd.position.y = 0.36; f.add(hd);
          if ((x + y) % 3 === 0) { const dog = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.2), bronze); dog.position.set(0.1, 0.04, 0); f.add(dog); }
          grp.add(f);
        }
      }
      if (st.dark && py && (x + y) % 3 === 0) {
        const lamp = new T.Sprite(new T.SpriteMaterial({ map: TX.glow(), color: 0x7dff9a, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
        lamp.scale.setScalar(0.7); lamp.position.set(this.wx(x), 1.15, this.wz(y)); grp.add(lamp);
      }
      if (st.lamps && py && (x + y) % 2 === 0) {
        const lamp = new T.Sprite(new T.SpriteMaterial({ map: TX.glow(), color: 0xffd98a, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
        lamp.scale.setScalar(0.9); lamp.position.set(this.wx(x), 1.25, this.wz(y)); grp.add(lamp);
      }
    });
    wl.count = wi; pl.count = pi; wt.count = ti; pt.count = pti; grp.add(pt);
    wl.castShadow = wl.receiveShadow = pl.castShadow = pl.receiveShadow = true; wt.receiveShadow = true;
    grp.add(wl, pl, wt);
    // служебные двери
    for (const [x, y] of cells.wall.filter(([x, y]) => Gm.map[y][x] === 'S')) {
      const d = new T.Mesh(new T.BoxGeometry(0.96, 0.9, 0.96), [mat('svcSide', () => std({ color: 0x6c7480 })), mat('svcSide', () => std({ color: 0x6c7480 })), mat('svcTop', () => std({ map: TX.serviceDoor() })), mat('svcSide', () => std({ color: 0x6c7480 })), mat('svcFront', () => std({ map: TX.serviceDoor() })), mat('svcFront', () => std({ map: TX.serviceDoor() }))]);
      d.position.set(this.wx(x), 0.45, this.wz(y)); d.castShadow = true; d.userData.svc = [x, y]; grp.add(d);
    }
    // колонны
    for (const [x, y] of cells.col) this.addColumn(grp, x, y);
    // арки Маяковской между колоннами
    if (st.shape === 'arch') {
      for (const [x, y] of cells.col) {
        if (Gm.map[y + 2] && Gm.map[y + 2][x] === 'o') {
          const a = new T.Mesh(new T.TorusGeometry(1, 0.05, 8, 24, Math.PI), mat('archM', () => std({ color: 0xcfd6de, metalness: 0.85, roughness: 0.2 })));
          a.position.set(this.wx(x), 1.1, this.wz(y + 1)); a.rotation.y = Math.PI / 2; a.scale.set(1, 0.35, 1); grp.add(a);
        }
      }
    }
    // скамейки
    for (const [x, y] of cells.bench) {
      const b = new T.Group(); b.position.set(this.wx(x), 0, this.wz(y));
      const seat = new T.Mesh(new T.BoxGeometry(0.4, 0.08, 0.9), mat('benchWood', () => std({ color: 0x8a5a2b, roughness: 0.6 }))); seat.position.y = 0.32; seat.castShadow = true; b.add(seat);
      const base = new T.Mesh(new T.BoxGeometry(0.34, 0.3, 0.8), mat('benchBase', () => std({ color: 0xd9d1c4, roughness: 0.3 }))); base.position.y = 0.15; b.add(base);
      const back = new T.Mesh(new T.BoxGeometry(0.06, 0.3, 0.9), mat('benchWood', () => std({ color: 0x8a5a2b }))); back.position.set(0.17, 0.5, 0); b.add(back);
      grp.add(b);
    }
    // люстры Комсомольской: светящиеся кольца над центром зала
    if (st.chandelier) {
      for (let y = 3; y < Gm.h - 2; y += 3) {
        const c = new T.Group(); c.position.set(0, 1.9, this.wz(y));
        const ring = new T.Mesh(new T.TorusGeometry(0.32, 0.04, 8, 20), mat('gold', () => std({ color: 0xd9b860, metalness: 0.9, roughness: 0.2 })));
        ring.rotation.x = Math.PI / 2; c.add(ring);
        const glow = new T.Sprite(new T.SpriteMaterial({ map: TX.glow(), color: 0xfff0b0, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
        glow.scale.setScalar(1.0); glow.material.opacity = 0.55; c.add(glow);
        grp.add(c);
      }
    }
    // пути
    const bed = new T.InstancedMesh(new T.BoxGeometry(1, 0.1, 1), mat('bed', () => std({ color: 0x2a2622, roughness: 0.95 })), cells.rail.length);
    cells.rail.forEach(([x, y], i) => { Mx.makeTranslation(this.wx(x), -0.55, this.wz(y)); bed.setMatrixAt(i, Mx); });
    bed.receiveShadow = true; grp.add(bed);
    // ограждения-ленты
    this.tapeGroup = new T.Group(); grp.add(this.tapeGroup); this.buildTapes();
    // выходы, турникеты, эскалаторы
    for (let y = 0; y < Gm.h; y++) for (let x = 0; x < Gm.w; x++) {
      const c = Gm.map[y][x];
      if (c === 'E') this.addExit(grp, x, y);
      if (c === 'P') this.addExit(grp, x, y, true);
      if (c === 'T') this.addGate(grp, x, y);
      if (Sim.CONV[c] !== undefined) this.addConv(grp, x, y, Sim.CONV[c]);
    }
  };

  P.addColumn = function (grp, x, y) {
    const st = this.st;
    const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y)); grp.add(g);
    const cm = mat('col' + st.col, () => std({ map: TX.marble('#' + new T.Color(st.col).getHexString()), roughness: 0.25 }));
    const top = mat('colTop' + (st.colTop || st.col), () => std({ color: st.colTop || st.col, roughness: 0.3, metalness: st.shape === 'arch' ? 0.8 : 0.1 }));
    const base = new T.Mesh(new T.CylinderGeometry(0.32, 0.36, 0.12, 20), top); base.position.y = 0.06; g.add(base);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.24, 0.26, 1.15, 20), cm); shaft.position.y = 0.66; shaft.castShadow = true; g.add(shaft);
    if (st.shape === 'lotus') {
      const cap = new T.Mesh(new T.CylinderGeometry(0.5, 0.24, 0.35, 10), top); cap.position.y = 1.4; cap.castShadow = true; g.add(cap);
    } else if (st.shape === 'arch') {
      for (let i = 0; i < 4; i++) { const r = new T.Mesh(new T.BoxGeometry(0.06, 1.1, 0.06), top); r.position.set(Math.cos(i * Math.PI / 2) * 0.25, 0.66, Math.sin(i * Math.PI / 2) * 0.25); g.add(r); }
      const cap = new T.Mesh(new T.CylinderGeometry(0.34, 0.26, 0.14, 20), top); cap.position.y = 1.28; g.add(cap);
    } else {
      const cap = new T.Mesh(new T.CylinderGeometry(0.34, 0.26, 0.16, 20), top); cap.position.y = 1.3; cap.castShadow = true; g.add(cap);
    }
  };

  P.buildTapes = function () {
    const Gm = this.G;
    while (this.tapeGroup.children.length) this.tapeGroup.remove(this.tapeGroup.children[0]);
    const postG = new T.CylinderGeometry(0.035, 0.05, 0.5, 8);
    const postM = mat('post', () => std({ color: 0x9aa3b5, metalness: 0.7, roughness: 0.3 }));
    const tapeM = mat('tapeM', () => std({ map: TX.tape(), side: T.DoubleSide, roughness: 0.6 }));
    for (let y = 0; y < Gm.h; y++) for (let x = 0; x < Gm.w; x++) {
      if (Gm.map[y][x] !== 'x') continue;
      const horiz = Gm.map[y][x - 1] === 'x' || Gm.map[y][x + 1] === 'x' || !((Gm.map[y - 1] && Gm.map[y - 1][x] === 'x') || (Gm.map[y + 1] && Gm.map[y + 1][x] === 'x'));
      const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y)); if (!horiz) g.rotation.y = Math.PI / 2;
      for (const s of [-0.45, 0.45]) { const p = new T.Mesh(postG, postM); p.position.set(s, 0.25, 0); p.castShadow = true; g.add(p); }
      const band = new T.Mesh(new T.PlaneGeometry(0.9, 0.1), tapeM); band.position.y = 0.43; g.add(band);
      const cone = new T.Mesh(new T.ConeGeometry(0.1, 0.25, 10), mat('cone', () => std({ color: 0xff6a1a }))); cone.position.set(0, 0.125, 0.25); cone.castShadow = true; g.add(cone);
      this.tapeGroup.add(g);
    }
  };

  P.addExit = function (grp, x, y, transfer) {
    const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y)); grp.add(g);
    const ch = transfer ? 'P' : 'E';
    const glow = new T.Mesh(new T.PlaneGeometry(0.96, 0.96), transfer ? mat('trFloor', () => new T.MeshBasicMaterial({ color: 0xf2a900, transparent: true, opacity: 0.55 })) : mat('exitFloor', () => new T.MeshBasicMaterial({ color: 0x3fd07f, transparent: true, opacity: 0.55 })));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.012; g.add(glow);
    const arr = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), mat('exitArrow', () => new T.MeshBasicMaterial({ map: TX.arrow('#ffffff'), transparent: true, depthWrite: false })));
    arr.rotation.x = -Math.PI / 2; arr.position.y = 0.02; g.add(arr);
    // табло над выходом – одно на группу соседних выходов
    const leftE = this.G.map[y][x - 1] === ch;
    if (!leftE) {
      let w = 1; while (this.G.map[y][x + w] === ch) w++;
      const sign = new T.Mesh(new T.PlaneGeometry(Math.max(1.3, w * 0.95), 0.34), new T.MeshBasicMaterial({ map: transfer ? TX.transferSign() : TX.exitSign() }));
      sign.position.set((w - 1) / 2, 1.35, y === 0 ? -0.35 : 0.35); sign.rotation.x = y === 0 ? -0.55 : 0.55; if (y !== 0) sign.rotation.y = Math.PI;
      g.add(sign);
    }
    this.dyn.exits.push({ glow, arr });
  };
  P.addGate = function (grp, x, y) {
    const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y)); grp.add(g);
    const bodyM = mat('gateBody', () => std({ color: 0xaab2c0, metalness: 0.6, roughness: 0.3 }));
    for (const s of [-0.38, 0.38]) { const b = new T.Mesh(new T.BoxGeometry(0.18, 0.62, 0.7), bodyM); b.position.set(s, 0.31, 0); b.castShadow = true; g.add(b); }
    const lightM = std({ color: 0x2fbf71, emissive: 0x2fbf71, emissiveIntensity: 1.2 });
    const light = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), lightM); light.position.set(-0.38, 0.66, 0.25); g.add(light);
    const doorM = std({ color: 0xd0e0ff, transparent: true, opacity: 0.55, roughness: 0.1 });
    const h1 = new T.Group(); h1.position.x = -0.29; const d1 = new T.Mesh(new T.BoxGeometry(0.3, 0.42, 0.03), doorM); d1.position.set(0.15, 0.36, 0); h1.add(d1);
    const h2 = new T.Group(); h2.position.x = 0.29; const d2 = new T.Mesh(new T.BoxGeometry(0.3, 0.42, 0.03), doorM); d2.position.set(-0.15, 0.36, 0); h2.add(d2);
    g.add(h1, h2);
    const floor = new T.Mesh(new T.PlaneGeometry(0.96, 0.96), new T.MeshBasicMaterial({ color: 0x2fbf71, transparent: true, opacity: 0.4 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; g.add(floor);
    const gate = this.G.gates.find(q => q.x === x && q.y === y);
    this.dyn.gates.push({ gate, lightM, h1, h2, floor, k: 0 });
  };
  P.addConv = function (grp, x, y, dir) {
    const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y)); g.rotation.y = -dir * Math.PI / 2; grp.add(g);
    const tex = TX.stripes(dir === 2).clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = T.RepeatWrapping;
    const top = new T.Mesh(new T.PlaneGeometry(0.78, 1), new T.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.3 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.02; top.receiveShadow = true; g.add(top);
    const railM = mat('convRail', () => std({ color: 0x23262f, roughness: 0.4, metalness: 0.5 }));
    for (const s of [-0.44, 0.44]) {
      const r = new T.Mesh(new T.BoxGeometry(0.1, 0.34, 1), railM); r.position.set(s, 0.17, 0); r.castShadow = true; g.add(r);
      // торшер на балюстраде – как в метро
      const pole = new T.Mesh(new T.CylinderGeometry(0.015, 0.02, 0.35, 6), mat('lampPole', () => std({ color: 0xc9a24a, metalness: 0.9, roughness: 0.2 }))); pole.position.set(s, 0.5, 0); g.add(pole);
      const shade = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), mat('lampShade', () => std({ color: 0xfff1c0, emissive: 0xffd98a, emissiveIntensity: 1.3 }))); shade.position.set(s, 0.7, 0); g.add(shade);
    }
    this.dyn.convs.push({ tex, g, x, y, ch: this.G.map[y][x], top });
  };

  // поезда вдоль путей (вертикальные пролёты)
  P.buildTrains = function () {
    const Gm = this.G;
    this.trains = [];
    for (let x = 0; x < Gm.w; x++) {
      let y = 0;
      while (y < Gm.h) {
        if (Gm.map[y][x] !== '=') { y++; continue; }
        let y2 = y; while (y2 + 1 < Gm.h && Gm.map[y2 + 1][x] === '=') y2++;
        if (y2 - y >= 2) this.trains.push(this.makeTrain(x, y, y2));
        y = y2 + 1;
      }
    }
  };
  P.makeTrain = function (x, y1, y2) {
    const Gm = this.G;
    const t = new T.Group();
    const len = y2 - y1 + 1;
    const side = x < Gm.w / 2 ? 1 : -1; // в какую сторону платформа
    const bodyM = mat('trainSide', () => std({ map: TX.trainSide(), metalness: 0.3, roughness: 0.4 }));
    const roofM = mat('trainRoof', () => std({ map: TX.trainRoof(), metalness: 0.3, roughness: 0.5 }));
    const endM = mat('trainEnd', () => std({ color: 0x2f62a8, metalness: 0.3, roughness: 0.4 }));
    const cars = Math.max(1, Math.round(len / 3.3)), cl = len / cars;
    for (let i = 0; i < cars; i++) {
      const cz = -len / 2 + cl * (i + 0.5);
      const b = new T.Mesh(new T.BoxGeometry(0.86, 0.95, cl - 0.08), [bodyM, bodyM, roofM, endM, endM, endM]);
      b.position.set(0, -0.02, cz); b.castShadow = true; t.add(b);
      b.material[0].map.rotation = 0;
    }
    // фары головного вагона
    const front = new T.Mesh(new T.BoxGeometry(0.7, 0.12, 0.02), mat('lights', () => std({ color: 0xffffff, emissive: 0xfff4c0, emissiveIntensity: 1.5 })));
    front.position.set(0, 0.2, -len / 2 - 0.0); t.add(front);
    const doors = [];
    for (const d of Gm.doors) {
      if (Math.abs(d.x - x) !== 1 || d.y < y1 || d.y > y2) continue;
      const dz = d.y - (y1 + y2) / 2;
      const side = d.x > x ? 1 : -1;
      const dark = new T.Mesh(new T.PlaneGeometry(0.62, 0.8), mat('doorDark', () => new T.MeshBasicMaterial({ color: 0x241c10 })));
      dark.position.set(side * 0.437, 0, dz); dark.rotation.y = side * Math.PI / 2; t.add(dark);
      const dm = mat('trainDoor', () => std({ color: 0xa7b9d6, metalness: 0.4, roughness: 0.3 }));
      const a = new T.Mesh(new T.BoxGeometry(0.03, 0.8, 0.31), dm), b2 = new T.Mesh(new T.BoxGeometry(0.03, 0.8, 0.31), dm);
      a.position.set(side * 0.445, 0, dz - 0.155); b2.position.set(side * 0.445, 0, dz + 0.155);
      t.add(a, b2); doors.push({ a, b: b2, dz });
    }
    const cx = this.wx(x), cz = (this.wz(y1) + this.wz(y2)) / 2;
    t.position.set(cx, -0.08, cz);
    this.world.add(t);
    return { g: t, cz, len, doors, dirIn: side > 0 ? 1 : -1 };
  };

  P.fit = function () {
    if (!this.G) return;
    const Gm = this.G, aspect = this.w / this.h;
    this.cam.aspect = aspect;
    const elev = 60 * Math.PI / 180;
    const target = new T.Vector3(0, 0, 0.3);
    const pts = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const yy of [0, 1.2]) pts.push(new T.Vector3(sx * Gm.w / 2, yy, sz * Gm.h / 2));
    let lo = 4, hi = 80;
    for (let i = 0; i < 30; i++) {
      const d = (lo + hi) / 2;
      this.cam.position.set(0, Math.sin(elev) * d, Math.cos(elev) * d).add(target);
      this.cam.lookAt(target); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
      let ok = true;
      for (const p of pts) { const v = p.clone().project(this.cam); if (Math.abs(v.x) > 0.99 || Math.abs(v.y) > 0.98) { ok = false; break; } }
      if (ok) hi = d; else lo = d;
    }
    this.cam.position.set(0, Math.sin(elev) * hi, Math.cos(elev) * hi).add(target);
    this.cam.lookAt(target); this.cam.updateProjectionMatrix();
    this.camBase = this.cam.position.clone(); this.camTarget = target;
  };
  P.resize = function (w, h, dpr) {
    this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(dpr || 1, this.quality === 'high' ? 2 : 1.25));
    this.r.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.fit();
  };
  P.project = function (x, y, height) {
    const v = new T.Vector3(this.wx(x), height || 0, this.wz(y)).project(this.cam);
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h };
  };
  P.burst = function (x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: TX.glow(), color, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      s.scale.setScalar(0.18); s.position.set(this.wx(x), 0.5, this.wz(y));
      s.userData = { v: new T.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3), t: 0, life: 0.7 };
      this.world.add(s); this.fx.push(s);
    }
  };
  P.shake = function (k) { this.camShake = Math.max(this.camShake, k); };

  function sprite(map, scale, y) {
    const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, transparent: true }));
    s.scale.set(scale, scale, 1); s.position.y = y; s.renderOrder = 10; return s;
  }

  // таблички и стойки, расставленные игроком; служебные двери и ленты по карте
  P.syncPlaced = function () {
    const Gm = this.G;
    if (this.placedVer === Gm.version) return;
    this.placedVer = Gm.version;
    // ленты/двери
    this.buildTapes();
    for (const c of this.dyn.convs) {
      const now = Gm.map[c.y][c.x];
      if (now !== c.ch && Sim.CONV[now] !== undefined) {
        c.ch = now; c.g.rotation.y = -Sim.CONV[now] * Math.PI / 2;
        const t2 = TX.stripes(Sim.CONV[now] === 2).clone(); t2.needsUpdate = true; t2.wrapS = t2.wrapT = T.RepeatWrapping;
        c.top.material.map = t2; c.top.material.needsUpdate = true; c.tex = t2;
        this.burst(c.x, c.y, 0x7fb8ff, 4);
      }
    }
    for (const k of Object.keys(Gm.wet)) {
      if (this.placed['w' + k]) continue;
      const [x, y] = k.split(',').map(Number);
      const w = new T.Mesh(new T.CircleGeometry(0.48, 18), new T.MeshStandardMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.3 }));
      w.rotation.x = -Math.PI / 2; w.position.set(this.wx(x), 0.015, this.wz(y)); w.userData.wetKey = k;
      this.placedGroup.add(w); this.placed['w' + k] = w;
    }
    for (const c of this.staticGroup.children.slice()) if (c.userData.svc) { const [x, y] = c.userData.svc; if (Gm.map[y][x] !== 'S') { this.staticGroup.remove(c); this.burst(x, y, 0xffd34d, 10); } }
    for (const k of Object.keys(Gm.signs)) {
      if (this.placed['s' + k]) continue;
      const [x, y] = k.split(',').map(Number), dir = Gm.signs[k];
      const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y));
      // стойка с табличкой-стрелкой и стрелка на полу
      const d = Sim.DIRS[dir];
      const floorArrow = new T.Mesh(new T.PlaneGeometry(0.95, 0.95), mat('floorArrow', () => new T.MeshBasicMaterial({ map: TX.arrow('#2f8bff'), transparent: true, opacity: 0.85, depthWrite: false })));
      floorArrow.rotation.x = -Math.PI / 2; floorArrow.rotation.z = -dir * Math.PI / 2; floorArrow.position.y = 0.02; g.add(floorArrow);
      const pole = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.75, 8), mat('signPole', () => std({ color: 0x9aa3b5, metalness: 0.8, roughness: 0.25 })));
      pole.position.set(-d[0] * 0.3, 0.375, -d[1] * 0.3); pole.castShadow = true; g.add(pole);
      const foot = new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 0.04, 14), mat('signPole', () => std({ color: 0x9aa3b5 }))); foot.position.set(-d[0] * 0.3, 0.02, -d[1] * 0.3); g.add(foot);
      const face = new T.Sprite(new T.SpriteMaterial({ map: TX.signFace(), transparent: true }));
      face.material.rotation = -dir * Math.PI / 2; face.scale.set(0.42, 0.42, 1); face.position.set(-d[0] * 0.3, 0.9, -d[1] * 0.3); g.add(face);
      g.scale.setScalar(0.01); g.userData.grow = 0;
      this.placedGroup.add(g); this.placed['s' + k] = g;
    }
    for (const k of Object.keys(Gm.barriers)) {
      if (this.placed['b' + k]) continue;
      const [x, y] = k.split(',').map(Number);
      const g = new T.Group(); g.position.set(this.wx(x), 0, this.wz(y));
      const postM = mat('stPost', () => std({ color: 0xd8dde6, metalness: 0.85, roughness: 0.2 }));
      const beltM = mat('stBelt', () => std({ color: 0xd8262c, roughness: 0.5, side: T.DoubleSide }));
      const pts = [[-0.38, -0.38], [0.38, -0.38], [0.38, 0.38], [-0.38, 0.38]];
      for (const [px, pz] of pts) {
        const p = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.62, 8), postM); p.position.set(px, 0.31, pz); p.castShadow = true; g.add(p);
        const b = new T.Mesh(new T.CylinderGeometry(0.09, 0.1, 0.03, 12), postM); b.position.set(px, 0.015, pz); g.add(b);
      }
      for (let i = 0; i < 4; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4];
        const belt = new T.Mesh(new T.PlaneGeometry(0.76, 0.07), beltM);
        belt.position.set((ax + bx) / 2, 0.56, (az + bz) / 2); belt.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(belt);
      }
      g.scale.setScalar(0.01); g.userData.grow = 0;
      this.placedGroup.add(g); this.placed['b' + k] = g;
    }
  };

  P.ensurePax = function (p, rares) {
    let m = this.pax.get(p.id);
    if (m) return m;
    m = person(p.kind === 'granny' ? 0x7d4f9e : p.color, p.look || p.id, p.kind, this.quality === 'low');
    const ud = m.userData;
    if (p.transfer) { ud.tr = sprite(TX.bubble('⇄', '#f2a900'), 0.34, 1.25); m.add(ud.tr); }
    ud.ring = new T.Mesh(G.disc, new T.MeshBasicMaterial({ map: TX.ring(), color: 0xff3b3b, transparent: true, depthWrite: false }));
    ud.ring.rotation.x = -Math.PI / 2; ud.ring.position.y = 0.025; ud.ring.renderOrder = 2; m.add(ud.ring);
    ud.warn = sprite(TX.danger(), 0.44, 1.5); ud.warn.visible = false; m.add(ud.warn);
    if (p.rare) {
      const r = rares.find(q => q.id === p.rare);
      ud.rareGlow = new T.Sprite(new T.SpriteMaterial({ map: TX.glow(), color: 0xffd34d, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      ud.rareGlow.scale.set(0.9, 0.9, 1); ud.rareGlow.position.y = 1.5; m.add(ud.rareGlow);
      ud.rareIcon = sprite(TX.emoji(r ? r.e : '⭐'), 0.5, 1.5); m.add(ud.rareIcon);
    }
    this.world.add(m); this.pax.set(p.id, m);
    return m;
  };
  P.setRole = function (m, p) {
    const ud = m.userData;
    const k = p.role || '';
    if (ud.roleKey === k) return;
    ud.roleKey = k;
    if (ud.roleObjs) for (const o of ud.roleObjs) o.parent && o.parent.remove(o);
    ud.roleObjs = [];
    ud.coat.color.copy(ud.base);
    if (k === 's') { const i = sprite(TX.bubble('⚡', '#e8a20c'), 0.42, 1.45); m.add(i); ud.roleObjs.push(i); ud.coat.color.set(0xffc21a); }
    if (k === 'g') { const i = sprite(TX.bubble('😤', '#d9262c'), 0.42, 1.45); m.add(i); ud.roleObjs.push(i); ud.coat.color.set(0xb52222); }
    if (k === 'k') { const i = sprite(TX.bubble('🚩', '#2e86de'), 0.44, 1.45); m.add(i); ud.roleObjs.push(i); ud.coat.color.set(0x2e86de); }
    if (k === 'm') { const i = sprite(TX.bubble('🎻', '#8e44ad'), 0.44, 1.45); m.add(i); ud.roleObjs.push(i); ud.coat.color.set(0x8e44ad); }
    if (k === 'c') { const i = sprite(TX.bubble('🧹', '#27ae60'), 0.44, 1.45); m.add(i); ud.roleObjs.push(i); ud.coat.color.set(0x5dade2); }
    if (k === 'r') {
      const h = new T.Mesh(G.helmet, M.yellow); h.position.y = 0.86; ud.inner.add(h);
      const i = sprite(TX.bubble('🔧', '#ff7a1a'), 0.42, 1.45); m.add(i); ud.roleObjs.push(h, i); ud.coat.color.set(0xff7a1a);
    }
  };

  P.render = function (st) {
    const Gm = this.G; if (!Gm) return;
    const time = st.time, dt = st.dt || 1 / 60;
    for (const d of this.dyn.gates) {
      const open = Sim.gateOpen(Gm, d.gate);
      d.k += ((open ? 1 : 0) - d.k) * 0.25;
      d.h1.rotation.y = d.k * 1.4; d.h2.rotation.y = -d.k * 1.4;
      const c = open ? 0x2fbf71 : 0xff3b3b;
      d.lightM.color.set(c); d.lightM.emissive.set(c); d.floor.material.color.set(c); d.floor.material.opacity = open ? 0.4 : 0.25;
    }
    for (const e of this.dyn.exits) { e.glow.material.opacity = 0.4 + 0.2 * Math.sin(time * 3); e.arr.position.z = -0.12 * ((time * 0.8) % 1); }
    for (const c of this.dyn.convs) c.tex.offset.y = (time * 1.4) % 1;
    // поезда: въезд и отъезд вдоль путей
    let shift = 0;
    if (st.phase === 'intro') { const k = Math.min(1, st.phaseT / 1.2); shift = (1 - (1 - Math.pow(1 - k, 3))) * (Gm.h + 2); }
    if (st.phase === 'outro') { const k = Math.min(1, st.phaseT / 1.4); shift = -k * k * (Gm.h + 4); }
    const open = st.phase === 'play' && Gm.spawned < Gm.n ? 1 : 0;
    this.doorK = (this.doorK || 0) + (open - (this.doorK || 0)) * 0.15;
    for (const t of this.trains) {
      t.g.position.z = t.cz + shift * t.dirIn;
      for (const d of t.doors) { d.a.position.z = d.dz - 0.155 - this.doorK * 0.28; d.b.position.z = d.dz + 0.155 + this.doorK * 0.28; }
    }
    // таблички/стойки
    this.syncPlaced();
    for (const c of this.placedGroup.children) if (c.userData.wetKey) {
      const until = Gm.wet[c.userData.wetKey] || 0, left = until - Gm.t;
      c.visible = left > 0; c.material.opacity = Math.max(0, Math.min(0.45, left / 3 * 0.45));
    }
    if (this.snow) {
      const a = this.snow.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let yy = a.getY(i) - dt * 0.6; if (yy < 0) yy = 5; a.setY(i, yy); a.setX(i, a.getX(i) + Math.sin(time + i) * dt * 0.1); }
      a.needsUpdate = true;
    }
    for (const g of this.placedGroup.children) if (g.userData.grow < 1) { g.userData.grow = Math.min(1, g.userData.grow + dt * 5); const k = g.userData.grow; g.scale.setScalar(k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15); }
    // дежурные
    Gm.ctrls.forEach((k, i) => {
      const m = this.staffM[i]; if (!m) return;
      m.position.set(this.wx(k.x), 0, this.wz(k.y));
      m.userData.inner.rotation.y = k.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      const sw = Math.sin(time * 9) * 0.5; m.userData.l1.rotation.x = sw; m.userData.l2.rotation.x = -sw; m.userData.a1.rotation.x = -sw * 0.6; m.userData.a2.rotation.x = sw * 0.6;
    });
    // пассажиры
    for (const p of Gm.pax) {
      const m = this.ensurePax(p, st.rares);
      const ud = m.userData;
      if (p.state === 'saved' || p.state === 'lost') {
        const k = (Gm.t - p.endT) / 0.6;
        if (k >= 1) { m.visible = false; continue; }
        m.visible = true; ud.ring.visible = false; ud.warn.visible = false;
        if (p.state === 'saved') { m.position.y = k * 0.7; m.scale.setScalar(1 - k * 0.5); }
        else { const d = Sim.DIRS[p.dir]; m.position.x = this.wx(p.cx) + d[0] * k * 0.4; m.position.z = this.wz(p.cy) + d[1] * k * 0.4; m.scale.setScalar(1 - k * 0.9); }
        continue;
      }
      m.visible = true;
      const pos = Sim.posOf(p);
      m.position.set(this.wx(pos.x), 0, this.wz(pos.y));
      const target = Math.atan2(Sim.DIRS[p.dir][0], Sim.DIRS[p.dir][1]);
      let dr = target - (ud.rot === undefined ? target : ud.rot);
      while (dr > Math.PI) dr -= TAU; while (dr < -Math.PI) dr += TAU;
      ud.rot = (ud.rot === undefined ? target : ud.rot) + dr * 0.25;
      ud.inner.rotation.y = ud.rot;
      const walking = p.pause <= 0 && p.wait <= 0;
      const sp = p.role === 's' ? 18 : 11;
      const sw = walking ? Math.sin(time * sp + p.id) * 0.6 : 0;
      ud.l1.rotation.x = sw; ud.l2.rotation.x = -sw; ud.a1.rotation.x = -sw * 0.7; ud.a2.rotation.x = sw * 0.7;
      ud.inner.position.y = walking ? Math.abs(Math.sin(time * sp + p.id)) * 0.04 : 0;
      this.setRole(m, p);
      const fate = st.fates && st.fates.get(p.id);
      const danger = fate === 'lost';
      ud.ring.visible = danger || st.focusId === p.id;
      if (ud.ring.visible) { ud.ring.material.color.set(st.focusId === p.id ? 0xffd34d : 0xff3b3b); ud.ring.scale.setScalar(0.78 + 0.12 * Math.sin(time * 8)); }
      ud.warn.visible = danger && st.phase === 'play';
      if (ud.warn.visible) ud.warn.position.y = (ud.rareIcon ? 1.95 : 1.45) + 0.06 * Math.sin(time * 6);
      if (ud.rareIcon) { ud.rareIcon.position.y = 1.5 + 0.05 * Math.sin(time * 4); ud.rareGlow.material.opacity = 0.6 + 0.3 * Math.sin(time * 6); }
      if (p.role === 'm' && p.play > 0 && Math.random() < dt * 3) {
        const nt = sprite(TX.emoji(Math.random() < 0.5 ? '🎵' : '🎶'), 0.3, 1.3); nt.position.set(m.position.x, 1.3, m.position.z);
        nt.userData = { v: new T.Vector3((Math.random() - 0.5) * 0.6, 0.9, 0), t: 0, life: 1.2 }; nt.material.depthTest = false; this.world.add(nt); this.fx.push(nt);
      }
      if (p.pause > 0 && p.checked && !ud.ticket) { ud.ticket = sprite(TX.emoji('🎫'), 0.38, 1.3); m.add(ud.ticket); }
      if (ud.ticket) ud.ticket.visible = p.pause > 0;
    }
    // путь фокуса
    const fp = st.focusPath;
    if (fp && fp.path.length > 1) {
      const Mx = new T.Matrix4();
      this.pathDots.material.color.set(fp.fate === 'lost' ? 0xff4d4d : fp.fate === 'exit' ? 0x4dff8a : 0xffd34d);
      let n = 0;
      for (let i = 0; i < fp.path.length - 1 && n < 118; i++) {
        const [ax, ay] = fp.path[i], [bx, by] = fp.path[i + 1];
        for (let s = 0; s < 3; s++) { const k = s / 3; Mx.makeRotationX(-Math.PI / 2); Mx.setPosition(this.wx(ax + (bx - ax) * k), 0.04, this.wz(ay + (by - ay) * k)); this.pathDots.setMatrixAt(n++, Mx); }
      }
      this.pathDots.count = n; this.pathDots.instanceMatrix.needsUpdate = true;
    } else this.pathDots.count = 0;
    // подсказка
    if (st.hint !== this.hintShown) {
      this.hintShown = st.hint;
      this.world.remove(this.hintGroup); this.hintGroup = new T.Group(); this.world.add(this.hintGroup);
      if (st.hint) for (const a of st.hint) {
        const g = new T.Group(); g.position.set(this.wx(a.x), 0, this.wz(a.y));
        const disc = new T.Mesh(G.disc, new T.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.55, depthWrite: false }));
        disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03; disc.scale.setScalar(0.9); g.add(disc);
        g.add(sprite(TX.bubble({ p: '👉', b: '🚧', s: '⚡', g: '😤', r: '🔧' }[a.role], '#e8a20c'), 0.55, 0.9));
        if (a.role === 'p') {
          const dec = new T.Mesh(new T.PlaneGeometry(0.8, 0.8), new T.MeshBasicMaterial({ map: TX.arrow('#ffd34d'), transparent: true, depthWrite: false }));
          dec.rotation.x = -Math.PI / 2; dec.rotation.z = -a.dir * Math.PI / 2; dec.position.set(Sim.DIRS[a.dir][0] * 0.55, 0.04, Sim.DIRS[a.dir][1] * 0.55); g.add(dec);
        }
        this.hintGroup.add(g);
      }
    }
    if (this.hintGroup) this.hintGroup.visible = !!st.hint && Math.sin(time * 6) > -0.6;
    for (const s of this.fx) { const u = s.userData; u.t += dt; s.position.addScaledVector(u.v, dt); u.v.y -= 6 * dt; s.material.opacity = Math.max(0, 1 - u.t / u.life); }
    this.fx = this.fx.filter(s => { if (s.userData.t >= s.userData.life) { this.world.remove(s); s.material.dispose(); return false; } return true; });
    if (this.camBase) {
      this.cam.position.copy(this.camBase);
      if (st.camOrbit) { const a = Math.sin(time * 0.15) * 0.2; const d = this.camBase.clone().sub(this.camTarget); d.applyAxisAngle(new T.Vector3(0, 1, 0), a); this.cam.position.copy(this.camTarget).add(d); this.cam.lookAt(this.camTarget); }
      if (this.camShake > 0) { this.cam.position.x += (Math.random() - 0.5) * 0.15 * this.camShake; this.camShake = Math.max(0, this.camShake - dt * 3); }
    }
    this.r.render(this.scene, this.cam);
  };

  root.Renderer3D = Renderer3D;
})(window);
