import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';

const P = new URLSearchParams(location.search);
const TR = !!P.get('tr');
const TOD = P.get('tod') || (((P.get('theme') || 'dark') === 'dark') ? 'night' : 'day');
const NIGHT = !TR && TOD === 'night';
const SUNSET = !TR && TOD === 'sunset';
const WX = TR ? 'clear' : (P.get('wx') || 'clear');
const RAIN = WX === 'rain', SNOW = WX === 'snow';
const BODYC = parseInt(P.get('color') || '80858A', 16);
const TRAILER = P.get('trailer') || 'flatbed';
const LOAD = P.get('load') || 'tarp';
const MODEL = P.get('model') || '389';
const pick = (o) => NIGHT ? o.night : SUNSET ? o.sunset : RAIN ? o.rain : SNOW ? o.snow : o.day;
const W = +(P.get('w') || 600), H = +(P.get('h') || 230);
{ const c = document.getElementById('card'); c.style.width = W + 'px'; c.style.height = H + 'px'; const cv = document.getElementById('c'); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
if (TR) { document.body.style.background = 'transparent'; document.getElementById('shade').style.display = 'none'; }
const LOOP = 30;
const WR = LOOP / (2 * Math.PI * 9.2);      // 9.2 wheel turns per loop; 10-fold hub detail repeats every 0.1 turn

if (P.get('noshade')) document.getElementById('shade').style.display = 'none';
{
  const PF = NIGHT ? '#12151A' : '#F6F7F9', INK = NIGHT ? '#3A4048' : '#15171A';
  document.getElementById('shade').innerHTML = `<svg width="600" height="230" viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
    <polygon points="0,0 300,0 268,230 0,230" fill="${PF}"/>
    <line x1="300" y1="-2" x2="268" y2="232" stroke="${INK}" stroke-width="2.5"/>
  </svg>`;
}
if (P.get('cut')) {   // scene-only frames: keep just the slanted outline; the left side is masked out afterwards
  document.getElementById('shade').innerHTML = `<svg width="600" height="230" viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg"><line x1="300" y1="-2" x2="268" y2="232" stroke="${P.get('cutc') ? '#' + P.get('cutc') : '#15171A'}" stroke-width="${P.get('cutw') || 2.5}"/></svg>`;
}
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true, alpha: TR });
if (TR) renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(+(P.get('pr') || 1.5));
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const effect = new OutlineEffect(renderer, { defaultThickness: +(P.get('ol') || 0.006), defaultColor: NIGHT ? [0.02, 0.02, 0.03] : [0.08, 0.08, 0.1], defaultAlpha: 1 });

const scene = new THREE.Scene();

