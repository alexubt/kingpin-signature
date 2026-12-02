import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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
const MODEL = P.get('model') || '389pb';   // default: the Peterbilt 389 from the game-mod export (Alex, 2026-12-02); '389' = the W900 kit truck
const SLEEPER = P.get('sleeper') !== '0';   // the kit's flat-top sleeper (Bed.stl) behind the cab; on by default, ?sleeper=0 for a day cab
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
  tarp: toon(0xC82127),
  tarpFold: toon(0x9E191E),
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
  strap: toon(0xF2B705),
  prot: toon(0x5E656E),
  coil: toon(0xAAB2BB, { emissive: 0x15181C }),
  coilEnd: toon(0x8C949D, { emissive: 0x101215 }),
  coilEye: toon(0x22252A),
  chain: toon(0x7A8088),
  dozer: toon(0xE6A91E),
  dozerDark: toon(0x2A2C30),
  reefer: toon(0xEEF1F4),
  reeferTrim: toon(0xB8BEC6),
  conTarp: toon(0x1E2024),   // black conestoga tarp (Alex, 2026-12-02)
  rib: toon(0x9AA2AB),
  skyline: noOutline(new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, fog: false })),
};

// cartoon chrome: hard-banded matcap (sky, dark horizon line, ground, highlight), tinted per time of day
M.chromeMC = (() => {
  const c = canvasTex(256, 256, (g, w, h) => {
    const P = pick({ day: ['#F4F8FC', '#B9CCDD', '#2E333B', '#7D858F', '#C3C9D0'], rain: ['#E4E9EE', '#A9B3BD', '#2E333B', '#6E7680', '#AEB5BD'],
      snow: ['#FFFFFF', '#CBD5DE', '#3A4048', '#9AA2AB', '#DCE1E6'], sunset: ['#FFE2C2', '#E9A47E', '#3A2E3A', '#6E5A66', '#B89A94'],
      night: ['#8A97A8', '#4A5566', '#0E1014', '#2A3038', '#555E6A'] });
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.clip();
    const sky = g.createLinearGradient(0, 0, 0, h * .68); sky.addColorStop(0, P[0]); sky.addColorStop(1, P[1]); g.fillStyle = sky; g.fillRect(0, 0, w, h * .68);
    g.fillStyle = P[2]; g.fillRect(0, h * .68, w, h * .07);
    const gr = g.createLinearGradient(0, h * .75, 0, h); gr.addColorStop(0, P[3]); gr.addColorStop(1, P[4]); g.fillStyle = gr; g.fillRect(0, h * .75, w, h * .25);
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(w * .34, h * .26, w * .13, h * .06, -.5, 0, Math.PI * 2); g.fill();
    g.restore();
  });
  c.wrapS = c.wrapT = THREE.ClampToEdgeWrapping; c.repeat.set(1, 1);
  return new THREE.MeshMatcapMaterial({ matcap: c });
})();
// brushed aluminium (trailer): same banding idea as chrome, lower contrast and a soft highlight
M.alu = (() => {
  const c = canvasTex(256, 256, (g, w, h) => {
    const P = pick({ day: ['#E9EEF2', '#C3CCD4', '#7E8791', '#A3ACB5', '#C8CED4'], rain: ['#DCE1E6', '#B5BDC5', '#737B84', '#959DA6', '#B4BBC2'],
      snow: ['#F4F7FA', '#D3DAE1', '#8A929B', '#B3BAC2', '#D9DEE3'], sunset: ['#F6DCC8', '#D9A98F', '#6A5A62', '#8E7A7E', '#B8A09A'],
      night: ['#7D8896', '#55606E', '#1E2329', '#363D46', '#4E5763'] });
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.clip();
    let gr = g.createLinearGradient(0, 0, 0, h * .66); gr.addColorStop(0, P[0]); gr.addColorStop(1, P[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h * .66);
    g.fillStyle = P[2]; g.fillRect(0, h * .66, w, h * .05);
    gr = g.createLinearGradient(0, h * .71, 0, h); gr.addColorStop(0, P[3]); gr.addColorStop(1, P[4]); g.fillStyle = gr; g.fillRect(0, h * .71, w, h * .29);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(w * .36, h * .3, w * .16, h * .05, -.4, 0, Math.PI * 2); g.fill(); g.restore();
  });
  c.wrapS = c.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshMatcapMaterial({ matcap: c });
})();
// reactive chrome: a cube camera at the truck captures the world each frame (truck hidden); chrome and aluminium reflect it,
// with the reflection's brightness posterised into a few flat bands so it stays cartoon. ?envchrome=0 falls back to the matcaps.
const ENVCHROME = !TR && P.get('envchrome') !== '0';
const cubeRT = ENVCHROME ? new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: false }) : null;
const cubeCam = ENVCHROME ? new THREE.CubeCamera(.1, 700, cubeRT) : null;
const posterize = (m, levels) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
  `{ vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.299, .587, .114)); float q = (floor(l * ${levels.toFixed(1)}) + .5) / ${levels.toFixed(1)};
     gl_FragColor.rgb = clamp(c * (q / max(l, .02)), 0., 1.); }
   #include <dithering_fragment>`); }; return m; };
M.wheelChrome = M.chromeMC;   // the banded cartoon-chrome matcap: keeps its dark horizon line in any weather, so the wheels always read as polished
if (ENVCHROME) {
  cubeCam.position.set(-1.5, 1.4, 0); scene.add(cubeCam);
  M.chromeMC = posterize(NIGHT ? new THREE.MeshBasicMaterial({ color: 0x9AA6B6, envMap: cubeRT.texture, combine: THREE.MixOperation, reflectivity: .7 })
                               : new THREE.MeshBasicMaterial({ color: 0xF4F7FA, envMap: cubeRT.texture }), 5);
  M.alu = posterize(new THREE.MeshBasicMaterial({ color: NIGHT ? 0x6E7884 : 0xC2C9D0, envMap: cubeRT.texture, combine: THREE.MixOperation, reflectivity: NIGHT ? .45 : .4 }), 4);
}
// rear chrome (quarter fenders): its own cube camera beside the drive axles, truck visible (so the tyres and trailer show up in it),
// only the fenders themselves hidden while it captures
const cubeRT2 = ENVCHROME ? new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: false }) : null;
const cubeCam2 = ENVCHROME ? new THREE.CubeCamera(.05, 700, cubeRT2) : null;
const rearChrome = [];
if (ENVCHROME) {
  cubeCam2.position.set(-5.3, .62, 1.45); scene.add(cubeCam2);
  M.chromeRear = posterize(NIGHT ? new THREE.MeshBasicMaterial({ color: 0x9AA6B6, envMap: cubeRT2.texture, combine: THREE.MixOperation, reflectivity: .7 })
                                 : new THREE.MeshBasicMaterial({ color: 0xF4F7FA, envMap: cubeRT2.texture }), 5);
}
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
const RIM_GEO = new THREE.LatheGeometry([[0, .062], [.12, .062], [.17, .06], [.21, .056], [.25, .048], [.28, .036], [.305, .02], [.322, .004], [.33, -.012]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 48);
// drive duals: the outer wheel is dished the other way, open side out, hub and nuts sitting deep in the recess
const RIM_DUAL = new THREE.LatheGeometry([[0, -.105], [.1, -.105], [.15, -.1], [.2, -.088], [.245, -.068], [.28, -.045], [.305, -.022], [.322, -.004], [.334, .006]].map(([r, h]) => new THREE.Vector2(r, h)), 48);
const wheels = [], spinners = [];   // spinners: model-owned wheel groups that rotate about their own axle
function wheel(x, z, dual, side, R = WR) {   // R: tyre radius (the 579 runs bigger tyres than WR); the rim stays the same size
  const g = new THREE.Group(); g.position.set(x, R, z); rig.add(g);
  const spin = new THREE.Group(); g.add(spin);
  (dual ? [-.16, .16] : [0]).forEach(o => {
    if (dual) {   // open tyre so the dished rim can sit inside it; rubber rings close the sidewalls around the rim
      const t = mesh(new THREE.CylinderGeometry(R, R, .27, 36, 1, true), M.tire, 0, 0, o, spin); t.rotation.x = Math.PI / 2;
      [-.135, .135].forEach(e => { const r = mesh(new THREE.RingGeometry(.325, R, 36), M.tire, 0, 0, o + e, spin); if (e < 0) r.rotation.y = Math.PI; });
    } else cyl(R, .27, M.tire, 'z', 0, 0, o, spin, 36);
    [-.11, .11].forEach(e => mesh(new THREE.TorusGeometry(R - .05, .05, 8, 36), M.tire, 0, 0, o + e, spin));
  });
  const f = side * ((dual ? .16 : 0) + .14);
  const CH = M.wheelChrome;
  // domed polished rim (lathed): its curved face sweeps through the chrome bands, which a flat disc can't
  if (dual) {   // dished outer wheel: hub pilot, nuts and axle cover down in the recess
    const rim = mesh(RIM_DUAL, CH.side === THREE.DoubleSide ? CH : (M.wheelChromeDS ||= Object.assign(CH.clone(), { side: THREE.DoubleSide })), 0, 0, f, spin);
    rim.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    const d = f - side * .1, DR = P.get('drim') || 'spike';   // drive rim style: spike (default) | holes | moon | black
    if (DR === 'black') rim.material = M.dark;
    if (DR === 'holes')   // ten oval hand holes around the dish (dark recesses sitting just above the dish surface at r = .245)
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 10, r = .245;
        const h = mesh(new THREE.CircleGeometry(.034, 20), M.dark, r * Math.cos(a), r * Math.sin(a), f + side * (-.068 + .006), spin);
        h.scale.set(1.5, 1, 1); h.rotation.z = a; if (side < 0) h.rotation.y = Math.PI; }
    cyl(.15, .02, M.satin, 'z', 0, 0, d + side * .01, spin, 36);
    if (DR === 'moon') {   // big polished dome hub cover over the centre
      const dome = mesh(new THREE.SphereGeometry(.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), CH, 0, 0, d + side * .02, spin); dome.scale.set(1, .55, 1); dome.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      wheels.push(spin); return;
    }
    const cap = cyl(.1, .17, CH, 'z', 0, 0, d + side * .085, spin, 20, .045); if (side < 0) cap.rotation.x = -Math.PI / 2;   // axle cover pointing out
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; const n = cyl(.024, .09, CH, 'z', .13 * Math.cos(a), .13 * Math.sin(a), d + side * .055, spin, 8, .004); if (side < 0) n.rotation.x = -Math.PI / 2; }
    wheels.push(spin); return;
  }
  const rim = mesh(RIM_GEO, CH, 0, 0, f, spin); rim.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  cyl(.165, .012, M.satin, 'z', 0, 0, f + side * .066, spin, 36);
  cyl(.12, .16, CH, 'z', 0, 0, f + side * .08, spin, 20, .05);   // pointed hub cap
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; cyl(.028, .11, CH, 'z', .2 * Math.cos(a), .2 * Math.sin(a), f + side * .06, spin, 8, .004); } // spiked lug covers
  wheels.push(spin);
}

