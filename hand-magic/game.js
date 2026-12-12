// 手勢魔法 試玩：手機前鏡頭抓手（MediaPipe），帶動綁好骨架的 3D 手，
// 握拳→張開丟火球（fire-fx），比食指放雷電（storm-energy），軌道式自動前進打三波羅東元。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createFireFX, FIRE_LIGHTS_GLSL, GROUND_HEAT_GLSL, TNOISE_GLSL } from './fire-fx.mjs';
import { createStormEnergy } from './storm-energy.mjs';

const V3 = THREE.Vector3;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------ renderer, scene, effects
const canvas = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('capture') });
const FOG = new THREE.Color(0.017, 0.0158, 0.016);
renderer.setClearColor(FOG, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.03, 220);
scene.add(camera);
const fx = createFireFX(THREE, { renderer, scene, camera, seed: 23 });
const storm = createStormEnergy(THREE, { renderer, scene, camera, seed: 5 });
fx.options.shake = reduceMotion ? 0 : 0.6; fx.options.fisheye = reduceMotion ? 0 : 0.5;
if (reduceMotion) fx.options.flashes = 'safe';
storm.options.shake = 0; storm.options.fisheye = 0;

// sky (from the fire skill demo): slate night haze, warmed only right over the fire
const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), new THREE.ShaderMaterial({
  uniforms: { uFog: { value: new V3(FOG.r, FOG.g, FOG.b) }, uTime: fx.uniforms.uTime, tNoise: fx.uniforms.tNoise, ...fx.lightUniforms },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }`,
  fragmentShader: TNOISE_GLSL + `
    uniform vec3 uFog; uniform float uTime; uniform vec3 uLightPos[8]; uniform vec3 uLightCol[8]; varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir);
      float h = clamp(d.y, -.2, 1.);
      vec3 col = mix(uFog, vec3(.0034, .0036, .0047), smoothstep(-.01, .32, h));
      vec2 q = d.xz / (d.y + .22);
      vec2 wq = q * .55 + tn(vec3(q * .35, 3.)).xy * .6;
      float cl = tfbm3(vec3(wq + uTime * .006, uTime * .01)) * .5 + .5;
      float haze = smoothstep(.42, .78, cl) * smoothstep(-.02, .25, h);
      col += vec3(.0024, .0026, .0033) * haze * (1. - .5 * smoothstep(.3, .8, h));
      vec3 glow = vec3(0.);
      for (int i = 0; i < 8; i++) {
        vec3 L = uLightPos[i] - cameraPosition; float dist = length(L) + .5; float c = max(dot(d, L / dist), 0.);
        glow += uLightCol[i] * (pow(c, 24.) * .0018 + pow(c, 4.) * .0007) / (1. + dist * .05);
      }
      col += glow * (.2 + .5 * haze) * (1. - smoothstep(.05, .45, h));
      gl_FragColor = vec4(col, 1.);
    }`,
  side: THREE.BackSide, depthWrite: false,
}));
sky.renderOrder = -10; sky.frustumCulled = false;
scene.add(sky);

// ground: Poly Haven "Burned Ground 01" by Rob Tuytel (CC0), lit by the fire's lights plus one blue bolt light
const texLoader = new THREE.TextureLoader();
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const groundU = { tDiff: { value: null }, tNor: { value: null }, tArm: { value: null }, uMaps: { value: 0 }, uBolt: { value: new THREE.Vector4(0, -50, 0, 0) } };
let mapsLeft = 3;
function groundMap(file, srgb) {
  return texLoader.load('ground/' + file, (t) => { if (--mapsLeft === 0) groundU.uMaps.value = 1; }, undefined, () => {});
}
for (const [k, f, s] of [['tDiff', 'burned_ground_01_diff_1k.jpg', true], ['tNor', 'burned_ground_01_nor_gl_1k.jpg', false], ['tArm', 'burned_ground_01_arm_1k.jpg', false]]) {
  const t = groundMap(f, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, maxAniso);
  t.colorSpace = s ? THREE.SRGBColorSpace : THREE.NoColorSpace; groundU[k].value = t;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: { ...fx.lightUniforms, ...fx.heatUniforms, ...groundU, uFog: sky.material.uniforms.uFog, uTime: fx.uniforms.uTime, tNoise: fx.uniforms.tNoise },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: TNOISE_GLSL + FIRE_LIGHTS_GLSL + GROUND_HEAT_GLSL + `
    uniform vec3 uFog; uniform float uMaps, uTime; uniform vec4 uBolt; uniform sampler2D tDiff, tNor, tArm; varying vec3 vW;
    vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .103, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
    float lumps(vec2 p, float fade){ return tn(vec3(p * 7., 31.)).x * .5 + tn(vec3(p * 15., 47.)).y * .32 * fade; }
    void main(){
      vec2 p = vW.xz;
      float fw = length(fwidth(p));
      vec4 m4 = tn(vec3(p * .25, 8.1));
      float mB = smoothstep(.44, .56, m4.x * .5 + .5);
      mat2 M = mat2(.8, .6, -.6, .8);
      vec2 uvA = p / 1.6, uvB = M * p / 1.3 + vec2(.31, .67);
      vec3 dif = mix(texture2D(tDiff, uvA).rgb, texture2D(tDiff, uvB).rgb, mB);
      vec3 arm = mix(texture2D(tArm, uvA).rgb, texture2D(tArm, uvB).rgb, mB);
      vec3 nA = texture2D(tNor, uvA).xyz * 2. - 1., nB = texture2D(tNor, uvB).xyz * 2. - 1.;
      nB.xy = transpose(M) * nB.xy;
      vec3 nm = mix(nA, nB, mB);
      dif = mix(vec3(.08), dif, uMaps); arm = mix(vec3(.6, .9, 0.), arm, uMaps); nm = mix(vec3(0., 0., 1.), nm, uMaps);
      float lum = dot(dif, vec3(.2126, .7152, .0722));
      float ao = arm.r, macro = m4.y * .5 + .5;
      vec4 f4 = tn(vec3(p * .6, 12.)), g4 = tn(vec3(p * 3.5, 21.));
      vec2 hb = groundHeat(p); float heat = hb.x, burn = min(hb.y, 1.);
      float fwm = min(length(dFdx(p)), length(dFdy(p)));
      float far = smoothstep(.03, .09, fwm);
      float needle = smoothstep(.12, .3, lum);
      vec3 alb = vec3(.03, .029, .028) * (.45 + 1.1 * smoothstep(.0, .14, lum)) * (.8 + .4 * smoothstep(-.5, .6, g4.x));
      alb = mix(alb, vec3(.018, .017, .016), needle * .6);
      alb *= .8 + .4 * macro;
      alb = mix(alb, vec3(.055, .054, .052), smoothstep(.64, .86, f4.x * .5 + .5) * .35 * (1. - burn));
      alb *= 1. - burn * .3;
      float lf = 1. - smoothstep(.006, .02, fwm), lv = 1. - smoothstep(.02, .06, fwm);
      float e = .006, h0 = lumps(p, lf);
      vec2 lg = vec2(lumps(p + vec2(e, 0.), lf) - h0, lumps(p + vec2(0., e), lf) - h0) / e;
      alb *= mix(1., .5 + .95 * smoothstep(-.45, .45, h0), lv);
      vec3 N = normalize(vec3(nm.x * 1.2 - lg.x * .035 * lv, nm.z, nm.y * 1.2 - lg.y * .035 * lv));
      vec3 V = normalize(cameraPosition - vW);
      float cav = mix(1., .45 + .9 * smoothstep(-.4, .4, h0), lv);
      vec3 col = alb * vec3(.09, .093, .11) * mix(.4, 1., ao) + fireLight(vW, N, V, alb, .97) * mix(.55, 1.15, ao) * cav;
      // the bolt's own cold light
      vec3 Lb = uBolt.xyz - vW; float db = length(Lb);
      col += alb * vec3(.3, .42, 1.) * uBolt.w * max(dot(N, Lb / db), 0.) * (.6 + .4 * ao) / (1. + 2.6 * db * db) * 9.;
      float pocket = smoothstep(.034, .012, lum) * smoothstep(.6, .44, ao);
      float br = smoothstep(.3, .95, tn(vec3(p * 2.1, uTime * .2)).z * .5 + .5);
      float hot = heat * (.75 + .5 * macro);
      float crease = smoothstep(.56, .42, ao) * (1. - needle);
      float g = pocket * (.07 * br + hot * 1.3 * (.45 + .55 * br)) + needle * smoothstep(.5, 1.2, hot) * (.35 + .65 * br) * .9 + hot * .012
              + crease * smoothstep(.12, .6, hot) * (.3 + .7 * br) * .22;
      float run = smoothstep(.56, .78, tn(vec3(p * 5.5, uTime * .12 + 4.)).x * .5 + .5);
      g += smoothstep(.2, .34, lum) * run * (burn * .55 + smoothstep(.05, .5, heat) * 1.6) * (.4 + .6 * br) * (1. - far) * 1.1;
      g *= 1. - smoothstep(.004, .02, fw) * .5;
      col += vec3(.75, .1, .012) * g + vec3(1.3, .38, .07) * g * g * .45;
      vec2 gc = p * 13.; vec2 ci = floor(gc);
      vec2 eh = hash22(ci + 13.); float e1 = eh.x, e2 = eh.y;
      float rr = length(fract(gc) - .5 - (eh - .5) * .6) / 13.;
      float sz = .0035 + .005 * e2, aa = max(fwm * .7, 1e-4), szp = max(sz, fwm * .55);
      float dotm = (1. - smoothstep(szp - aa, szp + aa, rr)) * min(1., sz / szp);
      float want = .03 + .22 * burn + .5 * smoothstep(.0, .6, heat);
      float on = step(e1 * .7 + e2 * .3, want * .55);
      col += vec3(1.2, .24, .035) * dotm * on * (.55 + .45 * sin(uTime * (1.3 + 2.7 * e1) + e2 * 40.)) * (1. - smoothstep(.06, .14, fwm)) * (.7 + 1.6 * e2);
      float d = length(vW.xz - cameraPosition.xz);
      col = mix(col, uFog, 1. - exp(-d * .035));
      gl_FragColor = vec4(col, 1.);
    }`,
}));
ground.frustumCulled = false;
scene.add(ground);

// light for the hand model (MeshStandardMaterial): a cool night fill plus a warm light that follows fire
scene.add(new THREE.HemisphereLight(0x9fb0d8, 0x2a1d14, 1.1));
const key = new THREE.DirectionalLight(0xd8e0ff, 1.1); key.position.set(-0.6, 1.4, 0.8); camera.add(key); camera.add(key.target); key.target.position.set(0, 0, -1);
const warm = new THREE.PointLight(0xff8a3c, 0, 2.5, 2); camera.add(warm);
const cold = new THREE.PointLight(0x9cb6ff, 0, 3, 2); camera.add(cold);

// ------------------------------------------------------------------ size and adaptive resolution
let quality = isMobile ? 1 : Math.min(devicePixelRatio, 1.5);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(quality); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 72 : 60; camera.updateProjectionMatrix();
  fx.setSize(w * quality, h * quality, quality);
  storm.setSize(w * quality, h * quality, quality);
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ the hands
const HAND_SCALE = 0.36;            // model: wrist to fingertip 0.5 units ≈ 18 cm
const MM_R = new THREE.Matrix4().makeBasis(new V3(-1, 0, 0), new V3(0, 0, -1), new V3(0, 1, 0)).transpose();
const MM_L = new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3(0, 0, -1), new V3(0, 1, 0)).transpose();
const hands = [];                   // [right, left]
const FINGER_BONES = ['f0', 'f1', 'f2', 'f3', 'f4'];
function makeHand(src, left) {
  const root = new THREE.Group();          // wrist, in camera space
  const model = left ? SkeletonUtils.clone(src) : src;
  model.position.set(0, 0, 0.5);           // the 'hand' bone (wrist) sits at z = -0.5 in the model
  if (left) model.scale.x = -1;
  const inner = new THREE.Group(); inner.scale.setScalar(HAND_SCALE); inner.add(model); root.add(inner);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) {
      o.frustumCulled = false;
      if (o.material) { o.material = o.material.clone(); o.material.envMapIntensity = 0; o.material.roughness = Math.max(0.55, o.material.roughness ?? 0.6); }
    }
  });
  camera.add(root);
  root.visible = false;
  const H = {
    left, root, inner, bones, visible: false, seen: 0,
    curl: new Float32Array(15), curlT: new Float32Array(15), thumb: 0, thumbT: 0,
    pos: new V3(), posT: new V3(), quat: new THREE.Quaternion(), quatT: new THREE.Quaternion(),
    gesture: 'none', cand: 'none', candN: 0, charge: null, lastBolt: -9, aim: new THREE.Vector2(), aimT: new THREE.Vector2(),
  };
  hands.push(H);
  return H;
}
const _rx = new THREE.Quaternion(), _ry = new THREE.Quaternion(), _X = new V3(1, 0, 0), _Y = new V3(0, 1, 0);
function applyFingers(H, dt) {
  const k = 1 - Math.exp(-dt * 22);
  for (let i = 0; i < 15; i++) H.curl[i] += (H.curlT[i] - H.curl[i]) * k;
  H.thumb += (H.thumbT - H.thumb) * k;
  for (let f = 0; f < 4; f++) for (let j = 0; j < 3; j++) {
    const b = H.bones[`f${f}${j}`]; if (!b) continue;
    b.quaternion.setFromAxisAngle(_X, -H.curl[f * 3 + j]);
  }
  const t = H.thumb;
  const b0 = H.bones.f40, b1 = H.bones.f41, b2 = H.bones.f42;
  if (b0) { _ry.setFromAxisAngle(_Y, -t * 0.55); _rx.setFromAxisAngle(_X, -t * 0.45); b0.quaternion.copy(_ry).multiply(_rx); }
  if (b1) b1.quaternion.setFromAxisAngle(_X, -H.curl[12 + 1]);
  if (b2) b2.quaternion.setFromAxisAngle(_X, -H.curl[12 + 2]);
}
// preset poses for touch play: [index, middle, ring, pinky] curls + thumb fold
const POSES = {
  relax: { c: [0.25, 0.3, 0.38, 0.45], t: 0.2 },
  open: { c: [0, 0, 0, 0], t: 0 },
  fist: { c: [1.35, 1.4, 1.4, 1.35], t: 0.95 },
  point: { c: [0, 1.4, 1.4, 1.35], t: 0.8 },
};
function setPose(H, name) {
  const P = POSES[name];
  for (let f = 0; f < 4; f++) { H.curlT[f * 3] = P.c[f] * 0.85; H.curlT[f * 3 + 1] = P.c[f]; H.curlT[f * 3 + 2] = P.c[f] * 0.7; }
  H.curlT[13] = P.t * 0.7; H.curlT[14] = P.t * 0.6; H.thumbT = P.t;
}
const _S = new V3(), _F = new V3(), _B = new V3(), _M = new THREE.Matrix4();
function orientFrom(H, F, B, out) {   // F: finger direction, B: back-of-hand normal (camera space)
  _F.copy(F).normalize(); _B.copy(B).addScaledVector(_F, -_B.dot(_F)).normalize();
  _S.crossVectors(_B, _F); if (H.left) _S.negate();
  _M.makeBasis(_S, _F, _B).multiply(H.left ? MM_L : MM_R);
  return out.setFromRotationMatrix(_M);
}
// world-space helpers on a hand
const _v = new V3(), _w = new V3();
function palmWorld(H, out) {           // a little in front of the palm
  out.set(0.0, -0.045, -0.085).applyQuaternion(H.root.quaternion).add(H.root.position);
  return camera.localToWorld(out);
}
function tipWorld(H, out) {
  const b = H.bones.f02; if (!b) return palmWorld(H, out);
  b.updateWorldMatrix(true, false);
  out.set(0, 0, -0.09).applyMatrix4(b.matrixWorld);   // past the last joint toward the nail
  return out;
}

// ------------------------------------------------------------------ enemies: 羅東元 paper sprites
const SP = '../sp/';
let META = {};
const tex = {};
function loadTex(name) {
  const t = texLoader.load(SP + name + '.png'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const enemies = [], slippers = [];
const planeGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
function spriteMat(t) {
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35, depthWrite: true, color: new THREE.Color(0.62, 0.6, 0.6), side: THREE.DoubleSide });
}
function setFrame(E, name) {
  if (E.frame === name) return;
  E.frame = name; E.mesh.material.map = tex[name];
  const m = META[name.replace('luo_', '')] || { pw: 332, ph: 942, ax: 0.5 };
  const h = name === 'luo_dead' ? 0.5 : E.height * (m.ph / 942);
  const w = h * m.pw / m.ph;
  E.mesh.scale.set(w, h, 1);
  E.mesh.geometry = planeGeo;
  E.ax = (m.ax ?? 0.5) - 0.5;
}
function spawnEnemy(slot, boss) {
  const E = {
    hp: boss ? 9 : 2, maxHp: boss ? 9 : 2, boss, height: boss ? 3.6 : 1.75, alive: true, dead: 0, burnt: 0,
    pos: new V3(slot.x + (slot.x > 0 ? 7 : -7), 0, slot.z), target: new V3(slot.x, 0, slot.z), enter: 0,
    throwT: R(1.6, 3.2), state: 'idle', stateT: 0, flash: 0, frame: '', ax: 0, sway: R(0, 6),
    mesh: new THREE.Mesh(planeGeo, spriteMat(tex.luo_idle)),
  };
  E.mesh.renderOrder = 2;
  scene.add(E.mesh);
  setFrame(E, 'luo_idle');
  enemies.push(E);
}
function chest(E, out) { return out.set(E.pos.x, E.height * 0.62, E.pos.z); }
function damage(E, n, kind) {
  if (!E.alive) return;
  E.hp -= n; E.flash = 1;
  if (kind === 'fire') E.burnt = Math.min(1, E.burnt + 0.5 * n);
  if (E.hp <= 0) {
    E.alive = false; E.state = 'dead'; E.stateT = 0; setFrame(E, 'luo_dead');
    score += E.boss ? 500 : 100;
    if (kind === 'bolt') fx.sparks(chest(E, _v), { count: 20, speed: [2, 6], life: [0.3, 0.8] });
  } else { E.state = 'hit'; E.stateT = 0; setFrame(E, 'luo_hit'); }
}
function throwSlipper(E) {
  const from = new V3(E.pos.x + (E.boss ? 0.9 : 0.35), E.height * 0.8, E.pos.z);
  const to = new V3(camera.position.x + R(-0.25, 0.25), camera.position.y - R(0.05, 0.3), camera.position.z);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.21), new THREE.MeshBasicMaterial({ map: tex.slipper, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: new THREE.Color(0.75, 0.75, 0.78) }));
  m.position.copy(from); m.renderOrder = 3; scene.add(m);
  const dist = from.distanceTo(to);
  slippers.push({ m, from, to, t: 0, dur: clamp(dist / 6.5, 1.3, 2.4) * (E.boss ? 0.85 : 1), spin: R(8, 14) * (Math.random() < 0.5 ? -1 : 1), alive: true, pos: from.clone() });
}
function killSlipper(S, kind) {
  if (!S.alive) return;
  S.alive = false; scene.remove(S.m);
  fx.sparks(S.pos, { count: kind === 'fire' ? 16 : 10, speed: [1.5, 4], life: [0.25, 0.6], flake: 0.4 });
  score += 20;
}

// ------------------------------------------------------------------ spells
const fireballs = [];
let boltLight = 0, boltPos = new V3();
const raycaster = new THREE.Raycaster();
function aimRay(aim) { raycaster.setFromCamera(aim, camera); return raycaster.ray; }
// the best target near the aim ray: slippers first if close to it, then enemies
function pickTarget(aim, maxDeg, preferThreat) {
  const ray = aimRay(aim);
  let best = null, bestScore = Infinity;
  const consider = (p, obj, kind, bias) => {
    _w.copy(p).sub(ray.origin); const d = _w.length(); if (d < 0.6) return;
    const ang = Math.acos(clamp(_w.dot(ray.direction) / d, -1, 1)) * 180 / Math.PI;
    if (ang > maxDeg) return;
    const s = ang + bias;
    if (s < bestScore) { bestScore = s; best = { obj, kind, p: p.clone() }; }
  };
  for (const S of slippers) if (S.alive) consider(S.pos, S, 'slipper', preferThreat ? -8 * S.t : -2);
  for (const E of enemies) if (E.alive) consider(chest(E, _v), E, 'enemy', 0);
  return best;
}
function nearestThreat() {
  let best = null, bt = -1;
  for (const S of slippers) if (S.alive && S.t > bt) { bt = S.t; best = { obj: S, kind: 'slipper', p: S.pos.clone() }; }
  if (best && bt > 0.35) return best;
  let bd = Infinity;
  for (const E of enemies) if (E.alive) { const d = E.pos.distanceTo(camera.position); if (d < bd) { bd = d; best = { obj: E, kind: 'enemy', p: chest(E, new V3()) }; } }
  return best;
}
function startCharge(H) {
  if (H.charge) return;
  palmWorld(H, _v);
  const F = fx.flame({ mode: 'ball', pos: _v, radius: 0.02, height: 0.08, temp: 1.06, light: 2.2, embers: 0.6, smoke: 0.4, smokeKind: 'wisp', swirl: 3.5, spin: 2.2, ragged: 0.45, fadeIn: 0.15 });
  fx.glint(_v, { size: 0.03, life: 0.25, intensity: 1.2 });
  H.charge = { F, t: 0 };
}
function cancelCharge(H) { if (H.charge) { H.charge.F.kill(0.25); H.charge = null; } }
function release(H) {
  const C = H.charge; if (!C) return;
  H.charge = null;
  const power = clamp(C.t / 1.2, 0.25, 1);
  const from = palmWorld(H, new V3());
  const tgt = pickTarget(H.aim, 14, false);
  const dir = new V3();
  if (tgt) dir.copy(tgt.p).sub(from).normalize(); else dir.copy(aimRay(H.aim).direction);
  C.F.radius = 0.05 + 0.08 * power; C.F.height = C.F.radius * 3.2;
  fireballs.push({ F: C.F, pos: from, vel: dir.multiplyScalar(15 + 4 * (1 - power)), power, target: tgt, life: 0 });
}
function explode(B, at) {
  const p = B.power;
  B.F.kill(0.08);
  const big = p > 0.7;
  fx.flash(at, 10 + 24 * p, 3.5, 1);
  fx.sparks(at, { count: Math.round(24 + 50 * p), speed: [2.5, 7 + 5 * p], life: [0.4, 1.1], flake: 0.25 });
  const boom = fx.flame({ mode: 'ball', pos: at, radius: 0.25 + 0.45 * p, height: 0.7 + 1.2 * p, billow: 0.85, soot: 0.9, temp: 1.15, light: 3 + 3 * p, smoke: 1.4 + 2 * p, embers: 1.5, fadeIn: 0.05, ragged: 0.4 });
  setTimeout(() => boom.kill(0.35), 260);
  const g = new V3(at.x, 0, at.z);
  if (at.y < 2.5) {
    fx.addHeat(g, 0.6 + 1.2 * p, 0.6 + 0.6 * p, { burn: 0.7, tau: 3 });
    if (big) {
      const pl = fx.flame({ mode: 'plume', pos: g, radius: 0.2 + 0.15 * p, height: 0.45 + 0.4 * p, light: 1.6, smoke: 0.7, embers: 1.2, fadeIn: 0.2 });
      setTimeout(() => pl.kill(1.2), 1600);
    }
  }
  fx.ring(at, _v.copy(camera.position).sub(at).normalize(), { radius: 1.5 + 2.5 * p, thick: 0.1, life: 0.45, amp: 0.02 + 0.015 * p });
  if (big) fx.impact({ hold: 0.06, frame: 'center', shake: 0.012, at, radius: 0.32 });
  warmKick = Math.max(warmKick, 0.6 + p);
  const radius = 0.9 + 1.6 * p;
  for (const E of enemies) if (E.alive) {
    const d = chest(E, _v).distanceTo(at);
    if (d < radius + (E.boss ? 1 : 0.3)) damage(E, d < 0.9 ? (p > 0.7 ? 3 : p > 0.4 ? 2 : 1) : 1, 'fire');
  }
  for (const S of slippers) if (S.alive && S.pos.distanceTo(at) < radius) killSlipper(S, 'fire');
}
function castBolt(H, from) {
  const tgt = pickTarget(H.aim, 18, true) || nearestThreat();
  const to = tgt ? tgt.p : aimRay(H.aim).at(14, new V3());
  // forks near the camera fill the screen, so the channel stays lean: few short forks, no fringe
  storm.bolt(from, to, { levels: 6, jag: 0.16, width: 0.022, minPx: 2.2, intensity: 1.5, life: 4, hold: true, branches: 0.4, twigK: 0.35, twigs: 1, forkLen: 0.45, fringe: 0.25, leader: 0.05, hit: false });
  // a few short arcs crawling at the target
  for (let k = 0; k < 2; k++) storm.bolt(to, _w.copy(to).add(new V3(R(-0.5, 0.5), R(-0.4, 0.3), R(-0.5, 0.5))), { levels: 4, width: 0.012, minPx: 1.2, intensity: 0.8, life: 3, branches: 0.3, twigs: 1, fringe: 0.2, hit: false });
  storm.sparks(to, { count: 26, speed: [2, 7], life: [0.25, 0.7] });
  boltPos.copy(to); boltLight = 1;
  fx.ring(to, _v.copy(camera.position).sub(to).normalize(), { radius: 1.2, thick: 0.06, life: 0.3, amp: 0.012 });
  if (tgt) { if (tgt.kind === 'slipper') killSlipper(tgt.obj, 'bolt'); else damage(tgt.obj, 1, 'bolt'); }
}

// ------------------------------------------------------------------ gestures from MediaPipe landmarks
let landmarker = null, video = $('video'), lastVideoTime = -1, camOn = false;
// the phone's front camera hands us a mirrored picture (tested on the player's phone); ?raw switches back
// Two switches the player can flip live (saved on the phone), because front cameras differ:
//   flipPos: the hand moves the wrong way left/right on screen
//   flipGeo: the hand shows its palm where its back should be (looks like the other hand)
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} } };
let flipPos = store.get('hm.flipPos2', false), flipGeo = store.get('hm.flipGeo', false);
const MX = (x) => flipPos ? x : 1 - x;              // screen x from a landmark's x
const lmCanvas = $('lm'), lmCtx = lmCanvas.getContext('2d');
const toU = (p, out) => out.set(flipGeo ? p.x : -p.x, -p.y, p.z);   // MediaPipe → user's eye frame
const A = Array.from({ length: 21 }, () => new V3());
const _a = new V3(), _b = new V3(), _c = new V3();
function angleAt(p0, p1, p2) {                                // bend at p1 between p0→p1 and p1→p2
  _a.subVectors(p1, p0).normalize(); _b.subVectors(p2, p1).normalize();
  return Math.acos(clamp(_a.dot(_b), -1, 1));
}
// One Euro filter: smooths hard when the hand is still (kills the shake), follows quickly when it moves
class OneEuro {
  constructor(minCut, beta, dCut = 1) { this.minCut = minCut; this.beta = beta; this.dCut = dCut; this.x = null; this.dx = 0; this.t = 0; }
  static a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  f(x, t) {
    if (this.x === null || t - this.t > 0.5) { this.x = x; this.dx = 0; this.t = t; return x; }
    const dt = Math.max(1e-3, t - this.t); this.t = t;
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.a(this.dCut, dt) * (dx - this.dx);
    this.x += OneEuro.a(this.minCut + this.beta * Math.abs(this.dx), dt) * (x - this.x);
    return this.x;
  }
}
const filt = (n, c, b) => Array.from({ length: n }, () => new OneEuro(c, b));
const FLT = { uv: filt(2, 0.7, 4), d: filt(1, 0.8, 0.6), F: filt(3, 1.0, 1.2), S: filt(3, 1.0, 1.2), curl: filt(15, 1.8, 0.8), thumb: filt(1, 1.8, 0.8) };
function readHand(H, lm, wl, dt) {
  const ts = performance.now() / 1000;
  for (let i = 0; i < 21; i++) toU(wl[i], A[i]);
  // finger bends
  _c.subVectors(A[9], A[0]).normalize();                      // palm direction
  const chains = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const ext = [];
  chains.forEach((c, f) => {
    _a.subVectors(A[c[1]], A[c[0]]).normalize();
    H.curlT[f * 3] = clamp(Math.acos(clamp(_a.dot(_c), -1, 1)) * 1.1, 0, 1.6);
    H.curlT[f * 3 + 1] = clamp(angleAt(A[c[0]], A[c[1]], A[c[2]]), 0, 1.8);
    H.curlT[f * 3 + 2] = clamp(angleAt(A[c[1]], A[c[2]], A[c[3]]), 0, 1.5);
    const far = A[c[3]].distanceTo(A[0]) > A[c[1]].distanceTo(A[0]) * 1.25;
    _b.subVectors(A[c[3]], A[c[1]]).normalize();
    ext.push(far && _a.dot(_b) > 0.55);
  });
  H.curlT[13] = clamp(angleAt(A[1], A[2], A[3]) * 1.2, 0, 1.2);
  H.curlT[14] = clamp(angleAt(A[2], A[3], A[4]) * 1.2, 0, 1.3);
  H.thumbT = FLT.thumb[0].f(clamp(1.6 - A[4].distanceTo(A[17]) / A[0].distanceTo(A[9]) * 1.1, 0, 1), ts);
  for (let i = 0; i < 15; i++) H.curlT[i] = FLT.curl[i].f(H.curlT[i], ts);
  // orientation: fingers along wrist→middle knuckle, thumb side along pinky→index knuckle
  _F.subVectors(A[9], A[0]).normalize();
  _S.subVectors(A[5], A[17]).normalize();
  _F.set(FLT.F[0].f(_F.x, ts), FLT.F[1].f(_F.y, ts), FLT.F[2].f(_F.z, ts));
  _S.set(FLT.S[0].f(_S.x, ts), FLT.S[1].f(_S.y, ts), FLT.S[2].f(_S.z, ts));
  _B.crossVectors(_F, _S); if (H.left) _B.negate();
  orientFrom(H, _F, _B, H.quatT);
  // position: the wrist on screen, a little gain so the edges are reachable
  // the palm's centre (wrist and four knuckles) is far steadier than any single point
  let cx = 0, cy = 0; for (const i of [0, 5, 9, 13, 17]) { cx += lm[i].x / 5; cy += lm[i].y / 5; }
  const pu = FLT.uv[0].f(clamp((MX(cx) - 0.5) * 1.35 + 0.5, 0, 1), ts), pv = FLT.uv[1].f(clamp((cy - 0.5) * 1.35 + 0.5, 0, 1), ts);
  const u = pu, v = pv;
  const size = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
  const d = FLT.d[0].f(clamp(0.48 * (0.16 / Math.max(size, 0.04)) ** 0.35, 0.36, 0.62), ts);
  const th = Math.tan(camera.fov * Math.PI / 360);
  H.posT.set((u * 2 - 1) * th * camera.aspect * d * 0.9, -(v * 2 - 1) * th * d * 0.9 - 0.04, -d);
  // gesture
  const n = ext.filter(Boolean).length;
  let g = 'none';
  if (ext[0] && !ext[1] && !ext[2]) g = 'point';
  else if (n >= 3 && ext[0] && ext[1]) g = 'open';
  else if (n === 0) g = 'fist';
  if (g === H.cand) H.candN++; else { H.cand = g; H.candN = 1; }
    // aim from the same steady palm centre (switching to the fingertip made the reticle jump)
  H.aimT.set(pu * 2 - 1, -(pv * 2 - 1) + 0.15);
  return H.candN >= 3 ? g : H.gesture;
}
function onGesture(H, g) {
  const prev = H.gesture;
  if (g === prev) return;
  H.gesture = g;
  if (g === 'fist') startCharge(H);
  else if (g === 'open' && prev === 'fist') release(H);
  else if (g !== 'fist' && H.charge && g !== 'none') cancelCharge(H);
}
function drawLandmarks(res) {
  const w = lmCanvas.width = lmCanvas.clientWidth * 2, h = lmCanvas.height = lmCanvas.clientHeight * 2;
  lmCtx.clearRect(0, 0, w, h);
  if (!res) return;
  for (const lm of res.landmarks) {
    lmCtx.fillStyle = '#ffb36b';
    for (const p of lm) { lmCtx.beginPath(); lmCtx.arc(p.x * w, p.y * h, 3, 0, 7); lmCtx.fill(); }
  }
}
async function startCamera() {
  const msg = $('msg');
  msg.textContent = '載入手部辨識中…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream; await video.play();
  } catch (e) {
    msg.textContent = '打不開鏡頭（' + (e.name || e) + '）。可以改用觸控玩。';
    return false;
  }
  try {
    const V = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const files = await V.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    try { landmarker = await V.HandLandmarker.createFromOptions(files, opts('GPU')); }
    catch { landmarker = await V.HandLandmarker.createFromOptions(files, opts('CPU')); }
  } catch (e) {
    msg.textContent = '手部辨識載入失敗，請檢查網路後重新整理。';
    return false;
  }
  $('cam').style.display = 'block';
  $('fix').style.display = 'flex';
  camOn = true;
  return true;
}
function trackHands(dt) {
  if (!landmarker || video.readyState < 2) return;
  if (video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;
  let res;
  try { res = landmarker.detectForVideo(video, performance.now()); } catch { return; }
  drawLandmarks(res);
  const seen = [false, false];
  (res.landmarks || []).forEach((lm, i) => {
    const label = res.handednesses?.[i]?.[0]?.categoryName || res.handedness?.[i]?.[0]?.categoryName;
    // one hand only, always drawn as the right hand: the camera's left/right labels were unreliable
    const H = hands[0]; if (seen[0]) return;
    seen[0] = true;
    const g = readHand(H, lm, res.worldLandmarks[i], dt);
    H.seen = 0.35;
    onGesture(H, g);
  });
  $('camtxt').textContent = seen[0] || seen[1] ? (hands.filter((h) => h.seen > 0).map((h) => ({ point: '指人', open: '張開', fist: '握拳', none: '…' })[h.gesture]).join('／')) : '找手中…';
}

// ------------------------------------------------------------------ touch / mouse play
let touchMode = false, pointerDown = false;
const touchAim = new THREE.Vector2(0, 0.1);
function toNdc(e) { return touchAim.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }
canvas.addEventListener('pointerdown', (e) => {
  if (!playing || camOn) return;
  pointerDown = true; toNdc(e);
  const H = hands[0]; H.gesture = 'fist'; setPose(H, 'fist'); startCharge(H);
});
addEventListener('pointermove', (e) => { if (playing && !camOn) toNdc(e); });
addEventListener('pointerup', () => {
  if (!pointerDown) return; pointerDown = false;
  const H = hands[0]; H.gesture = 'open'; setPose(H, 'open'); release(H);
  setTimeout(() => { if (H.gesture === 'open') { H.gesture = 'none'; setPose(H, 'relax'); } }, 350);
});
$('boltBtn').addEventListener('pointerdown', (e) => {
  e.stopPropagation(); if (!playing) return;
  const H = hands[0]; cancelCharge(H); H.gesture = 'point'; setPose(H, 'point');
  setTimeout(() => castBolt(H, tipWorld(H, new V3())), 90);
  setTimeout(() => { if (H.gesture === 'point') { H.gesture = 'none'; setPose(H, 'relax'); } }, 450);
});
addEventListener('keydown', (e) => { if (e.key === 'e' || e.key === ' ') $('boltBtn').dispatchEvent(new PointerEvent('pointerdown')); });
const _fakeQ = new THREE.Quaternion();
function touchHand(H, dt) {
  H.aimT.copy(touchAim);
  const th = Math.tan(camera.fov * Math.PI / 360);
  const d = 0.46;
  const ax = clamp(touchAim.x, -1, 1), ay = clamp(touchAim.y, -1, 1);
  H.posT.set(th * camera.aspect * d * (0.5 + 0.18 * ax), th * d * (-0.62 + 0.2 * ay), -d);
  _F.set(ax * 0.35 - 0.12, 0.35 + ay * 0.3, -1);
  _B.set(0.25, 1, 0.55);
  if (H.gesture === 'open') { _F.set(ax * 0.3, 0.9 + ay * 0.2, -0.6); _B.set(0, 0.3, 1); }   // push: palm toward the target
  orientFrom(H, _F, _B, H.quatT);
  H.seen = 1;
}

// ------------------------------------------------------------------ game flow: rail stops and waves
const STOPS = [0, -16, -32];
const WAVES = [
  [{ x: -2.4, z: -9 }, { x: 0.6, z: -11.5 }, { x: 3, z: -8.5 }],
  [{ x: -3.4, z: -8 }, { x: -1, z: -12 }, { x: 1.6, z: -9.5 }, { x: 3.8, z: -12.5 }],
  [{ x: -3.2, z: -8.5 }, { x: 3.2, z: -8.5 }, { x: 0, z: -16, boss: true }],
];
let playing = false, wave = -1, railT = 0, railFrom = 0, railTo = 0, phase = 'idle', phaseT = 0, hp = 5, score = 0, warmKick = 0, coldKick = 0;
const EYE = 1.6;
function banner(text, ms = 1400) { const b = $('banner'); b.textContent = text; b.classList.add('show'); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('show'), ms); }
function drawHp() { $('hp').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < hp ? '' : 'off'}"></i>`).join(''); }
function startWave(i) {
  wave = i; phase = 'fight'; phaseT = 0;
  const z0 = STOPS[i];
  const squeeze = clamp(camera.aspect * 1.25, 0.42, 1);      // a portrait phone sees a narrower slice
  WAVES[i].forEach((s, k) => setTimeout(() => spawnEnemy({ x: s.x * squeeze, z: z0 + s.z }, !!s.boss), 250 * k));
  $('wave').textContent = `第 ${i + 1} 波 / 共 ${WAVES.length} 波`;
  banner(i === WAVES.length - 1 ? '最後一波！' : `第 ${i + 1} 波`);
  fx.heatUniforms.uHeatRect.value.set(0, z0 - 10, 26, 26);
}
function clearEnemies() {
  for (const E of enemies) scene.remove(E.mesh); enemies.length = 0;
  for (const S of slippers) scene.remove(S.m); slippers.length = 0;
}
function newGame() {
  clearEnemies(); hp = 5; score = 0; drawHp();
  camera.position.set(0, EYE, 0); camera.rotation.set(-0.05, 0, 0);
  $('end').hidden = true; playing = true;
  startWave(0);
}
function endGame(win) {
  playing = false; phase = 'end';
  for (const H of hands) cancelCharge(H);
  $('endTitle').textContent = win ? '過關！' : '被拖鞋打倒了';
  $('endText').textContent = win ? `分數 ${score}。羅東元全部被你燒光了。` : `分數 ${score}。手放低一點、握拳久一點，火球會更大顆。`;
  setTimeout(() => { $('end').hidden = false; }, win ? 1200 : 700);
}
function hurt() {
  hp--; drawHp();
  const f = $('flashred'); f.style.opacity = 1; setTimeout(() => { f.style.opacity = 0; }, 160);
  fx.impact({ hold: 0, frame: 'none', shake: 0.014 });
  if (hp <= 0) endGame(false);
}

