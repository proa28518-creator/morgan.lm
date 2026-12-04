// scenes/set.js — henry-memory (Build pass previz set, made new for this voice).
// 22 places on the 400 D grid, one per SHOT_PLAN place (C01/C02 share the void). Each place: its own sky dome
// (depth-writing, r 170 < half the grid step), a floor, walls where the place is a room, rows of real dressing so
// the set bar has detail to measure, 2+ visible practicals, and its hero object from the plan. Hero motion is
// pure in t (update(t) reads only t and the timing table film.js passes in world.setOpts.timing).
// Materials: one shared two-tone sun shader (the kit look) + basic materials for glowing practicals and print.
// Places (origin x): void 0, hall 400, hippocampus 800, office 1200, exterior 1600, admission 2000,
// preop 2400, corridor 2800, or 3200, aerial 3600, lab 4000, testing 4400, garden 4800, bedroom 5200,
// synapse 5600, cluster 6000, theater 6400, paper 6800, care 7200, ltp 7600, orbit 8000, final 8400.

const VERT = `varying vec3 vN; varying vec2 vUv;
void main() { vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `uniform vec3 uColor, uSunDir, uLit, uShade; uniform sampler2D uMap; uniform float uHasMap; uniform vec2 uRepeat;
varying vec3 vN; varying vec2 vUv;
void main() { vec3 base = uColor; if (uHasMap > .5) base *= texture2D(uMap, vUv * uRepeat).rgb;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float lit = smoothstep(-.02, .22, dot(n, normalize(uSunDir)));
  gl_FragColor = vec4(base * mix(uShade, uLit, lit), 1.0); }`;
const SKY_V = `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_F = `uniform vec3 uTop, uHor, uLow; varying vec3 vD;
void main() { float y = normalize(vD).y; vec3 c = y > 0. ? mix(uHor, uTop, pow(clamp(y * 2.0, 0., 1.), .7)) : mix(uHor, uLow, clamp(-y * 5., 0., 1.)); gl_FragColor = vec4(c, 1.); }`;

const clamp01 = v => Math.min(1, Math.max(0, v));
const seg = (t, a, b) => clamp01((t - a) / Math.max(1e-6, b - a));
const smooth = k => k * k * (3 - 2 * k);
const lerp = (a, b, k) => a + (b - a) * k;
const rng = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

