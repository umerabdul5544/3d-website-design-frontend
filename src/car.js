// A Corolla Altis X saloon, traced from photographs and set to its published size: 4.62 m long, 1.775 wide, 1.475 tall, 2.70 wheelbase.
import * as T from 'three';
import { tag, merge, blob, box, cyl, tube } from './geo.js';
import { buildEngine, wheelGeos, buildWheel, buildCorner, doorLayers, stack, screws, boltGeo } from './detail.js';
import { buildCockpit, dashSheet, dialSheet, tripScreen } from './cockpit.js';
const ENGINE_NAME = 'VVT-i 1.8';   // the part after the last space is drawn in red
export const AXLE = { f: 1.385, r: -1.315, y: .322, z: .765 };

const curve = (pts) => {                        // monotone cubic through [x, value], x ascending
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
  return (x) => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h * m[i] + (-2 * b + 3 * a) * pts[i + 1][1] + (b - a) * h * m[i + 1]; };
};
const yc = curve([[-2.22,1.055],[-2.12,1.105],[-1.9,1.132],[-1.72,1.162],[-1.55,1.218],[-1.3,1.318],[-0.95,1.418],[-0.6,1.462],[-0.25,1.472],[0.05,1.455],[0.3,1.4],[0.65,1.272],[0.98,1.122],[1.18,1.045],[1.5,1.008],[1.9,0.938],[2.1,0.875],[2.2,0.825]]);
const ysh = curve([[-2.22,0.985],[-1.7,1.02],[-1,0.99],[0,0.955],[0.9,0.93],[1.4,0.915],[1.9,0.855],[2.2,0.765]]);
const wid = curve([[-2.22,0.73],[-2.15,0.795],[-2,0.842],[-1.7,0.872],[-1.3,0.888],[-0.5,0.874],[0.3,0.872],[1.35,0.888],[1.7,0.876],[1.95,0.838],[2.1,0.785],[2.2,0.715]]);
const zr = curve([[-2.22,0.54],[-1.9,0.62],[-1.6,0.615],[-1.3,0.585],[-0.9,0.566],[-0.3,0.566],[0.2,0.586],[0.6,0.63],[1,0.685],[1.4,0.7],[1.9,0.64],[2.2,0.5]]);
const drop = curve([[-2.2,.018],[-1.6,.03],[-1.2,.055],[-.5,.058],[.2,.066],[.7,.055],[1.1,.025],[2.2,.02]]);
const yb = curve([[-2.22,.245],[-1.9,.21],[-1.3,.17],[1.4,.165],[1.9,.18],[2.2,.215]]);

const section = (x) => { const w = wid(x), s = ysh(x), c = yc(x), b = yb(x), r = zr(x), y7 = c - drop(x); const mid = (s - .10 + b) / 2;
  return [[w * .86, b], [w * .955, b + .05], [w * .995, mid - .06], [w * .982, mid + .09], [w, s - .085], [w * .955, s - .005], [w * .87, s + Math.min(.03, (y7 - s) * .5)], [r, y7], [r * .55, c - drop(x) * .28], [0, c]]; };
const crom = (P, i, t) => { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
  return [0, 1].map((k) => { const m0 = (c[k] - a[k]) * .42, m1 = (d[k] - b[k]) * .42, q = t * t, u = q * t; return (2 * u - 3 * q + 1) * b[k] + (u - 2 * q + t) * m0 + (-2 * u + 3 * q) * c[k] + (u - q) * m1; }); };
const ring = (x, sub) => { const P = section(x), out = []; for (let i = 0; i < 9; i++) for (let j = 0; j < sub; j++) { const p = crom(P, i, j / sub); out.push([p[0], p[1], i >= 7 ? 1 : 0]); } out.push([0, P[9][1], 1]); return out; };

function body() {
  const SUB = 7, NX = 118, CAP = 16, rows = [], XF = 2.2, XR = -2.22;
  const cap = (x0, core, depth, dir) => { const base = ring(x0, SUB); return Array.from({ length: CAP }, (_, k) => { const t = (k + 1) / CAP, c = t * t * .45 + t * .55; return base.map(([z, y, r]) => { const bz = z * (1 - c), by = y + (y > core ? core - y : (core - y) * .06) * c;
      const tuck = dir > 0 ? .055 * Math.max(0, (.42 - by) / .25) * (1 - c) : .05 * Math.max(0, (.6 - by) / .35) * -1 * 0; return [bz, by, r, x0 + dir * (depth * (1 - Math.pow(1 - Math.min(1, c * 1.0), 3.2)) - tuck)]; }); }); };
  rows.push(...cap(XR, .70, .095, -1).reverse());
  for (let i = 0; i <= NX; i++) { const x = XR + (XF - XR) * i / NX; rows.push(ring(x, SUB).map((p) => [...p, x])); }
  rows.push(...cap(XF, .47, .115, 1));
  const half = rows[0].length, full = half * 2 - 1, pos = [], reg = [], idx = [];
  for (const row of rows) for (let j = 0; j < full; j++) { const q = j < half ? row[j] : row[full - 1 - j]; pos.push(q[3], q[1], j < half ? q[0] : -q[0]); reg.push(q[2]); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < full - 1; j++) { const a = i * full + j, b = a + full; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('region', new T.Float32BufferAttribute(reg, 1)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('mat', new T.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
  return g;
}


// where the skin is, so panel edges can be given real thickness
const skinZ = (x, y) => { const X = Math.max(-2.22, Math.min(2.2, x)), R = ring(X, 9); for (let i = 1; i < R.length; i++) if (R[i][1] >= y && i > 9) { const a = R[i - 1], b = R[i]; return a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1))); } return R[R.length - 1][0]; };
const skinY = (x, z) => { const R = ring(Math.max(-2.22, Math.min(2.2, x)), 9); for (let i = R.length - 1; i > 0; i--) if (R[i - 1][0] >= z) { const a = R[i], b = R[i - 1]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0] || 1); } return R[45][1]; };
const smoothPts = (pts, n = 6) => { const N = pts.length, o = []; for (let i = 0; i < N; i++) { const a = pts[(i + N - 1) % N], b = pts[i], c = pts[(i + 1) % N], d = pts[(i + 2) % N]; for (let j = 0; j < n; j++) { const t = j / n, q = t * t, u = q * t; o.push([0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u))); } } return o; };
const dense = (pts, step = .04) => { const o = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let j = 0; j < n; j++) o.push([p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); }); return o; };
function strip(outer, inner, m) { const pos = [], idx = [], n = outer.length; for (let i = 0; i <= n; i++) pos.push(...outer[i % n], ...inner[i % n]); for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length), 1)); return tag(g, m); }

