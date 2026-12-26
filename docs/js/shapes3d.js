// Bentuk 3D dasar bergaya sketsa: warna polos dengan garis tepi tinta. Dipakai rumah dan mainan di beranda.
import * as T from './vendor/three.module.min.js';
export { T };
export const INK = 0x2a2233, PAPER = 0xffffff;

/* ---------- bentuk dasar ---------- */
export function box(w, h, d, r = .06) {      // kotak bersudut bulat
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(2, 2, 2, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = new T.Vector3(), q = new T.Vector3();
  const map = (t, m) => { const a = Math.abs(t), s = Math.sign(t); return a < .2 ? 0 : s * (a < .5 ? m - r : a < .9 ? m - r * .42 : m); };
  for (let i = 0; i < p.count; i++) {
    v.set(map(p.getX(i), H[0]), map(p.getY(i), H[1]), map(p.getZ(i), H[2])); q.set(T.MathUtils.clamp(v.x, r - H[0], H[0] - r), T.MathUtils.clamp(v.y, r - H[1], H[1] - r), T.MathUtils.clamp(v.z, r - H[2], H[2] - r));
    v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r);
  }
  return g;
}
export const ball = (r, sy = 1) => new T.SphereGeometry(r, r < .15 ? 14 : r < .4 ? 20 : 28, r < .15 ? 10 : r < .4 ? 14 : 20).scale(1, sy, 1);
export const tube = (a, b, h, seg = 28) => new T.CylinderGeometry(a, b, h, seg);
export const cone = (r, h, seg = 20) => new T.ConeGeometry(r, h, seg);
export const slab = (pts, d) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
export function hull(g, k) {      // garis tepi: salinan yang sedikit lebih gemuk, dilihat dari sisi dalam
  const p = g.attributes.position, n = (g.index ? g.toNonIndexed() : g).attributes, sum = new Map(), grid = v => Math.round(v * 500) + 8192, key = (a, i) => (grid(a.getX(i)) * 16384 + grid(a.getY(i))) * 16384 + grid(a.getZ(i)), q = n.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < q.count; i += 3) {
    a.fromBufferAttribute(q, i); b.fromBufferAttribute(q, i + 1); c.fromBufferAttribute(q, i + 2); b.sub(a); c.sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue; b.normalize();
    for (let j = 0; j < 3; j++) { const l = key(q, i + j), s = sum.get(l) || sum.set(l, []).get(l); if (!s.some(m => m.dot(b) > .98)) s.push(b.clone()); }
  }
  const o = g.clone(), op = o.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(p, i)); if (!s) continue; a.set(0, 0, 0); for (const m of s) a.add(m); a.normalize(); const f = 1 / Math.max(.55, Math.min(...s.map(m => m.dot(a)))); op.setXYZ(i, p.getX(i) + a.x * k * f, p.getY(i) + a.y * k * f, p.getZ(i) + a.z * k * f); }
  return o;
}

// Gabungkan banyak bentuk jadi satu supaya ringan digambar di HP
export function merge(list) {
  const flat = list.map(g => g.index ? g.toNonIndexed() : g), n = flat.reduce((a, g) => a + g.attributes.position.count, 0), o = new T.BufferGeometry();
  for (const k of ['position', 'normal']) { const a = new Float32Array(n * 3); let i = 0; for (const g of flat) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new T.BufferAttribute(a, 3)); }
  return o;
}