// ------------------------------------------------------------------ frame loop
const clock = new THREE.Clock();
let ftAcc = 0, ftN = 0;
const _q = new THREE.Quaternion(), _e = new V3();
function frame() {
  requestAnimationFrame(frame);
  const realDt = Math.min(clock.getDelta(), 0.1);
  // adaptive resolution: drop the pixel ratio if frames run long
  ftAcc += realDt; ftN++;
  if (ftN >= 90) {
    const avg = ftAcc / ftN; ftAcc = 0; ftN = 0;
    if (avg > 1 / 30 && quality > 0.55) { quality = Math.max(0.55, quality * 0.85); resize(); }
  }
  const dt = fx.update(realDt);
  storm.update(realDt);
  const t = fx.realTime;

  // rail
  if (phase === 'move') {
    phaseT += realDt;
    const k = clamp(phaseT / 3.2, 0, 1), e = ease(k);
    camera.position.z = railFrom + (railTo - railFrom) * e;
    camera.position.y = EYE + Math.sin(phaseT * 9) * 0.025 * Math.sin(k * Math.PI);
    if (k >= 1) startWave(wave + 1);
  } else if (phase === 'fight' && playing) {
    phaseT += realDt;
    if (phaseT > 1.5 && enemies.every((E) => !E.alive)) {
      if (wave >= WAVES.length - 1) endGame(true);
      else { phase = 'clear'; phaseT = 0; banner('清光了！前進！', 1200); }
    }
  } else if (phase === 'clear') {
    phaseT += realDt;
    if (phaseT > 1.4) { phase = 'move'; phaseT = 0; railFrom = camera.position.z; railTo = STOPS[wave + 1]; for (const E of enemies) scene.remove(E.mesh); enemies.length = 0; }
  }

  // hands
  if (camOn) trackHands(realDt);
  else if (playing) touchHand(hands[0], realDt);
  for (const H of hands) {
    H.seen -= realDt;
    const show = H.seen > 0 && (playing || camOn);
    if (!show && H.root.visible) { H.root.visible = false; cancelCharge(H); H.gesture = 'none'; }
    if (show && !H.root.visible) { H.root.visible = true; H.pos.copy(H.posT); H.quat.copy(H.quatT); H.aim.copy(H.aimT); }
    if (!show) continue;
    const k = 1 - Math.exp(-realDt * (camOn ? 24 : 16));
    H.pos.lerp(H.posT, k); H.quat.slerp(H.quatT, k); H.aim.lerp(H.aimT, 1 - Math.exp(-realDt * (camOn ? 22 : 14)));
    H.root.position.copy(H.pos); H.root.quaternion.copy(H.quat);
    applyFingers(H, realDt);
    if (H.charge) {
      H.charge.t += realDt;
      const c = clamp(H.charge.t / 1.2, 0, 1);
      palmWorld(H, H.charge.F.pos);
      H.charge.F.radius = 0.02 + 0.045 * ease(c) + 0.003 * Math.sin(t * 9);
      H.charge.F.height = H.charge.F.radius * 3.4;
      H.charge.F.light = 1.2 + 2.2 * c;
      warmKick = Math.max(warmKick, 0.4 + 0.8 * c);
      if (c >= 1 && Math.random() < realDt * 6) fx.sparks(H.charge.F.pos, { count: 2, speed: [0.3, 1], life: [0.3, 0.6], size: [0.002, 0.004] });
    }
    if (camOn && H.gesture === 'point' && playing && t - H.lastBolt > 0.55) { H.lastBolt = t; castBolt(H, tipWorld(H, new V3())); }
  }
  // reticle follows the right hand (or the first seen)
  const Hr = hands.find((h) => h.root.visible);
  const ret = $('reticle');
  if (Hr && playing) {
    ret.style.display = 'block';
    ret.style.left = ((Hr.aim.x + 1) / 2 * innerWidth) + 'px'; ret.style.top = ((1 - Hr.aim.y) / 2 * innerHeight) + 'px';
    ret.classList.toggle('lock', !!pickTarget(Hr.aim, Hr.gesture === 'point' ? 18 : 14, Hr.gesture === 'point'));
  } else ret.style.display = 'none';

  // fireballs
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const B = fireballs[i]; B.life += dt;
    if (B.target && (B.target.obj.alive !== false)) {
      const tp = B.target.kind === 'enemy' ? chest(B.target.obj, _v) : B.target.obj.pos;
      _w.copy(tp).sub(B.pos).normalize().multiplyScalar(B.vel.length());
      B.vel.lerp(_w, 1 - Math.exp(-dt * 6));
    }
    B.pos.addScaledVector(B.vel, dt);
    B.F.pos.copy(B.pos);
    let hit = null;
    for (const S of slippers) if (S.alive && S.pos.distanceTo(B.pos) < 0.45) hit = B.pos;
    for (const E of enemies) if (E.alive) {
      _v.set(E.pos.x, clamp(B.pos.y, 0.2, E.height * 0.95), E.pos.z);
      if (_v.distanceTo(B.pos) < (E.boss ? 0.9 : 0.42)) hit = B.pos;
    }
    if (B.pos.y < 0.1) hit = B.pos.setY(0.15);
    if (hit || B.life > 2.2) { explode(B, B.pos.clone()); fireballs.splice(i, 1); }
  }

  // enemies
  for (const E of enemies) {
    E.stateT += dt; E.flash = Math.max(0, E.flash - dt * 6);
    if (E.alive) {
      if (E.enter < 1) { E.enter = Math.min(1, E.enter + dt / 1.4); E.pos.lerpVectors(_e.set(E.target.x + (E.target.x > 0 ? 7 : -7), 0, E.target.z), E.target, ease(E.enter)); }
      if (E.state === 'hit' && E.stateT > 0.4) { E.state = 'idle'; setFrame(E, 'luo_idle'); }
      if (E.state === 'throw' && E.stateT > 0.45) { E.state = 'idle'; setFrame(E, 'luo_idle'); }
      if (E.enter >= 1 && E.state === 'idle' && playing) {
        E.throwT -= dt;
        if (E.throwT < 0.45 && E.frame !== 'luo_wind') setFrame(E, 'luo_wind');
        if (E.throwT <= 0) {
          E.state = 'throw'; E.stateT = 0; setFrame(E, 'luo_throw'); throwSlipper(E);
          if (E.boss) setTimeout(() => E.alive && throwSlipper(E), 220);
          E.throwT = E.boss ? R(1.8, 2.8) : R(2.6, 4.6);
        }
      }
    }
    const bob = E.alive && E.state === 'idle' ? Math.sin(t * 2 + E.sway) * 0.015 : 0;
    E.mesh.position.set(E.pos.x, bob, E.pos.z);
    // face the camera (yaw only), the sprite's feet anchor on the spot
    const yaw = Math.atan2(camera.position.x - E.pos.x, camera.position.z - E.pos.z);
    E.mesh.rotation.set(0, yaw, 0);
    E.mesh.position.x -= Math.cos(yaw) * E.ax * E.mesh.scale.x; E.mesh.position.z += Math.sin(yaw) * E.ax * E.mesh.scale.x;
    const lit = 0.62 * (1 - 0.7 * E.burnt) + E.flash * 2.2;
    E.mesh.material.color.setRGB(lit * (1 + 0.15 * E.flash), lit * (1 - 0.1 * E.burnt), lit * (1 - 0.2 * E.burnt));
    if (!E.alive) {
      E.dead += dt;
      if (E.dead > 1.6) { E.mesh.material.opacity = Math.max(0, 1 - (E.dead - 1.6) / 0.8); E.mesh.material.alphaTest = 0.01; E.mesh.material.depthWrite = false; }
      if (E.dead > 2.4) E.mesh.visible = false;
    }
  }

  // slippers
  for (let i = slippers.length - 1; i >= 0; i--) {
    const S = slippers[i];
    if (!S.alive) { slippers.splice(i, 1); continue; }
    S.t += dt / S.dur;
    // the target moves with the camera on the rail
    S.to.set(S.to.x, S.to.y, camera.position.z);
    S.pos.lerpVectors(S.from, S.to, S.t); S.pos.y += Math.sin(S.t * Math.PI) * 0.9;
    S.m.position.copy(S.pos); S.m.lookAt(camera.position); S.m.rotateZ(t * S.spin);
    if (S.t >= 1) { S.alive = false; scene.remove(S.m); slippers.splice(i, 1); if (playing) hurt(); }
  }

  // lights on the hands and the bolt light on the ground
  warmKick *= Math.exp(-realDt * 3); boltLight *= Math.exp(-realDt * 7);
  warm.intensity = warmKick * 1.6; warm.position.set(0, -0.05, -0.35);
  cold.intensity = boltLight * 2.2; cold.position.set(0.15, 0, -0.4);
  groundU.uBolt.value.set(boltPos.x, Math.max(0.3, boltPos.y), boltPos.z, boltLight * 6);

  storm.prepare();
  fx.render();
}