export const PANEL = {
  doorF: [[.80,.27],[.835,.36],[.872,.60],[.892,.86],[.925,.955],[.62,1.172],[.34,1.292],[.06,1.374],[-.205,1.398],[-.205,.97],[-.215,.6],[-.23,.27]],
  doorR: [[-.23,.27],[-.215,.6],[-.205,.97],[-.205,1.398],[-.32,1.402],[-.64,1.382],[-.93,1.312],[-1.13,1.205],[-1.27,1.075],[-1.255,1.01],[-1.19,.90],[-1.09,.80],[-1.01,.68],[-.955,.52],[-.93,.36],[-.91,.27]],
  hood: [[1.215,-.02],[1.205,.40],[1.165,.655],[1.5,.672],[1.9,.615],[2.13,.51],[2.17,.3],[2.175,-.02]],
  boot: [[-1.725,-.02],[-1.72,.3],[-1.685,.565],[-1.9,.59],[-2.10,.565],[-2.4,.53],[-2.4,-.02]],
};
function pick(g, test) { const p = g.attributes.position.array, src = g.index.array, idx = []; for (let i = 0; i < src.length; i += 3) { let hit = false; for (let k = 0; k < 3 && !hit; k++) { const v = src[i + k] * 3; hit = test(p[v], p[v + 1], p[v + 2]); } if (hit) idx.push(src[i], src[i + 1], src[i + 2]); } const o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(idx); return o; }


function doorBits(front, s) {
  const poly = front ? PANEL.doorF : PANEL.doorR, P = dense(poly), low = P.filter(([, y]) => y < .945), parts = [], card = [];
  parts.push(strip(P.map(([x, y]) => [x, y, s * (skinZ(x, y) - .002)]), P.map(([x, y]) => [x, y, s * (y < .945 ? .775 : skinZ(x, y) - .035)]), 4));
  const shape = new T.Shape(low.map(([x, y]) => new T.Vector2(x, y))); card.push(tag(new T.ShapeGeometry(shape).translate(0, 0, s * .776), 8));
  const cx = front ? .28 : -.60, w = front ? .86 : .56;
  card.push(box(w, .20, .05, cx, .80, s * .765, 8), box(w * .72, .055, .10, cx - .03, .655, s * .738, 3), box(w * .8, .13, .06, cx + .02, .385, s * .76, 3), cyl(.082, .02, cx + (front ? .30 : .16), .42, s * .748, 9, 'z'), box(.12, .025, .025, cx + .20, .80, s * .735, 2));
  if (front) parts.push(tag(blob(.085, .062, .105, .7).rotateY(s * .18).translate(.735, 1.050, s * .985), 4), tag(blob(.045, .035, .075, .7).translate(.745, .992, s * .900), 3));
  const hx = front ? -.04 : -1.0; parts.push(tag(blob(.108, .0165, .019, .6).rotateZ(-.03).translate(hx, front ? .872 : .912, s * (skinZ(hx, front ? .872 : .912) + .020)), 4));
  return { skin: merge(parts), card: merge(card) };
}
const lidBits = (poly, y0) => { const half = poly.filter((p) => p[1] > 0), loop = dense([...half, ...half.map(([x, z]) => [x, -z]).reverse()]); const o = loop.map(([x, z]) => [x, skinY(x, Math.abs(z)) - .001, z]); return strip(o, o.map(([x, y, z]) => [x, y - y0, z * .985]), 4); };

function radiator() { const p = [box(.035, .36, 1.02, 1.86, .47, 0, 3), box(.045, .035, 1.08, 1.865, .66, 0, 9), box(.045, .035, 1.08, 1.865, .28, 0, 9)]; for (let i = 0; i < 26; i++) p.push(tag(new T.BoxGeometry(.040, .33, .006).translate(1.868, .47, -.48 + i * .0384), 5)); p.push(box(.07, .10, 1.24, 1.965, .46, 0, 9)); return merge(p); }
function chassis() { const p = [];
  p.push(box(2.55, .05, 1.36, -.10, .225, 0, 9), box(1.86, .12, .10, .03, .245, .74, 4), box(1.86, .12, .10, .03, .245, -.74, 4), box(2.3, .12, .22, -.2, .27, 0, 9), box(.8, .05, 1.05, -1.72, .40, 0, 9), box(.05, .52, 1.30, .98, .52, 0, 9), box(.10, .09, 1.2, .93, .82, 0, 9));
  for (const s of [1, -1]) p.push(box(1.0, .10, .075, 1.45, .40, s * .47, 9), box(.95, .09, .08, -1.7, .36, s * .46, 9), box(.36, .30, .05, 1.38, .62, s * .52, 9)); for (let i = 0; i < 5; i++) p.push(box(.05, .03, 1.2, -.9 + i * .38, .255, 0, 9));
  p.push(box(.34, .07, .82, 1.33, .225, 0, 9), box(.26, .07, .80, -1.31, .245, 0, 9), tube([[1.2, .21, .05], [.6, .19, .08], [-.6, .19, .08], [-1.2, .22, .2], [-1.75, .27, .42], [-2.15, .27, .50]], .028, 5), cyl(.085, .46, -1.85, .29, .40, 5, 'x')); return merge(p); }
