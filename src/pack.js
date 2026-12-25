// Every part of the car stays its own object, free to move, hide and come apart. But handing a hundred objects to the
// graphics chip one by one is what a slow processor spends most of its time on, so all parts that share a finish are
// poured into one buffer here and drawn with a single call. Each corner knows the number of its part, and looks up
// where that part is this frame in a small table.
import * as T from 'three';

class Pack extends T.Mesh {
  constructor(geometry, material, data) { super(geometry, material); this.data = data; this.isBatchedMesh = true; this.colorTexture = this._colorsTexture = this._multiDrawInstances = this._indirectTexture = null; this.frustumCulled = this.matrixAutoUpdate = false; }
  get _multiDrawStarts() { return this.data.starts; } get _multiDrawCounts() { return this.data.counts; } get _multiDrawCount() { return this.data.n; } get _matricesTexture() { return this.data.table; }
  get far() { return this.data.far; }
  onBeforeRender(renderer, scene, camera) { this.data.choose(renderer.info.render.frame, camera); }
  twin(material) { return new Pack(this.geometry, material, this.data); }      // the same parts in another finish
}

const shown = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; }, V = new T.Vector3(), M = new T.Matrix4(), F = new T.Frustum(), S = new T.Sphere();

function build(items, glass, shelf) {
  let nv = 0, ni = 0; const lists = items.map((o) => { const g = o.geometry, total = g.attributes.position.count, map = new Int32Array(total).fill(-1), used = [], src = g.index?.array, len = src ? src.length : total; for (let i = 0; i < len; i++) { const v = src ? src[i] : i; if (map[v] < 0) { map[v] = used.length; used.push(v); } } nv += used.length; ni += len; return { g, map, used, src, len }; });
  const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), tag = new Uint16Array(nv * 4), idx = new Uint32Array(ni); let v = 0, i = 0;
  const parts = lists.map(({ g, map, used, src, len }, id) => { const P = g.attributes.position.array, N = g.attributes.normal.array, mat = g.attributes.mat?.array, reg = g.attributes.region?.array, part = items[id].material.userData.part, v0 = v, i0 = i;
    for (const q of used) { pos[v * 3] = P[q * 3]; pos[v * 3 + 1] = P[q * 3 + 1]; pos[v * 3 + 2] = P[q * 3 + 2]; const x = N[q * 3], y = N[q * 3 + 1], z = N[q * 3 + 2], l = 32767 / (Math.hypot(x, y, z) || 1); nor[v * 4] = x * l; nor[v * 4 + 1] = y * l; nor[v * 4 + 2] = z * l; tag[v * 4] = mat ? mat[q] : 0; tag[v * 4 + 1] = reg ? Math.round(reg[q] * 255) : 0; tag[v * 4 + 2] = shelf.first + id; tag[v * 4 + 3] = part; v++; }
    for (let k = 0; k < len; k++) idx[i++] = map[src ? src[k] : k] + v0; g.computeBoundingSphere(); return { o: items[id], start: i0, count: len, ball: g.boundingSphere, x: 0, y: 0, z: 0, r: 0, d: 0, on: false }; });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); geo.setAttribute('tags', new T.BufferAttribute(tag, 4)); geo.setIndex(new T.BufferAttribute(idx, 1)); geo.boundingSphere = new T.Sphere(new T.Vector3(), 50);
  const { cells, table, first } = shelf, seen = []; let stamp = -1; shelf.first += items.length;
  const data = { table, starts: new Int32Array(items.length), counts: new Int32Array(items.length), n: 0, far: 0,
    // once a frame, when everything has moved
    sync() { for (let k = 0; k < parts.length; k++) { const p = parts[k]; p.on = shown(p.o); if (!p.on) continue; const e = p.o.matrixWorld.elements, at = (first + k) * 16; let same = true; for (let j = 0; j < 16; j++) { const n = Math.fround(e[j]); if (cells[at + j] !== n) { cells[at + j] = n; same = false; } } if (same) continue; shelf.moved = true; V.copy(p.ball.center).applyMatrix4(p.o.matrixWorld); p.x = V.x; p.y = V.y; p.z = V.z; p.r = p.ball.radius * 1.02; } },
    // once a picture: which parts can be seen from here, nearest first, so hidden surfaces are skipped before they cost anything
    choose(frame, camera) { if (frame === stamp) return; stamp = frame; F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const c = camera.matrixWorld.elements; seen.length = 0;
      for (const p of parts) { if (!p.on || !shown(p.o)) continue; S.center.set(p.x, p.y, p.z); S.radius = p.r; if (!F.intersectsSphere(S)) continue; p.d = Math.hypot(p.x - c[12], p.y - c[13], p.z - c[14]); seen.push(p); }
      seen.sort(glass ? (a, b) => b.d - a.d : (a, b) => a.d - b.d); let n = 0, end = -1; for (const p of seen) { if (p.start === end) data.counts[n - 1] += p.count; else { data.starts[n] = p.start * 4; data.counts[n++] = p.count; } end = p.start + p.count; } data.n = n; data.far = seen.length ? seen[0].d : 99; } };
  return { geo, data };
}

export function packUp(root) {
  const groups = new Map(), packs = []; root.traverse((o) => { const k = o.isMesh && !o.isInstancedMesh && o.material.userData.kind; if (!k) return; const key = k + o.renderOrder; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); });
  let total = 0; for (const items of groups.values()) total += items.length; const cells = new Float32Array(total * 16), shelf = { cells, first: 0, moved: true, table: new T.DataTexture(cells, 4, total, T.RGBAFormat, T.FloatType) };      // one table for the whole car, sent once a frame and only if something moved
  for (const some of groups.values()) { const first = some[0], { geo, data } = build(some, first.material.transparent, shelf), p = new Pack(geo, first.material, data); p.renderOrder = first.renderOrder; packs.push(p); for (const o of some) { o.isMesh = false; o.geometry = null; } }      // the parts themselves only carry positions from now on
  root.add(...packs); return { list: packs, sync() { for (const p of packs) p.data.sync(); if (shelf.moved) { shelf.moved = false; shelf.table.needsUpdate = true; } } };
}