// ---------- textures ----------
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const GM = (() => { const d = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();

scene.background = canvasTex(4, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  const stops = pick({
    night: [[0, '#0B0E13'], [.6, '#171C24'], [1, '#262C35']],
    sunset: [[0, '#2E3A5C'], [.45, '#8E6A86'], [.75, '#E98F62'], [1, '#F7C98A']],
    rain: [[0, '#6E7A86'], [.6, '#95A0AA'], [1, '#B3BCC4']],
    snow: [[0, '#AEB9C4'], [.6, '#D3DAE0'], [1, '#E9EDF0']],
    day: [[0, '#9FC0DD'], [.6, '#CFE0EE'], [1, '#ECF1F4']] });
  if (NIGHT && RAIN) stops.splice(0, 3, [0, '#0A0D11'], [.6, '#141920'], [1, '#1F252D']);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = NIGHT ? new THREE.Fog(RAIN ? 0x10141A : 0x161B22, RAIN ? 22 : 35, RAIN ? 120 : 180)
  : new THREE.Fog(...pick({ sunset: [0xD9A58C, 70, 280], rain: [0x9AA4AE, 25, 140], snow: [0xDCE2E7, 22, 120], day: [0xE6ECF1, 80, 320], night: [0, 1, 2] }));
if (TR) { scene.background = null; scene.fog = null; }

const asphaltTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = NIGHT ? (RAIN ? '#1A1D21' : '#22262B') : pick({ sunset: '#626470', rain: '#555C64', snow: '#9AA1A8', day: '#7A8088' }); g.fillRect(0, 0, w, h);
  g.strokeStyle = NIGHT ? 'rgba(0,0,0,.35)' : 'rgba(40,44,50,.25)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 80; y += 20 + rnd() * 40; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 4; i++) { g.fillStyle = NIGHT ? 'rgba(0,0,0,.14)' : 'rgba(50,54,60,.10)'; g.fillRect(rnd() * w, 0, 6 + rnd() * 14, h); }
}, 40, 4);
const tapeTex = canvasTex(64, 4, (g, w, h) => { g.fillStyle = '#C82127'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#F0F1F3'; g.fillRect(w / 2, 0, w / 2, h); }, 54, 1);
const skylineTex = canvasTex(2048, 256, (g, w, h) => {
  const C = NIGHT ? '#1F252E' : pick({ sunset: '#5A4C68', rain: '#86929E', snow: '#AFBBC6', day: '#AFC0CF' }), Wn = NIGHT ? '#7A6236' : '#9FB1C1';
  let x = 0;
  while (x < w) { const bw = 18 + rnd() * 40, bh = 30 + rnd() * 90; g.fillStyle = C; g.fillRect(x, h - bh, bw, bh);
    if (NIGHT) for (let yy = h - bh + 6; yy < h - 4; yy += 7) for (let xx = x + 4; xx < x + bw - 4; xx += 6) if (rnd() < .1) { g.fillStyle = Wn; g.fillRect(xx, yy, 2, 2); }
    x += bw + 2 + rnd() * 8; }
  g.fillStyle = C; g.fillRect(1260, h - 200, 46, 200); g.fillRect(1268, h - 222, 30, 22); g.fillRect(1276, h - 240, 14, 18); g.fillRect(1279, h - 256, 3, 16); g.fillRect(1287, h - 252, 3, 12);
  g.beginPath(); g.moveTo(1080, h); g.lineTo(1088, h - 180); g.lineTo(1118, h - 180); g.lineTo(1126, h); g.fill(); g.fillRect(1094, h - 214, 2, 34); g.fillRect(1110, h - 210, 2, 30);
  g.fillStyle = '#C82127'; g.fillRect(1279, h - 256, 3, 3); g.fillRect(1094, h - 214, 2, 3);
});
skylineTex.wrapS = THREE.ClampToEdgeWrapping;

// ---------- cel-shaded materials ----------
const toon = (color, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: GM }, o));
const noOutline = (m) => { m.userData.outlineParameters = { visible: false }; return m; };
const glowI = NIGHT ? 1.6 : (RAIN || SUNSET) ? 1.0 : .55;
const M = {
  body: toon(BODYC),
  stripe: toon(BODYC === 0xC82127 ? 0x15171A : 0xC82127),
  fender: toon(0x232528),
  chrome: toon(0xE3E9EF, { emissive: 0x2A3038 }),
  satin: toon(0xA9B1BA, { emissive: 0x15181C }),
  glass: toon(0x32475A, { emissive: NIGHT ? 0x0A1018 : 0x18222C }),
  dark: toon(0x1A1B1E),
  grille: toon(0x30343A),
  tire: toon(0x1D1E21),
  frame: toon(0x26282C),
  deck: toon(0x464B52),
  tarp: toon(0x34383E),
  tarpFold: toon(0x2A2D32),
  cord: toon(0x101113),
  amber: toon(0xFFB24A, { emissive: 0xFF8A1A, emissiveIntensity: glowI }),
  tail: toon(0xD8262E, { emissive: 0xC0101A, emissiveIntensity: glowI }),
  lens: toon(0xFFFFFF, { emissive: 0xFFF1D6, emissiveIntensity: NIGHT ? 1.6 : (RAIN || SUNSET) ? .9 : .2 }),
  logo: toon(0xC82127, { emissive: 0x6a0a10, emissiveIntensity: NIGHT ? .5 : 0 }),
  tape: toon(0xffffff, { map: tapeTex, emissive: 0xffffff, emissiveMap: tapeTex, emissiveIntensity: NIGHT ? .3 : 0 }),
  asphalt: noOutline(toon(0xffffff, { map: asphaltTex })),
  paint: noOutline(toon(NIGHT ? 0x9AA0A7 : 0xF6F7F8, { emissive: 0xffffff, emissiveIntensity: NIGHT ? .05 : .1 })),
  concrete: toon(NIGHT ? 0x2E333A : pick({ sunset: 0xB9A99C, rain: 0x9EA5AC, snow: 0xDDE2E6, day: 0xCDD1D6 })),
  pole: toon(NIGHT ? 0x2F343B : 0x8D949C),
  lampHead: toon(0x3A3F45),
  lampLens: toon(0xFFD08A, { emissive: 0xFFB54A, emissiveIntensity: NIGHT ? 2.5 : 0 }),
  ground: noOutline(toon(NIGHT ? 0x13161A : pick({ sunset: 0x7E7A6C, rain: 0x6F7A66, snow: 0xEEF2F5, day: 0x9EAA8A }))),
  wood: toon(0xffffff, { map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#C49A62'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = '#8E6A3E'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(120,85,45,.25)'; g.fillRect(0, y + 8, w, 1); } }) }),
  dunnage: toon(0x5A4A38),
  strap: toon(0xE8EAED),
  prot: toon(0x5E656E),
  coil: toon(0xAAB2BB, { emissive: 0x15181C }),
  coilEnd: toon(0x8C949D, { emissive: 0x101215 }),
  coilEye: toon(0x22252A),
  chain: toon(0x7A8088),
  dozer: toon(0xE6A91E),
  dozerDark: toon(0x2A2C30),
  reefer: toon(0xEEF1F4),
  reeferTrim: toon(0xB8BEC6),
  conTarp: toon(0x3B4047),
  rib: toon(0x9AA2AB),
  skyline: noOutline(new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, fog: false })),
};

// ---------- helpers ----------
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent && parent.add(m); return m; }
const box = (sx, sy, sz, mat, x, y, z, parent, r = 0) => mesh(r > 0 ? new RoundedBoxGeometry(sx, sy, sz, 3, r) : new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z, parent);
function cyl(r, len, mat, axis, x, y, z, parent, seg = 32, r2 = r) {
  const m = mesh(new THREE.CylinderGeometry(r2, r, len, seg), mat, x, y, z, parent);
  if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; return m;
}
const both = (fn) => { fn(1); fn(-1); };
const extrude = (shape, depth, bevel = .02) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g; };

// ---------- truck ----------
const rig = new THREE.Group(); scene.add(rig);
const body = new THREE.Group(); rig.add(body);
const wheels = [];
function wheel(x, z, dual, side) {
  const g = new THREE.Group(); g.position.set(x, WR, z); rig.add(g);
  const spin = new THREE.Group(); g.add(spin);
  (dual ? [-.16, .16] : [0]).forEach(o => {
    cyl(WR, .27, M.tire, 'z', 0, 0, o, spin, 36);
    [-.11, .11].forEach(e => mesh(new THREE.TorusGeometry(WR - .05, .05, 8, 36), M.tire, 0, 0, o + e, spin));
  });
  const f = side * ((dual ? .16 : 0) + .14);
  cyl(.31, .025, M.chrome, 'z', 0, 0, f, spin, 36);
  cyl(.20, .03, M.satin, 'z', 0, 0, f + side * .012, spin, 36);
  cyl(.12, .16, M.chrome, 'z', 0, 0, f + side * .08, spin, 20, .05);   // pointed hub cap
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; cyl(.028, .11, M.chrome, 'z', .2 * Math.cos(a), .2 * Math.sin(a), f + side * .06, spin, 8, .004); } // spiked lug covers
  wheels.push(spin);
}