function canvasTex(THREE, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export async function buildSet(THREE, scene, opts = {}, kit) {
  const group = new THREE.Group(); group.name = 'set.henry'; scene.add(group);
  const T = opts.timing || {};
  const W = id => (T.windows && T.windows[id]) || [0, 0];
  const U = { uSunDir: { value: new THREE.Vector3(-.5, .74, .45) }, uLit: { value: new THREE.Vector3(1.06, 1.0, .92) }, uShade: { value: new THREE.Vector3(.56, .61, .82) } };
  const mat = (color, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!o.transparent, opacity: o.opacity ?? 1,
    uniforms: { ...U, uColor: { value: new THREE.Color(color) }, uMap: { value: o.map || null }, uHasMap: { value: o.map ? 1 : 0 }, uRepeat: { value: new THREE.Vector2(...(o.rep || [1, 1])) } } });
  const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, side: o.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
  const anims = [];
  const points = {};
  const anchor = (parent, name, x, y, z) => { const a = new THREE.Object3D(); a.name = name; a.position.set(x, y, z); parent.add(a); points[name] = a; return a; };

  const B = (p, w, h, d, m, x, y, z, o = {}) => { const ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); ms.position.set(x, y, z);
    if (o.ry) ms.rotation.y = o.ry; if (o.rx) ms.rotation.x = o.rx; if (o.rz) ms.rotation.z = o.rz; if (o.name) ms.name = o.name; p.add(ms); return ms; };
  const CY = (p, r0, r1, h, m, x, y, z, o = {}) => { const ms = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, o.seg || 14), m); ms.position.set(x, y, z);
    if (o.ry) ms.rotation.y = o.ry; if (o.rx) ms.rotation.x = o.rx; if (o.rz) ms.rotation.z = o.rz; if (o.name) ms.name = o.name; p.add(ms); return ms; };
  const SP = (p, r, m, x, y, z, o = {}) => { const ms = new THREE.Mesh(new THREE.SphereGeometry(r, o.ws || 18, o.hs || 12), m); ms.position.set(x, y, z);
    if (o.s) ms.scale.set(...o.s); if (o.name) ms.name = o.name; p.add(ms); return ms; };
  const PL = (p, w, h, m, x, y, z, o = {}) => { const ms = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); ms.position.set(x, y, z);
    if (o.ry) ms.rotation.y = o.ry; if (o.rx) ms.rotation.x = o.rx; if (o.rz) ms.rotation.z = o.rz; if (o.name) ms.name = o.name; p.add(ms); return ms; };
  const floor = (p, w, d, m, x = 0, z = 0, y = 0) => { const ms = PL(p, w, d, m, x, y, z, { rx: -Math.PI / 2 }); ms.renderOrder = -2; return ms; };

  const textTex = (lines, o = {}) => canvasTex(THREE, o.w || 512, o.h || 256, (g, W2, H2) => {
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W2, H2); }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = H2 * .03; g.strokeRect(H2 * .03, H2 * .03, W2 - H2 * .06, H2 - H2 * .06); }
    g.fillStyle = o.fg || '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const arr = Array.isArray(lines) ? lines : [lines];
    arr.forEach((ln, i) => { const fs = (o.fs || .5) * H2 / Math.max(1, arr.length) * (arr.length > 1 ? 1.5 : 1);
      g.font = `900 ${fs}px ${o.family || 'Georgia, serif'}`;
      if (o.stroke) { g.lineWidth = fs * .14; g.strokeStyle = o.stroke; g.strokeText(ln, W2 / 2, H2 * (i + .5) / arr.length); }
      g.fillText(ln, W2 / 2, H2 * (i + .5) / arr.length); });
  });
  const sign = (p, lines, w, h, x, y, z, o = {}) => PL(p, w, h, new THREE.MeshBasicMaterial({ map: textTex(lines, o), transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide }), x, y, z, o);

  // ---- shared canvas patterns (prints with real high-frequency detail for the set bar)
  const gridTex = (line, cell, base) => canvasTex(THREE, 256, 256, (g, n) => {
    g.fillStyle = base || '#ffffff'; g.fillRect(0, 0, n, n); g.strokeStyle = line || 'rgba(30,40,50,.55)'; g.lineWidth = 3;
    const cl = cell || 8; for (let i = 0; i <= cl; i++) { g.beginPath(); g.moveTo(i * n / cl, 0); g.lineTo(i * n / cl, n); g.stroke(); g.beginPath(); g.moveTo(0, i * n / cl); g.lineTo(n, i * n / cl); g.stroke(); } });
  const stoneTex = canvasTex(THREE, 512, 512, (g, n) => { const R = rng(31); g.fillStyle = '#cfc8ba'; g.fillRect(0, 0, n, n);
    const rows = 8, rh = n / rows; for (let r = 0; r < rows; r++) for (let c = -1; c < 4; c++) { const v = 195 + R() * 45 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 18})`; const bw = n / 3; g.fillRect(c * bw + (r % 2) * bw / 2 + 4, r * rh + 4, bw - 8, rh - 8); }
    g.fillStyle = 'rgba(90,84,74,.8)'; for (let r = 0; r <= rows; r++) g.fillRect(0, r * rh - 2, n, 4); });
  const planksTex = canvasTex(THREE, 512, 512, (g, n) => { const R = rng(47); const k = 7, s = n / k;
    for (let i = 0; i < k; i++) { const v = 205 + R() * 45 | 0; g.fillStyle = `rgb(${v},${v - 14},${v - 34})`; g.fillRect(i * s, 0, s, n);
      g.fillStyle = 'rgba(70,48,30,.16)'; for (let j = 0; j < 6; j++) g.fillRect(i * s + R() * s, 0, 2, n); g.fillStyle = 'rgba(60,40,26,.75)'; g.fillRect(i * s, 0, 3, n); } });
  const checkerTex = canvasTex(THREE, 512, 512, (g, n) => { const k = 6, s = n / k; for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) { g.fillStyle = (r + c) % 2 ? '#e8e4da' : '#9fb4a4'; g.fillRect(c * s, r * s, s, s); }
    g.fillStyle = 'rgba(70,80,74,.5)'; for (let i = 0; i <= k; i++) { g.fillRect(0, i * s - 1, n, 2); g.fillRect(i * s - 1, 0, 2, n); } });
  const brainTex = canvasTex(THREE, 512, 512, (g, n) => { const R = rng(97); g.fillStyle = '#d894a4'; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(146,64,84,.85)'; g.lineWidth = 7; g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { g.beginPath(); let x = R() * n, y = R() * n; g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (R() - .5) * 90; y += (R() - .5) * 90; g.quadraticCurveTo(x + (R() - .5) * 40, y + (R() - .5) * 40, x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(240,190,200,.5)'; g.lineWidth = 3; for (let i = 0; i < 40; i++) { g.beginPath(); const x = R() * n, y = R() * n; g.arc(x, y, 8 + R() * 22, R() * 3, R() * 3 + 2.4); g.stroke(); } });
  const heatTex = canvasTex(THREE, 512, 512, (g, n) => { const R = rng(61);
    const grad = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(40,16,64,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    g.fillStyle = '#2c1445'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 26; i++) grad(R() * n, R() * n, 40 + R() * 90, 'rgba(122,44,160,.55)');
    for (let i = 0; i < 16; i++) grad(R() * n, R() * n, 26 + R() * 60, 'rgba(232,110,44,.75)');
    for (let i = 0; i < 9; i++) grad(R() * n, R() * n, 14 + R() * 34, 'rgba(250,214,90,.95)'); });
  const webTex = canvasTex(THREE, 1024, 512, (g, n, h) => { const R = rng(113); g.fillStyle = '#16324e'; g.fillRect(0, 0, n, h);
    g.fillStyle = 'rgba(70,140,190,.25)'; for (let i = 0; i < 300; i++) g.fillRect(R() * n, R() * h, 3, 3);
    const pts = []; for (let i = 0; i < 46; i++) pts.push([R() * n, R() * h]);
    g.strokeStyle = 'rgba(120,220,255,.5)'; g.lineWidth = 2; for (const a of pts) for (const b of pts) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > 10 && d < 130) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
    g.fillStyle = '#bfeaff'; for (const a of pts) { g.beginPath(); g.arc(a[0], a[1], 4.5, 0, 7); g.fill(); } });
  const photoTex = canvasTex(THREE, 512, 384, (g, n, h) => { const R = rng(71); g.fillStyle = '#f2ead8'; g.fillRect(0, 0, n, h);
    const scenes = [['#7fa8c9', '#4a7a4f'], ['#c9a86a', '#7a4a3a'], ['#8fb8d8', '#3a5a7a'], ['#b8c9a8', '#5a7a4a'], ['#d8b8c8', '#6a4a5a'], ['#a8b8c9', '#445a6a']];
    scenes.forEach((sc, i) => { const x = 18 + (i % 3) * 164, y = 16 + Math.floor(i / 3) * 178, w = 148, hh = 160;
      g.fillStyle = sc[0]; g.fillRect(x, y, w, hh); g.fillStyle = sc[1]; g.fillRect(x, y + hh * .55, w, hh * .45);
      g.fillStyle = '#f4ead2'; g.beginPath(); g.arc(x + w * (.3 + R() * .4), y + hh * .38, 13, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,32,28,.65)'; g.fillRect(x + w * .3, y + hh * .52, w * .4, hh * .3); g.strokeStyle = '#8a7a5c'; g.lineWidth = 3; g.strokeRect(x, y, w, hh); }); });

  const dome = (p, top, hor, low) => { const m = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 12),
    new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: true,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(hor) }, uLow: { value: new THREE.Color(low) } } }));
    m.renderOrder = -10; p.add(m); return m; };
  const place = (ox, sky) => { const p = new THREE.Group(); p.position.set(ox, 0, 0); group.add(p); dome(p, sky[0], sky[1], sky[2]); return p; };
  const lampPost = (p, x, z, h = 4.6, col = '#ffd9a0') => { CY(p, .05, .07, h, mat('#3c3f48'), x, h / 2, z); SP(p, .3, glow(col), x, h + .15, z); B(p, .5, .08, .5, mat('#3c3f48'), x, h - .1, z); };
  const ceilPanel = (p, x, z, w = 2.2, d = 1.1, col = '#fdf6da') => { PL(p, w, d, glow(col), x, 4.96, z, { rx: Math.PI / 2 }); B(p, w + .12, .06, d + .12, mat('#8a8d94'), x, 5.0, z); };

  // ============ P1 MIND PALACE VOID (C01 brain ECU, C02 scale readout) ============
  {
    const p = place(0, ['#04050d', '#0b0d1c', '#02030a']);
    const R = rng(7);
    const disc = CY(p, 26, 26, .04, mat('#101018', { map: gridTex('rgba(90,120,180,.35)', 16, '#101018'), rep: [10, 10] }), 0, -.03, 0, { seg: 40 });
    disc.material.side = THREE.DoubleSide;
    for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4 + i * 1.5, .035, 8, 48), glow('#3f6ea8')); ring.rotation.x = Math.PI / 2; ring.position.set(0, .06 + i * .02, -2); p.add(ring); }
    const brain = new THREE.Group(); brain.name = 'brain'; brain.position.set(0, 2.0, -2); p.add(brain); points.brain = brain;
    const bm = mat('#ffffff', { map: brainTex, rep: [2, 1] });
    SP(brain, 1.05, bm, -.55, 0, 0, { s: [1.0, .82, 1.35] });
    SP(brain, 1.05, bm, .55, 0, 0, { s: [1.0, .82, 1.35] });
    SP(brain, .5, mat('#c97b8a'), 0, -.62, .35, { s: [1.3, .6, 1.0] });
    CY(brain, .16, .2, .8, mat('#b06a7a'), 0, -1.0, -.3);
    // flat ring low around the brain's base: never crosses the counter plane above it (fault 1 fix)
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.8, .05, 8, 48), glow('#ffb3c2')); halo.rotation.x = Math.PI / 2; halo.position.y = -.85; brain.add(halo);
    // the 2% counter: three stacked prints crossfading 0% -> 1% -> 2% across C01
    const pct = ['0%', '1%', '2%'].map((s, i) => sign(brain, s, 1.7, .85, 0, .15, 1.55, { fg: '#ffd9e2', transparent: true, opacity: i === 0 ? 1 : 0, fs: .8 }));
    // scale readout panel for C02 (the brain tips the scales)
    const panel = new THREE.Group(); panel.position.set(2.9, 1.9, -1.4); panel.rotation.y = -.15; p.add(panel); points.readout = panel;
    B(panel, 2.6, 1.7, .08, mat('#1c2029'), 0, 0, 0);
    // font sizes fit the canvas: "1.4 kg" ~422px on 512, "2% of body weight" ~762px on 1024 (fault 6a: both were clipped in-texture)
    const rdKg = sign(panel, '1.4 kg', 1.9, .8, 0, .3, .06, { fg: '#ffe9a8', fs: .5 });
    const rdPct = sign(panel, '2% of body weight', 2.0, .55, 0, -.42, .06, { fg: '#9fe8ff', fs: .3, w: 1024 });
    rdPct.visible = false;
    const beam = B(panel, 2.2, .07, .07, glow('#8a93a8'), 0, 1.05, 0);
    B(panel, .07, .9, .07, mat('#8a93a8'), 0, .6, 0);
    const sparks = new THREE.Group(); p.add(sparks);
    const sparkCols = ['#ffd9a0', '#9fe8ff', '#ffb3c2', '#c8ffb3'];
    for (let i = 0; i < 130; i++) { const a = R() * Math.PI * 2, r = 5 + R() * 13, y = .4 + R() * 7; SP(sparks, .05 + R() * .07, glow(sparkCols[i % 4]), Math.cos(a) * r, y, -2 + Math.sin(a) * r); }
    const [c1a, c1b] = W('C01'), [c2a] = W('C02');
    anims.push(t => {
      brain.rotation.y = (t - c1a) * .22;
      // tick compressed so the counter reads 2% by t=0.76, when the word "2" lands (clean.json: "2" 0.76-0.96)
      const k = seg(t, c1a + .12, c1a + .7);
      pct[0].material.opacity = 1 - smooth(seg(k, 0, .45)); pct[1].material.opacity = smooth(seg(k, .1, .5)) * (1 - smooth(seg(k, .55, .95))); pct[2].material.opacity = smooth(seg(k, .6, 1));
      sparks.rotation.y = t * .03;
      const flip = t >= c2a + .75; rdKg.visible = !flip; rdPct.visible = flip;
      beam.rotation.z = Math.sin(seg(t, c2a, c2a + 1.2) * Math.PI) * .12 * (flip ? .3 : 1);
    });
  }

  // ============ P2 MEMORY PALACE HALL (C03 shelves of glowing memory orbs) ============
  {
    const p = place(400, ['#0a1420', '#14303a', '#05090c']);
    floor(p, 100, 60, mat('#274b52', { map: gridTex('rgba(160,220,220,.28)', 10, '#274b52'), rep: [16, 10] }));
    B(p, 100, 26, 1, mat('#0f2733'), 0, 13, -24);
    const frameM = mat('#4a3421'), boardM = mat('#6b4a2c');
    const orbCols = ['#ffd9a0', '#9fe8ff', '#ffb3c2', '#baffc9', '#e3c8ff'];
    const R = rng(23);
    const shelfRow = (z, ry) => { for (let x = -28; x <= 28; x += 3.55) { const u = new THREE.Group(); u.position.set(x, 0, z); u.rotation.y = ry; p.add(u);
      B(u, 3.3, 7.6, .15, frameM, 0, 3.8, -.35); B(u, .14, 7.6, .8, frameM, -1.6, 3.8, 0); B(u, .14, 7.6, .8, frameM, 1.6, 3.8, 0);
      for (let s = 0; s < 5; s++) { B(u, 3.3, .12, .8, boardM, 0, .5 + s * 1.45, 0);
        for (let i = 0; i < 6; i++) if (R() > .22) SP(u, .17 + R() * .07, glow(orbCols[(R() * 5) | 0]), -1.35 + i * .54 + (R() - .5) * .12, .78 + s * 1.45, .05); } } };
    shelfRow(-7, 0); shelfRow(-15, 0);
    for (let z = -20; z <= 6; z += 3.55) { const u = new THREE.Group(); u.position.set(-31, 0, z); u.rotation.y = Math.PI / 2; p.add(u);
      B(u, 3.3, 7.6, .15, frameM, 0, 3.8, -.35); for (let s = 0; s < 5; s++) { B(u, 3.3, .12, .8, boardM, 0, .5 + s * 1.45, 0); for (let i = 0; i < 6; i++) if (R() > .3) SP(u, .17, glow(orbCols[(R() * 5) | 0]), -1.35 + i * .54, .78 + s * 1.45, .05); } }
    sign(p, '20%', 5, 2.5, 0, 8.6, -14.6, { fg: '#ffd94d', fs: .85 });
    const beamM = glow('#ffe9a8', { transparent: true, opacity: 0, double: true });
    const beam = PL(p, 3.2, 8.2, beamM, -26, 4.1, -10.8);
    lampPost(p, -9, 2, 5.2); lampPost(p, 9, 2, 5.2);
    const [, c3b] = W('C03'); const c3a = W('C03')[0];
    anims.push(t => { const k = seg(t, c3a + .15, c3b - .15); beam.position.x = lerp(-26, 26, k); beamM.opacity = .16 + .1 * Math.sin(t * 7) * (k > 0 && k < 1 ? 1 : .4); });
  }

  // ============ P3 HIPPOCAMPUS CROSS-SECTION (C04 crane dive to the hot spot) ============
  {
    const p = place(800, ['#170b26', '#33184d', '#0a0512']);
    floor(p, 90, 60, mat('#3d1f4d', { map: heatTex, rep: [3, 2] }));
    const sec = new THREE.Group(); sec.position.set(0, 2.6, -7); p.add(sec); points.hippo = sec;
    const hm = mat('#ffffff', { map: heatTex });
    SP(sec, 5.2, hm, 0, 0, 0, { s: [1.45, .8, 1.0], ws: 28, hs: 18 });
    SP(sec, 2.2, glow('#e86e2c'), -1.2, -.4, 3.4, { s: [1.2, .8, 1] });   // r4: glow, not sun-shaded mat — the hot spot must read at the C04 dive's end (tile was near-black)
    SP(sec, 1.1, glow('#fad65a'), -1.2, -.4, 4.6);
    for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(6.4 + i * .9, .07, 8, 40), glow(i ? '#e86e2c' : '#fad65a')); ring.rotation.x = Math.PI / 2.15; ring.position.copy(sec.position); p.add(ring); }
    sign(p, '20%', 3.4, 1.7, 3.4, 3.4, -2.2, { fg: '#fad65a', fs: .85 });
    // neuron lattice the crane dives past + shelf silhouettes above
    const R = rng(41);
    for (let i = 0; i < 26; i++) { const x = -16 + R() * 32, z = -14 + R() * 16, h = 1 + R() * 2.4;
      CY(p, .05, .08, h, mat('#7a4a9e'), x, h / 2, z); SP(p, .22 + R() * .2, glow('#c89aff'), x, h + .2, z); }
    for (let x = -18; x <= 18; x += 6) B(p, 5, 3.4, 1, mat('#241233'), x, 10.5, -10 - (x % 12 === 0 ? 3 : 0));
    lampPost(p, -12, 3, 5.4, '#c89aff'); lampPost(p, 12, 3, 5.4, '#c89aff');
    anims.push(t => { sec.rotation.y = Math.sin(t * .3) * .15; });
  }

  // ============ P4 NEUROLOGIST OFFICE 1953 (C05 OTS: the 20% hologram chart) ============
  {
    const p = place(1200, ['#2a2118', '#4a3a28', '#14100a']);
    floor(p, 40, 30, mat('#8a6844', { map: planksTex, rep: [5, 4] }));
    B(p, 20, 8, .4, mat('#e3d3ae'), 0, 4, -6); B(p, .4, 8, 16, mat('#d8c69c'), -9, 4, 0); B(p, .4, 8, 16, mat('#d8c69c'), 9, 4, 0);
    B(p, 20, .5, 16, mat('#c9b78d'), 0, 8.1, 0);
    // window with warm daylight on the back wall
    PL(p, 3.4, 4.2, glow('#ffe9b8'), -4.6, 4.4, -5.75); B(p, 3.7, .18, .1, mat('#6b4a2c'), -4.6, 6.6, -5.72); B(p, 3.7, .18, .1, mat('#6b4a2c'), -4.6, 2.2, -5.72); B(p, .18, 4.5, .1, mat('#6b4a2c'), -4.6, 4.4, -5.72);
    // desk + dressing
    const wood = mat('#6e4a2a');
    B(p, 3.6, .14, 1.5, wood, .6, 1.02, -1.4); B(p, .14, 1.0, 1.3, wood, -1.05, .5, -1.4); B(p, .14, 1.0, 1.3, wood, 2.25, .5, -1.4);
    B(p, .8, .04, 1.1, mat('#f2ead2'), -.2, 1.11, -1.3, { ry: .2 }); B(p, .7, .03, .9, mat('#e8dfc8'), .9, 1.11, -1.5, { ry: -.15 });
    CY(p, .05, .05, .5, mat('#2c2c30'), 1.8, 1.35, -1.7); SP(p, .3, glow('#ffd9a0'), 1.8, 1.68, -1.7, { s: [1, .7, 1] });
    B(p, .5, .18, .35, mat('#22242c'), -.9, 1.2, -1.6); CY(p, .09, .09, .1, mat('#22242c'), -.9, 1.34, -1.6);
    const bookCols = ['#7a3a2e', '#2e4a7a', '#3a6a4a', '#6a5a2e', '#4a2e5a'];
    for (let i = 0; i < 4; i++) B(p, .34, .09, .5, mat(bookCols[i]), 1.35, 1.14 + i * .095, -1.15, { ry: i * .12 });
    // bookshelf on the right wall
    for (let s = 0; s < 4; s++) { B(p, .5, .08, 5.6, wood, 8.6, .8 + s * 1.3, -1); for (let i = 0; i < 9; i++) B(p, .34, 1.05, .5, mat(bookCols[(i + s) % 5]), 8.6, 1.36 + s * 1.3, -3.4 + i * .58, { rz: i === 4 ? .12 : 0 }); }
    B(p, 3.4, .06, 2.4, mat('#8a2f2a'), .4, .04, .6);
    // the hologram chart between doctor and patient: Henry's bar vs a normal brain's bar
    const chart = new THREE.Group(); chart.position.set(.3, .95, -.55); p.add(chart); points.chart = chart;
    PL(chart, 3.2, 3.9, glow('#67e8f9', { transparent: true, opacity: .14, double: true }), 0, 1.95, 0);
    B(chart, 3.2, .06, .06, glow('#67e8f9'), 0, .02, 0);
    const holoBase = new THREE.Group(); holoBase.position.set(-.75, .05, 0); chart.add(holoBase);
    const hBar = B(holoBase, .62, 3.4, .62, glow('#38bdf8', { transparent: true, opacity: .8 }), 0, 1.7, 0);
    const nBar = B(chart, .62, 3.4, .62, glow('#4ade80', { transparent: true, opacity: .8 }), .85, 1.75, 0);
    sign(chart, '20%', 1.3, .65, -.75, 4.35, 0, { fg: '#7dd3fc', fs: .85 });
    sign(chart, '100%', 1.3, .65, .85, 4.35, 0, { fg: '#86efac', fs: .85 });
    sign(chart, 'HENRY', 1.2, .5, -.75, -.42, 0, { fg: '#7dd3fc', fs: .7 });
    sign(chart, 'NORMAL', 1.3, .5, .85, -.42, 0, { fg: '#86efac', fs: .7 });
    ceilPanel(p, .5, -1, 2.6, 1.4);
    const shrinkAt = W('C05')[0] + 1.15;
    anims.push(t => { const k = smooth(seg(t, shrinkAt, shrinkAt + .6)); holoBase.scale.y = lerp(1, .2, k); hBar.material.opacity = lerp(.8, .55, k); nBar.material.opacity = .8; });
  }

  // ============ P5 HARTFORD HOSPITAL EXTERIOR (C06 low tilt, walk-in) ============
  {
    const p = place(1600, ['#7db3e8', '#cfe6f7', '#5a7a9e']);
    floor(p, 110, 80, mat('#9a968c', { map: gridTex('rgba(70,66,60,.5)', 6, '#9a968c'), rep: [14, 10] }), 0, 8);
    const stone = mat('#ffffff', { map: stoneTex, rep: [8, 3] });
    B(p, 36, 17, 1.4, stone, 0, 8.5, -8);
    B(p, 37, .8, 1.8, mat('#8a8274'), 0, 17.2, -8); B(p, 37, .6, 1.7, mat('#8a8274'), 0, 12.6, -8);
    // window grid: some lit, some dark
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) { const lit = (r * 7 + c) % 3 !== 1; PL(p, 2.6, 2.2, lit ? glow('#ffe9b8') : mat('#33404e'), -14.4 + c * 4.8, 4.6 + r * 4.1, -7.25); B(p, 2.8, .14, .1, mat('#6e685c'), -14.4 + c * 4.8, 5.75 + r * 4.1, -7.22); }
    sign(p, 'HARTFORD HOSPITAL', 13, 1.9, 0, 15.2, -7.2, { fg: '#3d3a34', bg: '#cfc8ba', fs: .6, family: 'Georgia, serif' });
    sign(p, '1953', 2.0, 1.0, 4.1, 2.3, -7.15, { fg: '#4a4438', bg: '#cfc8ba', border: '#8a8274', fs: .8 });
    // entrance steps + revolving door
    B(p, 7, .28, 1.6, mat('#b5aea0'), 0, .14, -5.6); B(p, 8.4, .18, 2.6, mat('#c0bbae'), 0, .09, -4.9);
    B(p, 5.4, 4.6, .3, mat('#6e685c'), 0, 2.3, -6.9); PL(p, 4.6, 3.9, glow('#cfe8f7', { transparent: true, opacity: .5, double: true }), 0, 2.0, -6.55);
    const rev = new THREE.Group(); rev.position.set(0, 0, -6.55); p.add(rev);
    for (let i = 0; i < 3; i++) { const wing = PL(rev, 1.9, 3.6, glow('#9fc6de', { transparent: true, opacity: .55, double: true }), .95, 1.9, 0); const holder = new THREE.Group(); holder.rotation.y = i * Math.PI * 2 / 3; holder.add(wing); rev.add(holder); }
    CY(p, .09, .09, 4.1, mat('#8a8274'), 0, 2.05, -6.55);
    // 1950s cars + lamps
    const car = (x, z, col) => { const g2 = new THREE.Group(); g2.position.set(x, 0, z); p.add(g2); B(g2, 1.9, .62, 4.4, mat(col), 0, .62, 0); B(g2, 1.7, .55, 2.2, mat(col), 0, 1.2, -.2); PL(g2, 1.5, .45, glow('#cfe8f7'), 0, 1.22, .92); for (const [wx, wz] of [[-.95, 1.4], [.95, 1.4], [-.95, -1.4], [.95, -1.4]]) { const w = CY(g2, .42, .42, .16, mat('#22242c'), wx, .42, wz, { rz: Math.PI / 2 }); } };
    car(-10.5, 3.5, '#3a4a5a'); car(11, 5, '#5a3a3a');
    lampPost(p, -6.5, 1.5); lampPost(p, 6.5, 1.5);
    for (let i = 0; i < 6; i++) { const bx = -16 + i * 6.4; SP(p, 1.5, mat('#4a7a4f'), bx, 1.6, -4.2, { s: [1.3, .8, 1] }); CY(p, .12, .16, 1.2, mat('#5a4632'), bx, .6, -4.2); }
    anims.push(t => { rev.rotation.y = t * .45; });
  }

  // ============ P6 HOSPITAL ADMISSION DESK (C07 macro: the typewriter) ============
  {
    const p = place(2000, ['#4a4034', '#6a5a44', '#241e16']);
    floor(p, 40, 30, mat('#7a6248', { map: planksTex, rep: [5, 4] }), 0, -4);
    B(p, 22, 9, .4, mat('#d9c9a3'), 0, 4.5, -8); B(p, 22, .5, 18, mat('#c4b28a'), 0, 9.1, 0);
    // the desk fills the lower frame
    B(p, 13, .16, 7.5, mat('#5f4126'), 0, .98, .4); B(p, 13, .95, .3, mat('#4c331e'), 0, .48, 3.9); B(p, 13, .95, .3, mat('#4c331e'), 0, .48, -3.1);
    const formTex = canvasTex(THREE, 512, 640, (g, n, h) => { g.fillStyle = '#f6efdc'; g.fillRect(0, 0, n, h);
      g.fillStyle = '#33404e'; g.font = '900 40px Georgia, serif'; g.textAlign = 'center'; g.fillText('HARTFORD HOSPITAL', n / 2, 62);
      g.font = '700 26px Georgia, serif'; g.fillText('ADMISSION FORM', n / 2, 104);
      g.strokeStyle = 'rgba(70,80,100,.65)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = 160 + i * 46; g.beginPath(); g.moveTo(36, y); g.lineTo(n - 36, y); g.stroke(); }
      g.fillStyle = '#8a2f2a'; g.font = '900 25px Georgia, serif'; g.textAlign = 'left'; g.fillText('PATIENT:', 36, 196);
      g.fillStyle = '#22242c'; g.font = '900 44px "Courier New", monospace'; g.fillText('HENRY', 36, 288); g.fillText('MOLAISON', 36, 380); });
    const form = PL(p, 1.7, 2.1, new THREE.MeshBasicMaterial({ map: formTex }), -.4, 1.075, .1, { rx: -Math.PI / 2, rz: .06 }); points.form = form;
    // the typewriter: body, carriage, and a row of keys that dance while the name is typed
    const tw = new THREE.Group(); tw.position.set(1.9, 1.06, -.4); tw.rotation.y = -.35; p.add(tw); points.typewriter = tw;
    B(tw, 1.15, .3, .95, mat('#2e3238'), 0, .15, 0); B(tw, 1.3, .1, .2, mat('#22242c'), 0, .48, -.42);
    CY(tw, .05, .05, 1.3, mat('#8a8d94'), 0, .55, -.42, { rz: Math.PI / 2 });
    const twPaper = PL(tw, .95, 1.05, new THREE.MeshBasicMaterial({ map: formTex }), 0, .95, -.48, { rx: -.18 });
    const keys = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const k = CY(tw, .055, .055, .05, mat('#d8d3c4'), -.44 + i * .11, .33, .12 + r * .13); keys.push(k); }
    // desk dressing: stamp, pen, bell, file stack, lamp
    B(p, .3, .1, .3, mat('#7a2e2e'), -1.6, 1.11, -.5); CY(p, .04, .04, .3, mat('#5a4632'), -1.6, 1.3, -.5);
    CY(p, .025, .04, .5, mat('#2c4a7a'), .35, 1.1, .8, { rz: 1.25 });
    SP(p, .14, mat('#c9a227'), -2.3, 1.13, .6, { s: [1, .6, 1] });
    for (let i = 0; i < 5; i++) B(p, .8, .07, 1.1, mat(['#8a6a4a', '#6a7a8a', '#7a8a6a', '#8a5a6a', '#6a6a8a'][i]), -2.6, 1.1 + i * .075, -.9, { ry: i * .09 });
    CY(p, .05, .05, .55, mat('#2c2c30'), 3.1, 1.34, .9); SP(p, .26, glow('#ffd9a0'), 3.1, 1.72, .9, { s: [1, .7, 1] });
    // counter + file shelves behind
    B(p, 16, 1.1, .8, mat('#6e5638'), 0, .55, -5.4);
    for (let s = 0; s < 3; s++) for (let i = 0; i < 10; i++) B(p, .85, 1.0, .4, mat(['#8a6a4a', '#6a7a8a', '#7a8a6a', '#96865e'][((i + s) % 4)]), -6.8 + i * 1.5, 2.2 + s * 1.35, -7.6);
    const [twa, twb] = W('C07');
    anims.push(t => { const on = t > twa && t < twb; keys.forEach((k, i) => { k.position.y = .33 - (on && Math.floor((t - twa) * 9.4 + i * .37) % 9 === i % 9 ? .035 : 0); }); });
  }

  // ============ P7 PRE-OP ROOM (C08 ECU face, "27" in the pupil) ============
  {
    const p = place(2400, ['#3a4a44', '#6a8a7e', '#1c2622']);
    floor(p, 30, 24, mat('#ffffff', { map: checkerTex, rep: [6, 5] }));
    B(p, 16, 7, .4, mat('#cfe0d4'), 0, 3.5, -5); B(p, .4, 7, 14, mat('#c2d4c6'), -7, 3.5, 0); B(p, .4, 7, 14, mat('#c2d4c6'), 7, 3.5, 0);
    // gurney bed beside him
    B(p, 2.6, .16, 1.15, mat('#8a8d94'), -2.2, .78, -1.2); B(p, 2.5, .14, 1.05, mat('#eef2ee'), -2.2, .93, -1.2); B(p, .8, .12, .9, mat('#ffffff'), -3.1, 1.05, -1.2);
    for (const [lx, lz] of [[-3.3, -1.65], [-1.1, -1.65], [-3.3, -.75], [-1.1, -.75]]) CY(p, .05, .05, .72, mat('#6a6d74'), lx, .38, lz);
    // surgical light above (a practical in frame)
    CY(p, .04, .04, 1.4, mat('#8a8d94'), .6, 5.6, -.6); const lampHead = CY(p, .75, .95, .3, mat('#dfe6ea'), .6, 4.75, -.6); PL(p, 1.3, 1.3, glow('#fff6da'), .6, 4.58, -.6, { rx: Math.PI / 2 });
    // IV stand + bag
    CY(p, .04, .04, 2.4, mat('#8a8d94'), -1.7, 1.2, -.7); CY(p, .3, .3, .03, mat('#6a6d74'), -1.7, .03, -.7, { seg: 10 });
    const bag = B(p, .34, .5, .1, glow('#dceef2', { transparent: true, opacity: .85 }), -1.7, 2.15, -.7);
    CY(p, .012, .012, 1.1, mat('#b9ccd2'), -1.55, 1.55, -.7);
    // cabinet with bottles, wall clock, door
    B(p, 3.2, 2.6, .5, mat('#9fb4a4'), 3.9, 1.3, -4.6);
    for (let s = 0; s < 3; s++) for (let i = 0; i < 5; i++) CY(p, .09, .09, .34 + (i % 3) * .08, mat(['#7fb3c9', '#c9b87f', '#9fc9a4'][(i + s) % 3]), 2.75 + i * .55, .75 + s * .8, -4.55);
    const clock = CY(p, .55, .55, .08, mat('#f2f2ee'), -3.4, 4.6, -4.75, { rx: Math.PI / 2 });
    B(p, .05, .42, .03, mat('#22242c'), -3.4, 4.75, -4.7); B(p, .3, .05, .03, mat('#22242c'), -3.28, 4.6, -4.7);
    B(p, 1.5, 3.4, .15, mat('#7a9a86'), 6.75, 1.7, -1.5, { ry: Math.PI / 2 }); PL(p, .8, 1.0, glow('#eaf4ff'), 6.72, 2.6, -1.5, { ry: -Math.PI / 2 });
    ceilPanel(p, 0, -1, 2.6, 1.4);
    anims.push(t => { bag.position.y = 2.15 + Math.sin(t * 1.4) * .008; });
  }

  // ============ P8 HOSPITAL CORRIDOR INFINITE (C09 ground track: the gurney ride) ============
  {
    const p = place(2800, ['#2c3438', '#54626a', '#141a1e']);
    floor(p, 110, 12, mat('#ffffff', { map: checkerTex, rep: [22, 3] }));
    B(p, 110, .3, 12, mat('#7a8894'), 0, 5.15, 0);
    B(p, 110, 5, .3, mat('#aebfbc'), 0, 2.5, -4.6); B(p, 110, 5, .3, mat('#aebfbc'), 0, 2.5, 4.6);
    B(p, 110, 1.1, .34, mat('#7a9a8e'), 0, .55, -4.58); B(p, 110, 1.1, .34, mat('#7a9a8e'), 0, .55, 4.58);
    for (let x = -40; x <= 40; x += 6.5) ceilPanel(p, x, 0, 2.6, 1.3);
    for (let x = -44; x <= 44; x += 8) { for (const s of [-1, 1]) { B(p, 1.7, 3.3, .12, mat(s < 0 ? '#8a6a4a' : '#5a6a7a'), x, 1.65, s * 4.42); B(p, 1.9, .16, .16, mat('#6a6d74'), x, 3.38, s * 4.42); PL(p, .7, .5, glow('#ffe9b8', { transparent: true, opacity: .8 }), x + 1.6, 2.6, s * 4.42, s < 0 ? {} : { ry: Math.PI }); } }
    sign(p, 'EXIT', 1.6, .8, -46, 3.6, 0, { fg: '#ff5a4a', fs: .8 });
    // THE GURNEY: frame, mattress, pillow, wheels; update(t) rides it down the corridor on film.js's timing
    const gurney = new THREE.Group(); gurney.position.set(-2.3, 0, 0); p.add(gurney); points.gurney = gurney;
    B(gurney, 2.5, .12, 1.15, mat('#8a8d94'), 0, .66, 0); B(gurney, 2.4, .13, 1.05, mat('#eef2ee'), 0, .79, 0); B(gurney, .75, .11, .9, mat('#ffffff'), -0.8, .9, 0);
    B(gurney, 2.3, .07, .95, mat('#b8473f'), 0, .88, 0);
    for (const [lx, lz] of [[-1.05, -.45], [1.05, -.45], [-1.05, .45], [1.05, .45]]) { CY(gurney, .04, .04, .55, mat('#6a6d74'), lx, .36, lz); CY(gurney, .15, .15, .07, mat('#3c3f48'), lx, .08, lz, { rz: Math.PI / 2 }); }
    const temple = sign(gurney, 'هيبوكامبوس', 1.5, .5, -.95, 1.62, 0, { fg: '#67e8f9', transparent: true, opacity: .3, fs: .62, family: 'sans-serif' });
    anchor(gurney, 'gurneyHead', -.8, 1.35, 0);
    const G = T.gurney || { t0: 13.24, x0: -2.3, v: 2.6 };
    const [g9a, g9b] = W('C09');
    anims.push(t => { const span = Math.max(0, g9b - .2 - G.t0); const d = Math.min(span, Math.max(0, t - G.t0)); gurney.position.x = G.x0 + d * G.v;
      temple.material.opacity = (t > g9a + .9 && t < g9b) ? .65 + .35 * Math.sin(t * 6) : .3; });
  }

  // ============ P9 OPERATING ROOM 1953 (C10 dolly to the leucotome) ============
  {
    const p = place(3200, ['#14201e', '#2c4a44', '#0a1210']);
    floor(p, 30, 24, mat('#31524a', { map: gridTex('rgba(180,230,210,.3)', 8, '#31524a'), rep: [8, 6] }));
    B(p, 16, 7.5, .4, mat('#9fc4b8', { map: gridTex('rgba(60,90,80,.4)', 10, '#9fc4b8'), rep: [8, 4] }), 0, 3.75, -5.5);
    B(p, .4, 7.5, 14, mat('#8ab0a2'), -7.5, 3.75, 0); B(p, .4, 7.5, 14, mat('#8ab0a2'), 7.5, 3.75, 0);
    // operating table
    B(p, 2.7, .16, 1.15, mat('#c8d2d6'), 0, .98, -.7); B(p, .8, .85, .7, mat('#5a6a72'), 0, .45, -.7); B(p, 2.5, .1, 1.0, mat('#7fb3a4'), 0, 1.1, -.7); B(p, .7, .1, .85, mat('#eef2ee'), -.95, 1.18, -.7);
    // the great surgical lamp (the practical the dolly dives under)
    CY(p, .05, .05, 1.6, mat('#8a8d94'), .8, 6.4, -.5); CY(p, .06, .06, 2.2, mat('#8a8d94'), .8, 5.4, -.5, { rz: .5 });
    CY(p, 1.05, 1.25, .35, mat('#dfe6ea'), 1.7, 4.6, -.4); PL(p, 1.9, 1.9, glow('#fffbe8'), 1.7, 4.4, -.4, { rx: Math.PI / 2 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; SP(p, .13, glow('#fff6da'), 1.7 + Math.cos(a) * .62, 4.42, -.4 + Math.sin(a) * .62); }
    // instrument tray with steel tools, anaesthesia machine, lightbox
    B(p, 1.3, .06, .8, mat('#c8ccd2'), 2.1, 1.02, .6); CY(p, .04, .04, 1.0, mat('#8a8d94'), 1.6, .5, .6); CY(p, .04, .04, 1.0, mat('#8a8d94'), 2.6, .5, .6);
    for (let i = 0; i < 5; i++) B(p, .3, .03, .06, mat('#9aa0a8'), 1.7 + i * .2, 1.07, .45 + (i % 2) * .25, { ry: i * .3 });
    B(p, 1.1, 1.7, .8, mat('#4a5a62'), -2.6, .85, -1.4); CY(p, .28, .28, .06, mat('#e8e2d2'), -2.6, 1.45, -.95); CY(p, .2, .2, .06, mat('#e8e2d2'), -2.25, 1.15, -.95);
    CY(p, .3, .3, 1.1, mat('#7a9a8e'), -3.6, .55, -.6);
    const lb = PL(p, 2.2, 1.5, new THREE.MeshBasicMaterial({ map: brainTex }), -3.9, 3.4, -5.25); B(p, 2.4, 1.7, .08, mat('#3c4a4e'), -3.9, 3.4, -5.32);
    const clock = CY(p, .5, .5, .07, mat('#f2f2ee'), 3.6, 4.8, -5.25, { rx: Math.PI / 2 }); B(p, .04, .36, .03, mat('#22242c'), 3.6, 4.95, -5.2);
    ceilPanel(p, -2, -2, 2.6, 1.4, '#eafff2'); ceilPanel(p, 3, 1, 2.6, 1.4, '#eafff2');
    anims.push(t => { lb.material.color.setScalar(1); });
  }

  // ============ P10 HOSPITAL AERIAL NIGHT (C11 crane up: the name becomes initials in the sky) ============
  {
    const p = place(3600, ['#060a18', '#101c33', '#03040a']);
    floor(p, 170, 130, mat('#1d2c22', { map: gridTex('rgba(90,140,100,.3)', 12, '#1d2c22'), rep: [10, 8] }), 0, 0, -.02);
    const stone = mat('#5a6472');
    const block = (x, z, w, h, d) => { B(p, w, h, d, stone, x, h / 2, z);
      for (let r = 0; r < Math.floor(h / 1.6); r++) for (let c = 0; c < Math.floor(w / 1.5); c++) if ((r * 7 + c * 3) % 4 !== 0) PL(p, .7, .8, glow((r + c) % 5 ? '#ffd9a0' : '#9fe8ff'), x - w / 2 + .9 + c * 1.5, 1.1 + r * 1.6, z + d / 2 + .02); };
    block(0, -6, 17, 6.5, 6); block(-13, -4, 8, 4.2, 5); block(13, -4, 8, 4.2, 5); block(0, -16, 11, 3.4, 5);
    B(p, 60, .04, 3.2, mat('#2c3138'), 0, .03, 6); B(p, 3.2, .04, 44, mat('#2c3138'), -4, .03, -8);
    for (let i = 0; i < 9; i++) B(p, .5, .05, 2.6, glow('#e8e2d2'), -26 + i * 6.5, .05, 6);
    const R = rng(53);
    for (let i = 0; i < 22; i++) { const x = -38 + R() * 76, z = -26 + R() * 44; if (Math.abs(x) < 20 && z > -20 && z < 2) continue; CY(p, .09, .13, .9, mat('#3a2e22'), x, .45, z); SP(p, .8 + R() * .5, mat('#2c4a34'), x, 1.4, z); }
    CY(p, 3.4, 3.4, .03, mat('#3c4a52'), 16, .05, 12, { seg: 24 }); sign(p, 'H', 2.2, 2.2, 16, .12, 12, { rx: -Math.PI / 2, fg: '#e8e2d2', fs: .8 });
    lampPost(p, -8, 9, 4.2); lampPost(p, 8, 9, 4.2); lampPost(p, -20, -2, 4.2); lampPost(p, 20, -2, 4.2);
    // the sky ribbon: the full name, which the crane reveals as H.M.
    const ribbon = new THREE.Group(); ribbon.position.set(0, 15, -14); p.add(ribbon); points.ribbon = ribbon;
    // wide canvas so the full name fits in-texture (~930px on 1024; was ~1700px clipped on 512) + narrower plane (fault 6b)
    const rb = sign(ribbon, 'Henry Molaison  →  H.M.', 18, 3.4, 0, 0, 0, { fg: '#ffe9a8', fs: .3, w: 1024, double: true });
    ribbon.scale.x = .06;
    for (let i = 0; i < 130; i++) { const a = R() * Math.PI * 2, r = 60 + R() * 90, y = 12 + R() * 55; SP(p, .16, glow('#cfe0ff'), Math.cos(a) * r, y, Math.sin(a) * r); }
    const [r11a, r11b] = W('C11');
    anims.push(t => { const k = smooth(seg(t, r11a + .35, r11b - .25)); ribbon.scale.x = lerp(.06, 1, k); ribbon.position.y = lerp(11, 15.5, k); });
  }

  // ============ P11 MIT MEMORY LAB 1960s (C12 wide: endless H.M. cabinets) ============
  {
    const p = place(4000, ['#241c14', '#40342a', '#120e0a']);
    floor(p, 44, 30, mat('#7a6248', { map: planksTex, rep: [6, 4] }));
    B(p, 30, 8, .4, mat('#cbb894'), 0, 4, -6);
    B(p, .4, 8, 16, mat('#bfae86'), -13, 4, 0); B(p, .4, 8, 16, mat('#bfae86'), 13, 4, 0);
    const cabM = mat('#6a7076'), cabD = mat('#565b61');
    const cabinet = (x, z, ry) => { const u = new THREE.Group(); u.position.set(x, 0, z); u.rotation.y = ry; p.add(u);
      B(u, 1.15, 2.7, .62, cabM, 0, 1.35, 0);
      for (let d = 0; d < 4; d++) { B(u, .95, .5, .04, cabD, 0, .42 + d * .62, .32); CY(u, .05, .05, .03, mat('#c9a227'), 0, .42 + d * .62, .35, { rx: Math.PI / 2 }); }
      if (Math.round(x * 10) % 3 === 0 || ry !== 0) sign(u, 'H.M.', .6, .3, 0, 2.42, .34, { fg: '#f2ead2', bg: '#3c4046', fs: .7 }); };
    for (let x = -12.4; x <= 12.4; x += 1.28) cabinet(x, -5.2, 0);
    for (let z = -3.4; z <= 4.6; z += 1.28) { cabinet(-12.4, z, Math.PI / 2); cabinet(12.4, z, -Math.PI / 2); }
    // desk with the hippocampus model that crumbles
    B(p, 3.4, .12, 1.5, mat('#6e4a2a'), 2.6, .95, .6); B(p, .12, .95, 1.3, mat('#5a3c20'), 1.15, .47, .6); B(p, .12, .95, 1.3, mat('#5a3c20'), 4.05, .47, .6);
    CY(p, .3, .38, .12, mat('#3c3f48'), 2.2, 1.07, .5);
    const model = new THREE.Group(); model.position.set(2.2, 1.5, .5); p.add(model); points.hippomodel = model;
    SP(model, .42, mat('#ffffff', { map: brainTex, rep: [2, 1] }), 0, 0, 0, { s: [1.3, .75, 1] });
    const dust = CY(p, .5, .62, .07, mat('#b09a8a'), 2.2, 1.05, .5, { seg: 12 }); dust.visible = false;
    // the wall screen whose neural diagram lights up
    const diagTex = canvasTex(THREE, 512, 320, (g, n, h) => { const R = rng(83); g.fillStyle = '#101820'; g.fillRect(0, 0, n, h);
      const pts = []; for (let i = 0; i < 30; i++) pts.push([30 + R() * (n - 60), 30 + R() * (h - 60)]);
      g.strokeStyle = 'rgba(110,200,250,.55)'; g.lineWidth = 2; for (const a of pts) for (const b of pts) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > 8 && d < 110) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      g.fillStyle = '#bfeaff'; for (const a of pts) { g.beginPath(); g.arc(a[0], a[1], 5, 0, 7); g.fill(); } });
    B(p, 4.7, 2.9, .1, mat('#22242c'), -3.6, 2.9, -5.7);
    PL(p, 4.4, 2.6, new THREE.MeshBasicMaterial({ map: diagTex }), -3.6, 2.9, -5.63);
    const diagGlow = PL(p, 4.4, 2.6, glow('#9fe8ff', { transparent: true, opacity: 0 }), -3.6, 2.9, -5.6);
    // shelves of jars, chairs, a second desk lamp
    for (let s = 0; s < 3; s++) { B(p, 4.6, .07, .5, mat('#6e4a2a'), 12.6, 1 + s * 1.2, 2.5, { ry: Math.PI / 2 }); for (let i = 0; i < 6; i++) CY(p, .13, .13, .42, mat(['#b8ccd2', '#d2c4a8', '#a8c4ae'][(i + s) % 3]), 11.1 + i * .5, 1.28 + s * 1.2, 2.5); }
    B(p, .55, .06, .55, mat('#5a4632'), -1.4, .55, 1.9); B(p, .55, .7, .06, mat('#5a4632'), -1.4, 1.25, 2.15); for (const [lx, lz] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) CY(p, .03, .03, .55, mat('#4a3826'), -1.4 + lx, .27, 1.9 + lz);
    CY(p, .05, .05, .5, mat('#2c2c30'), 3.6, 1.28, .9); SP(p, .26, glow('#ffd9a0'), 3.6, 1.6, .9, { s: [1, .7, 1] });
    ceilPanel(p, 0, -1, 2.8, 1.5); ceilPanel(p, -6, 2, 2.8, 1.5);
    const [m12a] = W('C12'); const crumbleAt = m12a + 1.35, lightAt = m12a + 2.5;
    anims.push(t => { const k = smooth(seg(t, crumbleAt, crumbleAt + .55)); model.scale.setScalar(lerp(1, .25, k)); model.position.y = lerp(1.5, 1.18, k); model.rotation.z = lerp(0, .5, k); dust.visible = k > .5;
      diagGlow.material.opacity = .55 * smooth(seg(t, lightAt, lightAt + .45)); });
  }

  // ============ P12 TESTING ROOM MINIMAL (C13 macro chair + car, C14 ECU older Henry) ============
  {
    const p = place(4400, ['#33302c', '#57534a', '#171512']);
    floor(p, 26, 20, mat('#a8895e', { map: planksTex, rep: [4, 3] }));
    B(p, 14, 6.5, .4, mat('#ddd5c2'), 0, 3.25, -4.5); B(p, .4, 6.5, 12, mat('#d2c9b2'), -6.5, 3.25, 0); B(p, .4, 6.5, 12, mat('#d2c9b2'), 6.5, 3.25, 0);
    B(p, 14, .9, .12, mat('#b8ac8e'), 0, .45, -4.28); B(p, 14, .18, .12, mat('#8a7c5c'), 0, 5.6, -4.28);
    // THE wooden chair: the only furniture the test allows
    const chair = new THREE.Group(); chair.position.set(0, 0, -.8); p.add(chair); points.chair = chair;
    const cw = mat('#7a5a34');
    B(chair, .64, .07, .6, cw, 0, .56, 0);
    for (const [lx, lz] of [[-.27, -.25], [.27, -.25], [-.27, .25], [.27, .25]]) B(chair, .06, .56, .06, cw, lx, .28, lz);
    B(chair, .06, 1.0, .06, cw, -.27, 1.06, -.27); B(chair, .06, 1.0, .06, cw, .27, 1.06, -.27);
    B(chair, .6, .09, .05, cw, 0, 1.42, -.27); B(chair, .6, .09, .05, cw, 0, 1.12, -.27); B(chair, .6, .09, .05, cw, 0, .84, -.27);
    B(chair, .5, .05, .5, mat('#8a2f2a'), 0, .615, 0);
    // window light shaft + wall clock: the room's only other dressing
    PL(p, 2.6, 3.6, glow('#ffedb8'), 4.2, 3.4, -4.25); B(p, 2.9, .16, .1, mat('#6b5a3c'), 4.2, 5.3, -4.22); B(p, .16, 3.9, .1, mat('#6b5a3c'), 4.2, 3.4, -4.22);
    const shaft = PL(p, 3.4, 5.2, glow('#ffedb8', { transparent: true, opacity: .13, double: true }), 2.9, 2.2, -2.6, { ry: .5, rz: .5 });
    CY(p, .5, .5, .07, mat('#f2f2ee'), -4.4, 4.4, -4.25, { rx: Math.PI / 2 }); B(p, .04, .34, .03, mat('#22242c'), -4.4, 4.55, -4.2); B(p, .26, .04, .03, mat('#22242c'), -4.3, 4.4, -4.2);
    B(p, 4.6, .05, 3.2, mat('#8a4a3a'), .4, .03, .6);
    ceilPanel(p, 0, -1, 2.4, 1.3);
    anims.push(t => { shaft.material.opacity = .11 + .03 * Math.sin(t * .7); });
  }

  // ============ P13 HOSPITAL GARDEN PATH (C15 ground track: the stranger who is not) ============
  {
    const p = place(4800, ['#79b4e0', '#cfe8f7', '#4a6a8a']);
    floor(p, 120, 80, mat('#5d8a4c', { map: gridTex('rgba(30,60,26,.4)', 10, '#5d8a4c'), rep: [18, 12] }), 0, 6);
    B(p, 110, .06, 3.4, mat('#d8c49a', { map: gridTex('rgba(120,100,70,.45)', 8, '#d8c49a'), rep: [16, 1] }), 0, .02, 0);
    const tree = (x, z, s = 1) => { CY(p, .26 * s, .34 * s, 2.6 * s, mat('#5a4632'), x, 1.3 * s, z);
      SP(p, 1.7 * s, mat('#3f7040'), x, 3.4 * s, z, { s: [1.25, .85, 1.15] }); SP(p, 1.2 * s, mat('#4c8048'), x + .9 * s, 2.7 * s, z + .3, { s: [1.2, .8, 1] }); SP(p, 1.1 * s, mat('#356636'), x - .9 * s, 2.8 * s, z - .2, { s: [1.1, .75, 1] }); };
    tree(-13, -3, 1.1); tree(-6.5, -4.5, .9); tree(.75, -2.2, 1.25); tree(7.5, -4, 1); tree(14, -2.6, 1.15); tree(-10, 4.5, .85); tree(11, 5, .95);
    anchor(p, 'tree', .75, 2.2, -2.2);
    const R = rng(67);
    for (let x = -22; x <= 22; x += 2.2) SP(p, .8, mat('#4c7a42'), x + (R() - .5), .55, -6.2 + (R() - .5) * .8, { s: [1.4, .7, 1] });
    const petal = ['#e86a8a', '#f2d24b', '#e8e2f2', '#e88a4a'];
    for (let i = 0; i < 90; i++) { const x = -24 + R() * 48, z = 3.2 + R() * 2.2; SP(p, .09 + R() * .06, glow(petal[i % 4]), x, .35 + R() * .3, z); CY(p, .02, .02, .35, mat('#3f7040'), x, .17, z); }
    for (let x = -24; x <= 24; x += 3) { B(p, .09, 1.0, .09, mat('#6e5638'), x, .5, -7.6); } B(p, 49, .08, .08, mat('#6e5638'), 0, .85, -7.6); B(p, 49, .08, .08, mat('#6e5638'), 0, .45, -7.6);
    B(p, 1.9, .09, .55, mat('#6e4a2a'), 5.5, .5, -3.4); B(p, 1.9, .5, .08, mat('#6e4a2a'), 5.5, .85, -3.62); for (const [lx, lz] of [[-.8, -.2], [.8, -.2], [-.8, .2], [.8, .2]]) B(p, .08, .5, .08, mat('#5a3c20'), 5.5 + lx, .25, -3.4 + lz);
    // hospital wing watching from behind the garden
    B(p, 30, 9, 1, mat('#cfc8ba', { map: stoneTex, rep: [7, 2] }), -4, 4.5, -15);
    for (let c = 0; c < 6; c++) PL(p, 2.2, 1.8, glow('#ffe9b8'), -16 + c * 4.6, 5.6, -14.45);
    lampPost(p, -9, 2.6, 4.4); lampPost(p, 9.5, 2.6, 4.4);
    anims.push(t => { });
  }

  // ============ P14 HENRY BEDROOM CALENDAR WALL (C16: every page says the same day) ============
  {
    const p = place(5200, ['#2c2620', '#4a4034', '#14100c']);
    floor(p, 26, 20, mat('#6e5638', { map: planksTex, rep: [4, 3] }));
    B(p, 15, 8, .4, mat('#c9bda6'), 0, 4, -4); B(p, .4, 8, 13, mat('#bfb198'), -7, 4, 0); B(p, .4, 8, 13, mat('#bfb198'), 7, 4, 0);
    // the wall of calendars: page after page, all March 15, 1953
    const calTex = textTex(['MARCH', '15', '1953'], { w: 256, h: 340, bg: '#f6f1e2', fg: '#33302a', fs: .95 });
    const calM = new THREE.MeshBasicMaterial({ map: calTex });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { if (r === 0 && c > 4) continue; const pg = PL(p, .92, 1.22, calM, -3.3 + c * 1.1, 2.1 + r * 1.42, -3.76, { ry: (c % 3 - 1) * .03 }); B(p, .98, .1, .03, mat('#8a2f2a'), -3.3 + c * 1.1, 2.76 + r * 1.42, -3.77); }
    // the newest page, pinned as he whispers "كل يوم": scales in during C16
    const fresh = new THREE.Group(); fresh.position.set(2.9, 6.4, -3.74); p.add(fresh); points.calendar = fresh;
    PL(fresh, .92, 1.22, calM, 0, 0, 0); B(fresh, .98, .1, .03, mat('#8a2f2a'), 0, .66, -.01); fresh.scale.setScalar(.01);
    // bed, nightstand, wardrobe, dawn window
    B(p, 2.1, .35, 3.6, mat('#5a4632'), -.9, .3, -.6); B(p, 2.0, .3, 3.4, mat('#e8e2d2'), -.9, .6, -.6); B(p, 1.9, .16, 2.2, mat('#7a4a5a'), -.9, .78, .3); B(p, 1.5, .14, .8, mat('#ffffff'), -.9, .82, -1.95);
    B(p, 2.1, 1.1, .18, mat('#4c3a28'), -.9, .85, -2.5);
    B(p, .9, .5, .6, mat('#6e5638'), 1.6, .25, -2.1); CY(p, .04, .04, .4, mat('#2c2c30'), 1.6, .72, -2.1); SP(p, .24, glow('#ffd9a0'), 1.6, .98, -2.1, { s: [1, .7, 1] });
    B(p, 1.8, 3.4, .6, mat('#5f4630'), 5.6, 1.7, -3.4); B(p, .06, 2.8, .5, mat('#4c3822'), 5.6, 1.7, -3.05);
    PL(p, 2.2, 3.0, glow('#ffd9a8'), 6.75, 3.2, .8, { ry: -Math.PI / 2 }); B(p, .1, 3.3, 2.5, mat('#6b5a3c'), 6.8, 3.2, .8);
    B(p, 3.6, .05, 2.6, mat('#5a3a4a'), -.4, .03, .4);
    const freshAt = W('C16')[0] + 1.0;
    anims.push(t => { const k = smooth(seg(t, freshAt, freshAt + .5)); fresh.scale.setScalar(Math.max(.01, k)); fresh.rotation.z = (1 - k) * .4; });
  }

  // ============ P15 SYNAPTIC CLEFT MICRO (C17 crane down: vesicles cross, spines stay dark) ============
  {
    const p = place(5600, ['#12081f', '#2c1445', '#07030d']);
    // lower membrane (the dendrite shore) with dark spine bumps and receptor pits
    const shore = SP(p, 30, mat('#4a2c5e', { map: heatTex, rep: [4, 4] }), 0, -13.4, -6, { s: [1.6, .5, 1.1], ws: 24, hs: 14 });
    const R = rng(101);
    for (let i = 0; i < 42; i++) { const x = -16 + R() * 32, z = -16 + R() * 18; CY(p, .1, .16, .5 + R() * .5, mat('#33203f'), x, .6, z); SP(p, .17, mat('#2c1a38'), x, .95 + R() * .3, z); }
    for (let i = 0; i < 10; i++) CY(p, .5, .5, .06, mat('#1c0f28'), -12 + i * 2.6, .32, -3 + (i % 3) * 2.4, { seg: 16 });
    // the presynaptic terminal hangs above: a translucent bulb full of vesicles
    const bulb = SP(p, 5.2, mat('#8a5aa8', { transparent: true, opacity: .34, double: true }), 0, 8.6, -6, { s: [1.25, .8, 1] });
    for (let i = 0; i < 15; i++) { const a = R() * Math.PI * 2, rr = R() * 3.4; SP(p, .42, glow('#c89aff'), Math.cos(a) * rr, 7.6 + R() * 1.8, -6 + Math.sin(a) * rr * .7); }   // r4: vesicles glow — visible through the bulb at the C17 crane (tile was fully black)
    CY(p, .5, .9, 5.5, mat('#6a4390'), -2.5, 13.5, -7, { rz: .3 });
    // the five messengers that DO cross during C17
    const messengers = [];
    for (let i = 0; i < 5; i++) { const m = SP(p, .38, glow('#ffd94d'), -2.6 + i * 1.3, 6.4, -5 + (i % 2)); messengers.push(m); }
    for (let i = 0; i < 70; i++) SP(p, .06 + R() * .06, glow('#9a7ad8'), -20 + R() * 40, R() * 9, -18 + R() * 26);
    const [v17a, v17b] = W('C17');
    anims.push(t => { messengers.forEach((m, i) => { const k = smooth(seg(t, v17a + .25 + i * .14, v17b - .15)); m.position.y = lerp(6.4, .9, k); m.material.color.set(k > .92 ? '#8a6a20' : '#ffd94d'); }); });
  }

  // ============ P16 HIPPOCAMPUS NEURON CLUSTER (C18 orbit: synapses become a library) ============
  {
    const p = place(6000, ['#150a24', '#2e1a4a', '#08040f']);
    const discF = CY(p, 20, 20, .06, mat('#241233', { map: gridTex('rgba(150,110,220,.3)', 14, '#241233'), rep: [8, 8] }), 0, -.03, -2, { seg: 36 });
    const cluster = new THREE.Group(); cluster.position.set(0, 2.6, -3); p.add(cluster); points.cluster = cluster;
    const R = rng(131);
    const bodies = [];
    for (let i = 0; i < 7; i++) { const b = SP(cluster, .8 + R() * .5, mat('#8a5aa8', { map: brainTex, rep: [1.5, 1] }), (R() - .5) * 3.4, (R() - .5) * 2.2, (R() - .5) * 2.4); bodies.push(b); }
    for (let i = 0; i < 15; i++) { const a = R() * Math.PI * 2, len = 2.4 + R() * 2.4; const d = CY(cluster, .05, .02, len, mat('#6a4390'), Math.cos(a) * len * .4, Math.sin(a) * len * .25, (R() - .5) * 2); d.rotation.z = Math.PI / 2 - a; d.rotation.y = (R() - .5) * .6; }
    const synDots = [];
    for (let i = 0; i < 22; i++) { const a = R() * Math.PI * 2, rr = 1.6 + R() * 2.6; const d = SP(cluster, .11, glow('#ffd94d', { transparent: true, opacity: .15 }), Math.cos(a) * rr, (R() - .5) * 2, Math.sin(a) * rr); synDots.push(d); }
    // the library the cluster becomes: a ring of shelves that grows mid-orbit
    const lib = new THREE.Group(); lib.position.set(0, 0, -3); p.add(lib);
    const frameM = mat('#4a3421'), boardM = mat('#6b4a2c'); const bookCols = ['#7a3a2e', '#2e4a7a', '#3a6a4a', '#6a5a2e', '#7a5a8a'];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const u = new THREE.Group(); u.position.set(Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5); u.rotation.y = -a + Math.PI / 2; lib.add(u);
      B(u, 3.4, 6.4, .15, frameM, 0, 3.2, -.35);
      for (let s = 0; s < 4; s++) { B(u, 3.4, .12, .8, boardM, 0, .5 + s * 1.5, 0); for (let bI = 0; bI < 6; bI++) B(u, .4, 1.05, .55, mat(bookCols[(bI + s + i) % 5]), -1.3 + bI * .52, 1.1 + s * 1.5, .02, { rz: bI === 3 ? .1 : 0 }); } }
    lib.scale.setScalar(.02);
    lampPost(p, -7, 5, 5, '#c89aff'); lampPost(p, 7, 5, 5, '#c89aff');
    const [o18a] = W('C18'); const growAt = o18a + .55;
    anims.push(t => { cluster.rotation.y = (t - o18a) * .5; const k = smooth(seg(t, growAt, growAt + .8)); lib.scale.setScalar(Math.max(.02, k));
      synDots.forEach((d, i) => { d.material.opacity = .15 + .85 * smooth(seg(t, o18a + .1 + i * .045, o18a + .5 + i * .045)); }); });
  }

  // ============ P17 NEUROANATOMY THEATER 1990s (C19 wide: TERRA INCOGNITA) ============
  {
    const p = place(6400, ['#1c1a24', '#34304a', '#0c0a12']);
    floor(p, 34, 30, mat('#4a4238', { map: planksTex, rep: [5, 4] }), 0, 2);
    B(p, 20, 12, .4, mat('#5a5470'), 0, 6, -12); B(p, .4, 12, 26, mat('#4e4862'), -10, 6, 0); B(p, .4, 12, 26, mat('#4e4862'), 10, 6, 0);
    // the projection: brain diagram + the label that pulses
    B(p, 6.2, 4.1, .14, mat('#e8e4da'), 0, 3.1, 4.6);
    PL(p, 4.6, 3.1, new THREE.MeshBasicMaterial({ map: brainTex }), -.5, 3.2, 4.52);
    // fs .18: "TERRA INCOGNITA" ~450px on the 512 canvas (was ~1310px, clipped in-texture)
    const terra = sign(p, 'TERRA INCOGNITA', 3.9, .8, .6, 1.35, 4.5, { fg: '#c22e2e', fs: .18 });
    // tiered gallery: four steps of seats facing the screen (+Z)
    for (let tier = 0; tier < 4; tier++) { const ty = .85 * (tier + 1), tz = -1.5 - tier * 2.3;
      B(p, 17, ty, 2.2, mat('#3e3a52'), 0, ty / 2, tz);
      for (let sIdx = 0; sIdx < 9; sIdx++) { B(p, .95, .5, .8, mat('#6a2e3a'), -7.6 + sIdx * 1.9, ty + .25, tz + .3); B(p, .95, .6, .14, mat('#7a3644'), -7.6 + sIdx * 1.9, ty + .75, tz - .05); } }
    for (let cx of [-8.8, 8.8]) { CY(p, .35, .42, 11, mat('#6a6484'), cx, 5.5, -6); B(p, 1.1, .5, 1.1, mat('#7a7494'), cx, 11.1, -6); }
    B(p, 19, .4, 24, mat('#332e48'), 0, 11.4, -1);
    for (let x = -7; x <= 7; x += 3.5) ceilPanel(p, x, -4, 2.2, 1.2, '#e8ecff');
    const [t19a] = W('C19');
    anims.push(t => { terra.material.color.setRGB(1, .55 + .3 * Math.sin(t * 3.2), .55 + .3 * Math.sin(t * 3.2)); });
  }

  // ============ P18 RESEARCH PAPER CLOSEUP (C20 macro: "55" built from neurons) ============
  {
    const p = place(6800, ['#241c12', '#3d2f1e', '#100c06']);
    floor(p, 30, 22, mat('#4c3822', { map: planksTex, rep: [5, 4] }), 0, -2);
    B(p, 18, 9, .4, mat('#5a4632'), 0, 4.5, -7);
    B(p, 15, .18, 10, mat('#3a2c1c'), 0, .72, -1);
    // the giant page, tilted on the desk like a sheet under a lamp
    const page = new THREE.Group(); page.position.set(0, .85, -1.2); page.rotation.x = -.32; p.add(page); points.paper = page;
    const paperTex = canvasTex(THREE, 640, 800, (g, n, h) => { g.fillStyle = '#f7f2e4'; g.fillRect(0, 0, n, h);
      g.fillStyle = '#2c2c34'; g.font = '900 44px Georgia, serif'; g.textAlign = 'center'; g.fillText('YEARS OF H.M.', n / 2, 90);
      g.font = '700 25px Georgia, serif'; g.fillStyle = '#5a5a64'; g.fillText('A longitudinal study of patient H.M., 1957–2008', n / 2, 140);
      g.strokeStyle = 'rgba(70,74,90,.55)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { const y = 560 + i * 20; g.beginPath(); g.moveTo(50, y); g.lineTo(n - 50 - (i % 3) * 60, y); g.stroke(); }
      g.fillStyle = '#8a2f2a'; g.font = '900 30px Georgia, serif'; g.fillText('MEMORY', 90, 190); g.fillText('SYSTEMS', 560, 190); });
    PL(page, 7.5, 9.4, new THREE.MeshBasicMaterial({ map: paperTex }), 0, 0, 0);
    const curl = PL(page, 1.6, 9.4, mat('#efe9d8', { double: true }), 4.35, 0, .12, { ry: -.7 });
    // the "55": printed huge, and built from neuron dots that fire one by one
    sign(page, '55', 3.6, 2.6, 0, 1.55, .02, { fg: '#2c2c34', fs: .95 });
    const dots = []; const R = rng(149);
    const five = [[-0.95, 2.15], [-0.35, 2.15], [-0.95, 1.85], [-0.4, 1.6], [-0.95, 1.3], [-0.35, 1.3], [0.45, 2.15], [1.05, 2.15], [0.45, 1.85], [1.0, 1.6], [0.45, 1.3], [1.05, 1.3]];
    for (const [dx, dy] of five) for (let j = 0; j < 3; j++) { const d = SP(page, .055, glow('#e8a33d', { transparent: true, opacity: .1 }), dx + (R() - .5) * .22, dy + (R() - .5) * .22, .05); dots.push(d); }
    // desk dressing: pencil, lamp, book stack, shelves behind
    CY(p, .035, .035, 1.1, mat('#e8a33d'), 3.4, .85, 1.6, { rz: Math.PI / 2, rx: .4 }); CY(p, .001, .035, .16, mat('#3c3f48'), 3.98, .85, 1.82, { rz: Math.PI / 2, rx: .4 });
    CY(p, .05, .05, .8, mat('#2c2c30'), -4.4, 1.2, -1.5); SP(p, .34, glow('#ffd9a0'), -4.4, 1.72, -1.5, { s: [1, .7, 1] });
    for (let i = 0; i < 4; i++) B(p, .9, .12, 1.3, mat(['#7a3a2e', '#2e4a7a', '#3a6a4a', '#6a5a2e'][i]), -3.6, .86 + i * .13, 1.2, { ry: i * .1 });
    for (let s = 0; s < 3; s++) for (let i = 0; i < 8; i++) B(p, .5, 1.15, .34, mat(['#7a3a2e', '#2e4a7a', '#3a6a4a', '#6a5a2e', '#4a2e5a'][(i + s) % 5]), -5.6 + i * 1.55, 1.6 + s * 1.7, -6.6);
    const [f20a] = W('C20');
    anims.push(t => { dots.forEach((d, i) => { d.material.opacity = .1 + .9 * smooth(seg(t, f20a + .15 + i * .028, f20a + .5 + i * .028)); }); });
  }

  // ============ P19 MEMORY CARE ROOM PHOTOS (C21 OTS elderly Henry: the album) ============
  {
    const p = place(7200, ['#33291c', '#57452c', '#171208']);
    floor(p, 26, 20, mat('#7a5f3d', { map: planksTex, rep: [4, 3] }));
    B(p, 15, 7, .4, mat('#e0d0ac'), 0, 3.5, -4.5); B(p, .4, 7, 12, mat('#d4c29c'), -7, 3.5, 0); B(p, .4, 7, 12, mat('#d4c29c'), 7, 3.5, 0);
    // the album, open on the low table between them
    const table = new THREE.Group(); table.position.set(.25, 0, -.6); p.add(table);
    B(table, 1.9, .08, 1.1, mat('#6e4a2a'), 0, .52, 0); for (const [lx, lz] of [[-.8, -.45], [.8, -.45], [-.8, .45], [.8, .45]]) B(table, .07, .52, .07, mat('#5a3c20'), lx, .26, lz);
    const album = new THREE.Group(); album.position.set(0, .57, 0); album.rotation.y = .25; table.add(album); points.album = album;
    const albL = PL(album, .95, 1.15, new THREE.MeshBasicMaterial({ map: photoTex }), -.46, .06, 0, { rx: -Math.PI / 2, rz: .1 });
    const albR = PL(album, .95, 1.15, new THREE.MeshBasicMaterial({ map: photoTex }), .46, .06, 0, { rx: -Math.PI / 2, rz: -.1 });
    B(album, .06, .03, 1.15, mat('#8a2f2a'), 0, .05, 0);
    // his armchair + a sofa, floor lamp, framed photos on the wall
    B(p, 1.25, .45, 1.1, mat('#8a5a3a'), -1.05, .32, .35); B(p, 1.25, 1.0, .3, mat('#96643f'), -1.05, .8, .85); B(p, .3, .6, 1.0, mat('#96643f'), -1.75, .6, .35); B(p, .3, .6, 1.0, mat('#96643f'), -.35, .6, .35);
    B(p, 2.4, .45, 1.0, mat('#5a6a7a'), 2.8, .32, -1.6); B(p, 2.4, .9, .28, mat('#647687'), 2.8, .75, -2.05);
    CY(p, .05, .05, 1.9, mat('#3c3f48'), 3.4, .95, .9); SP(p, .3, glow('#ffd9a0'), 3.4, 2.0, .9, { s: [1, .75, 1] });
    const frameAt = (x, y, w2, h2, ry = 0) => { B(p, w2 + .12, h2 + .12, .06, mat('#6e5638'), x, y, -4.26, { ry }); PL(p, w2, h2, new THREE.MeshBasicMaterial({ map: photoTex }), x, y, -4.22, { ry }); };
    frameAt(-3.4, 3.6, 1.5, 1.1); frameAt(-1.2, 3.9, 1.1, 1.4); frameAt(1.2, 3.6, 1.5, 1.1); frameAt(3.6, 3.9, 1.1, 1.4);
    PL(p, 2.4, 3.2, glow('#ffe9c4'), 6.75, 3.1, .6, { ry: -Math.PI / 2 }); B(p, .12, 3.4, .3, mat('#a8885c'), 6.8, 3.1, -.9); B(p, .12, 3.4, .3, mat('#a8885c'), 6.8, 3.1, 2.1);
    B(p, 4.2, .05, 3.0, mat('#7a3a3a'), .2, .03, .2);
    for (let s = 0; s < 3; s++) for (let i = 0; i < 5; i++) B(p, .42, 1.0, .3, mat(['#7a3a2e', '#2e4a7a', '#3a6a4a'][(i + s) % 3]), -6.6, 1 + s * 1.25, -2 + i * .1, { ry: Math.PI / 2 });
    ceilPanel(p, 0, -1, 2.4, 1.3);
    anims.push(t => { });
  }

  // ============ P20 LTP TIMELAPSE SCREEN (C22: one golden synapse holds) ============
  {
    const p = place(7600, ['#0a0d16', '#141a2a', '#04050a']);
    floor(p, 26, 20, mat('#232833', { map: gridTex('rgba(120,150,200,.25)', 8, '#232833'), rep: [6, 5] }));
    B(p, 16, 8, .4, mat('#2c3342'), 0, 4, -5); B(p, .4, 8, 13, mat('#262d3b'), -7.5, 4, 0); B(p, .4, 8, 13, mat('#262d3b'), 7.5, 4, 0);
    // the monitor: a field of failing synapses, and ONE that holds gold
    B(p, 5.6, 3.5, .14, mat('#14161c'), 0, 2.5, -4.6);
    const screenTex = canvasTex(THREE, 640, 400, (g, n, h) => { const R = rng(167); g.fillStyle = '#0b1020'; g.fillRect(0, 0, n, h);
      for (let i = 0; i < 60; i++) { const x = 20 + R() * (n - 40), y = 20 + R() * (h - 40); g.fillStyle = `rgba(214,69,65,${.25 + R() * .4})`; g.beginPath(); g.arc(x, y, 3 + R() * 4, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(120,140,190,.3)'; g.lineWidth = 1.5; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(R() * n, R() * h); g.lineTo(R() * n, R() * h); g.stroke(); } });
    PL(p, 5.3, 3.2, new THREE.MeshBasicMaterial({ map: screenTex }), 0, 2.5, -4.5);
    const gold = SP(p, .17, glow('#ffd94d'), .8, 2.3, -4.42); points.gold = gold;
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(.34, .03, 8, 24), glow('#ffd94d')); goldRing.position.set(.8, 2.3, -4.42); p.add(goldRing);
    // desk, keyboard, mug, blinking rack lights
    B(p, 4.6, .1, 1.3, mat('#333a48'), 0, .78, -3.2); B(p, .12, .78, 1.1, mat('#262c38'), -2.1, .39, -3.2); B(p, .12, .78, 1.1, mat('#262c38'), 2.1, .39, -3.2);
    B(p, 1.7, .05, .55, mat('#1c2029'), -.3, .86, -3.1); CY(p, .11, .09, .24, mat('#8a2f2a'), 1.5, .95, -3.2);
    const blinkers = [];
    for (let i = 0; i < 8; i++) { const bl = PL(p, .16, .16, glow(i % 2 ? '#4ade80' : '#f87171', { transparent: true }), -6.9, 1.4 + i * .5, -2 + (i % 2) * .1, { ry: Math.PI / 2 }); blinkers.push(bl); }
    B(p, .5, 4.6, 1.6, mat('#1c212c'), -7.1, 2.3, -2);
    ceilPanel(p, 0, -2, 2.4, 1.2, '#bcd2ff');
    anims.push(t => { const s = 1 + .18 * Math.sin(t * 2.6); gold.scale.setScalar(s); goldRing.scale.setScalar(s); blinkers.forEach((b, i) => { b.material.opacity = (Math.sin(t * 2 + i * 1.7) > 0) ? 1 : .25; }); });
  }

  // ============ P21 EARTH ORBIT NEURAL LEGACY (C23: bedside to orbit, the "80" counter) ============
  {
    const p = place(8000, ['#02030a', '#060a18', '#01020a']);
    // the bedside vignette the crane leaves behind
    B(p, 2.1, .35, 3.4, mat('#3d3230'), 0, .3, 2.2); B(p, 2.0, .3, 3.2, mat('#5a5e6e'), 0, .6, 2.2); B(p, 1.5, .14, .8, mat('#d8d4c8'), 0, .82, .85);
    B(p, .85, .5, .55, mat('#4c423e'), 1.7, .25, 1.2); CY(p, .04, .04, .38, mat('#2c2c30'), 1.7, .72, 1.2); SP(p, .22, glow('#ffd9a0'), 1.7, .98, 1.2, { s: [1, .72, 1] });
    // EARTH below-ahead, wrapped in the neural web his work lit
    const earth = new THREE.Group(); earth.position.set(0, -30, -58); p.add(earth); points.earth = earth;
    SP(earth, 26, mat('#ffffff', { map: webTex, rep: [2, 1] }), 0, 0, 0, { ws: 36, hs: 24 });
    const atmo = SP(earth, 27.2, glow('#4a90d9', { transparent: true, opacity: .18 }), 0, 0, 0, { ws: 24, hs: 16 });
    const R = rng(181);
    for (let i = 0; i < 260; i++) { const a = R() * Math.PI * 2, r = 90 + R() * 130, y = (R() - .3) * 90; SP(p, .22, glow('#dfeaff'), Math.cos(a) * r, y, Math.sin(a) * r - 30); }
    // the age counter, pulled onto the crane's flight path so it stays in frame through the ascent (fault 5b: was cut top-right at t=37.94)
    sign(p, '80', 5.5, 3.5, 2.5, 4.5, -12, { fg: '#ffe9a8', fs: .9 });
    sign(p, 'YEARS', 4, 1.2, 2.5, 2.9, -12, { fg: '#9fc6de', fs: .5 });
    anims.push(t => { earth.rotation.y = t * .008; atmo.material.opacity = .15 + .05 * Math.sin(t * .8); });
  }

  // ============ P22 HENRY FINAL MOMENT BEDSIDE (C24 ECU: the notebook opens itself) ============
  {
    const p = place(8400, ['#241d16', '#3d3226', '#100c08']);
    floor(p, 24, 18, mat('#5f4a33', { map: planksTex, rep: [4, 3] }));
    B(p, 14, 7, .4, mat('#c4b294'), 0, 3.5, -4); B(p, .4, 7, 12, mat('#b8a684'), -6.5, 3.5, 0); B(p, .4, 7, 12, mat('#b8a684'), 6.5, 3.5, 0);
    // the bed, dressed warm; he sits on its edge with the notebook in his lap
    B(p, 2.2, .38, 3.8, mat('#5a4632'), -.4, .32, -.4); B(p, 2.1, .3, 3.6, mat('#e8e0cc'), -.4, .66, -.4); B(p, 2.0, .15, 2.3, mat('#7a4a3a'), -.4, .86, .35); B(p, 1.6, .15, .85, mat('#ffffff'), -.4, .9, -1.85);
    B(p, 2.2, 1.2, .16, mat('#4c3a28'), -.4, .9, -2.35);
    anchor(p, 'bedFinal', -.4, .95, -.4);
    // nightstand: the warm lamp, a glass of water, the framed photograph
    B(p, .95, .55, .6, mat('#6e5638'), 1.55, .28, -1.7); CY(p, .04, .04, .42, mat('#2c2c30'), 1.55, .78, -1.7); SP(p, .26, glow('#ffd9a0'), 1.55, 1.06, -1.7, { s: [1, .72, 1] });
    CY(p, .09, .075, .24, glow('#cfe4ee', { transparent: true, opacity: .7 }), 1.25, .68, -1.45);
    B(p, .5, .62, .05, mat('#4c3a28'), 1.95, .9, -1.95, { rz: -.12 }); PL(p, .4, .5, new THREE.MeshBasicMaterial({ map: photoTex }), 1.95, .9, -1.92, { rz: -.12 });
    // moonlit window + a picture + rug: the quiet room
    PL(p, 2.0, 2.8, glow('#bcd2ff'), 6.25, 3.0, -.8, { ry: -Math.PI / 2 }); B(p, .1, 3.0, 2.2, mat('#5a4a38'), 6.3, 3.0, -.8);
    B(p, 1.7, 1.2, .06, mat('#6e5638'), -3.6, 3.4, -3.76); PL(p, 1.5, 1.0, new THREE.MeshBasicMaterial({ map: photoTex }), -3.6, 3.4, -3.72);
    B(p, 3.8, .05, 2.8, mat('#5a3a4a'), -.2, .03, .6);
    B(p, 1.7, 3.2, .55, mat('#54402c'), 5.2, 1.6, -3.5);
    ceilPanel(p, 0, -1, 2.2, 1.2, '#ffe9c4');
    anims.push(t => { });
  }

  return { group, marks: {}, points, update: t => { for (const f of anims) f(t); }, name: 'henry' };
}