function seat(w) { const p = [], lean = .36; const back = (g) => g.translate(0, -.02, 0).rotateZ(lean).translate(-.24, .16, 0);
  p.push(tag(blob(.25, .075, w * .36, .42).rotateZ(.10).translate(.02, .10, 0), 20)); for (const s of [1, -1]) p.push(tag(blob(.24, .085, w * .12, .6).rotateZ(.10).translate(.01, .125, s * w * .42), 3), tag(back(blob(.075, .28, w * .11, .6).translate(.035, .36, s * w * .40)), 3), tag(back(cyl(.007, .14, 0, .74, s * .06, 2)), 2), tag(blob(.24, .014, .018, .4).translate(0, -.03, s * w * .33), 9));
  p.push(tag(back(blob(.058, .33, w * .34, .42).translate(0, .37, 0)), 20), tag(back(blob(.05, .09, .125, .55).translate(.012, .82, 0)), 8)); for (let i = 0; i < 4; i++) p.push(tag(back(blob(.012, .012, w * .30, .5).translate(.056, .22 + i * .085, 0)), 3)); return merge(p.map((g) => { if (!g.attributes.mat) tag(g, 8); return g; })); }
function cabin() { const p = []; const put = (g, x, y, z) => g.clone().translate(x, y, z), f = seat(.52);
  const dash = [box(.30, .20, 1.34, .80, .86, 0, 3, .4), box(.02, .095, 1.28, .650, .865, 0, 20, .3), box(.34, .06, 1.36, .82, .955, 0, 8, .5), box(.03, .15, .26, .645, .99, 0, 3), box(.012, .125, .23, .628, .99, 0, 6), box(.10, .08, .32, .66, .985, .37, 3, .5), box(.95, .16, .22, .22, .40, 0, 3, .3), cyl(.018, .12, .34, .53, 0, 2), tag(blob(.03, .03, .03, .9).translate(.34, .60, 0), 3)];
  for (const z of [-.52, .20, -.20, .60]) dash.push(box(.02, .05, .13, .652, .885, z, 9));
  const wh = [tag(new T.TorusGeometry(.178, .0145, 14, 60).rotateY(Math.PI / 2), 3), tag(blob(.03, .055, .07, .6), 3)]; for (const a of [0, Math.PI, Math.PI * 1.5]) wh.push(tag(blob(.011, .016, .07, .4).translate(0, 0, .11).rotateX(-a), 9)); wh.push(cyl(.024, .2, .11, 0, 0, 3, 'x'));
  p.push(merge(dash), merge(wh).rotateZ(-.38).translate(.52, .86, .37));
  const bench = [tag(blob(.24, .085, .62, .3).rotateZ(.08).translate(-.86, .49, 0), 20), tag(blob(.06, .31, .62, .3).rotateZ(.42).translate(-1.20, .78, 0), 20)]; for (const z of [-.41, 0, .41]) bench.push(tag(blob(.045, .065, .11, .55).rotateZ(.42).translate(-1.36, 1.11, z), 8)); for (const z of [-.2, .2]) bench.push(tag(blob(.245, .088, .004, .3).rotateZ(.08).translate(-.86, .492, z), 3));
  return { dash: merge(p), bench: merge(bench), seat: f }; }
function shellBits() { const p = [box(.03, .05, .19, .44, 1.315, 0, 3, .6)];
  for (const s of [1, -1]) p.push(tube([[-.205, .28, s * .74], [-.205, .60, s * .775], [-.205, .93, s * .745], [-.205, 1.375, s * .575]], .034, 4)); return merge(p); }
function liners() { const p = []; for (const s of [1, -1]) for (const x of [AXLE.f, AXLE.r]) p.push(tag(new T.CylinderGeometry(.385, .385, .34, 40, 1, true).rotateX(Math.PI / 2).translate(x, AXLE.y, s * .70), 6), tag(new T.CircleGeometry(.39, 40).translate(x, AXLE.y, s * .66), 6)); return merge(p); }