if (MODEL === '389') {
// --- chassis
both(s => box(8.8, .26, .1, M.frame, -3.6, .88, s * .43, body));
box(1.0, .14, 1.1, M.dark, -6.1, 1.08, 0, body);

// --- front end
box(.26, .48, 2.62, M.chrome, 1.12, .66, 0, body, .06);                              // bumper
both(s => box(.05, .07, .16, M.amber, 1.255, .72, s * 1.05, body));
box(.18, 1.25, 1.14, M.chrome, .85, 1.575, 0, body, .04);                            // grille shell
box(.03, 1.02, .96, M.grille, .945, 1.54, 0, body);
for (let i = 0; i < 17; i++) box(.025, .98, .03, M.chrome, .96, 1.54, -.45 + i * .05625, body);
box(.06, .07, 1.0, M.chrome, .955, 2.08, 0, body);
for (let i = 0; i < 12; i++) box(.02, .035, .04, M.dark, .99, 2.08, -.44 + i * .08, body);
box(2.21, .85, 1.2, M.body, -.345, 1.675, 0, body, .08);                            // hood
box(2.0, .4, 1.0, M.dark, -.4, 1.05, 0, body);
both(s => box(2.21, .08, .012, M.stripe, -.345, 1.9, s * .606, body));
// fenders: big round wrap over the steer tyre, sweeping forward to the bumper
function frontFender() {
  const s = new THREE.Shape(), cy = WR, R1 = .78, R2 = .63;
  for (let a = 176; a >= 16; a -= 5) { const r = a * Math.PI / 180, p = [R1 * Math.cos(r), cy + R1 * Math.sin(r)]; a === 176 ? s.moveTo(...p) : s.lineTo(...p); }
  s.quadraticCurveTo(.98, 1.0, 1.04, .84); s.lineTo(1.04, .76); s.lineTo(.9, .78);
  for (let a = 18; a <= 176; a += 5) { const r = a * Math.PI / 180; s.lineTo(R2 * Math.cos(r), cy + R2 * Math.sin(r)); }
  return s;
}
both(s => {
  mesh(extrude(frontFender(), .58), M.fender, 0, 0, s * .95, body);
  box(.06, .05, .56, M.chrome, 1.0, 1.02, s * .9, body);                              // headlight bar
  [.74, .99].forEach(z => { cyl(.115, .15, M.chrome, 'x', 1.0, 1.02, s * z, body, 24); cyl(.094, .02, M.lens, 'x', 1.08, 1.02, s * z, body, 24); });
  box(.08, .05, .1, M.amber, .62, 1.3, s * 1.0, body);
  // air cleaner + column of amber lights at the cowl
  cyl(.21, .7, M.chrome, 'y', -1.22, 1.68, s * .86, body, 32); cyl(.225, .05, M.satin, 'y', -1.22, 2.05, s * .86, body, 32); cyl(.225, .05, M.satin, 'y', -1.22, 1.33, s * .86, body, 32);
  box(.04, .62, .06, M.chrome, -.96, 1.62, s * .78, body);
  for (let i = 0; i < 5; i++) box(.06, .07, .07, M.amber, -.93, 1.38 + i * .12, s * .78, body);
});

// --- cab
const cabShape = new THREE.Shape();
cabShape.moveTo(-3.1, 1.15); cabShape.lineTo(-1.45, 1.15); cabShape.lineTo(-1.45, 2.12); cabShape.lineTo(-1.78, 2.98);
cabShape.lineTo(-2.95, 3.0); cabShape.quadraticCurveTo(-3.1, 3.0, -3.1, 2.85); cabShape.lineTo(-3.1, 1.15);
mesh(extrude(cabShape, 1.96, .03), M.body, 0, 0, 0, body);
const wsAng = Math.atan2(.33, .86), nx = .934, ny = .358;
both(s => { const ws = mesh(new THREE.PlaneGeometry(.86, .78), M.glass, -1.615 + nx * .045, 2.55 + ny * .045, s * .47, body); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-wsAng); });
{ const d = box(.04, .86, .05, M.chrome, -1.615 + nx * .05, 2.55 + ny * .05, 0, body); d.rotation.z = wsAng; }
const win = new THREE.Shape(); win.moveTo(-2.9, 2.15); win.lineTo(-1.6, 2.15); win.lineTo(-1.86, 2.82); win.lineTo(-2.9, 2.82); win.lineTo(-2.9, 2.15);
both(s => {
  mesh(new THREE.ShapeGeometry(win), M.glass, 0, 0, s * 1.017, body);
  box(1.65, .08, .012, M.stripe, -2.275, 1.9, s * 1.018, body);
  box(.015, .95, .015, M.dark, -2.98, 1.62, s * 1.018, body); box(.015, .9, .015, M.dark, -1.56, 1.6, s * 1.018, body);
  box(.14, .035, .035, M.chrome, -2.8, 2.02, s * 1.03, body);
});
function gShape() {
  const p = [[0,0],[275,140],[550,0],[825,140],[1100,0],[1100,395],[820,395],[820,330],[685,390],[550,325],[415,390],[280,330],[280,850],[815,850],[815,740],[375,740],[375,500],[1100,500],[1100,935]];
  const s = new THREE.Shape(); s.moveTo(p[0][0], -p[0][1]); p.slice(1).forEach(q => s.lineTo(q[0], -q[1]));
  s.bezierCurveTo(1000, -1030, 800, -1145, 550, -1145); s.bezierCurveTo(300, -1145, 100, -1030, 0, -935); s.lineTo(0, 0); return s;
}
// door G: brand G-mark texture (added after textures load)
{ const v = box(.44, .04, 2.06, M.chrome, -1.74, 2.99, 0, body); v.rotation.z = -.3; }   // drop visor
for (let i = 0; i < 6; i++) box(.07, .06, .1, M.amber, -1.98, 3.06, -.62 + i * .248, body);
both(s => cyl(.04, .62, M.chrome, 'x', -2.45, 3.1, s * .32, body, 16, .09));                 // air horns
both(s => {
  cyl(.018, .36, M.chrome, 'z', -1.52, 2.25, s * 1.16, body, 8);
  box(.05, .62, .2, M.chrome, -1.48, 2.32, s * 1.36, body, .02);
  box(.05, .05, .05, M.amber, -1.5, 2.25, s * 1.22, body);
});

// --- raised flat-top sleeper
box(1.83, 2.2, 2.02, M.body, -4.035, 2.25, 0, body, .08);
both(s => { box(.5, .3, .012, M.glass, -4.45, 2.75, s * 1.015, body); box(1.83, .08, .012, M.stripe, -4.035, 1.9, s * 1.016, body); box(.015, 1.0, .015, M.dark, -3.55, 1.7, s * 1.016, body); });