if (MODEL === '389old') {   // previous hand-built long-nose, kept for reference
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

} else if (MODEL === '389obj') {
  // earlier classic from models/classic.obj (restyled in buildClassic once loaded); wheels are ours so they spin
  [-5.30, -6.39].forEach(x => both(s => wheel(x, s * 1.06, true, s)));
  both(s => wheel(0, s * 1.16, false, s));
} else if (MODEL === '579pb') {
  // Peterbilt 579 from the game-mod export (models/pb579.glb, made by tools/prep_579.py); built in build579 once loaded.
  // Wheels on its locators (steer axle z -3.218 -> scene x 0): front r .55 track 1.07, drives z 2.348 / 3.684 r .566 track .935
  [-(2.348 + 3.218), -(3.684 + 3.218)].forEach(x => both(s => wheel(x, s * .935, true, s, .566)));
  both(s => wheel(0, s * 1.07, false, s, .55));
} else if (MODEL === '389pb') {
  // Peterbilt 389 from the game-mod export; built in buildPB once loaded. Wheels on the truck.pmg wheel locators (cab b/c chassis)
  [-(2.203 + 3.649), -(3.547 + 3.649)].forEach(x => both(s => wheel(x, s * .932, true, s)));
  both(s => wheel(0, s * 1.04, false, s));
} else if (MODEL === '389') {
  // classic long-nose: the kit truck from models/kit.obj (Truck.stl split into parts by tools/kit_parts.py).
  // Built in buildKit once loaded; it keeps its own wheels and spins them.
} else if (MODEL === 'pb') {
  // small printable truck from models/pbsmall.obj (assembled by tools/pbsmall_assemble.py); built in buildSmall, own wheels spin
} else if (MODEL === '389w') {
  // Kenworth W900 from models/w900.obj (prepared by tools/w900_parts.py; restyled in buildW900)
  [-6.10, -7.34].forEach(x => both(s => wheel(x, s * 1.033, true, s)));
  both(s => wheel(0, s * .983, false, s));
} else if (MODEL === '389ln') {
  // long-nose from models/longnose.obj (split from the STL; restyled in buildLongnose once loaded)
  if (!P.get('raw')) { [-5.98, -7.13].forEach(x => both(s => wheel(x, s * .92, true, s))); both(s => wheel(0, s * 1.13, false, s)); }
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

// ---------- lofted surfaces: smooth rounded volumes built from cross-sections in the z/y plane ----------
// rrect: closed rounded-rectangle section, z from zi to zo, y from yb to yt (separate outer/inner top radii, optional crown)
function rrect(zi, zo, yb, yt, rTO, rTI, rB, crown = 0, n = 7, k = 6) {
  const w = zo - zi, h = yt - yb;
  rB = Math.min(rB, w * .3, h * .3); rTO = Math.min(rTO, w * .48, h - rB); rTI = Math.min(rTI, w * .48, h - rB);
  const P = [], arc = (cz, cy, r, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([cz + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  arc(zo - rB, yb + rB, rB, -Math.PI / 2, 0);
  arc(zo - rTO, yt - rTO, rTO, 0, Math.PI / 2);
  const za = zo - rTO, zb = zi + rTI;
  for (let i = 1; i < k; i++) P.push([za + (zb - za) * i / k, yt]);
  arc(zi + rTI, yt - rTI, rTI, Math.PI / 2, Math.PI);
  arc(zi + rB, yb + rB, rB, Math.PI, 1.5 * Math.PI);
  if (crown) { const zc = (zi + zo) / 2, hw = w / 2; P.forEach(p => { const u = (p[0] - zc) / hw; p[1] += crown * Math.max(0, 1 - u * u) * Math.max(0, (p[1] - yb) / h); }); }
  return P;
}
const area2 = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; };
const mirZ = (sec) => (x) => sec(x).map(([z, y]) => [-z, y]);
const range = (a, b, step) => { const r = []; for (let x = a; x < b - 1e-6; x += step) r.push(x); r.push(b); return r; };
// loft: closed sections along x, capped at both ends
function loft(xs, sec, mat, parent = body) {
  const S = xs.map(x => { const p = sec(x); return area2(p) < 0 ? p.slice().reverse() : p; });
  const N = S[0].length, pos = [], idx = [];
  S.forEach((p, i) => p.forEach(([z, y]) => pos.push(xs[i], y, z)));
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N, c = (i + 1) * N + (j + 1) % N, d = (i + 1) * N + j; idx.push(a, d, c, a, c, b); }
  [[0, -1], [S.length - 1, 1]].forEach(([i, dir]) => {
    const base = pos.length / 3; let cz = 0, cy = 0; S[i].forEach(([z, y]) => { cz += z / N; cy += y / N; });
    pos.push(xs[i], cy, cz); S[i].forEach(([z, y]) => pos.push(xs[i], y, z));
    for (let j = 0; j < N; j++) { const p = base + 1 + j, q = base + 1 + (j + 1) % N; dir < 0 ? idx.push(base, p, q) : idx.push(base, q, p); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return mesh(g, mat, 0, 0, 0, parent);
}
// skin: open strip over section points j0..j1, pushed outward by `off` (glass, lamps, panels that hug a lofted body)
function skin(xs, sec, j0, j1, off, mat, parent = body) {
  const S = xs.map(x => {
    const p = sec(x), sg = Math.sign(area2(p)), L = p.length, out = [];
    for (let j = j0; j <= j1; j++) { const a = p[(j - 1 + L) % L], b = p[(j + 1) % L], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; out.push([p[j][0] + sg * dy / l * off, p[j][1] - sg * dz / l * off]); }
    return sg < 0 ? out.reverse() : out;
  });
  const N = S[0].length, pos = [], idx = [];
  S.forEach((p, i) => p.forEach(([z, y]) => pos.push(xs[i], y, z)));
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = i * N + j + 1, c = (i + 1) * N + j + 1, d = (i + 1) * N + j; idx.push(a, d, c, a, c, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = mesh(g, mat, 0, 0, 0, parent); m.castShadow = false; return m;
}

// ---------- classic long-nose: map the model's parts onto the toon palette ----------
// model units: +z forward, wheel radius .645, steer axle at z=.255, centre line x=6.48
const CLASSIC_MATS = {
  body: ['Cube.231', 'Cube.233', 'Cube.244'],
  chrome: ['Cube.232', 'Cylinder.082', 'Cylinder.083', 'Cylinder.084', 'Cylinder.086', 'Cube.234', 'Cube.235', 'Cube.236', 'Cube.237', 'Cube.238', 'Cube.239',
    'Cylinder.090', 'Cylinder.091', 'Cube.248', 'Cube.249', 'Plane.008', 'Cube.250', 'Cube.251', 'Cube.240', 'Cube.241', 'Cube.245', 'Cube.252'],
  satin: ['Cylinder.085', 'Cylinder.087', 'Cylinder.094', 'Cylinder.095'],
  grille: ['Cube.253'], glass: ['Cube.256', 'Cube.254'], dark: ['Cube.255', 'Cube.246', 'Cube.257', 'Cube.247'],
  lens: ['Cube.242'], satin2: ['Cube.243'], frame: ['Cube.258', 'Cube.259', 'Cylinder.096'], tail: ['Cube.260', 'Cube.261'], fender: ['Plane.007'],
};
const CLASSIC_HIDE = ['Cylinder.088', 'Cylinder.089', 'Cylinder.092', 'Cylinder.093',   // model wheels (ours spin instead)
  'Cube.234', 'Cube.253', 'Cube.242', 'Cube.243', 'Plane.007', 'Cube.235', 'Cube.241', 'Cube.252', 'Cube.250', 'Cube.251', 'Cube.240', 'Cube.245', 'Cylinder.084', 'Cylinder.085', 'Cylinder.086', 'Cylinder.087', 'Cylinder.094', 'Cylinder.095'];   // replaced by the classic parts below
function dropForward(g, zCut) {   // clip triangles at model z = zCut, keeping the part behind it (the cab), so the old hood is gone completely
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array, out = [];
  const lerp = (A, B) => { const t = (zCut - A[2]) / (B[2] - A[2]); return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, zCut]; };
  for (let t = 0; t < p.length; t += 9) {
    const T = [0, 1, 2].map(i => [p[t + i * 3], p[t + i * 3 + 1], p[t + i * 3 + 2]]), poly = [];
    for (let i = 0; i < 3; i++) { const A = T[i], B = T[(i + 1) % 3], ai = A[2] <= zCut, bi = B[2] <= zCut;
      if (ai) poly.push(A); if (ai !== bi) poly.push(lerp(A, B)); }
    for (let i = 1; i + 1 < poly.length; i++) out.push(...poly[0], ...poly[i], ...poly[i + 1]);
  }
  const n = new THREE.BufferGeometry(); n.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return n;
}
function buildClassic(o) {
  const k = WR / .645, inner = new THREE.Group(), outer = new THREE.Group();
  inner.position.set(-6.48, 0, -.255); outer.rotation.y = Math.PI / 2; outer.scale.setScalar(k);
  const byName = {}; Object.entries(CLASSIC_MATS).forEach(([m, names]) => names.forEach(n => byName[n] = m === 'satin2' ? M.chromeMC : M[m]));
  [...o.children].forEach(m => {
    if (!m.isMesh || CLASSIC_HIDE.includes(m.name)) return;
    if (m.name === 'Cube.231') m.geometry = dropForward(m.geometry, -1.09);   // flat-box hood out; a rounded one replaces it
    m.geometry = toCreasedNormals(m.geometry, Math.PI / 5);
    m.material = byName[m.name] || (m.name.startsWith('B') ? M.chromeMC : M.dark);
    m.castShadow = m.receiveShadow = true; inner.add(m);
  });
  outer.add(inner); body.add(outer);
  // 589-style front end, traced from the reference photo.
  // hood: dead level from the cowl to the grille, straight sides as wide as the grille, flaring to the cab only at the cowl
  const HT = 2.12, HW = .7;
  loft(range(-1.1, .62, .04), (x) => { const c = Math.max(0, (-.7 - x) / .4), hw = HW + (1.085 - HW) * c * c * (3 - 2 * c), roll = Math.max(0, (x - .54) / .08);
    return rrect(-hw, hw, .9, HT - .03 * roll * roll, .2, .2, .03, .025); }, M.body);
  // tall chrome air cleaners in the cowl corners
  both(s => { cyl(.2, 1.0, M.chromeMC, 'y', -.88, 1.62, s * 1.0, body, 32); [1.16, 2.08].forEach(y => cyl(.208, .05, M.satin, 'y', -.88, y, s * 1.0, body, 32)); });
  // grille: tall chrome shell with rounded top corners, woven mesh core, four vertical bars
  const meshTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1C1E22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7C838C'; g.lineWidth = 3;
    for (let i = -w; i < w * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } }, 10, 9);
  box(.14, 1.32, 1.36, M.chromeMC, .63, 1.47, 0, body, .09);
  box(.03, 1.13, 1.17, toon(0xffffff, { map: meshTex }), .695, 1.455, 0, body);
  [-.39, -.13, .13, .39].forEach(z => box(.03, 1.12, .04, M.chromeMC, .715, 1.455, z, body));
  // big rounded polished fenders over the steer tyres, ending behind the bumper
  const fender = () => { const sh = new THREE.Shape(), cy = WR, R1 = .8, R2 = .62;
    for (let a = 178; a >= 46; a -= 4) { const r = a * Math.PI / 180, q = [R1 * Math.cos(r), cy + R1 * Math.sin(r)]; a === 178 ? sh.moveTo(...q) : sh.lineTo(...q); }
    sh.lineTo(.54, .9); sh.lineTo(.44, .9);
    for (let a = 40; a <= 178; a += 4) { const r = a * Math.PI / 180; sh.lineTo(R2 * Math.cos(r), cy + R2 * Math.sin(r)); }
    return sh; };
  // tall flat-faced chrome bumper with wrapped ends
  { const sh = new THREE.Shape(), pts = []; for (let i = 0; i <= 24; i++) { const z = -1.42 + 2.84 * i / 24, e = Math.max(0, Math.abs(z) - 1.0) / .42; pts.push([.79 - .26 * e * e, z]); }
    sh.moveTo(pts[0][0] - .2, pts[0][1]); pts.forEach(q => sh.lineTo(...q)); for (let i = 24; i >= 0; i--) sh.lineTo(pts[i][0] - .2, pts[i][1]);
    // face gets a painted chrome reflection (canvas top = bumper bottom); side-wall v runs 1.04 (bottom) .. .52 (top)
    const P = pick({ day: ['#FFFFFF', '#E8F0F8', '#AFC3D6', '#2E333B', '#6E7681', '#AEB5BE'], rain: ['#F2F5F8', '#D6DEE6', '#9FADBB', '#2E333B', '#626A74', '#9DA5AE'],
      snow: ['#FFFFFF', '#F0F4F8', '#C3CFDA', '#3A4048', '#8C949D', '#CDD3D9'], sunset: ['#FFF3E4', '#FFD7B0', '#E39A78', '#3A2E3A', '#6A5662', '#A88E8C'],
      night: ['#C9D2DE', '#7E8B9C', '#4A5566', '#0E1014', '#262C34', '#4A525C'] });
    const ref = canvasTex(8, 256, (g, w, h) => { const y = (f) => h * (1 - f);   // f = 0 bottom .. 1 top of bumper
      let gr = g.createLinearGradient(0, y(0), 0, y(.44)); gr.addColorStop(0, P[5]); gr.addColorStop(1, P[4]); g.fillStyle = gr; g.fillRect(0, y(.44), w, h * .44);
      g.fillStyle = P[3]; g.fillRect(0, y(.52), w, h * .08);
      gr = g.createLinearGradient(0, y(.52), 0, y(.86)); gr.addColorStop(0, P[2]); gr.addColorStop(1, P[1]); g.fillStyle = gr; g.fillRect(0, y(.86), w, h * .34);
      g.fillStyle = P[0]; g.fillRect(0, 0, w, h * .14); });
    ref.wrapS = THREE.ClampToEdgeWrapping; ref.wrapT = THREE.ClampToEdgeWrapping; ref.repeat.set(1, -1 / .52); ref.offset.set(0, 2);
    const bm = mesh(extrude(sh, .44, .04), [M.chromeMC, new THREE.MeshBasicMaterial({ map: ref })], 0, .6, 0, body); bm.rotation.x = -Math.PI / 2; }      // flat face, ends wrap back
  both(s => {
    mesh(extrude(fender(), .64), M.satin, 0, 0, s * 1.08, body);
    // pod headlamp: wide chrome housing on the fender front, two projectors, amber turn lamp outboard
    const hl = new THREE.Group(); hl.position.set(.64, 1.12, s * 1.02); hl.rotation.y = s * .08; body.add(hl);
    box(.1, .12, .16, M.chromeMC, -.04, -.13, 0, hl, .03);
    box(.2, .25, .6, M.chromeMC, 0, 0, 0, hl, .08);
    box(.02, .19, .54, M.dark, .1, 0, 0, hl, .05);
    [-.2, -.03].forEach(z => { cyl(.068, .025, M.chromeMC, 'x', .108, .015, s * z, hl, 24); cyl(.055, .02, M.lens, 'x', .118, .015, s * z, hl, 24); });
    box(.02, .14, .13, M.amber, .11, 0, s * .19, hl);
    box(.012, .025, .34, M.lens, .112, -.075, s * -.11, hl);
    box(.08, .04, .05, M.amber, .1, 1.33, s * 1.25, body);
    // round chrome fuel tanks under the sleeper, with dark straps
    cyl(.2, 1.5, M.chromeMC, 'x', -3.5, .5, s * 1.1, body, 36);
    [-4.1, -2.9].forEach(x => cyl(.206, .05, M.frame, 'x', x, .5, s * 1.1, body, 36));
  });
  // Kingpin details on top of the model: stripe along hood, cab and sleeper; amber visor + fender lights
  both(s => {
    box(1.3, .075, .012, M.stripe, -.06, 1.74, s * (HW + .008), body);
    box(1.56, .075, .012, M.stripe, -1.87, 1.74, s * 1.092, body);
    box(1.13, .075, .012, M.stripe, -3.215, 1.74, s * 1.382, body);
  });
  for (let i = 0; i < 5; i++) box(.06, .05, .09, M.amber, -1.1, 2.73, -.7 + i * .35, body);
}

// ---------- classic long-nose from the STL: map its pieces onto the toon palette and add the 589-style details ----------
// model units, Z up, front toward -y: wheel radius 4.22, steer axle at y=-37.03.  scene: x = -(y+37.03)k, y = z*k
const LN = {
  hide: ['p01', 'p02', 'p04', 'p05', 'p07', 'p08', 'p11', 'p12', 'p34', 'p37'],          // wheels (ours spin)
  body: ['p29', 'p14'],
  chrome: ['p39', 'p17', 'p18', 'p19', 'p20', 'p21', 'p22', 'p24', 'p25', 'p27', 'p28', 'p47', ...Array.from({ length: 15 }, (_, i) => 'p' + (40 + i))],
  body2: ['p30', 'p31', 'p32', 'p33'],
  frame: ['p00', 'p03', 'p06', 'p09', 'p10', 'p13', 'p23', 'p26', 'p35', 'p36'],
  dark: ['p15', 'p16', 'p38'],
};
// split one geometry's triangles by a predicate on (vertices, normal)
function splitTris(g, pred) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array, A = [], B = [];
  for (let t = 0; t < p.length; t += 9) {
    const a = new THREE.Vector3(p[t], p[t + 1], p[t + 2]), b = new THREE.Vector3(p[t + 3], p[t + 4], p[t + 5]), c = new THREE.Vector3(p[t + 6], p[t + 7], p[t + 8]);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    (pred(a, b, c, n) ? B : A).push(...p.slice(t, t + 9));
  }
  const mk = (arr) => { const n = new THREE.BufferGeometry(); n.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); return n; };
  return [mk(A), mk(B)];
}
function buildLongnose(o) {
  const k = WR / 4.22, outer = new THREE.Group(), mid = new THREE.Group(), inner = new THREE.Group();
  outer.rotation.y = Math.PI / 2; outer.scale.setScalar(k); mid.rotation.x = -Math.PI / 2; inner.position.set(0, 37.03, 0);
  outer.add(mid); mid.add(inner); body.add(outer);
  const mat = {}; Object.entries(LN).forEach(([m, names]) => names.forEach(n => mat[n] = m));
  const add = (geo, material) => { const m = new THREE.Mesh(toCreasedNormals(geo, Math.PI / 5), material); m.castShadow = m.receiveShadow = true; inner.add(m); return m; };
  if (P.get('raw')) {   // debug: the STL exactly as provided, one plain material, nothing hidden or added
    [...o.children].forEach(m => { if (m.isMesh) add(m.geometry, toon(0xA8B0B8)); }); return;
  }
  [...o.children].forEach(m => {
    if (!m.isMesh) return; const kind = mat[m.name] || 'dark';
    if (kind === 'hide') return;
    if (m.name === 'p29') {
      // hood + cab shell: windows are recessed panels -> glass; the flat front face behind the grille -> dark core
      const zmin = (a, b, c) => Math.min(a.z, b.z, c.z), zmax = (a, b, c) => Math.max(a.z, b.z, c.z);
      let [rest, glass] = splitTris(m.geometry, (a, b, c, n) =>
        (Math.abs(n.x) > .99 && Math.abs(Math.abs(a.x) - 9.6) < .05 && zmin(a, b, c) > 18.1) ||                      // door windows
        (n.y < -.6 && n.z > 0 && zmin(a, b, c) > 19 && zmax(a, b, c) < 21.97 && Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x)) < 9.5));   // windshield panes
      add(glass, M.glass);
      add(rest, M.body);
      return;
    }
    add(m.geometry, kind === 'chrome' ? M.chromeMC : kind === 'body2' ? M.body : M[kind]);
  });
  // grille core: dark woven mesh behind the model's own bars and frame
  const meshTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1C1E22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7C838C'; g.lineWidth = 3;
    for (let i = -w; i < w * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } }, 8, 8);
  const X = (y) => -(y + 37.03) * k;               // model y -> scene x
  box(.01, (16.0 - 8.3) * k, 8.2 * k, toon(0xffffff, { map: meshTex }), X(-43.1) + .006, 12.15 * k, 0, body);
  both(s => {
    // pod headlamp on the fender top: wide chrome housing, two projectors, LED strip, amber turn lamp outboard
    const hl = new THREE.Group(); hl.position.set(.64, 1.42, s * .95); hl.rotation.y = s * .08; body.add(hl);
    box(.1, .12, .16, M.chromeMC, -.04, -.13, 0, hl, .03);
    box(.2, .25, .6, M.chromeMC, 0, 0, 0, hl, .08);
    box(.02, .19, .54, M.dark, .1, 0, 0, hl, .05);
    [-.2, -.03].forEach(z => { cyl(.068, .025, M.chromeMC, 'x', .108, .015, s * z, hl, 24); cyl(.055, .02, M.lens, 'x', .118, .015, s * z, hl, 24); });
    box(.02, .14, .13, M.amber, .11, 0, s * .19, hl);
    box(.012, .025, .34, M.lens, .112, -.075, s * -.11, hl);
    // west-coast mirror on the door
    box(.04, .04, .3, M.chromeMC, -1.55, 2.5, s * 1.38, body);
    box(.12, .5, .2, M.chromeMC, -1.55, 2.62, s * 1.56, body, .05);
    box(.05, .05, .05, M.amber, -1.5, 2.36, s * 1.56, body);
  });
  // amber cab lights along the model's own visor brim
  for (let i = 0; i < 5; i++) box(.06, .045, .09, M.amber, X(-26.3) + .02, 23.05 * k, -.72 + i * .36, body);
  // Kingpin stripe: along the tapered hood side, then cab and sleeper
  const hx0 = X(-43.1), hx1 = X(-25.6), hz0 = 5.0 * k, hz1 = 10.1 * k, hAng = Math.atan2(hz1 - hz0, hx0 - hx1), hLen = Math.hypot(hz1 - hz0, hx0 - hx1);
  both(s => {
    const h = box(hLen, .075, .012, M.stripe, (hx0 + hx1) / 2, 1.78, s * ((hz0 + hz1) / 2 + .01), body); h.rotation.y = s * hAng;
    box(X(-15.2) - hx1 + .02 > 0 ? 0 : hx1 - X(-15.2), .075, .012, M.stripe, (hx1 + X(-15.2)) / 2, 1.78, s * (10.1 * k + .006), body);
    box(X(-14.97) - X(-0.92), .075, .012, M.stripe, (X(-14.97) + X(-0.92)) / 2, 1.78, s * (10.47 * k + .006), body);
  });
}