// ---- windows, lamps, grille and shut lines are drawn once as vector shapes and projected on the body
function decals(size) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / 4096, size / 4096); g.fillStyle = '#000'; g.fillRect(0, 0, 4096, 4096); g.lineJoin = g.lineCap = 'round'; return g; };
  const M = mk(), E = mk(), Q = mk(); const S = 871.5, F = 1684;
  const views = { side: (x, y) => [(x + 2.35) * S, (1.47 - y) * 871], top: (x, z) => [(x + 2.35) * S, 1306 + z * 871], front: (z, y) => [z * F, 2064 + (1.1 - y) * F], rear: (z, y) => [2088 + z * F, 2064 + (1.1 - y) * F] };
  const clip = { side: [0, 0, 4096, 1280], top: [0, 1280, 4096, 790], front: [0, 2064, 2040, 2032], rear: [2048, 2064, 2048, 2032] };
  const draw = (g, view, pts, col, { r = 0, line = 0, open = false, smooth = false } = {}) => { g.save(); g.beginPath(); g.rect(...clip[view]); g.clip(); const P = pts.map((p) => views[view](...p)); g.beginPath();
    if (smooth) { const n = P.length, at = (i) => open ? P[Math.max(0, Math.min(n - 1, i))] : P[(i + n) % n]; g.moveTo(...P[0]); for (let i = 0; i < (open ? n - 1 : n); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } }
    else if (r) { const n = P.length, k = r * (view === 'side' || view === 'top' ? S : F); const mid = [(P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2]; g.moveTo(...mid); for (let i = 0; i < n; i++) g.arcTo(...P[i], ...P[(i + 1) % n], k); }
    else { g.moveTo(...P[0]); P.slice(1).forEach((p) => g.lineTo(...p)); }
    if (!open) g.closePath(); if (line) { g.lineWidth = line * (view === 'side' || view === 'top' ? S : F); g.strokeStyle = col; g.stroke(); } else { g.fillStyle = col; g.fill(); } g.restore(); };
  const GL = '#f00', BK = '#0f0', LENS = '#00f', SEAM = 'rgb(0,240,0)', WHT = '#f00', RED = '#0f0', SIL = '#00f';
  // side windows, with the kick at the rear door
  const dlo = [[.885,.968],[.62,1.146],[.34,1.266],[.06,1.348],[-.30,1.374],[-.64,1.356],[-.92,1.286],[-1.09,1.190],[-1.215,1.080],[-1.19,1.050],[-.9,1.034],[-.3,1.006],[.4,.982]];
  draw(E, 'side', dlo, 'rgb(0,0,150)', { smooth: true, line: .034 }); draw(M, 'side', dlo, BK, { smooth: true, line: .020 }); draw(M, 'side', dlo, GL, { smooth: true }); draw(E, 'side', dlo, '#000', { smooth: true, line: .020 }); draw(E, 'side', dlo, '#000', { smooth: true });
  draw(M, 'side', [[-.165,1.42],[-.255,1.42],[-.255,.98],[-.165,.98]], BK); draw(M, 'side', [[-.935,1.282],[-.965,1.274],[-.965,1.0],[-.935,1.0]], BK); draw(M, 'side', [[.585,1.168],[.56,1.184],[.56,.96],[.585,.96]], BK);
  // doors
  const soft = (v, p, w) => { M.globalCompositeOperation = 'lighten'; draw(M, v, p, 'rgb(0,84,0)', { smooth: true, open: true, line: w }); M.globalCompositeOperation = 'source-over'; };   // the bumper joints: a pale shadow, not a black line
  const seam = (v, p, w = .0068, smooth = true) => draw(M, v, p, SEAM, { smooth, open: true, line: w });
  seam('side', [[.905,.955],[.885,.86],[.87,.6],[.835,.36],[.80,.27]]); seam('side', [[-.205,.99],[-.205,.7],[-.215,.4],[-.23,.27]]); seam('side', [[-1.265,1.05],[-1.19,.90],[-1.09,.80],[-1.01,.68],[-.955,.52],[-.93,.36],[-.91,.27]]); seam('side', [[.80,.27],[0,.262],[-.91,.27]]);
  soft('side', [[1.79,.80],[1.85,.70],[1.79,.56]], .0058); soft('side', [[-1.95,.905],[-1.88,.82],[-1.72,.77]], .0055);
  draw(M, 'side', [[-1.45,.99],[-1.60,.99],[-1.60,.85],[-1.45,.85]], SEAM, { r: .025, line: .004 });
  draw(M, 'side', [[2.35,.20],[1.7,.20],[1.0,.225],[-.9,.225],[-1.7,.22],[-2.35,.24],[-2.35,0],[2.35,0]], BK);
  // windscreen, rear window, sunroof, bonnet, boot
  draw(M, 'top', [[1.175,-.02],[1.17,.3],[1.115,.54],[1.03,.668],[.64,.607],[.31,.556],[.275,.3],[.27,-.02]], GL, { r: .02 }); draw(M, 'top', [[1.24,-.02],[1.23,.3],[1.16,.62],[1.05,.735],[1.03,.668],[1.115,.54],[1.17,.3],[1.175,-.02]], BK);
  draw(M, 'top', [[-.90,-.02],[-.91,.3],[-.95,.50],[-1.28,.540],[-1.60,.545],[-1.685,.3],[-1.695,-.02]], GL, { r: .03 }); draw(M, 'top', [[-.885,-.02],[-.90,.3],[-.94,.52],[-1.28,.560],[-1.62,.565],[-1.705,.3],[-1.715,-.02]], BK, { line: .014, r: .03 });
  draw(M, 'top', [[.13,-.02],[.12,.39],[-.36,.39],[-.37,-.02]], '#0c0', { r: .04 }); draw(E, 'top', [[.13,-.02],[.12,.39],[-.36,.39],[-.37,-.02]], '#000', { r: .04 });
  seam('top', [[1.20,.665],[1.5,.672],[1.9,.615],[2.2,.47]]); seam('top', [[-1.70,.585],[-1.9,.595],[-2.25,.53]]); seam('top', [[.27,.512],[-.3,.500],[-.90,.495]], .010);
  // front: swept lamps, a thin black band with two bright lines, and the large six-sided grille
  const lampF = [[.355,.752],[.42,.770],[.52,.788],[.63,.803],[.75,.815],[1.0,.822],[1.0,.690],[.75,.698],[.60,.703],[.47,.714]], line = { smooth: true, open: true };
  draw(M, 'front', [[-.03,.748],[.14,.752],[.40,.772],[.44,.728],[.14,.706],[-.03,.698]], GL); draw(M, 'front', lampF, BK, { smooth: true, line: .012 }); draw(M, 'front', lampF, LENS, { smooth: true });
  const lampS = [[2.42,.822],[2.17,.815],[2.02,.840],[1.84,.874],[1.62,.902],[1.74,.838],[1.88,.772],[2.02,.724],[2.17,.698],[2.42,.690]];
  draw(M, 'side', lampS, BK, { smooth: true, line: .012 }); draw(M, 'side', lampS, LENS, { smooth: true }); draw(M, 'top', [[2.4,.42],[2.15,.55],[1.9,.8],[2.4,.9]], '#000');
  // inside the lamp: smoked ends, two projectors in bright bezels, claws, and one light line that runs the whole length
  draw(M, 'side', [[1.62,.902],[1.86,.870],[1.90,.800],[1.86,.788],[1.74,.842]], BK, { smooth: true });
  for (const [v, p] of [['front', [[.40,.760],[.52,.777],[.63,.791],[.75,.801],[1.0,.806]]], ['side', [[2.42,.806],[2.17,.801],[2.02,.824],[1.88,.853]]]]) draw(E, v, p, 'rgb(0,0,110)', { ...line, line: .005 });
  draw(E, 'side', [[2.115,.800],[2.060,.762],[2.090,.738]], SIL, { ...line, line: .012 }); draw(E, 'side', [[2.020,.822],[1.960,.782],[1.990,.756]], SIL, { ...line, line: .012 }); draw(E, 'side', [[1.930,.840],[1.880,.812],[1.900,.792]], SIL, { ...line, line: .009 });
  draw(E, 'front', [[.42,.722],[.50,.720],[.62,.712],[.75,.708],[1.0,.702]], WHT, { ...line, line: .013 }); draw(E, 'side', [[2.42,.702],[2.17,.709],[2.05,.728],[1.93,.768],[1.83,.812]], WHT, { ...line, line: .012 });
  for (const [z, y, k] of [[.640,.758,1], [.540,.750,.74]]) { const [a, b] = views.front(z, y), oval = (q, c) => { E.fillStyle = c; E.beginPath(); E.ellipse(a, b, q * k * F * 1.12, q * k * F * .94, 0, 0, 7); E.fill(); };
    oval(.041, 'rgb(0,0,230)'); oval(.0365, '#000'); oval(.034, 'rgb(0,0,90)'); oval(.031, '#000'); const g = E.createRadialGradient(a - 4 * k, b - 6 * k, 2, a, b, .029 * k * F); g.addColorStop(0, '#f00'); g.addColorStop(.42, '#f00'); g.addColorStop(.72, 'rgb(110,0,40)'); g.addColorStop(1, 'rgb(26,0,70)'); oval(.028, g); }
  const grille = [[-.03,.668],[.36,.660],[.43,.630],[.672,.425],[.662,.375],[.52,.272],[-.03,.262]];
  draw(M, 'front', grille, GL, { r: .03 }); draw(M, 'front', [[-.03,.520],[.50,.516],[.62,.415],[.61,.385],[.50,.300],[-.03,.292]], BK, { r: .03 });
  draw(M, 'front', [[.545,.268],[.66,.335],[.735,.435],[.80,.430],[.80,.262]], BK, { r: .02 }); draw(M, 'side', [[2.42,.436],[2.16,.430],[2.125,.40],[2.13,.29],[2.16,.264],[2.42,.262]], BK, { r: .02 });
  soft('front', [[.44,.672],[.58,.655],[.70,.615],[.80,.585]], .0058); soft('side', [[2.42,.605],[2.16,.602],[2.12,.55],[2.105,.40],[2.12,.27]], .0058);
  soft('front', [[-.03,.766],[.14,.770],[.28,.780],[.43,.797]], .0055);
  draw(E, 'front', grille, 'rgb(0,0,120)', { r: .03, line: .0075 });                                     // a satin edge round the grille
  draw(M, 'front', [[-.03,.19],[1,.19],[1,0],[-.03,0]], BK);
  // rear: smoked wrap-round lamps, black lower band with a silver blade, vertical slits
  const tl = [[.335,.915],[.44,.948],[.60,.966],[.76,.974],[1.0,.976],[1.0,.852],[.76,.856],[.60,.866],[.43,.884]], ts = [[-2.42,.976],[-2.18,.974],[-2.0,.985],[-1.76,.974],[-1.90,.926],[-2.06,.876],[-2.18,.856],[-2.42,.850]];
  draw(M, 'rear', tl, BK, { smooth: true, line: .010 }); draw(M, 'rear', tl, GL, { smooth: true }); draw(M, 'side', ts, BK, { smooth: true, line: .010 }); draw(M, 'side', ts, GL, { smooth: true });
  draw(E, 'rear', [[.36,.914],[.45,.926],[.60,.934],[.76,.938],[1,.938],[1,.862],[.76,.866],[.60,.876],[.44,.892]], 'rgb(0,60,0)', { smooth: true }); draw(E, 'side', [[-2.42,.938],[-2.18,.938],[-1.96,.956],[-1.84,.956],[-1.93,.924],[-2.06,.888],[-2.18,.866],[-2.42,.862]], 'rgb(0,60,0)', { smooth: true });
  draw(E, 'rear', [[.40,.910],[.58,.905],[.76,.902],[1,.902]], RED, { ...line, line: .017 }); draw(E, 'side', [[-2.42,.902],[-2.18,.903],[-2.04,.920],[-1.92,.944]], RED, { ...line, line: .017 });
  soft('rear', [[-.02,.652],[.36,.655],[.44,.70],[.525,.85]], .006); seam('rear', [[.525,.97],[.53,1.05]], .005);
  draw(M, 'rear', [[-.02,.440],[.44,.440],[.55,.425],[.70,.335],[.72,.30],[-.02,.30]], BK, { r: .02 }); draw(M, 'rear', [[-.02,.255],[1,.255],[1,0],[-.02,0]], BK); draw(E, 'rear', [[.46,.395],[.58,.385]], 'rgb(0,120,0)', { open: true, line: .020 });
  draw(M, 'rear', [[.735,.62],[.752,.615],[.748,.50],[.725,.44],[.715,.445]], BK, { r: .006 });
  draw(Q, 'side', PANEL.doorF, '#f00'); draw(Q, 'side', PANEL.doorR, '#0f0'); draw(Q, 'top', PANEL.hood, '#f00', { r: .04 }); draw(Q, 'top', PANEL.boot, '#0f0', { r: .03 }); draw(Q, 'rear', [[-.02,1.2],[.53,1.2],[.53,.86],[.44,.70],[.36,.658],[-.02,.655]], '#0f0', { r: .02 });
  draw(Q, 'side', [[2.5,.684],[2.17,.692],[2.02,.718],[1.885,.765],[1.82,.72],[1.79,.55],[1.75,.40],[1.6,0],[2.5,0]], '#00f'); draw(Q, 'front', [[-.02,.690],[.14,.698],[.44,.712],[.60,.697],[.75,.692],[1,.684],[1,0],[-.02,0]], '#00f');
  draw(Q, 'side', [[-2.5,.846],[-2.18,.850],[-2.06,.870],[-1.94,.905],[-1.80,.80],[-1.74,.70],[-1.68,.40],[-1.5,0],[-2.5,0]], '#00f'); draw(Q, 'rear', [[-.02,.645],[.37,.648],[.45,.69],[.54,.855],[.60,.860],[.76,.850],[1,.846],[1,0],[-.02,0]], '#00f');
  const tx = (g) => { const t = new T.CanvasTexture(g.canvas); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 512; const g = pc.getContext('2d'); g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 1024, 512); g.save(); g.scale(2, 2); g.fillStyle = '#0d0e10'; g.fillRect(0, 0, 512, 116); g.strokeStyle = '#6d7278'; g.lineWidth = 3; g.strokeRect(6, 6, 500, 104); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#e9ebee'; g.font = 'italic 700 58px "Mona Sans Variable", sans-serif'; g.fillText('ALTIS', 112, 62); g.fillStyle = '#d3202c'; g.font = 'italic 800 100px "Saira Variable", sans-serif'; g.fillText('X', 318, 63);
  // lower half: the name on the engine's cam cover. Change ENGINE_NAME to change the lettering.
  g.restore(); { const [a, b] = [ENGINE_NAME.slice(0, ENGINE_NAME.lastIndexOf(' ')), ENGINE_NAME.slice(ENGINE_NAME.lastIndexOf(' ') + 1)]; g.textBaseline = 'middle'; g.textAlign = 'left'; const F = (q) => `italic 800 expanded ${q}px "Saira Variable", sans-serif`; g.font = F(132); const wa = g.measureText(a).width, wb = g.measureText(b).width, k = Math.min(1, 900 / (wa + wb + 60)); g.save(); g.translate(512, 362); g.scale(k, 1); const x = -(wa + wb + 60) / 2; const sh = g.createLinearGradient(0, -52, 0, 52); sh.addColorStop(0, '#ffffff'); sh.addColorStop(.5, '#d5dadf'); sh.addColorStop(.52, '#a9b0b7'); sh.addColorStop(1, '#f2f4f6'); g.fillStyle = sh; g.fillText(a, x, 4); g.fillStyle = '#ff2a2f'; g.fillText(b, x + wa + 60, 4); g.restore(); g.fillStyle = '#ff2a2f'; g.fillRect(40, 442, 944, 6); g.fillStyle = '#7d848b'; g.fillRect(40, 268, 944, 3); }
  // small copies the processor can read, used to throw away triangles a panel would never show
  const read = (src) => { const c = document.createElement('canvas'); c.width = c.height = 1024; const k = c.getContext('2d', { willReadFrequently: true }); k.imageSmoothingQuality = 'high'; k.drawImage(src.canvas, 0, 0, 1024, 1024); return k.getImageData(0, 0, 1024, 1024).data; };
  return { mask: tx(M), emit: tx(E), part: tx(Q), plate: tx(g), dash: dashSheet(), dial: dialSheet(), trip: tripScreen(), cpu: { mask: read(M), part: read(Q) } };
}

