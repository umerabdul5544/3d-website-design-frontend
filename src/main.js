import * as T from 'three';
import './style.css';
import { ROOMS, PAINTS, wordTexture, envFor } from './rooms.js';
import { setupPage } from './page.js';
import { buildCar, AXLE } from './car.js';
import * as S from './shader.js';
import { makeScreen } from './screen.js';
import { packUp } from './pack.js';
import { detail } from './geo.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), html = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- every chapter has a pose to arrive in and a pose to leave in; scroll plays the distance between them.
// az 0 = front, 90 = the car's left side. Travel keys run 0..1; d* keys fade a group out (B body, E engine,
// W front-left corner, T its wheel, D front-left door).
const base = { az: 27, el: 5, dist: 8.5, tx: 0, ty: .84, tz: 0, sx: 0, open: 0, doors: 0, front: 0, wheels: 0, shell: 0, engine: 0, seats: 0, rear: 0, burst: 0, rim: 0, coil: 0, card: 0, dB: 0, dE: 0, dW: 0, dT: 0, dD: 0, dI: 1, fit: 0, helm: 0, night: 0, rev: 0, ring: 0, head: 1, tallfit: 1, up: 0, drive: 0 };   // drive: 0 parked, 0..1 pulls away, 1..2 arrives again from behind, 2 parked
const dark = { ...base, head: 0, dB: 1, dE: 1, dW: 1, dT: 1, dD: 1 };
const go = (from, to) => [from, { ...from, ...to }];
const POSE = {
  hero: go({ ...base, ring: 1, sx: -.015 }, { az: 34 }),
  doors: go({ ...base, az: 6, el: 8, dist: 9.0, open: 1 }, { az: 18 }),
  door: go({ ...dark, dD: 0, doors: .9, az: 40, el: 9, dist: 4.3, tx: .28, ty: .80, tz: 1.62, tallfit: .92 }, { card: 1, az: -34, el: 10, dist: 4.6, ty: .82, tz: 1.05 }),
  bay: go({ ...base, az: 20, el: 13, dist: 9.4, tx: .55, ty: .92, sx: -.045, tallfit: 1.1, front: .35, head: 0 }, { front: 1, engine: 1, az: 32 }),
  engine: go({ ...dark, dE: 0, front: 1, engine: 1, az: 48, el: 10, dist: 2.7, tx: 2.0, ty: .86, tz: .02 }, { burst: 1, az: 36, dist: 4.75, ty: 1.07, tz: 0 }),
  wheel: go({ ...dark, dW: 0, dT: 0, wheels: .3, az: 70, el: 6, dist: 2.7, tx: 1.40, ty: .40, tz: .98 }, { rim: 1, az: 33, dist: 4.5, ty: .50, tz: 1.48 }),
  spring: go({ ...dark, dW: 0, wheels: .3, az: 46, el: 7, dist: 2.9, tx: 1.40, ty: .55, tz: .74 }, { coil: 1, az: 62, dist: 4.15, ty: .75, tz: .66 }),
  cabin: go({ ...base, az: 58, el: 15, dist: 12.2, tx: .2, ty: 1.22, sx: -.05, tallfit: 1.1, open: .3, doors: 1, front: 1, wheels: .8, shell: .7, engine: .5, seats: 0, rear: .6, head: 0 }, { shell: 1.05, seats: .4, az: 72 }),
  inside: go({ ...dark, dI: 0, shell: 1.05, doors: 1, front: 1, wheels: .8, engine: .5, seats: .4, rear: .6, open: .3, az: 180, el: 7, dist: 3.28, tx: .55, ty: .84, tz: 0, sx: -.022, tallfit: .93 }, { fit: 1, az: 186, el: 10, dist: 4.75, tx: .40, ty: .94, tallfit: .95 }),
  dials: go({ ...dark, dI: 0, helm: 1, night: 1, shell: 1.05, doors: 1, front: 1, wheels: .8, engine: .5, seats: .4, rear: .6, open: .3, az: 180, el: 11, dist: .80, tx: .73, ty: .942, tz: .37, tallfit: .86 }, { rev: 1, dist: .64, el: 10, ty: .944, tallfit: 1.0 }),
  apart: go({ ...base, az: 52, el: 17, dist: 12, tallfit: 1.12, ty: 1.16, open: .12, doors: 1.25, front: 1.35, wheels: 1.25, shell: 1.25, engine: 1, seats: 1, rear: 1, burst: .30, rim: .30, coil: .30, card: .30, head: 0 }, { az: 26, el: 13 }),
  whole: go({ ...base, az: 90, el: 3, dist: 9.9, sx: -.045, tallfit: 1.24 }, { az: 90 }),
  yours: go({ ...base, az: 32, el: 8, dist: 8.8, ty: .92, sx: .10, up: .2, ring: 1 }, {}),
};
const HIDE = ['i_top', 'i_vents', 'i_gauge', 'i_gloss', 'i_screen', 'i_climate', 'i_shift', 'i_brake', 'i_frame', 'i_mirror', 'i_column', 'i_pedals'];
const VIEW = { engine: POSE.engine, wheel: POSE.wheel, door: POSE.door };
const K = Object.keys(base);
// how much of the full size each chapter can be drawn at when time is short: a car in pieces is far more work than one wheel
const EASE = new Map([[POSE.hero, 1], [POSE.doors, .92], [POSE.door, 1.05], [POSE.bay, .80], [POSE.engine, .84], [POSE.wheel, 1.15], [POSE.spring, 1.2], [POSE.cabin, .80], [POSE.inside, .84], [POSE.dials, 1], [POSE.apart, .78], [POSE.whole, 1], [POSE.yours, 1]]);

