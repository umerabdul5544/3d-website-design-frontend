// Small helpers every modelled part is made from. `mat` picks the surface in the car shader.
import * as T from 'three';
export const detail = { k: 1 }, seg = (n) => Math.max(5, Math.round(n * detail.k));   // fewer sides on slower machines
export const tag = (g, m) => { const n = g.attributes.position.count; g.setAttribute('mat', new T.Float32BufferAttribute(new Float32Array(n).fill(m), 1)); g.setAttribute('region', new T.Float32BufferAttribute(new Float32Array(n), 1)); g.deleteAttribute('uv'); return g; };
export function merge(list) {
  let n = 0, k = 0; for (const g of list) { const c = g.attributes.position.count; n += c; k += g.index ? g.index.count : c; }
  const size = { position: 3, normal: 3, mat: 1, region: 1 }, o = {}, idx = new Uint32Array(k), out = new T.BufferGeometry(); for (const q in size) o[q] = new Float32Array(n * size[q]);
  let v = 0, i = 0; for (const g of list) { const c = g.attributes.position.count; for (const q in size) o[q].set(g.attributes[q].array, v * size[q]); if (g.index) { const s = g.index.array; for (let j = 0; j < s.length; j++) idx[i++] = s[j] + v; } else for (let j = 0; j < c; j++) idx[i++] = j + v; v += c; }
  for (const q in size) out.setAttribute(q, new T.BufferAttribute(o[q], size[q])); out.setIndex(new T.BufferAttribute(idx, 1)); return out;
}
export function blob(a, b, c, e = .55) {               // rounded box (superellipsoid)
  const g = new T.SphereGeometry(1, ...(Math.max(a, b, c) < .05 ? [12, 8] : Math.max(a, b, c) < .13 ? [16, 10] : [22, 12]).map((n) => 2 * Math.round(n * (1 + detail.k) / 4))), p = g.attributes.position, s = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, s(p.getX(i)) * a, s(p.getY(i)) * b, s(p.getZ(i)) * c); g.computeVertexNormals(); return g; }
export const box = (w, h, d, x, y, z, m, e = .22) => tag(blob(w / 2, h / 2, d / 2, e).translate(x, y, z), m);
export const cyl = (r, h, x, y, z, m, ax = 'y', r2 = r) => { const g = new T.CylinderGeometry(r2, r, h, seg(r < .02 ? 10 : r < .05 ? 18 : 30)); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return tag(g.translate(x, y, z), m); };
export const tube = (pts, r, m, n = 24) => tag(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg(n), r, r < .012 ? 6 : seg(9)), m);