// what stays in the engine bay when the engine leaves it
function bay() { const x = 1.50; return merge([tube([[x - .06, .77, -.12], [x - .14, .82, -.28], [x - .02, .80, -.42], [x + .16, .76, -.46]], .034, 3, 24), box(.24, .15, .20, x + .12, .72, -.50, 3), box(.18, .17, .24, x - .12, .70, .56, 3), cyl(.012, .03, x - .16, .80, .49, 10), cyl(.012, .03, x - .16, .80, .63, 9), box(.10, .12, .09, x + .20, .70, .60, 13, .4), cyl(.022, .02, x + .20, .77, .60, 3)]); }

function trimKit(skin) {
  const end = (t) => { const g = pick(skin, t); g.boundingSphere = new T.Sphere(new T.Vector3(), 4); return new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })); }, ahead = end((x) => x > 1.4), behind = end((x) => x < -1.4), ray = new T.Raycaster(), hit = (o, d) => { ray.set(new T.Vector3(...o), new T.Vector3(...d)); return ray.intersectObject(o[0] > 0 ? ahead : behind)[0]; };
  const nose = (z, y, d = 1) => { const h = hit([d * 4, y, z], [-d, 0, 0]); return h ? h.point.x : d * 2.2; }, front = [], shell = [], rear = [], boot = [], N = 14;
  const run = (y, w, out, m, r0, bow = 0) => front.push(tube(Array.from({ length: N + 1 }, (_, i) => { const z = w * (i / N * 2 - 1), q = y + bow * Math.pow(Math.abs(z) / w, 1.3); return [nose(z, q) + out, q, z]; }), r0, m, 40));
  for (const [y, w] of [[.315, .50], [.358, .56], [.401, .60], [.444, .57], [.487, .52]]) run(y, w, .006, 17, .0085);                                            // grille bars
  run(.740, .40, .004, 15, .0056, .026); run(.712, .43, .004, 15, .0046, .014);                                                                                   // bright lines from lamp to lamp
  const bx = nose(0, .722) + .010, ringG = new T.TorusGeometry(1, .13, 10, 44).rotateY(Math.PI / 2).scale(.045, .042, .062).translate(bx, .722, 0); front.push(tag(ringG, 2), tag(blob(.010, .036, .054, .9).translate(bx - .006, .722, 0), 3));
  for (const s of [1, -1]) { const h = hit([4, .345, s * .705], [-1, 0, 0]), p = h.point, q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(.86, 0, s * .5).normalize()), put = (g) => g.applyQuaternion(q).translate(p.x + .004, p.y, p.z); front.push(put(cyl(.040, .020, 0, 0, 0, 2)), put(cyl(.033, .026, 0, 0, 0, 3)), put(tag(blob(.027, .020, .027, .9), 16))); }
  // a rounded skirt pulled along a path on the skin
  const skirt = (path, y0, y1, out, m, shut) => { const prof = [[-.012, y1], [out * .45, y1 - .008], [out * .85, y1 - (y1 - y0) * .35], [out, y0 + (y1 - y0) * .22], [out * .8, y0 + .006], [out * .2, y0], [-.05, y0]], K = prof.length, pos = [], idx = [];
    path.forEach((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const e = shut ? Math.min(1, Math.min(i, path.length - 1 - i) / 2.5 + .05) : 1; for (const [o, y] of prof) pos.push(p[0] + tz * o * e, y, p[1] - tx * o * e); });
    for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return tag(g, m); };
  const round = (y, x0, x1, d) => { const side = [], nosed = []; for (let i = 0; i <= 8; i++) { const x = x0 + (x1 - x0) * i / 8; side.push([x, skinZ(x, y)]); } const w = side[8][1] - .012; for (let i = 1; i < 26; i++) { const z = w * Math.cos(i / 26 * Math.PI); nosed.push([nose(z, y, d), z]); } let o = [...side, ...nosed, ...side.map(([x, z]) => [x, -z]).reverse()]; for (let k = 0; k < 6; k++) o = o.map((p, i) => i && i < o.length - 1 ? [0, 1].map((q) => (o[i - 1][q] + 2 * p[q] + o[i + 1][q]) / 4) : p); return o; };
  const f = round(.25, 1.765, 2.13, 1), b = round(.33, -1.70, -2.13, -1); front.push(skirt(f.reverse(), .160, .250, .020, 4)); rear.push(skirt(b, .185, .285, .010, 4), skirt(b.slice(9, -9), .262, .306, .020, 15));
  for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 24; i++) { const x = .985 - 1.90 * i / 24; p.push([x, s * skinZ(x, .27)]); } shell.push(skirt(s > 0 ? p.reverse() : p, .150, .272, .030, 4, true)); }
  boot.push(tube(Array.from({ length: 13 }, (_, i) => { const z = .335 * (i / 6 - 1); return [nose(z, .902, -1) - .003, .902, z]; }), .0095, 2, 24));
  return { front: merge(front), rear: merge(rear), shell: merge(shell), boot: merge(boot), nose };
}