// --- stacks, tank, steps
both(s => { cyl(.1, 3.85, M.chrome, 'y', -3.22, 3.225, s * 1.11, body, 24); cyl(.118, 1.0, M.satin, 'y', -3.22, 2.8, s * 1.11, body, 24); cyl(.105, .05, M.satin, 'y', -3.22, 5.15, s * 1.11, body, 24); });
both(s => {
  cyl(.32, 1.9, M.chrome, 'x', -3.65, .8, s * .95, body, 36);
  [-4.4, -2.9].forEach(x => cyl(.326, .05, M.frame, 'x', x, .8, s * .95, body, 36));
  box(.9, .6, .3, M.chrome, -2.15, .8, s * .98, body, .03);
  [.62, .92].forEach(y => box(.9, .025, .32, M.dark, -2.15, y, s * .985, body));
  [-4.2, -3.4, -2.6, -1.8].forEach(x => box(.08, .03, .05, M.amber, x, 1.12, s * 1.0, body));
});

// --- drive tandem with full stainless fenders
const DR = [-5.35, -6.65];
function driveFender() {
  const s = new THREE.Shape(), cy = WR, R1 = .72, R2 = .6, a = DR[0], b = DR[1];
  s.moveTo(b - R1, cy - .05);
  s.absarc(b, cy, R1, Math.PI, Math.PI / 2, true); s.lineTo(a, cy + R1); s.absarc(a, cy, R1, Math.PI / 2, 0, true);
  s.lineTo(a + R2, cy - .05); s.absarc(a, cy, R2, 0, Math.PI / 2, false); s.lineTo(b, cy + R2); s.absarc(b, cy, R2, Math.PI / 2, Math.PI, false);
  s.lineTo(b - R1, cy - .05); return s;
}
both(s => { mesh(extrude(driveFender(), .64, .015), M.chrome, 0, 0, s * .96, body); box(.02, .62, .6, M.dark, -7.55, .5, s * .94, body); box(.05, .06, .62, M.chrome, -7.55, .2, s * .94, body); });
DR.forEach(x => both(s => wheel(x, s * .94, true, s)));
both(s => wheel(0, s * 1.02, false, s));

} else {
  // ===== aero sleeper (579-style): sloped hood with integrated fenders, raked windshield, raised roof, skirts =====
  const DR = [-4.75, -6.05];
  both(s => box(8.0, .26, .1, M.frame, -3.1, .88, s * .43, body));
  box(1.0, .14, 1.1, M.dark, -5.4, 1.08, 0, body);
  // ---- front end traced from the 579 reference: narrow centre hood + big rounded fenders ----
  const NOSE = 1.36;
  // centre hood: gentle slope from cowl to grille top, rounded edges
  {
    const sh = new THREE.Shape();
    sh.moveTo(-.75, 1.0); sh.lineTo(-.75, 2.2); sh.quadraticCurveTo(.4, 2.1, 1.22, 1.98); sh.quadraticCurveTo(NOSE, 1.96, NOSE, 1.84);
    sh.lineTo(NOSE, 1.0); sh.lineTo(-.75, 1.0);
    mesh(extrude(sh, 1.18, .1), M.body, 0, 0, 0, body);
  }
  // fenders: one rounded volume per side, crowned just below the hood, arching over the steer tyre
  function fenderShape() {
    const sh = new THREE.Shape(), cy = WR, R = .74;
    sh.moveTo(-.8, .98); sh.lineTo(-.8, 1.98); sh.quadraticCurveTo(.35, 1.9, .95, 1.74); sh.quadraticCurveTo(1.36, 1.6, 1.4, 1.3);
    sh.lineTo(1.42, .98); sh.lineTo(R * Math.cos(.7), .98);
    for (let a = 40; a <= 140; a += 4) { const r = a * Math.PI / 180; sh.lineTo(R * Math.cos(r), cy + R * Math.sin(r)); }
    sh.lineTo(-.8, .98); return sh;
  }
  both(s => {
    const g = new THREE.ExtrudeGeometry(fenderShape(), { depth: .3, bevelEnabled: true, bevelThickness: .16, bevelSize: .14, bevelSegments: 5, curveSegments: 14 });
    g.translate(0, 0, -.15); mesh(g, M.body, 0, 0, s * .9, body);
    const liner = mesh(new THREE.CylinderGeometry(.6, .6, .62, 28, 1, true, Math.PI / 2, Math.PI), M.fender, 0, WR, s * .9, body); liner.rotation.x = Math.PI / 2; liner.material.side = THREE.DoubleSide;
    // swept headlight on the fender's front corner
    const hl = new THREE.Group(); hl.position.set(1.47, 1.3, s * 1.0); hl.rotation.y = s * .62; hl.rotation.x = s * -.12; body.add(hl);
    box(.2, .26, .74, M.dark, 0, 0, 0, hl, .06);
    box(.04, .16, .6, M.lens, .1, .025, 0, hl);
    [-.17, .05].forEach(z => cyl(.06, .02, M.chrome, 'x', .125, .03, z, hl, 16));
    box(.04, .03, .64, M.lens, .105, -.095, 0, hl);   // DRL strip
    box(.1, .04, .05, M.amber, .3, 1.36, s * 1.2, body);
    // chrome-trimmed side intake behind the wheel
    const v = box(.62, .16, .02, M.dark, -.38, 1.68, s * 1.255, body); v.rotation.z = -.16;
    const c = box(.66, .025, .025, M.chrome, -.36, 1.77, s * 1.26, body); c.rotation.z = -.16;
  });
  // grille: tall chrome shield, rounded top, V bottom, mesh with four vertical bars
  {
    const shield = (w, y0, y1, v) => { const s = new THREE.Shape(); s.moveTo(0, y0); s.lineTo(w * .85, y0 + v * .55); s.lineTo(w, y0 + v);
      s.lineTo(w, y1 - .1); s.quadraticCurveTo(w, y1, w - .1, y1); s.lineTo(-w + .1, y1); s.quadraticCurveTo(-w, y1, -w, y1 - .1);
      s.lineTo(-w, y0 + v); s.lineTo(-w * .85, y0 + v * .55); s.lineTo(0, y0); return s; };
    const GX = NOSE + .08;
    const outer = mesh(extrude(shield(.5, .96, 2.0, .18), .14, .025), M.chrome, GX, 0, 0, body); outer.rotation.y = Math.PI / 2;
    const inner = mesh(extrude(shield(.42, 1.04, 1.92, .15), .02, 0), M.grille, GX + .1, 0, 0, body); inner.rotation.y = Math.PI / 2;
    for (let y = 1.16; y < 1.88; y += .042) box(.01, .012, .82, M.satin, GX + .115, y, 0, body);     // mesh texture
    [-.27, -.09, .09, .27].forEach(z => box(.04, .84, .045, M.chrome, GX + .13, 1.5, z, body));      // vertical bars
    const orn = box(.16, .03, .3, M.chrome, NOSE - .05, 2.0, 0, body); orn.rotation.z = .15;          // hood ornament
  }
  // body-colour aero bumper: LED fog bars, black centre intake, black chin spoiler
  box(.3, .36, 2.24, M.body, NOSE + .1, .76, 0, body, .12);
  both(s => { const w = box(.6, .36, .3, M.body, NOSE - .22, .76, s * 1.08, body, .12); w.rotation.y = s * .5;
    box(.02, .045, .3, M.lens, NOSE + .255, .84, s * .78, body); box(.02, .03, .2, M.lens, NOSE + .255, .75, s * .82, body); });
  box(.04, .15, .9, M.grille, NOSE + .25, .7, 0, body, .02);
  box(.3, .1, 2.2, M.dark, NOSE + .08, .53, 0, body, .03);
  // cab + raised-roof sleeper as one extruded profile
  {
    const sh = new THREE.Shape();
    sh.moveTo(-5.0, 1.2); sh.lineTo(-.78, 1.2); sh.lineTo(-.78, 2.15); sh.lineTo(-1.65, 3.15); sh.quadraticCurveTo(-1.8, 3.27, -2.0, 3.29);
    sh.quadraticCurveTo(-2.7, 3.38, -3.1, 3.92); sh.lineTo(-4.85, 3.98); sh.quadraticCurveTo(-5.0, 3.98, -5.0, 3.83); sh.lineTo(-5.0, 1.2);
    mesh(extrude(sh, 2.36, .06), M.body, 0, 0, 0, body);
  }
  { const L = Math.hypot(.87, 1.0), ang = Math.atan2(.87, 1.0), nx = 1.0 / L, ny = .87 / L;
    const ws = mesh(new THREE.PlaneGeometry(2.08, 1.12), M.glass, -1.215 + nx * .075, 2.65 + ny * .075, 0, body); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-ang); }
  const win = new THREE.Shape(); win.moveTo(-2.12, 2.22); win.lineTo(-1.02, 2.22); win.lineTo(-1.62, 3.0); win.lineTo(-2.12, 3.0); win.lineTo(-2.12, 2.22);
  both(s => {
    const w = mesh(new THREE.ShapeGeometry(win), M.glass, 0, 0, s * 1.246, body); if (s < 0) w.material.side = THREE.DoubleSide;
    box(4.2, .08, .012, M.stripe, -2.9, 2.06, s * 1.247, body);                                   // stripe along cab + sleeper
    box(.015, 1.75, .015, M.dark, -2.22, 2.1, s * 1.247, body); box(.015, 1.0, .015, M.dark, -.96, 1.7, s * 1.247, body);  // door seams
    box(.14, .035, .035, M.chrome, -2.05, 2.15, s * 1.255, body);
    box(.5, .28, .012, M.glass, -3.55, 3.2, s * 1.246, body, .02);                               // sleeper window
    box(.38, 2.4, .06, M.body, -5.17, 2.62, s * 1.19, body, .03);                                // cab extender
    // full side skirt over the tanks, with a step recess under the door
    box(3.15, .5, .08, M.body, -2.43, .98, s * 1.2, body, .03); box(3.15, .34, .08, M.chrome, -2.43, .58, s * 1.2, body, .03);
    box(.95, .55, .02, M.dark, -1.55, .78, s * 1.245, body);
    [.62, .92].forEach(y => box(.9, .025, .06, M.chrome, -1.55, y, s * 1.25, body));
    // aero mirrors
    cyl(.018, .3, M.chrome, 'z', -.92, 2.25, s * 1.33, body, 8);
    box(.08, .52, .2, M.chrome, -.86, 2.3, s * 1.47, body, .04);
    box(.05, .05, .05, M.amber, -.9, 2.22, s * 1.38, body);
  });
  { const br = box(.5, .14, 2.3, M.body, -1.7, 3.24, 0, body, .06); br.rotation.z = -.18; }
  for (let i = 0; i < 5; i++) box(.06, .05, .1, M.amber, -1.47, 3.24, -.6 + i * .3, body);
  // drive tandem with black quarter fenders
  function driveFender() {
    const s = new THREE.Shape(), cy = WR, R1 = .72, R2 = .6, a = DR[0], b = DR[1];
    s.moveTo(b - R1, cy - .05);
    s.absarc(b, cy, R1, Math.PI, Math.PI / 2, true); s.lineTo(a, cy + R1); s.absarc(a, cy, R1, Math.PI / 2, 0, true);
    s.lineTo(a + R2, cy - .05); s.absarc(a, cy, R2, 0, Math.PI / 2, false); s.lineTo(b, cy + R2); s.absarc(b, cy, R2, Math.PI / 2, Math.PI, false);
    s.lineTo(b - R1, cy - .05); return s;
  }
  both(s => { mesh(extrude(driveFender(), .64, .015), M.fender, 0, 0, s * .96, body); box(.02, .62, .6, M.dark, -6.95, .5, s * .94, body); });
  DR.forEach(x => both(s => wheel(x, s * .94, true, s)));
  both(s => wheel(0, s * 1.02, false, s));
}