let renderer; const canvas = $('#stage');
try { renderer = new T.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch { html.classList.add('no-gl'); window.__ready = true; }

// a two-millisecond sum tells a quick computer from a slow one; slow ones get lighter shapes and smaller textures from the start
const sum = () => { const t = performance.now(); let q = 0; for (let i = 0; i < 1e6; i++) q += Math.sqrt(i) * 1e-9; return q > 0 ? performance.now() - t : 0; };
async function start() {
  sum(); const pace = Math.min(sum(), sum(), sum()), weak = pace > 5 || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 2; detail.k = weak ? .65 : 1; window.__weak = weak;
  await Promise.race([Promise.all([document.fonts?.load('800 expanded 100px "Saira Variable"', 'COROLLA'), document.fonts?.load('700 74px "Mona Sans Variable"', 'COROLLA')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const small = Math.min(innerWidth, innerHeight) < 700; let dpr = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5); if (!small && !weak && dpr < 1.25) dpr = 1.25; const least = Math.min(1, (weak ? .66 : .76) / dpr);
  renderer.setPixelRatio(dpr); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.autoClear = true; renderer.setClearColor(0, 0);   // the shaders finish their own colour
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 120), val = (value) => ({ value });
  const mirror = new T.WebGLRenderTarget(4, 4, { depthBuffer: true });
  const U = { uHor: val(new T.Color()), uZen: val(new T.Color()), uGnd: val(new T.Color()), uSunCol: val(new T.Color('#b9b3aa')), uSunDir: val(new T.Vector3(.30, .62, .72).normalize()), uPaint: val(new T.Vector3(...PAINTS[0].rgb)), uStrip: val(1.9), uStars: val(0), uFog: val(new T.Vector3()),
    uHead: val(1), uTail: val(1), uMirror: val(0), uAxle: val(new T.Vector4(AXLE.f, AXLE.y, AXLE.r, AXLE.y)), uRes: val(new T.Vector2(1, 1)), uBgA: val(new T.Vector3()), uBgB: val(new T.Vector3()), uGlA: val(new T.Vector3()), uGlB: val(new T.Vector3()), tWA: val(null), tWB: val(null), uRA: val(new T.Vector4()), uRB: val(new T.Vector4()), uWipe: val(0), uFillA: val(0), uFillB: val(0),
    uWhole: val(1), uSh: val(Array.from({ length: 16 }, () => new T.Vector4(0, 0, 1, 0))), uRing: val(0), uRingAz: val(0), uAcc: val(new T.Color('#ff5a36')), uPool: val(new T.Vector2()), uCar: val(0), tRef: val(mirror.texture), dimB: val(0), dimE: val(0), dimW: val(0), dimT: val(0), dimD: val(0), dimI: val(1), uDial: val(new T.Vector3()), uNight: val(0), uShade: val(1), tCells: val(null), uLow: val(0), uCut: val(.5) };
  let lampFlare; const glassy = [], fades = new Map();
  const car = await buildCar((d) => ({ part = 0, glass = false, set = 'B', solid = false, flare = false }) => { if (flare) { const m = lampFlare ??= new T.ShaderMaterial({ vertexShader: S.flareVert, fragmentShader: S.flareFrag, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uHead: U.uHead, uDim: U.dimB } }); if (!glassy.includes(m)) glassy.push(m); return m; } const o = { vertexShader: S.carVert, fragmentShader: S.carFrag, side: T.DoubleSide, transparent: glass, depthWrite: !glass, alphaToCoverage: !glass && !solid, blending: solid ? T.NoBlending : T.NormalBlending, defines: solid ? set === 'E' ? { SOLID: 1, ENGINE: 1 } : set === 'I' ? { SOLID: 1, INSIDE: 1, ...(weak ? { LITE: 1 } : {}) } : { SOLID: 1 } : {},
    uniforms: { ...U, uDim: U['dim' + set], tMask: { value: d.mask }, tEmit: { value: d.emit }, tPart: { value: d.part }, tPlate: { value: d.plate }, tDash: { value: d.dash }, tDial: { value: d.dial }, tLive: { value: d.trip.tex }, uGlass: { value: glass ? 1 : 0 } } }, m = new T.ShaderMaterial(o); m.userData = { part, kind: set + (glass ? 'g' : solid ? 's' : 'o') }; if (glass) glassy.push(m); else { const f = new T.ShaderMaterial({ ...o, transparent: true, alphaToCoverage: false, blending: T.NormalBlending });      // same program as its solid twin, so it costs nothing extra to load
      const d0 = new T.ShaderMaterial({ ...o, transparent: true, alphaToCoverage: false, colorWrite: false, defines: { ...o.defines, PRE: 1 } }), d1 = solid ? new T.ShaderMaterial({ ...o, colorWrite: false, defines: { ...o.defines, PRE: 1 } }) : null; f.uniforms = d0.uniforms = m.uniforms; if (d1) d1.uniforms = m.uniforms; fades.set(m, { f, d0, d1, set, dim: U['dim' + set] }); } return m; }, small || weak ? 2048 : 4096);
  U.tCells.value = car.cells; scene.add(car.root);
  // a group that is leaving is drawn with a true see-through twin of its material, so it fades smoothly instead of breaking into dots
  const packs = packUp(car.root), many = new Map(), own2 = (m) => { const u = m.uniforms; m.uniforms = {}; const c = m.clone(); m.uniforms = c.uniforms = u; return c; }; car.root.traverse((o) => { if (!o.isInstancedMesh || !fades.has(o.material)) return; let m = many.get(o.material); if (!m) { const q = fades.get(o.material); many.set(o.material, m = own2(o.material)); fades.set(m, { ...q, f: own2(q.f) }); if (glassy.includes(o.material)) glassy.push(m); } o.material = m; });      // repeated parts (bolts and the like) get a material of their own: sharing one made the program be looked up again every frame
  const twins = []; car.root.traverse((o) => { const q = o.isMesh && fades.get(o.material); if (q) twins.push({ o, m: o.material, ...q }); });
  for (const w of twins) if (!w.o.isInstancedMesh) { const p = w.pre = w.o.twin(w.d0); p.renderOrder = -5; p.visible = false; w.o.add(p); }   // depth first, so only the nearest surface shows
  // the engine and the cabin are deep piles of small parts: laying down their depth first means each pixel is coloured once, not five times
  const deep = { E: false, I: false };
  const fade = (on) => { for (const w of twins) { const go2 = on && w.dim.value > .001, m = go2 ? w.f : w.m; if (w.o.material !== m) { w.o.material = m; } if (w.pre) { const under = on && !go2 && w.d1 && deep[w.set]; w.pre.visible = go2 || !!under; if (w.pre.visible) w.pre.material = under ? w.d1 : w.d0; } } };
  const rank = packs.sync;
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.object.far || 0) - (b.object.far || 0) || a.id - b.id);
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ vertexShader: S.domeVert, fragmentShader: S.domeFrag, uniforms: U, side: T.BackSide, depthWrite: false })); dome.frustumCulled = false; dome.renderOrder = 3;
  const floor = new T.Mesh(new T.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: S.roadVert, fragmentShader: S.roadFrag, uniforms: U })); floor.renderOrder = 2; scene.add(dome, floor);
  const own = (v, n) => ({ rim: v.dB > .5 && n !== 'strutFL' ? 0 : v.rim });

  const P = car.parts, swing = (g, hx, hz, a) => { g.rotation.y = a; const c = Math.cos(a), s = Math.sin(a); g.position.set(hx - (hx * c + hz * s), 0, hz - (-hx * s + hz * c)); };
  const drift = (g, x, y, z, k, t, a = 0) => { g.position.set(x * k, y * k + (calm.matches ? 0 : Math.sin(t * .55 + a) * .016 * Math.min(1, k)), z * k); };
  // where the car is on the road for a given drive value, and how the body leans while it gets there
  const BODY = Object.keys(P).filter((n) => !/^(strut|wheel)/.test(n)), TYRE = .3165; let leaning = false;
  function road(v, reach) {
    const d = v.drive, home = d < .002 || d > 1.998; if (home) return { x: 0, lean: 0, shake: 0, lamp: 0 };
    if (d <= 1) { const u = clamp((d - .16) / .84); return { x: reach * Math.pow(u, 2.1), lean: .015 * ss(0, .22, u) * (1 - ss(.55, 1, u)), shake: ss(0, .05, d), lamp: ss(.01, .06, d) * (1 - ss(.10, .30, d) * .65) }; }
    const u = d - 1, k = 1 - u; return { x: -reach * 1.15 * k * k, lean: -.012 * ss(.45, .80, u) * (1 - ss(.86, 1, u)), shake: 1 - ss(.7, 1, u), lamp: .35 * (1 - ss(.6, 1, u)) };
  }
  const wholeBeat = $('#whole'), insideBeat = $('#inside'); let left = false, close = false;
  function lean(a, y) { if (!a && !y && !leaning) return; leaning = !!(a || y); for (const n of BODY) { const g = P[n]; if (n === 'chassis' || n === 'liners') g.position.set(0, 0, 0); g.rotation.z = (n === 'hood' || n === 'boot' ? g.rotation.z : 0) + a; g.position.x += .35 * a; g.position.y += .4 * a + y; } }   // the wheels stay on the ground
  // ignition runs on a clock of its own, so however fast the page is scrolled the needles travel like real ones: up in a second and a
  // half, back in a second and a half, and only then does scrolling on take the engine up into the red
  const D = { at: 0, run: 0, lit: 0, rpm: 0, spd: 0, busy: false }, UP = .5, HOLD = 2.0, DOWN = 2.15, END = 3.65;
  function ignite(v, dt) {
    if (calm.matches) { D.at = 9; D.run = D.lit = 1; } else {
      const on = v.helm > .6 && v.rev > .012, rev = v.rev > .40;
      if (v.helm < .05) { D.at = D.run = D.lit = D.rpm = D.spd = 0; D.busy = false; return; }
      D.lit = clamp(D.lit + (on ? dt / .7 : -dt / .9)); if (on && (D.at > 0 || D.rpm < .01)) D.at += dt; if (!on) D.at = 0;
      D.run = on ? clamp(D.run + (rev && D.at > END + .15 ? dt / 2.4 : rev ? 0 : -dt / 1.9)) : 0;
    }
    const a = D.at, test = ss(UP, HOLD, a) * (1 - ss(DOWN, END, a)), e = D.run * D.run * (3 - 2 * D.run), rpm = Math.max(test, ss(END - .35, END + .25, a) * .095 + e * .893), spd = Math.max(test, Math.pow(e, 1.35) * .66);
    if (a > 0) { D.rpm = rpm; D.spd = spd; } else { D.rpm = Math.max(0, D.rpm - dt * .6); D.spd = Math.max(0, D.spd - dt * .6); }
    D.proof = a > 0 && a < END; D.busy = !calm.matches && (a > 0 ? a < END + .4 || D.run > 0 && D.run < 1 || rev2(v) : D.rpm > 0 || D.lit > 0);
  }
  const rev2 = (v) => v.rev > .40 && D.run < 1;
  function dials(v, t) {
    const top = ss(.93, 1, D.run), rpm = D.rpm + top * (t ? Math.sin(t * 41) * .009 + Math.sin(t * 67) * .005 : 0), spd = D.spd, lit = Math.max(D.lit, (1 - v.night) * .75);
    U.uDial.value.set(lit, rpm, D.proof ? 0 : ss(.76, .95, rpm) * (t ? .82 + .18 * Math.sin(t * 24) : 1)); U.uNight.value = v.night; const fit = ss(.44, 1, v.fit); U.uShade.value = 1 - .55 * fit;
    car.trip.draw(Math.round((D.proof ? 0 : spd) * 220 / 2) * 2, Math.round((D.proof ? 0 : rpm) * 8000 / 50) * 50, (128.4 + D.run * 2.3).toFixed(1), D.run > .02 ? 'D' : 'P', D.at > .1 && D.at < END + .1 ? 31 : 0); car.inside(fit, t, v.helm, rpm, spd);
  }
  function pose(v, t, roll) {
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      swing(P['doorF' + k], .83, s * .86, s * 1.12 * v.open); swing(P['doorR' + k], -.22, s * .87, s * .98 * v.open);
      const f = P['doorF' + k].position, r = P['doorR' + k].position, bob = calm.matches ? 0 : Math.sin(t * .5 + s) * .016 * Math.min(1, v.doors);
      f.x += .12 * v.doors; f.y += .10 * v.doors + bob; f.z += s * 1.00 * v.doors; r.x -= .30 * v.doors; r.y += .10 * v.doors - bob; r.z += s * 1.12 * v.doors;
      drift(P['fender' + k], .22, .06, s * .62, v.front, t, s); P['fender' + k].rotation.x = s * -.05 * v.front;
      for (const [e, dx] of [['F', .10], ['R', -.10]]) { const st = P['strut' + e + k], wh = P['wheel' + e + k]; drift(st, dx, .05, s * .24, v.wheels, t, dx * 9); drift(wh, dx * 1.4, 0, s * .82, v.wheels, 0); wh.position.y = 0; const r0 = roll + v.wheels * 1.6 + v.rim * .9, rc = own(v, 'strut' + e + k); car.corners[e + k](rc.rim, v.coil, t, -r0, v.dB > .5); }
      drift(P['seat' + k], .12, .62, s * .10, v.seats, t, 2 + s);
    }
    drift(P.hood, .16, .72, 0, v.front, t, 1); P.hood.rotation.z = .10 * v.front; drift(P.bumperF, .92, -.02, 0, v.front, t, 3); drift(P.radiator, .42, .02, 0, Math.max(v.engine, v.front * .25), t, 4); drift(P.engine, .52, .30, 0, v.engine, t, 5);
    drift(P.boot, -.42, .46, 0, v.rear, t, 6); P.boot.rotation.z = -.08 * v.rear; drift(P.bumperR, -.72, 0, 0, v.rear, t, 7); drift(P.shell, -.06, 1.12, 0, v.shell, t, 8); drift(P.dash, .16, .34, 0, v.seats, t, 9); drift(P.bench, -.26, .50, 0, v.seats, t, 10);
    for (let i = 0; i < 4; i++) car.doors[i](v.card, t, v.open + v.doors + v.shell + v.front > .01, v.dB > .5); if (P.engine.visible) car.engine(v.burst, t, calm.matches ? 0 : 1, v.dB > .5); drift(P.bay, .10, .16, 0, v.engine, t, 4.5); if (v.dI < .95) dials(v, calm.matches ? 0 : t);
    car.fast.set(clamp(Math.max(v.front, v.rear, v.shell, v.seats) / 1.1), (l, i, q) => q.copy(P[l.part].position).multiplyScalar(.62)); car.fast.mesh.visible = v.dB < .93 && v.front > .03;
    const closed = v.front + v.wheels + v.shell + v.doors < .03, gone = (n) => ss(.04, .64, v['d' + n]), on = (n) => gone(car.set[n]) < .9; for (const n in P) P[n].visible = on(n); for (const n of ['B', 'E', 'W', 'T', 'D', 'I']) U['dim' + n].value = gone(n);
    P.liners.visible = closed && v.dB < .5; if (closed) for (const n of ['strutFL', 'strutFR', 'strutRL', 'strutRR', 'radiator', 'engine', 'bay']) P[n].visible = false;
    // soft contact shadows follow the pieces that have left
    const sh = U.uSh.value, put = (i, x, z, r, w) => sh[i].set(x, z, r, w); const q = 1 - v.dB, d = clamp(v.doors) * q, w = clamp(v.wheels) * q, f = clamp(v.front) * q;
    U.uWhole.value = (1 - .45 * Math.max(d * .4, v.shell * .8, w)) * q; let i = 0;
    for (const [k, s] of [['L', 1], ['R', -1]]) { put(i++, .45 + .12 * v.doors - .1 * v.open, s * (.95 + .4 * v.open + v.doors), .55, .40 * d); put(i++, -.65 - .3 * v.doors, s * (.95 + .3 * v.open + 1.12 * v.doors), .5, .40 * d); for (const [e, x] of [['F', AXLE.f + .14 * v.wheels], ['R', AXLE.r - .14 * v.wheels]]) put(i++, x, s * (AXLE.z + .82 * v.wheels), .26, .78 * w); }
    put(i++, 2.1 + .92 * v.front, 0, .62, .45 * f); put(i++, -2.1 - .72 * v.rear, 0, .6, .4 * clamp(v.rear) * q); put(i++, 1.48 + .52 * v.engine, .1, .62, .55 * v.dB * (1 - v.dE)); put(i++, AXLE.f, AXLE.z + .82 * v.wheels + .3 * v.rim, .42, .8 * v.dB * (1 - v.dW) * (1 - v.coil)); for (; i < 16; i++) put(i, 0, 0, 1, 0);
  }

  // ---- scroll -> pose
  const beats = $$('[data-pose]'), cur = { ...base }, goal = { ...base }; let centres = [], storyEnd = 1e9, chapter = 0, held = 0, ease1 = 1;
  const measure = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; storyEnd = $('.sheet').getBoundingClientRect().top + scrollY + 40; centres = beats.map((b) => { const r = b.getBoundingClientRect(), top = r.top + scrollY; return { a: top, b: top + r.height - h, pose: POSE[b.dataset.pose], el: b, p: 0 }; }); };
  const user = { az: 0, apart: 0, view: 'car' }, pointer = { x: 0, y: 0 }; let px = 0, py = 0;
  function target() {
    const y = scrollY, n = centres.length; let i = 0; while (i < n - 1 && y > (centres[i].b + centres[i + 1].a) / 2) i++;
    for (const q of centres) q.p = clamp((y - q.a) / Math.max(1, q.b - q.a));
    let A = centres[i], B = A, t = 0; if (y > A.b && i < n - 1) { B = centres[i + 1]; t = (y - A.b) / (B.a - A.b); } else if (y < A.a && i > 0) { B = A; A = centres[i - 1]; t = (y - A.b) / (B.a - A.b); }
    held = clamp(t); ease1 = mix(EASE.get(A.pose), EASE.get(B.pose), ss(0, .45, held)) ; t = calm.matches ? (t < .5 ? 0 : 1) : ss(0, 1, t); const e = calm.matches ? 1 : ss(.02, .92, A.p), f = calm.matches ? 1 : 0;
    for (const k of K) goal[k] = A === B ? mix(A.pose[0][k], A.pose[1][k], e) : mix(calm.matches ? A.pose[1][k] : mix(A.pose[0][k], A.pose[1][k], e), mix(B.pose[0][k], B.pose[1][k], f), t);
    const has = (q) => (A.pose === q ? 1 - (A === B ? 0 : t) : 0) + (B.pose === q && A !== B ? t : 0), w = has(POSE.yours), h = has(POSE.hero);
    if (w > 0) { const V = VIEW[user.view], q = user.apart, F = POSE.apart[0];
      if (V) for (const k of K) goal[k] = mix(goal[k], k === 'sx' ? .135 : k === 'up' ? .2 : k === 'ring' ? 0 : k === 'dist' ? mix(V[0][k], V[1][k], q) * 1.12 : mix(V[0][k], V[1][k], q), w);
      else { const u = q * w, seq = { open: ss(0, .25, u) * (1 - ss(.5, 1, u) * .85), front: ss(.12, .5, u) * F.front, doors: ss(.2, .6, u) * F.doors, wheels: ss(.3, .72, u) * F.wheels, engine: ss(.45, .9, u), shell: ss(.45, .9, u) * F.shell, rear: ss(.5, .95, u), seats: ss(.6, 1, u), burst: ss(.7, 1, u) * .3, rim: ss(.7, 1, u) * .3, coil: ss(.7, 1, u) * .3, card: ss(.7, 1, u) * .3 }; for (const k in seq) goal[k] = Math.max(goal[k], seq[k]); goal.dist = mix(goal.dist, innerWidth < innerHeight * .95 ? 16 : 14, ss(.05, .6, u)); goal.ty = mix(goal.ty, 1.05, u); goal.head *= 1 - ss(.08, .2, u); goal.ring *= 1 - ss(.1, .4, u); } }
    { const q = centres.findIndex((m) => m.pose === POSE.whole), a = centres[q], b = centres[q + 1], u = calm.matches ? 0 : y <= a.b ? clamp((y - mix(a.a, a.b, .42)) / Math.max(1, (a.b - a.a) * .58)) : 1 + clamp(((y - a.b) / (b.a - a.b) - .14) / .74); goal.drive = u; if (Math.abs(u - cur.drive) > 1.6 && (cur.drive < .02 || cur.drive > 1.98)) cur.drive = u > 1 ? 2 : 0; }
    goal.az += user.az * Math.max(w, h); chapter = i + (B === A ? 0 : A === centres[i] ? t : t - 1); return i;
  }
  let c = 0, acc = ''; const accGoal = new T.Color('#ff5a36');
  const words = beats.map((b) => b.dataset.word ? wordTexture(T, b.dataset.word) : null), rooms = beats.map((b) => ROOMS[b.dataset.room]), blank = wordTexture(T, ' ');
  const place = (v, w, shift) => { const W = innerWidth, H = innerHeight, tall = W < H * .95; if (!w) return v.set(0, 0, .0001, .0001); let ww = tall ? .92 : .90, hh = ww * W / w.ratio / H; const cap = tall ? .3 : .36; if (hh > cap) { ww *= cap / hh; hh = cap; } v.set((1 - ww) / 2, (tall ? .24 : .335) - hh / 2 + shift, ww, hh); };
  function paintRooms(k, intro) {
    c += (chapter - c) * k; if (Math.abs(chapter - c) < .0004) c = chapter; const a = clamp(Math.floor(c), 0, rooms.length - 1), b = Math.min(a + 1, rooms.length - 1), f = c - a, A = rooms[a], B = rooms[b], fill = (j) => j === 0 ? intro : ss(0, centres[j].pose === POSE.whole ? .33 : .75, centres[j].p);
    U.uWipe.value = f; U.uBgA.value.fromArray(A.bg); U.uBgB.value.fromArray(B.bg); U.uGlA.value.fromArray(A.glow); U.uGlB.value.fromArray(B.glow); U.uFog.value.copy(U.uBgA.value).lerp(U.uBgB.value, f); U.tWA.value = (words[a] || blank).tex; U.tWB.value = (words[b] || blank).tex; U.uFillA.value = fill(a); U.uFillB.value = fill(b); place(U.uRA.value, words[a], -f * .10); place(U.uRB.value, words[b], (1 - f) * .14);
    const ea = envFor(T, A), eb = envFor(T, B); for (const key of ['uHor', 'uZen', 'uGnd']) U[key].value.copy(ea[key]).lerp(eb[key], f);
    const now = f > .5 ? B : A; if (now.acc !== acc) { html.style.setProperty('--acc', acc = now.acc); accGoal.set(acc); } U.uAcc.value.lerp(accGoal, k);
  }
  const paintGoal = new T.Vector3(...PAINTS[0].rgb), glowGoal = [...PAINTS[0].glow];
  document.addEventListener('paint', (e) => { paintGoal.fromArray(e.detail.rgb); e.detail.glow.forEach((v, i) => { glowGoal[i] = v; }); });
  const credit = $('.credit'), sweep = () => { if (!calm.matches && credit.animate) credit.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(300vw)' }], { duration: 3200, easing: 'cubic-bezier(.45, 0, .3, 1)', pseudoElement: '::after' }); };
  const links = $$('.links a[data-to]'), glide = $('.links .glide'); let active = -1, live = -1;
  function nav(i) {
    const id = beats[i].dataset.nav || beats[i].id, l = links.findIndex((a) => a.dataset.to === id); if (l !== active) { active = l; links.forEach((a, j) => j === l ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const a = links[l]; if (a) glide.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`; glide.style.opacity = a ? 1 : 0; }
    const y = scrollY, h = innerHeight, q = centres[i], on = y > q.a - h * .22 && y < q.b + h * .16 || i === centres.length - 1 && y > q.a - h * .22 ? i : -1; if (on !== live) { live = on; if (on >= 0) sweep(); beats.forEach((b, j) => b.classList.toggle('on', j === on)); }
  }

  // ---- labels in two tidy columns, each tied to its moving part by a line
  const v3 = new T.Vector3(), LAYER = { ...P, ...car.layers }, dims = $$('[data-dim]').map((el) => ({ el, a: el.dataset.a.split(',').map(Number), b: el.dataset.b.split(',').map(Number) }));
  const dimBox = $('.dims'), put2 = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.style[k] = v; } };
  const groups = $$('.tags[data-g]').map((el) => ({ el, key: el.dataset.g, w: +el.dataset.w, items: $$('b', el).map((b) => ({ ox: -1e5, oy: 0, oz: 0, ow: 0, b, line: $('i', b), part: LAYER[b.dataset.tag], at: b.dataset.at.split(',').map(Number), side: b.dataset.side === 'l' ? -1 : 1, small: 'm' in b.dataset })) }));
  const proj = (x, y, z, g) => { v3.set(x, y, z); if (g) g.localToWorld(v3); v3.project(cam); return [(v3.x * .5 + .5) * innerWidth, (-v3.y * .5 + .5) * innerHeight]; };
  const shows = { inside: (v) => ss(.72, .98, v.fit) * (1 - v.dI) * v.dB, engine: (v) => ss(.72, .98, v.burst) * (1 - v.dE) * v.dB, wheel: (v) => ss(.72, .98, v.rim) * (1 - v.dT) * v.dB, spring: (v) => ss(.72, .98, v.coil) * (1 - v.dW) * v.dB, door: (v) => ss(.72, .98, v.card) * (1 - v.dD) * v.dB, all: (v) => ss(.75, 1, v.shell / 1.25) * ss(.8, 1, v.engine) * (1 - v.dB) };
  function pins(v) {
    const W = innerWidth, H = innerHeight, tall = W < H * .95, u = Math.min(W, H * 1.7), cx = W * (.5 + (tall ? 0 : v.sx));
    for (const g of groups) { const a = shows[g.key](v); put2(g.el, 'opacity', a.toFixed(2)); put2(g.el, 'display', a > .01 ? 'block' : 'none'); if (a <= .01) continue;
      const col = tall ? W * .5 - 14 : u * g.w * (v.sx > .05 ? .70 : 1), list = g.items.filter((q) => { const show = !tall || q.small; put2(q.b, 'display', show ? '' : 'none'); return show; });
      for (const q of list) [q.x, q.y] = proj(...q.at, q.part);
      for (const side of [-1, 1]) { const L = list.filter((q) => q.side === side).sort((m, n) => m.y - n.y); let low = tall ? H * .60 : side < 0 ? Math.min(H * .64, H - 244) : Math.min(H * .56, H - 335), prev = -1e9; const gap = Math.max(20, Math.min(30, (low - 96) / Math.max(1, L.length - 1))); for (const q of L) { q.ly = Math.max(q.y, prev + gap, 96); prev = q.ly; } for (const q of [...L].reverse()) { q.ly = Math.min(q.ly, low); low = q.ly - gap; }
        for (const q of L) { const lx = cx + side * col, ly = q.ly, dx = q.x - lx, dy = q.y - ly; if (Math.abs(lx - q.ox) + Math.abs(ly - q.oy) + Math.abs(q.x - q.oz) + Math.abs(q.y - q.ow) < .5) continue; q.ox = lx; q.oy = ly; q.oz = q.x; q.ow = q.y;      // repainting a label for less than half a dot is work nobody sees
          q.b.style.transform = `translate(${lx}px,${ly}px)`; q.line.style.width = Math.hypot(dx, dy) + 'px'; q.line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; } } }
    const lo = 1 - ss(.5, 6, Math.abs(v.az - 90)), ld = lo * (v.shell < .02 && v.open < .02 && v.dB < .02 ? 1 : 0) * (1 - ss(.01, .10, v.drive)); put2(dimBox, 'opacity', ld.toFixed(2));
    if (ld > .01) for (const d of dims) { const [x0, y0] = proj(...d.a), [x1, y1] = proj(...d.b); d.el.style.transform = `translate(${x0}px,${y0}px) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`; d.el.style.width = Math.hypot(x1 - x0, y1 - y0) + 'px'; }
  }
  // style writes stay on the smallest element that needs them, and only when the value moved
  const mark = $('.mark'), ringBox = $('.ring-ui'), wrote = {}, put = (n, el, v) => { if (wrote[n] !== v) el.style.setProperty(n, wrote[n] = v); };
  const turners = $$('.turn'); function ringUi(v) { const a = v.ring; put('--ring', ringBox, a.toFixed(2)); if (a < .02) return; turners.forEach((el) => { const an = (v.az + px * 3.2 + (el.dataset.d === '-1' ? 1 : -1) * (innerWidth < 760 ? 17 : 9)) * Math.PI / 180, [x, y] = proj(Math.cos(an) * 2.95, 0, Math.sin(an) * 2.95); el.style.transform = `translate(${x}px,${Math.min(y, innerHeight - 66)}px) translate(-50%,-50%)`; }); }

  // the size of the picture follows the speed of this computer. The graphics chip reports how long it was busy; when frames start to slip
  // the picture gets a touch smaller, and it grows back as soon as there is room. The page's own text is never affected
  const screen = makeScreen(renderer), native = dpr, gl = renderer.getContext(), clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'); const soft = Math.max(least, Math.min(1, 1 / native)); let k0 = 1, sig = 0, quiet = 0, idle = false, odd = 0, rest = 0;
  const size = (v) => { k0 = clamp(v, least, 1.28); }, now0 = () => clamp(k0 * ease1, least, 1);
  let cap = 1.28, capAt = 0, ask = null, asking = false, nth = 0, chip = 0, ema = 16, hard = 0, since = 0;
  const askChip = () => { if (!clock || ask || ++nth % 3) return; ask = gl.createQuery(); gl.beginQuery(clock.TIME_ELAPSED_EXT, ask); asking = true; }, doneChip = () => { if (asking) { gl.endQuery(clock.TIME_ELAPSED_EXT); asking = false; } };
  const readChip = () => { if (!ask || asking || !gl.getQueryParameter(ask, gl.QUERY_RESULT_AVAILABLE)) return; const ms = gl.getQueryParameter(ask, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(ask); ask = null; if (ms > .2 && ms < 200) chip = chip ? chip + (ms - chip) * .35 : ms; window.__chip = chip; };
  function tune(now, moving) {
    if (now - since < 200) return; const slips = ema > 18.4, busy = clock ? chip > (slips ? 7 : 13) : slips;
    if (slips && !busy) { if (++hard > 5 && level < 3) { hard = 0; level++; } return; }      // the processor is what is short of time: fewer things to draw, same sharpness
    if (busy) { since = now; if (screen.fine) { screen.fine = false; U.uCut.value = .5; return; } if (now0() > least + .005) { const f = clock ? clamp(Math.sqrt(8.5 / chip), .86, .95) : .92; cap = k0 * .97; capAt = now; size(k0 * f); chip *= f; ema = Math.min(ema, 18); } else if (++hard > 8 && level < 3) { hard = 0; level++; } }
    else { if (now - capAt > 9000) cap = 1.28;      // a size that was too much a moment ago is not tried again straight away
      if (k0 * 1.03 < cap && now0() < 1 && moving > .004 && ema < 17.4 && now - since > 450 && (clock ? chip < 9.5 : now - since > 3000)) { since = now; size(k0 * 1.03); } }
  }
  const INNER = ['engine', 'bay', 'radiator', 'dash', 'bench', 'seatL', 'seatR', 'strutFL', 'strutFR', 'strutRL', 'strutRR', 'liners'], HIGH = ['shell', 'hood', 'boot'];   // too small to matter in a blurred reflection
  const under = new T.PerspectiveCamera(), FLIP = new T.Matrix4().makeScale(1, -1, 1); under.matrixAutoUpdate = under.matrixWorldAutoUpdate = false; scene.matrixWorldAutoUpdate = false; let level = pace > 3.4 ? 1 : 0, tick = 0;
  let last = performance.now(), born = last, frames = 0, shown = false, hid = false; const shownDeep = scrollY > innerHeight * .5;
  // standing still: eight pictures a hair's breadth apart are averaged into one with perfectly smooth edges, then the chip rests
  let shift = [0, 0]; const HAIR = [[0, 0], [.25, -.375], [-.375, .125], [.125, .375], [-.125, -.25], [.375, .25], [-.25, .4375], [.4375, -.125]];
  function refine() { if (rest < 8) { const W = innerWidth, H = innerHeight, [x, y] = HAIR[rest]; cam.setViewOffset(W, H, shift[0] + x / native, shift[1] + y / native, W, H); screen.begin(1); U.uRes.value.copy(screen.size); renderer.render(scene, cam); screen.gather(rest); cam.setViewOffset(W, H, ...shift, W, H); } else screen.showGathered(); rest++; }
  function frame(now) {
    requestAnimationFrame(frame); const covered = scrollY > storyEnd; if (covered !== hid) html.classList.toggle('covered', hid = covered); if (document.hidden || covered) { last = now; return; } if (idle && (odd ^= 1)) return;      // only the slow floating is left: half the frames look the same and keep the computer cool
    const dt = Math.min(.05, (now - last) / 1000), raw = now - last; last = now; const t = now / 1000;
    readChip(); if (++frames > 20 && raw < 120 && !idle) ema += (raw - ema) * .1;
    const it = calm.matches || shownDeep ? 1 : clamp((now - born) / 2800), i = target(), k = calm.matches ? 1 : 1 - Math.exp(-dt * 5.2); let moving = 0; for (const n of K) { const d = goal[n] - cur[n]; moving += Math.abs(d); cur[n] += d * k; }
    const ease = 1 - Math.pow(1 - it, 4), o = 1 - ease, vis = { ...cur };
    px += (pointer.x - px) * k * .5; py += (pointer.y - py) * k * .5; nav(i); for (let j = 0; j < 3; j++) ROOMS.paint.glow[j] += (glowGoal[j] - ROOMS.paint.glow[j]) * k; paintRooms(k, ss(.25, 1, it)); U.uPaint.value.lerp(paintGoal, k);
    // nothing on the way anywhere: keep the last picture and let the graphics chip rest
    const afloat = cur.doors + cur.front + cur.wheels + cur.engine + cur.rear + cur.shell + cur.seats + cur.dB + (cur.drive > .002 && cur.drive < 1.998 ? 1 : 0), now2 = afloat > .003 || it < 1 ? 0 : Math.round(moving * 400) + Math.round(px * 400) * 1.3 + Math.round(py * 400) * 1.7 + Math.round(c * 1500) * 2.1 + Math.round(U.uFillA.value * 500) * 3.3 + Math.round(U.uFillB.value * 500) * 3.7 + Math.round(U.uPaint.value.distanceTo(paintGoal) * 500) * 4.1 + Math.round(cur.az * 50) * 5.3 + innerWidth * 7 + innerHeight * 11 + dpr;
    quiet = moving < .02 && it >= 1 ? quiet + dt : 0; const still = now2 && now2 === sig; sig = now2; if (frames > 30 && cur.helm < .25) tune(now, moving);      // the dials are always drawn at full size, so their numbers stay sharp while the needles run
    if (still) { window.__ready = true; if (rest > 8) return; if (rest === 0 && quiet < .25) return; refine(); return; } rest = 0;
    // the opening: the car gathers itself out of its own parts
    if (o > .0005) { vis.front += .75 * o; vis.doors += .7 * o; vis.wheels += .55 * o; vis.shell += .42 * o; vis.engine += .4 * o; vis.rear += .6 * o; vis.seats += .3 * o; vis.az += 34 * o; vis.dist += 1.8 * o; vis.head *= ss(.75, 1, it); vis.ring *= ss(.6, 1, it); }
    if (it > .55 && !shown) { shown = true; html.classList.add('lit'); }
    const tall = innerWidth < innerHeight * .95, az = (vis.az + px * 3.2) * Math.PI / 180, el = (vis.el + py * 1.2) * Math.PI / 180, fit = tall ? clamp(1.12 / cam.aspect, 1, 2.35) * vis.tallfit : clamp(1.76 / cam.aspect, 1, 1.6), D = vis.dist * fit, trip = road(vis, D * .231 * cam.aspect + 3.6);
    ignite(vis, dt); idle = quiet > .4 && !D.busy && (vis.dB < .5 || vis.dE > .5) && vis.drive % 2 < .002 && Math.abs(pointer.x - px) + Math.abs(pointer.y - py) < .02;
    pose(vis, t, (vis.wheels < .05 ? (1 - ease) * 3 : 0) + trip.x / TYRE); lean(trip.lean, trip.shake * (Math.sin(t * 71) * .0016 + Math.sin(t * 43) * .0012)); car.root.position.x = U.uCar.value = trip.x; { const go2 = vis.drive > .22; if (go2 !== left) wholeBeat.classList.toggle('left', left = go2); }
    // the cabin first comes close enough to read its switches, then steps back as it opens up
    const near = ss(.01, .20, vis.fit) * (1 - ss(.36, .56, vis.fit)) * (1 - ss(0, .12, vis.helm)), R = D * (1 - near * (tall ? .30 : .54)), aim = vis.ty + (.835 - vis.ty) * near; { const c = near > .3; if (c !== close) insideBeat.classList.toggle('left', close = c); }
    cam.position.set(vis.tx + Math.cos(az) * Math.cos(el) * R, aim + Math.sin(el) * R, vis.tz + Math.sin(az) * Math.cos(el) * R); cam.lookAt(vis.tx, aim, vis.tz);
    const W = innerWidth, H = innerHeight; if (tall) shift = [0, H * (.09 + vis.up)]; else shift = [-vis.sx * W, 0]; cam.setViewOffset(W, H, ...shift, W, H); cam.updateMatrixWorld();
    U.uStrip.value = 1.9 + vis.dB * 1.3; U.uLow.value = level > 1 ? 1 : 0; U.uHead.value = vis.head * (1 + trip.lamp * .8); U.uTail.value = .35 + .65 * vis.head; U.uRing.value = vis.ring; U.uRingAz.value = az; U.uPool.value.set(vis.dB * vis.tx, vis.dB * vis.tz);
    // the wet floor: the car once more, seen from under the ground, at reduced size
    const rw = Math.ceil(innerWidth * native * (weak ? .26 : .32)), rh = Math.ceil(innerHeight * native * (weak ? .26 : .32)); if (mirror.width !== rw || mirror.height !== rh) mirror.setSize(rw, rh);
    car.root.updateMatrix(); car.root.matrixWorld.copy(car.root.matrix); for (const g of car.root.children) if (g.visible) g.updateMatrixWorld(true); rank(); if (!idle) askChip(); deep.E = vis.dB > .5; deep.I = vis.dB > .5;
    fade(false);
    const settled = [vis.dB, vis.dE, vis.dW, vis.dD, vis.dI].every((d) => d < .02 || d > .98); if (level < 1 && settled && chip < 9.5 && (vis.dB > .5 || vis.front < .3) || (tick = (tick + 1) % (level > 2 ? 4 : level > 1 ? 3 : 2)) === 1) {   // when the car is in pieces every other frame is enough
      dome.visible = floor.visible = false; for (const m of glassy) m.visible = false; const away = vis.dB < .5 ? INNER.concat(vis.front > .2 ? HIGH : []).filter((n) => P[n].visible) : [], bolts = car.fast.mesh.visible; for (const n of away) P[n].visible = false; if (vis.dB < .5) car.fast.mesh.visible = false;
      under.projectionMatrix.copy(cam.projectionMatrix); under.projectionMatrixInverse.copy(cam.projectionMatrixInverse); under.matrixWorld.multiplyMatrices(FLIP, cam.matrixWorld); under.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, FLIP);
      const under2 = vis.dI < .5 ? HIDE.map((n) => car.layers[n]) : []; for (const g of under2) g.visible = false;      // the carpet covers these from below
      U.uMirror.value = 1; renderer.setRenderTarget(mirror); renderer.render(scene, under); renderer.setRenderTarget(null); U.uMirror.value = 0;
      for (const g of under2) g.visible = true; for (const n of away) P[n].visible = true; car.fast.mesh.visible = bolts; dome.visible = floor.visible = true; for (const m of glassy) m.visible = true;
    }
    fade(true);
    if (level < 1 || frames % 2) pins(vis); ringUi(vis); const kk = idle && chip < 18 && !weak ? 1 : mix(now0(), weak ? Math.max(now0(), soft) : 1, ss(.25, .85, vis.helm)); window.__dpr = +(native * kk).toFixed(2); screen.begin(kk); U.uRes.value.copy(screen.size); renderer.render(scene, cam); screen.show(); doneChip();
    put('--apart', mark, (Math.round(Math.max(vis.shell / 1.25, vis.front * .4, vis.open * .25, vis.dB * .8) * 40) / 40).toFixed(3));
    if (frames > 3 && it === 1 && moving < .3) window.__ready = true;
  }
  // ---- the car can be rotated and opened by the user, and the view can be changed  
  // ---- turn it, open it, look closer
  const apart = $('#apart'), turn = $('#turn'), out = $('#apart-out'); let drag = null; const spin = (a) => { user.az = a; turn.value = ((a + 180) % 360 + 360) % 360 - 180; };
  const say = () => { const v = +apart.value; out.textContent = !v ? 'Whole' : v === 100 ? 'Fully apart' : v + '% apart'; }; apart.addEventListener('input', () => { user.apart = apart.value / 100; say(); });
  turn.addEventListener('input', () => { user.az = +turn.value; });
  $$('input[name=view]').forEach((r) => r.addEventListener('change', () => { user.view = r.value; spin(0); const to = r.value === 'car' ? 0 : 100; apart.value = to; user.apart = to / 100; say(); }));
  for (const pad of $$('.pad')) { pad.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, az: user.az }; pad.setPointerCapture(e.pointerId); }); pad.addEventListener('pointermove', (e) => { if (drag) spin(drag.az - (e.clientX - drag.x) * .32); }); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { drag = null; }); }
  turners.forEach((b) => b.addEventListener('click', () => spin(user.az + 45 * b.dataset.d)));
  if (matchMedia('(pointer: fine)').matches && !calm.matches) addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  addEventListener('resize', () => { measure(); active = -2; }); measure(); document.fonts?.ready.then(() => { active = -2; measure(); });
  scene.updateMatrixWorld(true);   target(); Object.assign(cur, goal); c = chapter; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); html.classList.add('no-gl'); });
  pose(cur, 0, 0); car.root.traverse((o) => { o.visible = true; }); await Promise.race([renderer.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 9000))]).catch(() => {});
  for (const w of twins) w.o.material = w.f; await Promise.race([renderer.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 6000))]).catch(() => {});
  // send every part to the graphics card now, so no chapter stutters the first time it is reached
  scene.updateMatrixWorld(true); cam.position.set(0, 1, 9); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(); rank(); const cull = []; car.root.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } }); renderer.setRenderTarget(mirror); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(scene, cam); fade(false); renderer.render(scene, cam); for (const o of cull) o.frustumCulled = true;
  // time the real scene on this machine, then pick the sharpest size it can hold at a steady pace
  { const one = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const time = (v) => { pose(v, 0, 0); scene.updateMatrixWorld(true); rank(); screen.begin(1); sync(); let ms = 1e9; for (let i = 0; i < 3; i++) { const a = performance.now(); screen.begin(1); renderer.render(scene, cam); sync(); ms = Math.min(ms, performance.now() - a); } screen.show(); return ms; }; cam.position.set(4.6, 1.6, 7.2); cam.lookAt(0, .8, 0); cam.updateMatrixWorld(); const ms = Math.max(time(cur), time({ ...base, ...POSE.apart[0] }) * .9); pose(cur, 0, 0); window.__ms = ms; size(ms > 9 ? Math.sqrt(9 / ms) : 1); if (ms > 24) level = Math.max(level, 1); if (ms < 3.2) { screen.fine = true; U.uCut.value = .05; } screen.gather(0); }
  // draw the colour panel once, all but invisible, while loading: its first real appearance is then cheap
  const warm = document.createElement('form'), copy = $('.panel').cloneNode(true); warm.className = 'warm'; warm.inert = true; warm.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id')); warm.append(copy); document.body.append(warm);
  await new Promise((r) => { setTimeout(r, 400); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); }); warm.remove();
  requestAnimationFrame((n) => { last = born = n; html.classList.add('gl'); dispatchEvent(new Event('resize')); frame(n);      // two chapters have just become longer: everything that remembers a position measures again
  });
}
setupPage({ PAINTS });
if (renderer) start().catch((e) => { console.error(e); html.classList.add('no-gl'); window.__ready = true; });
// while the site is being worked on at this computer, an open tab notices a newer build and refreshes itself; a published site never does this
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const mine = [...document.scripts].map((q) => q.src).find((q) => /main/.test(q))?.split('/').pop(), look = () => { if (!document.hidden && mine) fetch(location.pathname, { cache: 'no-store' }).then((q) => q.ok ? q.text() : mine).then((h) => { if (!h.includes(mine)) location.reload(); }).catch(() => {}); }; addEventListener('focus', look); document.addEventListener('visibilitychange', look); setInterval(look, 15000); }