// Five groups can fade on their own: body, engine, front-left corner, its wheel, and the front-left door.
// The body shader decides per pixel which panel a point belongs to. This makes the same decision per triangle,
// generously, so each panel only carries the triangles it can actually show.
function trim(geo, part, glass, cpu) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, R = geo.attributes.region.array, src = geo.index.array, idx = [], W = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.34, .33, .33]];
  const at = (img, u, v) => { const x = Math.min(1023, Math.max(0, u / 4 | 0)), y = Math.min(1023, Math.max(0, v / 4 | 0)), i = (y * 1024 + x) * 4; return i; };
  for (let i = 0; i < src.length; i += 3) { const a = src[i], b = src[i + 1], c = src[i + 2]; let hit = false;
    for (let w = 0; w < 7 && !hit; w++) { const [p, q, r] = W[w], g = (A, s, k) => A[a * s + k] * p + A[b * s + k] * q + A[c * s + k] * r, x = g(P, 3, 0), y = g(P, 3, 1), z = Math.abs(g(P, 3, 2)), nx = g(N, 3, 0), top = g(R, 1, 0), views = [];
      if (x > 1.93 && nx > (x > 2.17 ? .22 : .5)) views.push(2); if (x < -1.96 && nx < -.52) views.push(3); if (!(x > 1.97 && nx > .7) && !(x < -2 && nx < -.72)) { if (top > .01) views.push(1); if (top < .99) views.push(0); }
      if (z > .55 && Math.min(Math.hypot(x - AXLE.f, y - AXLE.y), Math.hypot(x - AXLE.r, y - AXLE.y)) < .345) continue;
      for (const v of views) { const j = v === 2 ? at(0, z * 1684, 2064 + (1.1 - y) * 1684) : v === 3 ? at(0, 2088 + z * 1684, 2064 + (1.1 - y) * 1684) : v === 1 ? at(0, (x + 2.35) * 871.5, 1306 + z * 871) : at(0, (x + 2.35) * 871.5, (1.47 - y) * 871), s = cpu.part, r0 = s[j] / 255, g0 = s[j + 1] / 255, b0 = s[j + 2] / 255;
        const A = v === 0 ? r0 : 0, B = v === 0 ? g0 : 0, H = v === 1 && x > 0 ? r0 : 0, T2 = (v === 1 || v === 3) && x < 0 ? g0 : 0, U = v !== 1 ? b0 : 0, free = 1 - Math.max(A, B, H, T2, U), fr = x > 1.15 || (x > .76 && y < 1.0), nf = !(x > 1.23 || (x > .84 && y < .93));
        const keep = part === 1 ? A : part === 2 ? B : part === 3 ? H : part === 4 ? T2 : part === 5 ? (x > 0 ? U : 0) : part === 6 ? (x < 0 ? U : 0) : part === 7 ? (fr ? free : 0) : (nf ? free : 0); if (keep < .02) continue;
        const lamp = v >= 2 || (v === 0 && Math.abs(x) > 1.70), m = cpu.mask[j]; if (glass ? !lamp && m > 8 : lamp || m < 250) { hit = true; break; } } }
    if (hit) idx.push(a, b, c); }
  const o = new T.BufferGeometry(); for (const k in geo.attributes) o.setAttribute(k, geo.attributes[k]); o.setIndex(idx); return o;
}