// ---------- classic long-nose: Kenworth W900 (one welded STL, levelled + split into material groups by tools/w900_parts.py) ----------
// model frame: Z up, nose toward +y, steer axle at y=77.5, wheel radius 10.1.  scene: x = (y-77.5)k, y = z*k, z = x*k
function buildW900(o) {
  const k = WR / 10.1, outer = new THREE.Group(), mid = new THREE.Group(), inner = new THREE.Group();
  outer.rotation.y = -Math.PI / 2; outer.scale.setScalar(k); mid.rotation.x = -Math.PI / 2; inner.position.set(0, -77.5, 0);
  outer.add(mid); mid.add(inner); body.add(outer);
  const MATS = { body: M.body, glass: M.glass, chrome: M.chromeMC, lens: M.lens, dark: M.dark };
  [...o.children].forEach(m => {
    if (!m.isMesh || !MATS[m.name]) return;
    const mm = new THREE.Mesh(toCreasedNormals(m.geometry, Math.PI / 5), MATS[m.name]); mm.castShadow = mm.receiveShadow = true; inner.add(mm);
  });
  // Kingpin stripe at z=30 (model), following the tapered hood and cab sides and the sleeper side
  const X = (y) => (y - 77.5) * k;
  const seg = (y0, x0, y1, x1, s) => { const L = Math.hypot((y1 - y0) * k, (x1 - x0) * k), a = Math.atan2((x1 - x0) * k, (y1 - y0) * k);
    const b = box(L, .075, .012, M.stripe, (X(y0) + X(y1)) / 2, 30 * k, s * ((x0 + x1) / 2 * k + .012), body); b.rotation.y = -s * a; };
  both(s => { seg(63, 12.75, 89, 10.8, s); seg(33.5, 16.3, 52.5, 14.4, s); seg(-7.5, 23.2, 28.5, 23.0, s); });
}