// ---------- trailer + load (varies with ?trailer= and ?load=) ----------
const TF = MODEL === '579' ? -5.4 : (TRAILER === 'reefer' ? -5.6 : -5.3), TL = 16.15, TC = TF - TL / 2, TR_END = TF - TL;
const logoSpot = { kind: null };
function tape(x0, x1, y) { const L = x0 - x1, c = (x0 + x1) / 2; both(s => { const t = mesh(new THREE.PlaneGeometry(L, .06), noOutline(M.tape), c, y, s * 1.297, body); if (s < 0) t.rotation.y = Math.PI; t.castShadow = false; }); }
function straps(x, y0, y1, wHalf = 1.227) {
  both(s => { box(.05, y1 - y0, .012, M.strap, x, (y0 + y1) / 2, s * wHalf, body); box(.14, .1, .06, M.prot, x, y1 - .04, s * (wHalf - .015), body); box(.16, .14, .1, M.frame, x, y0 - .26, s * 1.22, body); });
  box(.05, .012, wHalf * 2 + .02, M.strap, x, y1, 0, body);
}
let deckTop = 1.52, loadX0 = TF - .3, loadX1 = TR_END + .5;     // usable deck for loads
if (TRAILER === 'stepdeck') {
  box(3.4, .22, 2.59, M.deck, TF - 1.7, 1.41, 0, body);                       // upper deck over the tractor
  box(TL - 3.4, .22, 2.59, M.deck, TF - 3.4 - (TL - 3.4) / 2, 1.04, 0, body); // lower deck
  box(.3, .6, 2.59, M.deck, TF - 3.4, 1.22, 0, body);                         // the step
  box(TL - 4.6, .26, .9, M.frame, TF - 3.4 - (TL - 3.4) / 2, .82, 0, body);
  tape(TF, TF - 3.4, 1.36); tape(TF - 3.4, TR_END, .99);
  deckTop = 1.15; loadX0 = TF - 3.8;
} else if (TRAILER === 'reefer') {
  box(TL, 2.78, 2.59, M.reefer, TC, 2.69, 0, body, .05);                       // insulated box
  box(TL, .12, 2.6, M.reeferTrim, TC, 1.36, 0, body);
  both(s => { for (let x = TF - 1.2; x > TR_END + .5; x -= 1.2) box(.03, 2.6, .01, M.reeferTrim, x, 2.72, s * 1.296, body); });
  box(.42, 1.25, 1.9, M.reeferTrim, TF + .22, 3.3, 0, body, .05);              // refrigeration unit on the nose
  box(.05, .9, 1.5, M.dark, TF + .44, 3.3, 0, body);
  box(TL - 1.5, .3, .9, M.frame, TC - .4, 1.15, 0, body);
  tape(TF, TR_END, 1.36);
  logoSpot.kind = 'primary'; logoSpot.x = TC - 1.2; logoSpot.y = 2.75; logoSpot.w = 5.4;
} else {   // flatbed + conestoga share the flat deck
  box(TL, .22, 2.59, M.deck, TC, 1.41, 0, body);
  box(TL - 1.5, .34, .9, M.frame, TC - .4, 1.13, 0, body);
  tape(TF, TR_END, 1.36);
}
if (TRAILER === 'conestoga') {
  box(TL - .3, 2.5, 2.57, M.conTarp, TC - .1, 2.76, 0, body, .3);             // rolling tarp system
  both(s => { for (let x = TF - .9; x > TR_END + .5; x -= 1.32) box(.06, 2.2, .012, M.rib, x, 2.7, s * 1.287, body); });
  box(.18, 2.55, 2.6, M.rib, TF - .2, 2.78, 0, body);
  logoSpot.kind = 'white'; logoSpot.x = TC + 1.6; logoSpot.y = 2.95; logoSpot.w = 4.4;
}
if (TRAILER === 'flatbed' || TRAILER === 'stepdeck') {
  const L = loadX0 - loadX1, mid = (loadX0 + loadX1) / 2;
  if (LOAD === 'tarp') {
    box(L - .4, 1.66, 2.52, M.tarp, mid, deckTop + .83, 0, body, .24);
    for (let x = loadX0 - 1.0; x > loadX1 + .4; x -= 2.1) both(s => box(.22, 1.3, .012, M.tarpFold, x, deckTop + .93, s * 1.262, body));
    both(s => { box(L - .7, .025, .02, M.cord, mid, deckTop + .14, s * 1.268, body);
      for (let x = loadX0 - .6; x > loadX1 + .3; x -= .95) { const c = box(.02, .32, .02, M.cord, x, deckTop + .03, s * 1.27, body); c.rotation.x = s * .1; } });
    logoSpot.kind = 'white'; logoSpot.x = loadX0 - 2.55; logoSpot.y = deckTop + .86; logoSpot.w = 3.8;
  } else if (LOAD === 'lumber') {
    const n = 3, gap = .3, bl = (L - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const x0 = loadX0 - i * (bl + gap), cx = x0 - bl / 2;
      [[deckTop, deckTop + .08], [deckTop + .84, deckTop + .92]].forEach(([dy, by]) => {
        [x0 - .5, cx, x0 - bl + .5].forEach(x => box(.12, .08, 2.44, M.dunnage, x, dy + .04, 0, body));
        box(bl, .76, 2.44, M.wood, cx, by + .38, 0, body);
      });
      [.2, .5, .8].forEach(f => straps(x0 - bl * f, deckTop, deckTop + 1.7));
    }
  } else if (LOAD === 'coils') {
    const n = 4, step = L / n;
    for (let i = 0; i < n; i++) {
      const x = loadX0 - step * (i + .5), r = .78;
      box(1.5, .16, 1.6, M.dunnage, x, deckTop + .08, 0, body);              // cradle
      const c = cyl(r, 1.25, M.coil, 'x', x, deckTop + .16 + r, 0, body, 40);
      [-1, 1].forEach(e => { cyl(r * .99, .02, M.coilEnd, 'x', x + e * .63, deckTop + .16 + r, 0, body, 40); cyl(r * .36, .03, M.coilEye, 'x', x + e * .635, deckTop + .16 + r, 0, body, 24); });
      both(s => { const ch = box(.04, 1.9, .04, M.chain, x - .45, deckTop + .8, s * 1.0, body); ch.rotation.x = s * -.55; const ch2 = box(.04, 1.9, .04, M.chain, x + .45, deckTop + .8, s * 1.0, body); ch2.rotation.x = s * -.55; });
    }
  } else if (LOAD === 'machinery') {
    const x = (loadX0 + loadX1) / 2 + 1.0, y = deckTop;
    box(5.0, .3, 2.5, M.dunnage, x, y + .15, 0, body);
    both(s => { box(4.2, .75, .55, M.dozerDark, x, y + .68, s * .95, body, .2); for (let k = -1.8; k <= 1.8; k += .45) box(.08, .1, .56, M.frame, x + k, y + 1.06, s * .95, body); });
    box(3.0, 1.25, 1.5, M.dozer, x - .2, y + 1.6, 0, body, .08);                // engine body
    box(1.5, 1.25, 1.55, M.dozer, x - .9, y + 2.8, 0, body, .06);               // cab
    both(s => box(1.2, .8, .01, M.glass, x - .9, y + 2.95, s * .78, body));
    box(.95, .8, .01, M.glass, x - .14, y + 2.95, 0, body).rotation.y = Math.PI / 2;
    box(.18, 1.2, 2.9, M.dozer, x + 2.55, y + 1.05, 0, body, .04);              // blade
    both(s => { const arm = box(1.4, .14, .14, M.dozer, x + 1.85, y + 1.0, s * 1.05, body); arm.rotation.z = -.12; });
    cyl(.07, .7, M.dozerDark, 'y', x + .7, y + 2.55, .3, body, 12);           // exhaust
    both(s => { const ch = box(.04, 1.3, .04, M.chain, x + 2.3, y + .8, s * 1.15, body); ch.rotation.z = .6; const ch2 = box(.04, 1.3, .04, M.chain, x - 2.3, y + .8, s * 1.15, body); ch2.rotation.z = -.6; });
  }
}
// running gear (all trailer types)
[TR_END + 4.45, TR_END + 1.4].forEach(x => both(s => { wheel(x, s * .94, true, s); box(1.4, .14, .14, M.frame, x, TRAILER === 'stepdeck' ? .8 : 1.0, s * .55, body); box(.02, .62, .6, M.dark, x - .75, .5, s * .94, body); }));
both(s => { box(.12, 1.0, .12, M.frame, TF - 3.3, .72, s * .55, body); box(.36, .04, .26, M.frame, TF - 3.3, .22, s * .55, body); });
box(.1, .1, 2.3, M.frame, TR_END - .05, .62, 0, body); both(s => { box(.12, .5, .08, M.frame, TR_END - .05, .9, s * 1.0, body); box(.04, .1, .18, M.tail, TR_END - .03, TRAILER === 'stepdeck' ? .99 : 1.36, s * 1.08, body); });
[TF - 3.7, TF - 8.2, TF - 13.2].forEach(x => both(s => box(.08, .04, .02, M.amber, x, (TRAILER === 'stepdeck' && x < TF - 3.4) ? .91 : 1.28, s * 1.302, body)));