const breathe = () => new Promise((r) => setTimeout(r));      // lets the page answer clicks and scrolling between the heavy steps
export async function buildCar(makeMaterial, texSize) {
  const d = decals(texSize); await breathe(); const root = new T.Group(), mk = makeMaterial(d), solids = {}, skin = body(), kit = trimKit(skin), P = {}, set = {}, S = (k) => (solids[k] ??= mk({ set: k, solid: true }));
  const own = (name) => (name === 'engine' ? 'E' : name === 'strutFL' ? 'W' : name === 'wheelFL' ? 'T' : name === 'doorFL' ? 'D' : name === 'cockpit' ? 'I' : 'B');
  const add = (name, geos, part, geo) => { const g = new T.Group(), k = own(name); g.name = name; set[name] = k; for (const x of geos) g.add(new T.Mesh(x, S(k))); if (part != null) { { const skinMesh = new T.Mesh(trim(geo, part, false, d.cpu), mk({ part, set: k })); skinMesh.renderOrder = -1; g.add(skinMesh); } if (part < 3) { const m = new T.Mesh(trim(pick(geo, (x, y) => y > .92), part, true, d.cpu), mk({ part, glass: true, set: k })); m.renderOrder = 5; g.add(m); g.userData.glass = m; } } root.add(g); return (P[name] = g); };
  const plate = (x, y) => tag(blob(.004, .056, .25, .16).translate(x, y, 0), 7);
  add('shell', [shellBits(), kit.shell], 0, pick(skin, (x, y) => x < 1.2 && !(x > -.85 && x < .72 && y > .32 && y < .86)));
  add('hood', [lidBits(PANEL.hood, .03)], 3, pick(skin, (x, y, z) => x > 1.05 && Math.abs(z) < .78 && y > .66)); add('boot', [kit.boot, lidBits(PANEL.boot.map(([x, z]) => [Math.max(x, -2.2), z]), .03)], 4, pick(skin, (x, y) => x < -1.55 && y > .55));
  add('bumperF', [plate(kit.nose(0, .585) + .006, .585), kit.front], 5, pick(skin, (x, y) => x > 1.55 && y < .86)); add('bumperR', [plate(kit.nose(0, .800, -1) - .005, .800), kit.rear], 6, pick(skin, (x, y) => x < -1.45 && y < .95));
  await breathe(); P.boot.add(P.bumperR.children[0]);           // the rear plate lives on the boot lid
  const parts = {}, corners = {}, doors = [], WG = wheelGeos();
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R';
    for (const front of [true, false]) { const n = (front ? 'doorF' : 'doorR') + k, bits = doorBits(front, s); add(n, [bits.skin], front ? 1 : 2, front ? pick(skin, (x, y, z) => x > -.3 && x < .95 && z * s > .4) : pick(skin, (x, y, z) => x > -1.55 && x < -.1 && z * s > .4));
      const glass = P[n].userData.glass, make = (fine) => { const l = doorLayers(front ? PANEL.doorF : PANEL.doorR, s, front, bits.card.clone(), fine), names = {}, g = new T.Group(), st = stack(g, S(own(n)), l.layers, names), sc = fine && screws(boltGeo(.0085, .035), S(own(n)), l.bolts, .10); if (sc) g.add(sc.mesh); P[n].add(g); return { g, names, set(q, t) { st.set(q, t); sc && sc.set(q, (_, i, v) => v.copy(names.d_inner.position)); } }; };
      const far = make(false), near = n === 'doorFL' ? make(true) : null; if (near) Object.assign(parts, near.names);
      doors.push((q, t, ajar, close) => { const see = q > .004 || ajar, use = near && close ? near : far; far.g.visible = see && use === far; if (near) near.g.visible = see && use === near; use.set(q, t); glass.position.set(0, .30 * q, -s * .06 * q); }); }
    add('fender' + k, [], 7, pick(skin, (x, y, z) => x > .72 && z * s >= 0));
    for (const e of ['F', 'R']) { const id = e + k, g = add('strut' + id, []), wg = add('wheel' + id, []), hold = (o, to) => { o.root.position.set(AXLE[e.toLowerCase()], AXLE.y, s * AXLE.z); o.root.scale.z = s; to.add(o.root); return o; };
      const sets = [false, ...(id === 'FL' ? [true] : [])].map((fine) => ({ c: hold(buildCorner(e === 'F', S(own('strut' + id)), fine), g), w: hold(buildWheel(WG, S(own('wheel' + id)), fine), wg) }));
      corners[id] = (rim, coil, t, roll, close) => { const use = close && sets[1] ? 1 : 0; sets.forEach((q, i) => { q.c.root.visible = q.w.root.visible = i === use; }); const q = sets[use]; q.w.roll.rotation.z = roll; if (wg.visible) q.w.set(rim, t); if (g.visible) q.c.set(rim, coil, t, roll); };
      if (sets[1]) { Object.assign(parts, sets[1].c.names, sets[1].w.names); parts.far_rim = sets[0].w.names.w_rim; } } }
  await breathe(); add('chassis', [chassis()]); add('liners', [liners()]); add('bay', [bay()]); add('radiator', [radiator()]); const C = cabin(); add('dash', [C.dash]); add('bench', [C.bench]);
  await breathe(); const E = buildEngine(S('E')); await breathe(); add('engine', []); E.root.position.set(1.48, .345, .10); E.whole.position.copy(E.root.position); P.engine.add(E.root, E.whole); Object.assign(parts, E.names, { e_whole: E.whole });
  await breathe(); const I = buildCockpit(S('I')); await breathe(); const cells = I.shade(); await breathe(); add('cockpit', []); P.cockpit.add(I.root); Object.assign(parts, I.names);
  await breathe();
  // a soft flare in front of each lamp, seen only from ahead
  for (const s of [1, -1]) { const g = new T.BufferGeometry(), c = [[.640, 1], [.540, .7]], pos = [], off = [], idx = []; c.forEach(([z, k], i) => { const x = kit.nose(z, .757) + .01; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, .757, s * z); off.push(u * k, v * k); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('off', new T.Float32BufferAttribute(off, 2)); g.setIndex(idx); const m = new T.Mesh(g, mk({ flare: true })); m.frustumCulled = false; m.renderOrder = 9; P[s > 0 ? 'fenderL' : 'fenderR'].add(m); }
  for (const s of [1, -1]) { const g = add('seat' + (s > 0 ? 'L' : 'R'), [C.seat]); g.children[0].position.set(-.05, .37, s * .37); }
  // body fasteners, drawn a little larger than life so they read from across the room
  const B = [], put = (part, ax, key, pts) => pts.forEach((p) => B.push({ p, ax, part, key }));
  put('hood', [0, 1, 0], 'front', [[1.25, 1.0, .50], [1.31, .995, .50], [1.25, 1.0, -.50], [1.31, .995, -.50]]); put('boot', [0, 1, 0], 'rear', [[-1.76, 1.11, .46], [-1.82, 1.11, .46], [-1.76, 1.11, -.46], [-1.82, 1.11, -.46]]);
  for (const s of [1, -1]) { put(s > 0 ? 'fenderL' : 'fenderR', [0, .8, s * .6], 'front', [[1.15, .90, s * .70], [1.40, .87, s * .70], [1.65, .83, s * .69], [1.88, .78, s * .66]]); put(s > 0 ? 'fenderL' : 'fenderR', [-1, 0, s * .4], 'front', [[.86, .45, s * .86], [.86, .32, s * .86]]); put('shell', [0, 0, s], 'shell', [[-.9, .30, s * .82], [-.45, .29, s * .82], [0, .29, s * .82], [.45, .29, s * .82]]); put(s > 0 ? 'seatL' : 'seatR', [0, 1, 0], 'seats', [[.12, .33, s * .52], [.12, .33, s * .22], [-.24, .33, s * .52], [-.24, .33, s * .22]]); }
  put('bumperF', [1, .25, 0], 'front', [[2.20, .66, .55], [2.24, .66, .28], [2.24, .66, -.28], [2.20, .66, -.55]]); put('bumperR', [-1, .25, 0], 'rear', [[-2.22, .60, .50], [-2.25, .60, .2], [-2.25, .60, -.2], [-2.22, .60, -.50]]);
  const fast = screws(boltGeo(.015, .062), S('B'), B, .16, 6); root.add(fast.mesh);
  return { root, parts: P, layers: parts, set, corners, doors, engine: (k, t, spin, close) => { E.root.visible = close; E.whole.visible = !close; if (close) E.set(k, t, spin); }, fast, inside: I.set, cells, trip: d.trip, meshOf: solids };
}