// ---------- classic long-nose: the kit truck (Truck.stl = the printable kit assembled; tools/kit_parts.py names each part) ----------
// model frame: Z up, nose toward -x, ground z=-39.4, tyre radius 26.7, axles at x=-116.6 / 169.75 / 233.25 (z=-12.7), centre line y=26.75
// scene: x = -(x+116.6)k, y = (z+39.4)k, z = (y-26.75)k
function buildKit(o, bed) {
  const k = WR / 26.7, AX = [-116.6, 169.75, 233.25], AZ = -12.7, CY = 26.75;
  const kit = new THREE.Group(); kit.matrixAutoUpdate = false;
  kit.matrix.set(-k, 0, 0, -116.6 * k, 0, 0, k, 39.4 * k, 0, k, 0, -26.75 * k, 0, 0, 0, 1); body.add(kit);
  const pivots = AX.map(x0 => { const p = new THREE.Group(); p.position.set(x0, 0, AZ); kit.add(p); spinners.push(p); return p; });
  const add = (geo, material, parent = kit) => { const m = new THREE.Mesh(toCreasedNormals(geo, Math.PI / 5), material); m.castShadow = m.receiveShadow = true;
    if (parent !== kit) m.position.set(-parent.position.x, 0, -parent.position.z); parent.add(m); return m; };
  const CHROME = ['front_wheel', 'rear_wheel', 'air_filter', 'fuel_tank', 'mirror', 'front_bumper', 'footstep', 'sunvisor', 'fender'];
  const FRAME = ['front_axle', 'rear_axle', 'cross_member', 'fifth_wheel', 'rear_bumper'];
  [...o.children].forEach(m => {
    if (!m.isMesh) return;
    const kind = m.name.replace(/_\d+$/, ''), g = m.geometry; g.computeBoundingBox();
    const ctr = g.boundingBox.getCenter(new THREE.Vector3());
    const axle = AX.findIndex(x0 => Math.hypot(ctr.x - x0, ctr.z - AZ) < 27);
    const spins = kind === 'tire' || kind === 'front_wheel' || kind === 'rear_wheel' || (kind === 'small' && axle >= 0 && Math.abs(ctr.y - CY) > 30);
    const parent = spins && axle >= 0 ? pivots[axle] : kit;
    if (kind === 'cab') {          // door windows are recessed ~3 units into the door; windshield panes face forward
      const [rest, glass] = splitTris(g, (a, b, c, n) => { const z = (a.z + b.z + c.z) / 3, x = (a.x + b.x + c.x) / 3, d = Math.abs((a.y + b.y + c.y) / 3 - CY);
        return (Math.abs(n.y) > .9 && z > 60 && z < 91 && d > 40.2 && d < 42.9 && x > -64 && x < -14) || (n.x < -.5 && z > 62 && z < 93 && x > -64 && x < -50 && d < 40); });
      const [cabBody, roofLamps] = splitTris(rest, (a, b, c) => (a.z + b.z + c.z) / 3 > 100.9);   // marker lamps moulded into the roof
      add(glass, M.glass); add(cabBody, M.body); add(roofLamps, M.amber); return;
    }
    if (kind === 'hood') {         // grille fused to the hood front; headlamps on the fender fronts
      const [r1, grille] = splitTris(g, (a, b, c) => { const x = (a.x + b.x + c.x) / 3, d = Math.abs((a.y + b.y + c.y) / 3 - CY); return x < -150.5 && d < 28.5; });
      // twin headlamps per side (|y-c| 32-49, z 13.5-23): both lenses (the outer one sits recessed) + chrome housing around them
      const inLamp = (a, b, c) => { const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3, d = Math.abs((a.y + b.y + c.y) / 3 - CY); return x < -147.5 && d > 26.9 && d < 48.2 && z > 12.2 && z < 21.6; };
      const inner = (a, b, c) => { const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3, d = Math.abs((a.y + b.y + c.y) / 3 - CY); return x > -151.98 && d > 27.3 && d < 35.5 && z > 12.8 && z < 20.9; };
      const [r1b] = splitTris(r1, inner);              // slanted faces inside the empty inner lamp opening: removed (a lens plate goes there)
      const [r2, lampBox] = splitTris(r1b, inLamp);
      const [housing, lamp] = splitTris(lampBox, (a, b, c, n) => n.x < -.8);   // every forward face in the lamp openings glows; housing sides stay chrome
      add(housing, M.chromeMC); const rest = r2;
      // the inner lamp of each pair is an empty opening: copy the outer lamp (lens + its recessed bezel) 10.85 units inboard into it
      const lensMat = Object.assign(M.lens.clone(), { side: THREE.DoubleSide });
      [[housing, M.chromeMC], [lamp, lensMat]].forEach(([geo, mat]) => [-1, 1].forEach(sd => {
        const [, part] = splitTris(geo, (a, b, c) => { const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3 - CY; return Math.sign(y) === sd && Math.abs(y) > 36.5 && Math.abs(y) < 47.9 && x > -152.3; });
        part.translate(0, -sd * 10.85, 0); add(part, mat); }));
      // no brand badge: drop the emblem + ornament on the grille top, cover with a plain chrome plate
      const [grille2] = splitTris(grille, (a, b, c) => { const z = (a.z + b.z + c.z) / 3, d = Math.abs((a.y + b.y + c.y) / 3 - CY); return d < 5.4 && z > 53.8; });
      const [rest2] = splitTris(rest, (a, b, c) => { const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3, d = Math.abs((a.y + b.y + c.y) / 3 - CY); return x < -146 && d < 5.4 && z > 53.8; });
      add(grille2, M.chromeMC); add(lamp, Object.assign(M.lens.clone(), { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); add(rest2, M.body);   // lens double-sided: some faces are flipped in the model
      box(3.2 * k, 7.6 * k, 10.6 * k, M.chromeMC, -(-152.4 + 116.6) * k, (57.6 + 39.4) * k, 0, body, .004);
      return;
    }
    if (kind === 'rail_exhaust') { // frame rail + stack in one shell: the stack is the part outboard of the rails
      const [rail, stack] = splitTris(g, (a, b, c) => Math.abs((a.y + b.y + c.y) / 3 - CY) > 40);
      if (bed) stack.translate(81, 0, 0);       // with the sleeper, the stacks stand behind it
      add(stack, M.chromeMC); add(rail, M.frame); return;
    }
    const mat = kind === 'tire' ? M.tire : CHROME.includes(kind) ? M.chromeMC : FRAME.includes(kind) ? M.frame : kind === 'small' ? (spins ? M.chromeMC : M.dark) : M.body;
    add(g, mat, parent);
  });
  // sleeper (printed lying in x/y): width along the truck's y, depth along x, bottom flush with the cab floor (z 17.8), against the cab back (x 3.5)
  if (bed) bed.children.forEach(m => { if (!m.isMesh) return; const g = m.geometry;
    g.applyMatrix4(new THREE.Matrix4().set(0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); g.computeBoundingBox();
    g.translate(3.5 - g.boundingBox.min.x, CY - (g.boundingBox.min.y + g.boundingBox.max.y) / 2, 17.8 - g.boundingBox.min.z); add(g, M.body); });
  // the hood is an empty shell (you could see through the grille): radiator core behind the grille, engine block + valve cover behind it
  const radTex = canvasTex(8, 64, (g, w, h) => { g.fillStyle = '#23262B'; g.fillRect(0, 0, w, h); g.fillStyle = '#3A3F46'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1); }, 1, 14);
  const inHood = (sx, sy, sz, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, CY + y, z); m.castShadow = m.receiveShadow = true; kit.add(m); return m; };
  inHood(3, 54, 58, toon(0xffffff, { map: radTex }), -147.5, 0, 31);        // radiator core
  inHood(46, 34, 40, M.dark, -117, 0, 21);                                   // engine block
  inHood(40, 20, 6, M.satin, -117, 0, 44);                                   // valve cover
  inHood(8, 40, 30, M.dark, -138, 0, 26);                                    // fan shroud
  // trailer wheels: copies of the drive axle's tyres, rims and lug nuts (geometry shared), on their own spinning pivots
  trailerAxles.forEach(sx => { const p = new THREE.Group(); p.position.set(-sx / k - 116.6, 0, AZ); kit.add(p); spinners.push(p);
    pivots[1].children.forEach(c => { const m = c.clone(); m.castShadow = m.receiveShadow = true; p.add(m); }); });
  // Kingpin stripe at z=50 (model): along the tapered hood side and the cab side
  const X = (x) => -(x + 116.6) * k, Y = 89.4 * k;
  const seg = (x0, d0, x1, d1, s) => { const L = Math.hypot((x1 - x0) * k, (d1 - d0) * k), a = Math.atan2((d1 - d0) * k, -(x1 - x0) * k);
    const b = box(L, .075, .012, M.stripe, (X(x0) + X(x1)) / 2, Y, s * ((d0 + d1) / 2 * k + .012), body); b.rotation.y = -s * a; };
  both(s => { seg(-147, 27.6, -79, 35.8, s); seg(-76, 45.2, 2, 45.2, s); if (bed) seg(4, 54.2, 73.5, 54.2, s); });
}

// ---------- small printable truck (P1..P8 assembled by tools/pbsmall_assemble.py into material groups) ----------
// model frame: Z up, nose toward -x, centre line y=28.2, axles at x=12.4 / 159.7 / 191.4 (z=2), tyre radius 15.4 (ground z=-13.4)
// scene: x = -(x-12.4)k, y = (z+13.4)k, z = (y-28.2)k
function buildSmall(o) {
  const k = WR / 15.4, AX = [12.4, 159.7, 191.4], AZ = 2.0, CY = 28.2;
  const root = new THREE.Group(); root.matrixAutoUpdate = false;
  root.matrix.set(-k, 0, 0, 12.4 * k, 0, 0, k, 13.4 * k, 0, k, 0, -28.2 * k, 0, 0, 0, 1); body.add(root);
  const pivots = AX.map(x0 => { const p = new THREE.Group(); p.position.set(x0, 0, AZ); root.add(p); spinners.push(p); return p; });
  const MATS = { body: M.body, sleeper: M.body, glass: M.glass, chrome: M.chromeMC, dark: M.frame, lens: M.lens, stacks_daycab: M.chromeMC, stacks_sleeper: M.chromeMC };
  [...o.children].forEach(m => {
    if (!m.isMesh) return;
    const wm = m.name.match(/^w(\d)_\d_(tire|rim)$/);
    if (!wm && !MATS[m.name]) return;
    if ((m.name === 'sleeper' || m.name === 'stacks_sleeper') && !SLEEPER) return;
    if (m.name === 'stacks_daycab' && SLEEPER) return;
    const mesh = new THREE.Mesh(toCreasedNormals(m.geometry, Math.PI / 5), wm ? (wm[2] === 'tire' ? M.tire : M.chromeMC) : MATS[m.name]);
    mesh.castShadow = mesh.receiveShadow = true;
    if (wm) { const p = pivots[+wm[1]]; mesh.position.set(-p.position.x, 0, -p.position.z); p.add(mesh); } else root.add(mesh);
  });
  // Kingpin stripe at z=30 (model): hood side, cab side, sleeper side
  const X = (x) => -(x - 12.4) * k, Y = 43.4 * k;
  both(s => {
    box(X(0) - X(47), .07, .012, M.stripe, (X(0) + X(47)) / 2, Y, s * (15.6 * k + .01), body);
    box(X(48.5) - X(78.5), .07, .012, M.stripe, (X(48.5) + X(78.5)) / 2, Y, s * (20.2 * k + .01), body);
    if (SLEEPER) box(X(79.5) - X(119), .07, .012, M.stripe, (X(79.5) + X(119)) / 2, Y, s * (28.6 * k + .01), body);
  });
}

// ---------- Peterbilt 389 from the game-mod export ----------
// models/pb389_<cab>.obj = cab + 6x4 chassis (cab a/b/c), models/pb389/<part>.obj = upgrades, each modelled around its locator in truck.pmg.
// No wheels in the files: ours spin. Model frame: Y up, nose toward -z, metres, ground y=0.  scene: x = -(z - PB.z0), y = y, z = x
const PB = { z0: -3.649 };
const PB_CAB = P.get('cab') === 'c' ? 'c' : 'b';   // b = mid-roof sleeper (default), c = tall sleeper. The day cab (a) is never used: Alex ruled it out
const PB_LOC = {   // from truck.pmg (cab parts c_shrd / chassis ch_bc)
  grill: [0, 1.363, -4.451], bumper: [0, .508, -4.427], f_fender: [-1.322, 1.205, -3.617], filters: [0, 1.517, -2.538],
  exhaust: [0, 1.954, -1.314], s_mirror: [.914, 2.43, -1.637], cabin: [0, 1.019, -1.194], sunshield: [0, 2.487, -2.551], door_mirror: [0, 2.28, -2.37],
  sideskirt: [0, .902, -1.051], batbox: [-1.099, .641, -1.879], steps_r: [-1.044, .641, 1.196], mudguard: [0, .955, 1.653], f_grill: [0, .374, -4.68],
};
const PB_PARTS = {   // part file -> locator
  grill01: 'grill', grill04: 'grill', grill08: 'grill', bumper06: 'bumper', bump_fl_20b: 'bumper', f_fnd_01: 'f_fender', filters01: 'filters',
  exhaust04: 'exhaust', exhaust02x: 'exhaust', mirror05: P.get('mloc') || 'door_mirror', sideskirt06_c: 'sideskirt', sideskirt08_c: 'sideskirt', cowl01c: 'sideskirt', cowl01b: 'sideskirt', cowl01x: 'sideskirt', cowl01c_st: 'sideskirt',
  mudguard14: 'mudguard', quarter01_chrome: 'mudguard', sunshield01: 'sunshield', batbox_scs: 'batbox', scs_st: 'steps_r',
};
// skirt follows the cab: cowl01b (tank + light row) on the mid-roof b; sideskirt06_c (lower light panel + fairings) is built for the high-roof c
const PB_USE = (P.get('pbparts') || 'grill01,bumper06,f_fnd_01,filters01,exhaust04,mirror05,quarter01_chrome,sunshield01,batbox_scs,' + (PB_CAB === 'c' ? 'sideskirt06_c' : 'cowl01b')).split(',').filter(Boolean);
// .mat hash -> material key in M ('part:hash' overrides per part). Identified one by one from isolation renders.
const PB_MAT = {
  '8191167811dcadbe': 'body', '011c1ae8d506336f': 'body', 'truck:d643c73537c70feb': 'glass', '1a8bc7ddda9d7419': 'glass', '389cc7f5e73818d4': 'glass',
  '4a13f8d3edf22271': 'tail', '81a09886c01fa6ef': 'tail', '7349d80eebad7ea2': 'frame', 'dedb20522271a246': 'frame', 'truck:57f58853d12d50d3': 'dark',
  '948ccc8070faec61': 'dark', 'db533c6d34f7da9e': 'dark', 'ecb3d00dc6173567': 'dark', 'b918256b7ec4a3ed': 'hide', 'cdf5f847400443ac': 'hide',
  'grill01:011c1ae8d506336f': P.get('gr') || 'grille', 'grill01:57f58853d12d50d3': 'chrome', 'grill01:d643c73537c70feb': 'lens', '42decfcb7ae234ff': 'grille', '930f53f6cfeb492f': 'dark',
  '1dd72f8a164a9fa7': 'amber', 'filters01:011c1ae8d506336f': 'chrome', 'filters01:57f58853d12d50d3': 'chrome', '668a4c986c9a833e': 'amber',
  'sunshield01:57f58853d12d50d3': 'chrome', '3a94477d3bd526de': 'chrome', '9818edce6a3a90c3': 'dark', 'fe987ebb521cbb4a': 'chrome', 'b3a48013e515444f': 'satin',
  '1558a7046c7449df': 'chrome', '32025892865486b9': 'chrome', 'd8b2dfd974d61013': 'chrome', '38433d41eabb5522': 'satin', '2411563abaeaed74': 'dark', '44c9b4b5967267c1': 'amber', 'a51c04015715d0fa': 'body', '9264e6252ce27a22': 'amber', '1225a150d9441ff2': 'dark',
};
const pbHash = (mm) => ((mm.name || '').match(/_([0-9a-f]{16})$/) || [0, ''])[1];
const pbAll = [];
function pbAdd(o, parent, tag) {
  [...o.children].forEach(m => {
    if (!m.isMesh) return;
    const src = Array.isArray(m.material) ? m.material : [m.material];
    const hs = src.map(pbHash);
    let geo = m.geometry;
    if (tag === 'grill01' && !P.get('badge')) {   // no brand badge: drop the oval on the grille top (front faces, centre, top band)
      [geo] = splitTris(geo, (a, b, c) => Math.abs((a.x + b.x + c.x) / 3) < .14 && (a.y + b.y + c.y) / 3 > .4);   // oval + winged ornament; a plain plate with the G covers the gap
      if (geo.attributes.position.count === 0) return;
      geo.computeVertexNormals();
    }
    if ((tag === 'grill01' || tag === 'bumper06') && P.get('steadygrill')) geo = toCreasedNormals(geo, Math.PI / 3);   // smooth bands, no specks from small details
    const mk = (h) => pbMat(PB_MAT[tag + ':' + h] || PB_MAT[h], h, m.name, tag);
    const mm = new THREE.Mesh(geo, src.length > 1 ? hs.map(mk) : mk(hs[0]));
    mm.name = tag + ':' + m.name; mm.userData.hs = hs; mm.castShadow = mm.receiveShadow = true;
    if (tag === 'quarter01_chrome') rearChrome.push(mm);
    if (!(src.length === 1 && (PB_MAT[tag + ':' + hs[0]] || PB_MAT[hs[0]]) === 'hide')) parent.add(mm);
    pbAll.push(mm);
  });
}
function pbMat(k, h, piece, tag) {
  if (P.get('raw')) { let n = 0; for (const c of h) n = (n * 31 + c.charCodeAt(0)) >>> 0; return toon(new THREE.Color().setHSL((n % 360) / 360, .75, .55)); }
  if (k === 'body' && tag === 'truck' && /^chs?_/.test(piece)) k = 'frame';     // the paint shader is also used on the frame rails
  if (k === 'chrome' && tag === 'quarter01_chrome' && M.chromeRear) return M.chromeRear;
  if (k === 'grille' && tag === 'grill01') { const g = M.grille.clone(); g.polygonOffset = true; g.polygonOffsetFactor = 2; g.polygonOffsetUnits = 4; return g; }   // insert is coplanar with the shell: push it back so they don't z-fight
  if (k === 'chrome' && (tag === 'grill01' || tag === 'bumper06') && P.get('steadygrill')) return M.wheelChrome;   // optional: steady banded chrome instead of the live reflection   // steady banded chrome: the live reflection flickered on the big grille shell and bumper   // steady banded chrome: the live reflection flickered on the big grille shell
  if (k === 'lens') {   // headlights always on: bright warm-white glow in every light, not only at night
    const g = M.lens.clone(); g.side = THREE.DoubleSide; g.color.set(0xFFFFFF); g.emissive.set(0xFFF4DE);
    g.emissiveIntensity = Math.max(g.emissiveIntensity, +(P.get('hl') || 1.25)); return g;
  }
  if (k === 'glass') { const g = M[k].clone(); g.side = THREE.DoubleSide; return g; }
  return k === 'chrome' ? M.chromeMC : M[k] || M.dark;
}
function buildPB(truck, parts) {
  const g = new THREE.Group(); g.rotation.y = -Math.PI / 2;
  const inner = new THREE.Group(); inner.position.set(0, 0, -PB.z0); g.add(inner); body.add(g);
  pbAdd(truck, inner, 'truck');
  if (PB_USE.includes('grill01') && !P.get('badge')) box(.05, .17, .3, M.chromeMC, -(-4.451 - .02 + 3.649), 1.363 + .47, 0, body, .015);
  parts.forEach(([name, o]) => { const p = new THREE.Group(); p.position.set(...PB_LOC[PB_PARTS[name]]); inner.add(p); pbAdd(o, p, name); });
  // Kingpin stripe at y=1.75: along the tapered hood side, the cab door and the sleeper side (model z -> scene x)
  const X = (z) => -(z - PB.z0), Y = 1.75;
  const seg = (z0, w0, z1, w1, s) => { const L = Math.hypot(z1 - z0, w1 - w0), a = Math.atan2(w1 - w0, z1 - z0);
    const b = box(L, .075, .012, M.stripe, (X(z0) + X(z1)) / 2, Y, s * ((w0 + w1) / 2 + .012), body); b.rotation.y = s * a; };
  const cab = PB_CAB;
  if (P.get('stripe')) both(s => { seg(-4.33, .652, -2.72, .776, s); seg(-2.62, 1.178, -1.26, 1.178, s); if (cab !== 'a') seg(-1.18, 1.19, .4, 1.19, s); });   // off: Alex doesn't want the stripe
  // debug: window.pbSolo(hash) shows that material in red, everything else light gray; pbHashes() lists them
  window.pbHashes = () => [...new Set(pbAll.flatMap(m => m.userData.hs.map(h => m.name.split(':')[0] + ' ' + h)))];
  window.pbSolo = (h) => pbAll.forEach(c => { const f = (x) => x === h ? toon(0xFF2020) : toon(0xC8CCD0); c.material = c.userData.hs.length > 1 ? c.userData.hs.map(f) : f(c.userData.hs[0]); if (!c.parent) inner.add(c); });
}
const loadPB = () => Promise.all([
  new Promise(res => new OBJLoader().load('models/pb389_' + PB_CAB + '.obj', res)),
  ...PB_USE.map(n => new Promise(res => new OBJLoader().load('models/pb389/' + n + '.obj', o => res([n, o])))),
]).then(([t, ...parts]) => buildPB(t, parts));

// ---------- Peterbilt 579 from the game-mod export (models/pb579.glb) ----------
// model frame: Y up, nose toward -z, metres, ground y=0; steer axle at z -3.218.  scene: x = -(z + 3.218), y = y, z = x
// Materials are named in the export (color = paint, negro = black, crom/chrome, glass, luz/glass_naranja = amber, color_rojo = red lamps,
// truck_10_lights2 = headlamps); the hashed shared ones are mapped from isolation renders in P579_HASH.
const P579_HASH = { d0e9d375ce05823e: 'hide', ca1b5a96bb8ef7f3: 'lens', '6f21ca0716014e18': 'hide', '5dfcdbf9f71b7fb5': 'hide', e627b028d70aba45: 'hide', a6ccf59c1008ee78: 'dark', f6a47b7a47bafdc0: 'dark' };   // grill LED strips + lamp inserts glow
function m579(name) {
  const h = (name.match(/_([0-9a-f]{16})$/) || [0, ''])[1];
  if (/__heat/.test(name)) return 'hide';
  if (/^beacons_/.test(name)) return 'hide';                        // roof beacon lights: off (Alex)                          // exhaust heat-haze effect mesh (invisible in the game)
  if (/color_rojo/.test(name)) return 'hide';                     // red Peterbilt ovals / emblems (trademark); the tail lamps it also covers sit behind the trailer
  if (/^bumper_01__.*glass01/.test(name)) return 'hlBowl';         // fog lamps: lit, not blown out
  if (/^sun_sunshield02__.*e7696c51/.test(name)) return 'body';     // visor in body colour
  if (h && P579_HASH[h]) return P579_HASH[h];
  if (/naranja/.test(name)) return 'amber';
  if (/color_rojo/.test(name)) return 'tail';
  if (/lights2/.test(name)) return 'lens';   // projector units: glow   // headlamp reflector bowls: chrome; the LED strips / projectors glow (grill01 hashes)
  if (/glass/.test(name)) return 'glass';
  if (/chrom|crom/.test(name)) return 'chrome';
  if (/negro/.test(name)) return 'dark';
  if (/color/.test(name)) return 'body';
  return h ? 'chrome' : 'dark';
}
const p579All = []; let oval579 = null, G579 = null;
function mat579(k, pal) {
  if (k === 'hlBowl') return pal.hlBowl ||= toon(0xC9D0D8, { emissive: 0xFFF1D8, emissiveIntensity: NIGHT ? .5 : .12 });   // lit reflector bowl: bright, still shaded
  if (k === 'hlCover') return pal.hlCover ||= noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF2D6, transparent: true, opacity: +(P.get('hlg') || (NIGHT ? .75 : .5)), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));   // headlamp cover glows warm (lamps on), projectors still show through
  if (k === 'ovalFill') return pal.oval ||= toon(0xF2F3F5, { emissive: 0xffffff, emissiveIntensity: NIGHT ? .12 : .04 });
  if (k === 'lens') { const m = pal.lens ||= Object.assign(M.lens.clone(), { side: THREE.DoubleSide }); m.color.set(0xFFFFFF); m.emissive.set(0xFFF4DE); m.emissiveIntensity = Math.max(m.emissiveIntensity, +(P.get('hl') || 1.25)); return m; }
  if (k === 'glass') return pal.glass ||= Object.assign(M.glass.clone(), { side: THREE.DoubleSide });
  return k === 'chrome' ? M.chromeMC : M[k] || M.dark;
}
function addPart(geo, k, name, inner, pal) {
  if (!geo.attributes.position.count) return;
  if (!geo.index) geo = toCreasedNormals(geo, Math.PI / 4);   // split pieces lose their smooth normals: rebuild them (flat facets show badly in chrome)
  else if (!geo.attributes.normal) geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat579(k, pal)); m.name = name; m.userData.mat = name; m.castShadow = m.receiveShadow = true; inner.add(m); p579All.push(m);
}
function build579(gltf) {
  const g = new THREE.Group(); g.rotation.y = -Math.PI / 2;
  const inner = new THREE.Group(); inner.position.set(0, 0, 3.218); g.add(inner); body.add(g);
  const pal = {};
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    const name = o.material.name; let k = /__heat|^beacons_/.test(o.name || '') ? 'hide' : m579(name);
    if (k === 'hide' && !P.get('raw')) {
      if (/color_rojo/.test(name)) {   // the grille oval's red Peterbilt insert becomes a plain white oval that carries the KINGPIN logo; other red emblems go
        const [, oval] = splitTris(o.geometry, (a, b, c) => Math.abs((a.x + b.x + c.x) / 3) < .3 && (a.z + b.z + c.z) / 3 < -4.2);
        if (oval.attributes.position.count) { oval.computeBoundingBox(); oval579 = oval.boundingBox.clone(); oval.computeVertexNormals(); addPart(oval, 'ovalFill', name, inner, pal); }
      }
      return;
    }
    if (/mirror_02_front/.test(name) && !P.get('raw')) {   // hood mirrors: chrome head covers (y >= 1.84), black arms (Alex)
      const [arm, head] = splitTris(o.geometry, (a, b, c) => (a.y + b.y + c.y) / 3 >= 1.84);
      arm.computeVertexNormals(); head.computeVertexNormals(); addPart(arm, 'dark', name, inner, pal); addPart(head, 'chrome', name, inner, pal); return;
    }
    if (/ca1b5a96bb8ef7f3/.test(name) && !P.get('raw')) {   // LED strip material: drop the small badge bit on the hood crest (y > 1.7), keep the lamp strips
      const [keep] = splitTris(o.geometry, (a, b, c) => { const y = (a.y + b.y + c.y) / 3, x = Math.abs((a.x + b.x + c.x) / 3), z = (a.z + b.z + c.z) / 3; return y > 1.7 || (x < .2 && y > 1.6 && z > -4.26) || (x > .62 && y < 1.15); });   // badge bits, winged hood ornament, the extra headlamp outlines
      keep.computeVertexNormals(); addPart(keep, 'lens', name, inner, pal); return;
    }
    if (/truck_12_glass_ex/.test(name) && !P.get('raw')) {   // the headlamp lenses share the windshield glass: split them off by position so they glow
      const [glassPart, lensPart] = splitTris(o.geometry, (a, b, c) => (a.y + b.y + c.y) / 3 < 1.45 && (a.z + b.z + c.z) / 3 < -3.6);
      addPart(glassPart, 'glass', name, inner, pal); addPart(lensPart, P.get('hlold') ? 'lens' : 'hlCover', name, inner, pal); return;
    }
    if (/^peter\.?579__/.test(o.name || o.parent?.name || '') && (k === 'chrome' || k === 'dark') && !P.get('badge') && !P.get('raw')) {   // strip the Peterbilt script inside the grille oval (the logo goes there)
      const [keep] = splitTris(o.geometry, (a, b, c) => { const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
        return ((x / .098) ** 2 + ((y - 1.569) / .039) ** 2 < 1 && z < -4.4)          // Peterbilt script lettering inside the grille oval
            || (Math.abs(x) < .2 && y > 1.676 && y < 2.0 && z < -4.2)
            || (k === 'chrome' && Math.abs(x) > .84 && Math.abs(x) < 1.0 && y > 1.63 && y < 1.82 && z > -3.29 && z < -2.99); });   // round Peterbilt script emblems on the hood sides               // winged hood ornament (sits on the chrome bar, whose top is y 1.673)
      keep.computeVertexNormals(); addPart(keep, k, name, inner, pal); return;
    }
    let mat;
    if (P.get('raw')) { let n = 0; for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0; mat = toon(new THREE.Color().setHSL((n % 360) / 360, .75, .55)); }
    else mat = mat579(k, pal);
    const m = new THREE.Mesh(o.geometry, mat); m.name = (o.name || o.parent?.name || '') + ':' + name; m.userData.mat = name;
    m.castShadow = m.receiveShadow = true; inner.add(m); p579All.push(m);
  });
  // debug: window.p579Solo('<material name>') shows that material in red, the rest light gray; p579Mats() lists them
  if (oval579 && !P.get('badge')) {   // plain chrome plate where the oval was; the G goes on it once the textures load
    const c = oval579.getCenter(new THREE.Vector3()), sz = oval579.getSize(new THREE.Vector3());
    G579 = { x: -(oval579.min.z + 3.218), y: c.y, w: sz.x, h: sz.y };   // logo goes inside the grille's own oval
  }
  window.p579Mats = () => [...new Set(p579All.map(m => m.userData.mat))];
  window.p579Info = (re) => p579All.filter(m => new RegExp(re).test(m.userData.mat)).map(m => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return [m.name, m.material.type, m.geometry.attributes.position.count, b.min.toArray().map(v => +v.toFixed(3)), b.max.toArray().map(v => +v.toFixed(3))]; });
  window.p579Solo = (n) => p579All.forEach(m => { m.material = m.userData.mat === n ? toon(0xFF2020) : toon(0xC8CCD0); });
}
const load579 = () => new Promise(res => new GLTFLoader().load('models/pb579.glb', gl => { build579(gl); res(); }));