// ------------------------------------------------------------------ boot
const loader = new GLTFLoader();
async function boot() {
  try { META = await (await fetch(SP + 'meta.json')).json(); } catch { META = {}; }
  for (const n of ['luo_idle', 'luo_wind', 'luo_throw', 'luo_hit', 'luo_dead', 'slipper']) tex[n] = loadTex(n);
  const gltf = await loader.loadAsync('hand.glb');
  const src = gltf.scene;
  makeHand(src, false);
  makeHand(src, true);
  for (const H of hands) setPose(H, 'relax');
  fx.warmup(); storm.warmup();
  drawHp();
  camera.position.set(0, EYE, 0); camera.rotation.set(-0.05, 0, 0);
  frame();
  if (params.has('auto')) { $('start').hidden = true; touchMode = true; $('boltBtn').style.display = 'block'; $('tip').textContent = '按住畫面蓄力，放開丟火球；右下按鈕放雷電'; newGame(); }
}
$('btnCam').onclick = async () => {
  const ok = await startCamera();
  if (!ok) return;
  $('start').hidden = true; $('tip').textContent = '握拳蓄力 → 張開丟火球　比食指 → 雷電';
  newGame();
};
$('btnTouch').onclick = () => {
  $('start').hidden = true; touchMode = true; $('boltBtn').style.display = 'block';
  $('tip').textContent = isMobile ? '按住畫面蓄力，放開丟火球；右下按鈕放雷電' : '按住滑鼠蓄力，放開丟火球；空白鍵或右下按鈕放雷電';
  newGame();
};
$('btnAgain').onclick = () => newGame();
function fixLabels() { $('fixPos').setAttribute('aria-pressed', flipPos); $('fixGeo').setAttribute('aria-pressed', flipGeo); }
$('fixPos').onclick = (e) => { e.stopPropagation(); flipPos = !flipPos; store.set('hm.flipPos2', flipPos); fixLabels(); };
$('fixGeo').onclick = (e) => { e.stopPropagation(); flipGeo = !flipGeo; store.set('hm.flipGeo', flipGeo); fixLabels(); };
fixLabels();
document.addEventListener('visibilitychange', () => clock.getDelta());
window.stage = { fx, storm, hands, enemies, slippers, camera, castBolt, startCharge, release, setPose, newGame, touchAim, get phase() { return phase; } };
boot().catch((e) => { $('msg').textContent = '載入失敗：' + e.message; console.error(e); });