// ---------- world ----------
const movers = [];
if (!TR) {
const road = mesh(new THREE.PlaneGeometry(400, 34), M.asphalt, -60, 0, 2, scene); road.rotation.x = -Math.PI / 2; road.castShadow = false;
const ground = mesh(new THREE.PlaneGeometry(800, 400), M.ground, -60, -.02, -210, scene); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
const edge = mesh(new THREE.PlaneGeometry(400, .15), M.paint, -60, .006, -1.95, scene); edge.rotation.x = -Math.PI / 2; edge.castShadow = false;
const sky = mesh(new THREE.PlaneGeometry(900, 95), M.skyline, -120, 20, -320, scene); sky.castShadow = sky.receiveShadow = false;
box(400, .82, .5, M.concrete, -60, .41, -4.9, scene);
for (let k = -14; k < 8; k++) { const d = mesh(new THREE.PlaneGeometry(3, .15), M.paint, 0, .006, 1.9, scene); d.rotation.x = -Math.PI / 2; d.castShadow = false; movers.push({ o: d, base: k * 10, span: 220 }); }
for (let k = -40; k < 20; k++) { const s = box(.05, .8, .52, noOutline(toon(NIGHT ? 0x1E2227 : 0xA9AEB4)), 0, .41, -4.9, scene); s.castShadow = false; movers.push({ o: s, base: k * 3, span: 180 }); }
for (let k = -4; k < 3; k++) {
  const g = new THREE.Group(); scene.add(g);
  cyl(.11, 10, M.pole, 'y', 0, 5, -6.0, g, 12, .08);
  cyl(.07, 2.8, M.pole, 'z', 0, 9.9, -4.7, g, 8);
  box(.7, .16, .34, M.lampHead, 0, 9.85, -3.2, g, .04);
  box(.6, .03, .26, M.lampLens, 0, 9.76, -3.2, g);
  if (NIGHT) { const L = new THREE.PointLight(0xFFB86A, 110, 30, 1.7); L.position.set(0, 9.4, -3.2); g.add(L); }
  movers.push({ o: g, base: k * 30 + 12, span: 210 });
}

} else {
  // transparent mode: flat cartoon shadow + speed lines only
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), noOutline(new THREE.ShadowMaterial({ color: 0x3A3E44, opacity: 1 })));
  catcher.rotation.x = -Math.PI / 2; catcher.position.set(-8, .002, 0); catcher.receiveShadow = true; scene.add(catcher);
  // flat cartoon speed lines, drawn in screen space beside the trailer
  const sh = document.getElementById('shade'); sh.style.display = 'block';
  const lines = (P.get('sl') || '14,118,112,116;6,130,104,128;22,142,120,140').split(';').map(q => q.split(',').map(Number));
  sh.innerHTML = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${lines.map(([x1, y1, x2, y2]) =>
    `<line class="slk" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2A2D32" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="20 12"/>` +
    `<line class="sll" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#D3D8DE" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="20 12"/>`).join('')}</svg>`;
}
// ---------- lighting ----------
function shadowSun(color, inten, pos) {
  const sun = new THREE.DirectionalLight(color, inten); sun.position.set(...pos); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -28, right: 10, top: 14, bottom: -14, near: 1, far: 90 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.target.position.set(-8, 0, 0); scene.add(sun, sun.target); return sun;
}
const headlights = (i) => both(s => { const sp = new THREE.SpotLight(0xFFF1D6, i, 40, .38, .7, 1.4); sp.position.set(1.1, 1.02, s * .85); sp.target.position.set(18, 0, s * .6); body.add(sp, sp.target); });
if (NIGHT) {
  scene.add(new THREE.HemisphereLight(0x3A4A66, 0x0A0B0D, RAIN ? .95 : 1.1));
  const key = new THREE.DirectionalLight(0xB4C6DE, .9); key.position.set(10, 20, 14); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -26, right: 8, top: 10, bottom: -10, near: 1, far: 60 }); key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.target.position.set(-8, 0, 0); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8FA6C6, .6); rim.position.set(-20, 10, -14); scene.add(rim);
  headlights(35);
} else if (SUNSET) {
  scene.add(new THREE.HemisphereLight(0xD8D2D8, 0x3A3346, 1.15));
  shadowSun(0xFFB98A, 1.55, [34, 9, 20]);
  const fill = new THREE.DirectionalLight(0x8C9BC8, .45); fill.position.set(-18, 12, 10); scene.add(fill);
  headlights(14);
} else if (RAIN) {
  scene.add(new THREE.HemisphereLight(0xC3CBD3, 0x4E535A, 1.35));
  shadowSun(0xDCE2E9, .8, [8, 30, 10]);
  headlights(16);
} else if (SNOW) {
  scene.add(new THREE.HemisphereLight(0xEDF1F5, 0xA3AAB1, 1.5));
  shadowSun(0xFFFFFF, 1.1, [8, 30, 12]);
} else {
  scene.add(new THREE.HemisphereLight(0xE8F0F8, 0x7A766E, 1.4));
  shadowSun(0xFFF4E2, 2.2, TR ? [5, 30, 7] : [16, 24, 16]);
}
// ---------- weather (screen-space rain / snow) ----------
const FX = (() => {
  if (TR || !(RAIN || SNOW)) return null;
  const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  document.getElementById('card').insertBefore(d, document.getElementById('shade'));
  let sd = 7; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const N = RAIN ? 95 : 120, parts = [];
  let svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">`;
  for (let i = 0; i < N; i++) {
    const p = { x: 250 + r() * (W - 230), y: r() * H, s: RAIN ? 2 + Math.floor(r() * 2) : 1, ph: r(), z: .6 + r() * .8 }; parts.push(p);
    svg += RAIN ? `<line stroke="${NIGHT ? 'rgba(170,190,215,.55)' : 'rgba(236,242,248,.75)'}" stroke-width="${(.8 * p.z).toFixed(2)}" stroke-linecap="round"/>`
                : `<circle r="${(1.15 * p.z).toFixed(2)}" fill="rgba(255,255,255,.95)" stroke="rgba(120,130,140,.35)" stroke-width=".4"/>`;
  }
  d.innerHTML = svg + '</svg>';
  const els = d.querySelectorAll(RAIN ? 'line' : 'circle');
  return (t) => parts.forEach((p, i) => {
    const e = els[i];
    if (RAIN) { const L = 10 * p.z, y = ((p.y + t * H * p.s) % (H + 24)) - 12, x = p.x - y * .16; e.setAttribute('x1', x.toFixed(1)); e.setAttribute('y1', y.toFixed(1)); e.setAttribute('x2', (x - L * .16).toFixed(1)); e.setAttribute('y2', (y + L).toFixed(1)); }
    else { const y = (p.y + t * H * p.s) % H, x = p.x + Math.sin(2 * Math.PI * (t + p.ph)) * 4; e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1)); }
  });
})();