// ---------- trailer + load (varies with ?trailer= and ?load=) ----------
const TF = MODEL === '579' ? -5.4 : MODEL === '579pb' ? -5.51 : MODEL === '389pb' ? -5.6 : MODEL === 'pb' ? -4.85 : MODEL === '389ln' ? -5.85 : MODEL === '389w' ? -6.02 : MODEL === '389' ? -5.48 : (TRAILER === 'reefer' ? -5.6 : -5.3), TL = 16.15, TC = TF - TL / 2, TR_END = TF - TL;
const logoSpot = { kind: null };
function tape(x0, x1, y) { const L = x0 - x1, c = (x0 + x1) / 2; both(s => { const t = mesh(new THREE.PlaneGeometry(L, .06), noOutline(M.tape), c, y, s * 1.318, body); if (s < 0) t.rotation.y = Math.PI; t.castShadow = false; }); }
function straps(x, y0, y1, wHalf = 1.227) {
  both(s => { box(.05, y1 - y0, .012, M.strap, x, (y0 + y1) / 2, s * wHalf, body); box(.14, .1, .06, M.prot, x, y1 - .04, s * (wHalf - .015), body); box(.16, .14, .1, M.frame, x, y0 - .26, s * 1.22, body); });
  box(.05, .012, wHalf * 2 + .02, M.strap, x, y1, 0, body);
}
let deckTop = 1.52, loadX0 = TF - .3, loadX1 = TR_END + .5;     // usable deck for loads
// aluminium flatbed section: brushed floor, polished side rails with stake pockets, beams and cross members underneath
function aluDeck(x0, x1, top, beamH = .34) {
  const L = x0 - x1, c = (x0 + x1) / 2;
  box(L, .22, 2.56, M.alu, c, top - .11, 0, body);                                   // floor
  for (let z = -1.0; z <= 1.0; z += .25) box(L, .006, .02, M.dark, c, top + .003, z, body);   // plank seams
  both(s => {
    box(L, .24, .03, M.chromeMC, c, top - .12, s * 1.295, body, .008);              // polished side rail
    for (let x = x0 - .3; x > x1 + .1; x -= .62) box(.07, .05, .012, M.dark, x, top - .2, s * 1.312, body);   // stake pockets
  });
  if (beamH > 0) {
    both(s => box(L - .3, beamH, .07, M.alu, c, top - .22 - beamH / 2, s * .4, body));    // main beams
    for (let x = x0 - .5; x > x1 + .3; x -= .9) box(.06, .1, 2.4, M.alu, x, top - .27, 0, body);   // cross members
  }
}
if (TRAILER === 'stepdeck') {
  aluDeck(TF, TF - 3.4, 1.52, 0);                                             // upper deck over the tractor
  aluDeck(TF - 3.4, TR_END, 1.15, .22);                                       // lower deck
  box(.3, .6, 2.56, M.alu, TF - 3.4, 1.22, 0, body);                           // the step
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
  aluDeck(TF, TR_END, 1.52);
  tape(TF, TR_END, 1.36);
}
if (TRAILER === 'conestoga') {
  box(TL - .3, 2.5, 2.57, M.conTarp, TC - .1, 2.76, 0, body, .3);             // rolling tarp system
  both(s => { for (let x = TF - .9; x > TR_END + .5; x -= 1.32) box(.06, 2.2, .012, M.rib, x, 2.7, s * 1.287, body); });
  box(.18, 2.55, 2.6, M.rib, TF - .2, 2.78, 0, body);
  logoSpot.kind = 'primary'; logoSpot.x = TF - 2.85; logoSpot.y = 2.9; logoSpot.w = 3.8;   // same spot as the flatbed tarp logo
}
if (TRAILER === 'flatbed' || TRAILER === 'stepdeck') {
  const L = loadX0 - loadX1, mid = (loadX0 + loadX1) / 2;
  if (LOAD === 'tarp') {
    box(L - .4, 1.66, 2.52, M.tarp, mid, deckTop + .83, 0, body, .24);
    for (let x = loadX0 - 1.0; x > loadX1 + .4; x -= 2.1) both(s => box(.22, 1.3, .012, M.tarpFold, x, deckTop + .93, s * 1.262, body));
    both(s => { box(L - .7, .025, .02, M.cord, mid, deckTop + .14, s * 1.268, body);
      for (let x = loadX0 - .6; x > loadX1 + .3; x -= .95) { const c = box(.02, .32, .02, M.cord, x, deckTop + .03, s * 1.27, body); c.rotation.x = s * .1; } });
    logoSpot.kind = 'primary'; logoSpot.x = loadX0 - 2.55; logoSpot.y = deckTop + .86; logoSpot.w = 3.8;
    for (let x = loadX0 - 5.2; x > loadX1 + .6; x -= 1.55) straps(x, deckTop, deckTop + 1.68, 1.268);   // yellow straps over the tarp, behind the logo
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
      both(s => { [-.45, .45].forEach(dx => { const st = box(.08, 1.9, .015, M.strap, x + dx, deckTop + .8, s * 1.0, body); st.rotation.x = s * -.55; }); });   // yellow straps
    }
  } else if (LOAD === 'machinery') {
    const x = loadX0 - 3.0, y = deckTop;   // dozer loaded toward the front of the deck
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
const trailerAxles = [TR_END + 4.45, TR_END + 1.4];   // scene x of the trailer axles (the W900 copies its drive wheels onto these)
{ // tandem axles on a slider: rails under the beams, hangers, trailing arms, air bags, axle tubes
  const AXT = trailerAxles, bb = TRAILER === 'stepdeck' ? .71 : .96;   // bb: underside of the main beams
  const sx0 = AXT[0] + 1.0, sx1 = AXT[1] - .85;
  both(s => box(sx0 - sx1, .12, .09, M.frame, (sx0 + sx1) / 2, bb - .06, s * .4, body));          // slider rails
  [sx0 - .1, (AXT[0] + AXT[1]) / 2, sx1 + .1].forEach(x => box(.08, .08, .9, M.frame, x, bb - .08, 0, body));   // slider cross members
  AXT.forEach(x => {
    if (MODEL !== '389') { wheel(x, .94, true, 1); wheel(x, -.94, true, -1); }   // the W900 supplies its own drive wheels
    cyl(.065, 1.62, M.frame, 'z', x, WR, 0, body, 16);                                             // axle tube
    both(s => {
      const hx = x + .42, hy = (bb - .12 + WR) / 2 + .04;
      box(.12, bb - .12 - (WR + .05), .08, M.frame, hx, (bb - .12 + WR + .05) / 2, s * .4, body); // hanger
      const ax = box(.62, .07, .09, M.frame, x + .14, (WR + hy) / 2, s * .4, body);                // trailing arm, hanger -> axle
      ax.rotation.z = Math.atan2(hy - WR, .42);
      cyl(.12, bb - .12 - (WR + .1), M.dark, 'y', x - .3, (bb - .12 + WR + .1) / 2, s * .4, body, 16);   // air bag
      box(.24, .05, .14, M.frame, x - .3, WR + .07, s * .4, body);                                  // axle seat
      box(.02, .62, .6, M.dark, x - .75, .5, s * .94, body);                                        // mud flap
    });
  });
}
both(s => { box(.12, 1.0, .12, M.frame, TF - 3.3, .72, s * .55, body); box(.36, .04, .26, M.frame, TF - 3.3, .22, s * .55, body); });
box(.1, .1, 2.3, M.frame, TR_END - .05, .62, 0, body); both(s => { box(.12, .5, .08, M.frame, TR_END - .05, .9, s * 1.0, body); box(.04, .1, .18, M.tail, TR_END - .03, TRAILER === 'stepdeck' ? .99 : 1.36, s * 1.08, body); });
[TF - 3.7, TF - 8.2, TF - 13.2].forEach(x => both(s => box(.08, .04, .02, M.amber, x, (TRAILER === 'stepdeck' && x < TF - 3.4) ? .91 : 1.28, s * 1.318, body)));

// ---------- world ----------
const movers = [], scrollers = [];   // scrollers: textures whose offset scrolls 1 tile per world unit
if (!TR) {
// Layout (z across the road; the truck drives in the inside lane, world scrolls toward -x):
//   near side: lanes 0 / 3.85 / 7.75, edge line 9.7, rumble strip, shoulder, delineators, light poles at 13.5
//   median barrier at -4.9 with double-arm poles; oncoming lanes -8.35 / -12.25 with traffic; shoulder, sound wall -19, trees behind
// Everything that scrolls repeats every 30 units (or a divisor), so the loop stays seamless.
const flat = (w, d, mat, x, y, z, parent = scene) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, x, y, z, parent); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m; };
const road = flat(400, 38, M.asphalt, -60, 0, -2); road.receiveShadow = true;
flat(800, 400, M.ground, -60, -.02, -210).receiveShadow = true;
flat(800, 400, M.ground, -60, -.02, 216).receiveShadow = true;
[-1.95, 9.7, -6.4, -14.2].forEach(z => flat(400, .15, M.paint, -60, .006, z));                       // solid edge lines
const rumbleTex = canvasTex(16, 8, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.fillStyle = NIGHT ? 'rgba(0,0,0,.45)' : 'rgba(40,44,50,.35)'; g.fillRect(0, 0, w / 2, h); }, 400, 1);
const rumble = flat(400, .5, noOutline(new THREE.MeshBasicMaterial({ map: rumbleTex, transparent: true, depthWrite: false })), -60, .005, 10.25);
const sky = mesh(new THREE.PlaneGeometry(900, 95), M.skyline, -120, 20, -320, scene); sky.castShadow = sky.receiveShadow = false;
// nearer, hazier-free skyline layer (lower buildings, a touch darker) for depth
const skyline2Tex = canvasTex(2048, 256, (g, w, h) => {
  const C = NIGHT ? '#171C23' : pick({ sunset: '#4A3D58', rain: '#7A8693', snow: '#A2AEB9', day: '#9BAEC0' }), Wn = NIGHT ? '#8A6E3A' : 'rgba(0,0,0,0)';
  let x = 0; while (x < w) { const bw = 14 + rnd() * 30, bh = 16 + rnd() * 55; g.fillStyle = C; g.fillRect(x, h - bh, bw, bh);
    if (NIGHT) for (let yy = h - bh + 5; yy < h - 3; yy += 6) for (let xx = x + 3; xx < x + bw - 3; xx += 5) if (rnd() < .12) { g.fillStyle = Wn; g.fillRect(xx, yy, 2, 2); }
    x += bw + 6 + rnd() * 40; }
});
skyline2Tex.wrapS = THREE.ClampToEdgeWrapping;
mesh(new THREE.PlaneGeometry(700, 70), noOutline(new THREE.MeshBasicMaterial({ map: skyline2Tex, transparent: true, fog: false })), -60, 12, -240, scene).castShadow = false;
if (SUNSET) {   // low sun glowing behind the skyline
  const sunTex = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.18, 'rgba(255,214,150,1)'); gr.addColorStop(.22, 'rgba(255,170,110,.55)'); gr.addColorStop(1, 'rgba(255,140,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  sunTex.wrapS = sunTex.wrapT = THREE.ClampToEdgeWrapping; sunTex.repeat.set(1, 1);
  const sun = mesh(new THREE.PlaneGeometry(130, 130), noOutline(new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })), -200, 52, -300, scene);
  sun.castShadow = sun.receiveShadow = false; sun.renderOrder = -2;
}
box(400, .82, .5, M.concrete, -60, .41, -4.9, scene);                                                // median barrier
const dash = (z, k0, k1) => { for (let k = k0; k < k1; k++) { const d = flat(3, .15, M.paint, 0, .006, z); movers.push({ o: d, base: k * 10, span: 220 }); } };
dash(1.9, -14, 8); dash(5.8, -14, 8); dash(-10.3, -14, 8);
for (let k = -40; k < 20; k++) { const s = box(.05, .8, .52, noOutline(toon(NIGHT ? 0x1E2227 : 0xA9AEB4)), 0, .41, -4.9, scene); s.castShadow = false; movers.push({ o: s, base: k * 3, span: 180 }); }
// light pools on the road under each lamp (night)
const poolTex = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,190,110,.55)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
poolTex.wrapS = poolTex.wrapT = THREE.ClampToEdgeWrapping;
const poolMat = noOutline(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
const lampHead = (g, z, armDir) => {
  cyl(.07, 2.8, M.pole, 'z', 0, 9.9, z - armDir * 1.4, g, 8);
  box(.7, .16, .34, M.lampHead, 0, 9.85, z, g, .04); box(.6, .03, .26, M.lampLens, 0, 9.76, z, g);
  if (NIGHT) { const L = new THREE.PointLight(0xFFB86A, 110, 30, 1.7); L.position.set(0, 9.4, z); g.add(L); const pl = flat(10, 10, poolMat, 0, .012, z, g); pl.renderOrder = 1; }
};
for (let k = -4; k < 3; k++) {                                                                      // median poles, one arm each way
  const g = new THREE.Group(); scene.add(g);
  cyl(.11, 10, M.pole, 'y', 0, 5, -6.0, g, 12, .08);
  lampHead(g, -3.2, 1); lampHead(g, -8.8, -1);
  movers.push({ o: g, base: k * 30 + 12, span: 210 });
}
for (let k = -4; k < 3; k++) {                                                                      // near-side poles
  const g = new THREE.Group(); scene.add(g);
  cyl(.11, 10, M.pole, 'y', 0, 5, 13.5, g, 12, .08); lampHead(g, 10.7, -1);
  movers.push({ o: g, base: k * 30 + 27, span: 210 });
}
// delineator posts on both shoulders
const delin = toon(0xF2F3F4), refl = toon(0xFFB24A, { emissive: 0xFF8A1A, emissiveIntensity: NIGHT ? 1.2 : .2 });
[[12.4, 0], [-16.6, 5]].forEach(([z, o]) => { for (let k = -14; k < 8; k++) { const g = new THREE.Group(); scene.add(g);
  box(.08, 1.1, .08, delin, 0, .55, z, g); box(.09, .14, .1, refl, 0, 1.0, z, g); movers.push({ o: g, base: k * 10 + o, span: 220 }); } });
// sound wall + trees behind it (variation repeats every 5 segments = 30 units)
const wallMat = toon(NIGHT ? 0x2A2F35 : pick({ sunset: 0xA8978C, rain: 0x8F969D, snow: 0xC9CED3, day: 0xBDB6AA }));
const leaf = toon(NIGHT ? 0x141A16 : pick({ sunset: 0x4A5236, rain: 0x4E5E46, snow: 0x6F7E70, day: 0x5E7A45 })), leaf2 = toon(NIGHT ? 0x10150F : pick({ sunset: 0x3C4430, rain: 0x42523C, snow: 0x5F6E62, day: 0x4C6838 }));
// cartoon trees: lumpy two-tone deciduous crowns (several overlapping blobs) and stacked-cone conifers
const bark = toon(NIGHT ? 0x16120F : 0x5A4632), blob = new THREE.IcosahedronGeometry(1, 2), cone = new THREE.ConeGeometry(1, 1, 9);
const crown = (g, x, z, s, lumps) => lumps.forEach(([dx, dy, dz, r, dark]) => { const m = mesh(blob, dark ? leaf2 : leaf, x + dx * s, dy * s, z + dz * s, g); m.scale.set(r * s, r * s * .9, r * s); });
const decid = (lumps, trunkH) => (g, x, z, s) => { cyl(.16 * s, trunkH * s, bark, 'y', x, trunkH * s / 2, z, g, 7, .11 * s); crown(g, x, z, s, lumps); };
const conifer = (tiers, trunkH) => (g, x, z, s) => { cyl(.13 * s, trunkH * s, bark, 'y', x, trunkH * s / 2, z, g, 6);
  tiers.forEach(([y, r, h], i) => { const m = mesh(cone, i % 2 ? leaf2 : leaf, x, y * s, z, g); m.scale.set(r * s, h * s, r * s); }); };
const TREES = [
  decid([[0, 4.6, 0, 1.55, 0], [-.9, 4.0, .3, 1.15, 1], [.95, 4.1, -.2, 1.2, 1], [.2, 5.5, -.1, 1.05, 0]], 3.2),          // round oak
  conifer([[2.6, 1.55, 2.4], [3.8, 1.2, 2.2], [4.9, .85, 2.0], [5.9, .5, 1.6]], 1.6),                                   // spruce
  decid([[0, 3.9, 0, 1.25, 1], [-.7, 4.6, .2, 1.05, 0], [.75, 4.7, -.2, 1.0, 0], [0, 5.6, 0, .9, 0], [.1, 6.4, .1, .65, 1]], 2.8),   // tall maple
  conifer([[2.3, 1.35, 2.2], [3.5, 1.0, 2.0], [4.5, .65, 1.7]], 1.4),                                                  // small pine
  decid([[0, 4.2, 0, 1.75, 0], [-1.2, 3.7, .2, 1.1, 1], [1.25, 3.8, 0, 1.1, 1], [-.4, 5.1, -.2, 1.05, 0], [.6, 5.0, .3, 1.0, 1]], 3.0),   // wide elm
];
for (let k = -35; k < 15; k++) {
  const g = new THREE.Group(), v = ((k % 5) + 5) % 5; scene.add(g);
  box(5.9, 3.0, .4, wallMat, 0, 1.5, -19, g); box(.3, 3.25, .5, wallMat, 2.95, 1.62, -19, g);
  TREES[v](g, -1.3, -22.4 - v * .25, 1 + (v % 3) * .12);
  TREES[(v + 2) % 5](g, 1.7, -24.8 + v * .2, .92 + ((v + 1) % 3) * .1);
  movers.push({ o: g, base: k * 6, span: 300 });
}
// overpass with a guide sign facing our camera (over the oncoming lanes), once per 30 units
{
  const signTex = canvasTex(512, 230, (g, w, h) => {
    g.fillStyle = '#0E6B3A'; g.fillRect(0, 0, w, h); g.strokeStyle = '#F4F5F6'; g.lineWidth = 7; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#F4F5F6'; g.font = 'bold 64px Verdana, DejaVu Sans, sans-serif'; g.textAlign = 'center'; g.fillText('Des Plaines', w / 2, 112);
    g.font = 'bold 34px Verdana, DejaVu Sans, sans-serif'; g.fillText('EXIT 79  ↗', w / 2, 180);
  });
  signTex.wrapS = signTex.wrapT = THREE.ClampToEdgeWrapping;
  const signMat = toon(0xffffff, { map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: NIGHT ? .35 : .05 });
  // one overpass per GIF loop: the GIF scrolls 30 units per world cycle (render.py passes wl = cycles per GIF), so spacing 30*wl stays seamless
  const WLc = Math.max(1, +(P.get('wl') || 1)), OVS = 30 * WLc, OVN = Math.ceil(240 / OVS) + 1;
  for (let k = 0; k < OVN; k++) {
    const g = new THREE.Group(); scene.add(g);
    box(5, 1.3, 38, M.concrete, 0, 6.65, -3.5, g);                                                  // deck
    box(5.2, .5, 38, M.concrete, 0, 7.55, -3.5, g);                                                 // parapet
    [-5.6, -17.4, 12.8].forEach(z => box(1.4, 6, 1.8, M.concrete, 0, 3, z, g));                     // piers
    const sg = mesh(new THREE.PlaneGeometry(5.6, 2.5), signMat, 2.62, 6.6, -10.3, g); sg.rotation.y = Math.PI / 2;
    [-12.8, -7.8].forEach(z => box(.12, .9, .12, M.pole, 2.6, 7.6, z, g));
    movers.push({ o: g, base: k * OVS + +(P.get('ovx') || 95), span: OVS * OVN, gif: true });   // driven by GIF phase u, not the 30-unit cycle
  }
}
// oncoming traffic: two lanes, cars faster than the scroll (k = 2), one per lane every 60 units
const car = (col, z, base) => {
  const g = new THREE.Group(); scene.add(g); const bodyM = toon(col);
  box(4.4, .75, 1.8, bodyM, 0, .68, z, g, .2); box(2.3, .62, 1.62, bodyM, .35, 1.32, z, g, .15);
  box(2.1, .5, 1.66, M.glass, .35, 1.34, z, g, .1);
  [[-1.4, .82], [1.4, .82], [-1.4, -.82], [1.4, -.82]].forEach(([x, dz]) => cyl(.34, .25, M.tire, 'z', x, .34, z + dz, g, 14));
  [-.6, .6].forEach(dz => { box(.05, .14, .34, M.lens, -2.21, .78, z + dz, g); box(.05, .12, .34, M.tail, 2.21, .8, z + dz, g); });
  movers.push({ o: g, base, span: 240, k: 2 });
};
for (let k = -2; k < 2; k++) { car(0xD9DCE0, -8.35, k * 60); car(0x24476B, -12.25, k * 60 + 30); }
// wet road (rain): a mirror just under a semi-transparent asphalt
if (RAIN) {
  const rf = new Reflector(new THREE.PlaneGeometry(240, 38), { clipBias: .003, textureWidth: 1024, textureHeight: 512, color: 0x8a8a8a });
  rf.rotation.x = -Math.PI / 2; rf.position.set(-40, -.004, -2); rf.material.userData.outlineParameters = { visible: false }; scene.add(rf);
  M.asphalt.transparent = true; M.asphalt.opacity = .58;
}
scrollers.push(rumbleTex);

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
const headlights = (i) => both(s => { const sp = new THREE.SpotLight(0xFFF1D6, i, 40, .38, .7, 1.4); MODEL === 'pb' ? sp.position.set(.44, .96, s * .74) : MODEL === '389' ? sp.position.set(.68, 1.05, s * .85) : MODEL === '389w' ? sp.position.set(.5, 1.03, s * .87) : MODEL === '389ln' ? sp.position.set(.8, 1.38, s * .95) : MODEL === '389obj' ? sp.position.set(.64, 1.06, s * .98) : MODEL === '389pb' ? sp.position.set(.8, 1.2, s * .95) : MODEL === '579pb' ? sp.position.set(1.03, .92, s * .8) : sp.position.set(1.1, 1.02, s * .85); sp.target.position.set(18, 0, s * .6); body.add(sp, sp.target); });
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
  if (MODEL === '389pb' || MODEL === '579pb') headlights(12);
} else {
  scene.add(new THREE.HemisphereLight(0xE8F0F8, 0x7A766E, 1.4));
  shadowSun(0xFFF4E2, 2.2, TR ? [5, 30, 7] : [16, 24, 16]);
  if ((MODEL === '389pb' || MODEL === '579pb') && !TR) headlights(10);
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
const cam = new THREE.PerspectiveCamera(+(P.get('fov') || 27), W / H, .1, 600); window.__cam = cam; window.__rig = rig; window.__THREE = THREE;
cam.position.set(+(P.get('cx') || 9.7), +(P.get('cy') || 1.15), +(P.get('cz') || 5.9));
cam.lookAt(+(P.get('lx') || -6), +(P.get('ly') || 2.35), +(P.get('lz') || 3.2));
if (P.get('roll')) cam.rotateZ(+P.get('roll'));   // camera roll in radians (Dutch angle)

// optional camera move (?move=sweep): dolly from beside the trailer (looking back over it) forward to the hero shot, then hold.
// u is the move phase 0..1 over the whole GIF (render.py passes it); the world/wheels still loop on t.
const SWEEP = P.get('move') === 'sweep';
const CAM_A = { p: [-11, 1.05, 4.7], l: [-28, 2.0, 1.2] }, CAM_B = { p: [7.2, .55, 4.4], l: [-5, 2.9, 2.6] };
function placeCam(u) {
  const k = Math.min(1, u / .62), e = k * k * (3 - 2 * k), L = (a, b) => a.map((v, i) => v + (b[i] - v) * e);
  cam.position.set(...L(CAM_A.p, CAM_B.p)); cam.fov = 26 + 7 * e; cam.updateProjectionMatrix(); cam.lookAt(...L(CAM_A.l, CAM_B.l));
}
// ?move=arc: swing around the rig on a curve (angle + radius eased about a point beside the trailer), rising mid-move and
// dropping low at the end; slight roll that levels out; then a slow push toward the grille while the loop holds.
const ARC = P.get('move') === 'arc';
function arcCam(u) {
  // beats: slow creep along the wheels (0-.2), one long eased arc (.16-.66, overlapping so speed never drops to zero), slow push (.62-1)
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
  const e = .07 * sm(0, .22, u) + .93 * sm(.16, .66, u), push = sm(.62, 1, u), ctr = [-6, 0, 0];
  const a0 = Math.atan2(4.6, -6), a1 = Math.atan2(4.4, 13.2), r0 = Math.hypot(-6, 4.6), r1 = Math.hypot(13.2, 4.4);
  const a = a0 + (a1 - a0) * e, r = (r0 + (r1 - r0) * e) * (1 - .09 * push);
  const y = 1.0 + (.5 - 1.0) * e + Math.sin(Math.PI * e) * .7 - .06 * push;
  const L = (p, q) => p.map((v, i) => v + (q[i] - v) * e);
  const look = L([-28, 2.0, 1.2], [-5, 2.9, 2.6]).map((v, i) => v + ([-1.5, 2.4, 1.0][i] - v) * .3 * push);
  cam.position.set(ctr[0] + r * Math.cos(a), y, ctr[2] + r * Math.sin(a));
  cam.fov = 26 + 7 * e - 2 * push; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(...look);
  cam.rotateZ(.03 * (1 - e));
}
// ?move=cuts: a short edit of separate shots with hard cuts; each shot drifts slowly from a to b (smoothed)
const CUTS = P.get('move') === 'cuts';
const SHOTS = [
  { end: .18, a: { p: [-3.0, .42, 2.7], l: [-6.4, .55, .9], f: 34 }, b: { p: [-3.4, .40, 2.6], l: [-6.6, .55, .9], f: 33 } },   // duals spinning
  { end: .42, a: { p: [-5.6, 1.5, 8.6], l: [-10.6, 2.15, 0], f: 31 }, b: { p: [-7.0, 1.6, 8.4], l: [-11.8, 2.2, 0], f: 31 } },   // KINGPIN tarp broadside
  { end: .58, a: { p: [4.4, .55, .9], l: [.2, 1.15, 1.5], f: 30 }, b: { p: [4.1, .62, .75], l: [.2, 1.2, 1.45], f: 28 } },      // grille + headlamp
  { end: 1.0, a: { p: [7.2, .55, 4.4], l: [-5, 2.9, 2.6], f: 33 }, b: { p: [6.2, .5, 3.8], l: [-3.6, 2.7, 2.0], f: 31 } },      // hero, slow push
];
if (MODEL === '389pb') { SHOTS[3].b = { p: [6.75, .52, 4.1], l: [-4.3, 2.75, 2.3], f: 33 }; }   // hero: gentler push for the 16:9 box
if (MODEL === '389pb') {   // grille: low three-quarter looking up, wide lens: the grille looms over the viewer (Alex picked this, 'version 2')
  SHOTS[2].a = { p: [3.3, .22, 1.6], l: [.1, 1.3, .9], f: 44 }; SHOTS[2].b = { p: [3.05, .2, 1.5], l: [.1, 1.32, .85], f: 45 };
  const shotQ = (k) => { const v = (P.get(k) || '').split(',').map(Number); return v.length === 7 ? { p: v.slice(0, 3), l: v.slice(3, 6), f: v[6] } : null; };   // tuning: g2a / g2b = px,py,pz,lx,ly,lz,fov
  if (shotQ('g2a')) SHOTS[2].a = shotQ('g2a'); if (shotQ('g2b')) SHOTS[2].b = shotQ('g2b');
}
if (MODEL === '389pb') {   // duals: behind the fuel tank, low along the drive tyres
  SHOTS[0].a = { p: [-4.3, .5, 3.35], l: [-7.3, .66, .9], f: 40 }; SHOTS[0].b = { p: [-4.6, .48, 3.25], l: [-7.5, .66, .9], f: 39 };
}
if (TRAILER === 'stepdeck' && LOAD === 'tarp' && logoSpot.kind) {   // tarp on a stepdeck sits further back and lower: aim the broadside at the logo itself
  const lx = logoSpot.x, ly = logoSpot.y;   // (same offsets as the flatbed framing, where the logo is at x -8.45, y 2.38)
  SHOTS[1].a = { p: [lx + 2.85, 1.5 - (2.38 - ly), 8.6], l: [lx - 2.15, ly - .23, 0], f: 31 }; SHOTS[1].b = { p: [lx + 1.45, 1.6 - (2.38 - ly), 8.4], l: [lx - 3.35, ly - .18, 0], f: 31 };
}
if (MODEL === '389pb' && TRAILER !== 'conestoga' && LOAD !== 'tarp') {   // open loads (coils, machinery): broadside leads with the big KINGPIN logo on the sleeper side, the load behind it
  // (tarp and conestoga keep the original broadside on the trailer logo)
  SHOTS[1].a = { p: [.35, 1.8, 4.35], l: [-12, 1.8, 1.6], f: 37 }; SHOTS[1].b = { p: [.05, 1.8, 4.3], l: [-12, 1.8, 1.65], f: 37 };   // front quarter looking back: logo big on the right, load trailing behind
}
if (MODEL === '579pb') {   // 579: taller cab, bigger fairings, axles 5.57 / 6.90 m back, KINGPIN logo on the doors
  SHOTS[0].a = { p: [-4.75, .52, 3.75], l: [-7.0, .68, .85], f: 40 }; SHOTS[0].b = { p: [-5.0, .5, 3.65], l: [-7.2, .68, .85], f: 39 };
  SHOTS[1].a = { p: [-4.6, 1.75, 5.3], l: [-6.4, 1.6, 1.0], f: 30 }; SHOTS[1].b = { p: [-.5, 1.75, 5.3], l: [-2.3, 1.6, 1.0], f: 30 };   // broadside: camera-car pass-up, parallel to the cab, from the sleeper to the door logo
  { const q = (k) => { const v = (P.get(k) || '').split(',').map(Number); return v.length === 7 ? { p: v.slice(0, 3), l: v.slice(3, 6), f: v[6] } : null; };   // tuning: b1a / b1b
    if (q('b1a')) SHOTS[1].a = q('b1a'); if (q('b1b')) SHOTS[1].b = q('b1b'); }
  SHOTS[2].a = { p: [3.9, .3, 1.85], l: [.1, 1.45, .9], f: 46 }; SHOTS[2].b = { p: [3.65, .28, 1.75], l: [.1, 1.47, .85], f: 47 };
}
function cutCam(u) {
  let i = SHOTS.findIndex(s => u < s.end); if (i < 0) i = SHOTS.length - 1;
  const s = SHOTS[i], st = i ? SHOTS[i - 1].end : 0, k = Math.min(1, (u - st) / (s.end - st)), e = k * k * (3 - 2 * k) * .6 + k * .4;
  const L = (p, q) => p.map((v, j) => v + (q[j] - v) * e);
  cam.position.set(...L(s.a.p, s.b.p)); cam.fov = s.a.f + (s.b.f - s.a.f) * e; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(...L(s.a.l, s.b.l));
  // the GIF trims the top 42 px (334x188): the broadside and grille shots shift their picture down so the logo and the G plate stay in frame
  const lift = [+(P.get('lift0') || 0), +(P.get('lift1') || 30), +(P.get('lift2') || 22), +(P.get('lift3') || 0)][i];
  if (lift) cam.setViewOffset(W, H, 0, -lift, W, H); else cam.clearViewOffset();
}
window.draw = (t, u = 0) => {
  if (CUTS) cutCam(u);
  if (SWEEP) placeCam(u);
  if (ARC) arcCam(u);
  const off = t * LOOP;
  const offG = u * LOOP * Math.max(1, +(P.get('wl') || 1));
  movers.forEach(m => { m.o.position.x = ((m.base - (m.gif ? offG : off * (m.k || 1))) % m.span + m.span * 1.5) % m.span - m.span * .6; if (m.gate) m.o.visible = m.o.position.x < m.o.userData.gate; });
  wheels.forEach(w => { w.rotation.z = -t * 9.2 * 2 * Math.PI; });
  spinners.forEach(p => { p.rotation.y = -t * 9.2 * 2 * Math.PI; });
  body.position.y = TR ? 0 : Math.sin(t * 2 * Math.PI * 4) * .006;
  asphaltTex.offset.x = (t * LOOP / 10) % 1;
  scrollers.forEach(tx => { tx.offset.x = (t * LOOP) % 1; });
  if (TR) document.querySelectorAll('#shade line').forEach((l, i) => l.setAttribute('stroke-dashoffset', (t * 32 * 4 + (i >> 1) * 9).toFixed(2)));
  if (FX) FX(t);
  if (cubeCam2 && rearChrome.length) { rearChrome.forEach(m => m.visible = false); cubeCam2.position.y = .62 + body.position.y; cubeCam2.update(renderer, scene); rearChrome.forEach(m => m.visible = true); }
  if (cubeCam) { rig.visible = false; cubeCam.position.y = 1.4 + body.position.y; cubeCam.update(renderer, scene); rig.visible = true; }
  effect.render(scene, cam);
  return true;
};
const loader = new THREE.TextureLoader();
const loadTex = (u) => new Promise((res) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }));
const decal = (tex, w, h, x, y, z, rotY = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), noOutline(new THREE.MeshToonMaterial({ map: tex, gradientMap: GM, transparent: true, alphaTest: .5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: NIGHT ? .18 : .05 })));
  m.position.set(x, y, z); m.rotation.y = rotY; m.receiveShadow = true; body.add(m); return m;
};
Promise.all([MODEL === '579pb' ? load579() : MODEL === '389pb' ? loadPB() : MODEL === '389obj' ? new Promise(res => new OBJLoader().load('models/classic.obj', o => { buildClassic(o); res(); })) : MODEL === '389ln' ? new Promise(res => new OBJLoader().load('models/longnose.obj', o => { buildLongnose(o); res(); })) : MODEL === '389w' ? new Promise(res => new OBJLoader().load('models/' + (P.get('w900') || 'w900.obj'), o => { buildW900(o); res(); })) : MODEL === 'pb' ? new Promise(res => new OBJLoader().load('models/pbsmall.obj', o => { buildSmall(o); res(); })) : MODEL === '389' ? new Promise(res => new OBJLoader().load('models/kit.obj', o => SLEEPER ? new OBJLoader().load('models/bed.obj', b => { buildKit(o, b); res(); }) : (buildKit(o), res()))) : null, loadTex('brand/logo-white.png'), loadTex(BODYC === 0xC82127 ? 'brand/gmark-black.png' : 'brand/gmark.png'), loadTex('brand/logo-tarp.png'), loadTex('brand/dot-dark.png')]).then(([, logoW, gmark, logoP, dotDark]) => {
  if (logoSpot.kind) {
    const tex = logoSpot.kind === 'primary' ? logoP : logoW, LW = logoSpot.w, LH = LW * tex.image.height / tex.image.width;
    const zz = TRAILER === 'reefer' ? 1.3 : TRAILER === 'conestoga' ? 1.302 : 1.275;   // conestoga: in front of the ribs
    decal(tex, LW, LH, logoSpot.x, logoSpot.y, zz);
    decal(tex, LW, LH, logoSpot.x, logoSpot.y, -zz, Math.PI);
  }
  if (MODEL === '389') { const k = WR / 26.7, gh = 6.6 * k; decal(gmark, gh * (1873 / 1951), gh, (154.05 - 116.6) * k, (57.6 + 39.4) * k, 0, Math.PI / 2); }   // G badge on the grille top
  if (MODEL === '389' && SLEEPER) {   // KINGPIN logo on both sleeper sides, always the black + red logo (black/red logo on the white truck, white logo otherwise)
    const k = WR / 26.7, tex = logoP, LW = 1.2, LH = LW * tex.image.height / tex.image.width;
    const sx = -(35 + 116.6) * k, sy = (76 + 39.4) * k, sz = 54.2 * k + .014;
    decal(tex, LW, LH, sx, sy, sz); decal(tex, LW, LH, sx, sy, -sz, Math.PI);
  }
  if (MODEL === '389pb') {   // KINGPIN logo on both sleeper sides, always the black + red logo
    const tex = logoP, LW = +(P.get('slw') || 1.55), LH = LW * tex.image.height / tex.image.width;   // as big as the sleeper side allows
    const sx = -(-.38 + 3.649), sy = +(P.get('sly') || 2.3);
    // projected onto the sleeper skin itself and lit like the paint (shading bands + shadows), so it reads as painted on, not a sticker
    rig.updateMatrixWorld(true);
    const skins = pbAll.filter(m => /^truck:c_[bc]_piece/.test(m.name) && m.parent && m.material === M.body);
    const lm = noOutline(new THREE.MeshToonMaterial({ map: tex, gradientMap: GM, transparent: true, alphaTest: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    [1, -1].forEach(sd => {
      const pos = new THREE.Vector3(sx, sy + body.position.y, sd * 1.2), rot = new THREE.Euler(0, sd > 0 ? 0 : Math.PI, 0);
      skins.forEach(sk => { const g = new DecalGeometry(sk, pos, rot, new THREE.Vector3(LW, LH, .24));
        if (!g.attributes.position.count) return;
        const d = new THREE.Mesh(g, lm); d.receiveShadow = true; d.applyMatrix4(new THREE.Matrix4().copy(body.matrixWorld).invert()); body.add(d); });
    });
  }
  if (MODEL === '389pb' && PB_USE.includes('grill01') && !P.get('badge')) { const gh = .14; decal(gmark, gh * (1873 / 1951), gh, -(-4.451 - .02 + 3.649) + .027, 1.363 + .47, 0, Math.PI / 2); }   // G on the grille-top plate
  if (MODEL === '579pb' && !P.get('nologo')) {   // black + red KINGPIN logo projected onto both cab doors, lit like the paint
    const tex = logoP, LW = +(P.get('slw') || .853), LH = LW * tex.image.height / tex.image.width;   // on the cab door, under the door window (Alex)
    const sx = -.80 - LW / 2, sy = 1.46 + LH / 2;   // bottom-right (front-bottom) corner pinned at x -0.80, y 1.46 on the door (Alex), half size
    rig.updateMatrixWorld(true);
    const skins = p579All.filter(m => m.material === M.body && m.parent);   // the door is its own body piece
    const lm = noOutline(new THREE.MeshToonMaterial({ map: tex, gradientMap: GM, transparent: true, alphaTest: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    [1, -1].forEach(sd => {
      const pos = new THREE.Vector3(sx, sy + body.position.y, sd * 1.15), rot = new THREE.Euler(0, sd > 0 ? 0 : Math.PI, 0);   // the door curves in to z ~1.0
      (skins.length ? skins : p579All.filter(m => m.material === M.body)).forEach(sk => { const g = new DecalGeometry(sk, pos, rot, new THREE.Vector3(LW, LH, .5));
        if (!g.attributes.position.count) return;
        const d = new THREE.Mesh(g, lm); d.receiveShadow = true; d.applyMatrix4(new THREE.Matrix4().copy(body.matrixWorld).invert()); body.add(d); });
    });
  }
  if (MODEL === '579pb' && !P.get('nodot')) {   // USDOT / MC / VIN stacked on the side panel behind the door (VIN is a mock number); black letters, small white outline
    const tex = dotDark;   // always black letters with a small white outline (Alex)   // Novecento Sans Wide DemiBold, pre-rendered by tools/make_dot_text.py
    const DW = +(P.get('dotw') || .853 * 26 / 30),   // logo = 30 in at this scale; 'usdot 3317746' spans 26 in
      DH = DW * tex.image.height / tex.image.width, dx = +(P.get('dotx') || -2.71), dy = +(P.get('doty') || 1.14 + .853 * 10 / 30 + DH / 2);   // VIN bottom 10 in above the panel's bottom edge (y 1.14)
    const dm = noOutline(new THREE.MeshToonMaterial({ map: tex, gradientMap: GM, transparent: true, alphaTest: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    rig.updateMatrixWorld(true);
    const skins = p579All.filter(m => m.material === M.body && m.parent);
    [1, -1].forEach(sd => {
      const pos = new THREE.Vector3(sd > 0 ? dx : dx, dy + body.position.y, sd * 1.15), rot = new THREE.Euler(0, sd > 0 ? 0 : Math.PI, 0);
      skins.forEach(sk => { const g = new DecalGeometry(sk, pos, rot, new THREE.Vector3(DW, DH, .5)); if (!g.attributes.position.count) return;
        const d = new THREE.Mesh(g, dm); d.receiveShadow = true; d.applyMatrix4(new THREE.Matrix4().copy(body.matrixWorld).invert()); body.add(d); });
    });
  }
  if (MODEL === '579pb' && G579) { let lw = G579.w * .84, lh = lw * logoP.image.height / logoP.image.width; if (lh > G579.h * .8) { lh = G579.h * .8; lw = lh * logoP.image.width / logoP.image.height; }
    decal(logoP, lw, lh, G579.x + .006, G579.y, 0, Math.PI / 2); }   // full KINGPIN logo inside the grille oval (Alex)
  const GH = .44, GW = GH * (1873 / 1951);
  const DX = MODEL === '579' ? -1.6 : MODEL === 'pb' ? -1.705 : MODEL === '389' ? -1.5 : MODEL === '389w' ? -1.82 : MODEL === '389ln' ? -2.05 : MODEL === '389obj' ? -1.58 : MODEL === '389pb' ? -1.7 : -2.27, DY = MODEL === '579' ? 1.72 : MODEL === 'pb' ? 1.16 : MODEL === '389' ? 1.5 : MODEL === '389w' ? 1.24 : MODEL === '389ln' ? 1.42 : MODEL === '389obj' ? 1.36 : MODEL === '389pb' ? 1.48 : 1.53, DZ = MODEL === '579' ? 1.252 : MODEL === 'pb' ? .692 : MODEL === '389' ? .884 : MODEL === '389w' ? .862 : MODEL === '389ln' ? 1.248 : MODEL === '389obj' ? 1.093 : MODEL === '389pb' ? 1.188 : 1.022;
  if (MODEL !== '389pb' && MODEL !== '579pb') {   // G mark on both doors (not on the 389 mod truck: Alex removed it)
    decal(gmark, GW, GH, DX, DY, DZ);
    decal(gmark, GW, GH, DX, DY, -DZ, Math.PI);
  }
  window.ready = true; draw(0);
});