// ---------- camera: low front three-quarter, like the reference ----------
const cam = new THREE.PerspectiveCamera(+(P.get('fov') || 27), W / H, .1, 600);
cam.position.set(+(P.get('cx') || 9.7), +(P.get('cy') || 1.15), +(P.get('cz') || 5.9));
cam.lookAt(+(P.get('lx') || -6), +(P.get('ly') || 2.35), +(P.get('lz') || 3.2));

window.draw = (t) => {
  const off = t * LOOP;
  movers.forEach(m => { m.o.position.x = ((m.base - off) % m.span + m.span * 1.5) % m.span - m.span * .6; if (m.gate) m.o.visible = m.o.position.x < m.o.userData.gate; });
  wheels.forEach(w => { w.rotation.z = -t * 9.2 * 2 * Math.PI; });
  body.position.y = TR ? 0 : Math.sin(t * 2 * Math.PI * 4) * .006;
  asphaltTex.offset.x = (t * LOOP / 10) % 1;
  if (TR) document.querySelectorAll('#shade line').forEach((l, i) => l.setAttribute('stroke-dashoffset', (t * 32 * 4 + (i >> 1) * 9).toFixed(2)));
  if (FX) FX(t);
  effect.render(scene, cam);
  return true;
};
const loader = new THREE.TextureLoader();
const loadTex = (u) => new Promise((res) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }));
const decal = (tex, w, h, x, y, z, rotY = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), noOutline(new THREE.MeshToonMaterial({ map: tex, gradientMap: GM, transparent: true, alphaTest: .5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: NIGHT ? .18 : .05 })));
  m.position.set(x, y, z); m.rotation.y = rotY; m.receiveShadow = true; body.add(m); return m;
};
Promise.all([loadTex('brand/logo-white.png'), loadTex(BODYC === 0xC82127 ? 'brand/gmark-black.png' : 'brand/gmark.png'), loadTex('brand/logo-primary.png')]).then(([logoW, gmark, logoP]) => {
  if (logoSpot.kind) {
    const tex = logoSpot.kind === 'primary' ? logoP : logoW, LW = logoSpot.w, LH = LW * tex.image.height / tex.image.width;
    const zz = TRAILER === 'reefer' ? 1.3 : TRAILER === 'conestoga' ? 1.29 : 1.275;
    decal(tex, LW, LH, logoSpot.x, logoSpot.y, zz);
    decal(tex, LW, LH, logoSpot.x, logoSpot.y, -zz, Math.PI);
  }
  const GH = .44, GW = GH * (1873 / 1951);
  const DX = MODEL === '579' ? -1.6 : -2.27, DY = MODEL === '579' ? 1.72 : 1.53, DZ = MODEL === '579' ? 1.252 : 1.022;
  decal(gmark, GW, GH, DX, DY, DZ);                                 // G mark on both doors
  decal(gmark, GW, GH, DX, DY, -DZ, Math.PI);
  window.ready = true; draw(0);
});
