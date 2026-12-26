// Mainan 3D di seluruh beranda: alat gambar yang melayang dan menghindari kursor, dan kolam bola cat di bagian bawah.
// Satu satuan dunia = satu piksel layar, jadi letaknya bisa diikat ke elemen halaman.
import { T, INK, box, ball, tube, cone, hull, merge } from './shapes3d.js';

const RAIN = ['#ee5a52', '#ff9f5a', '#ffd23f', '#6cc06a', '#5b8def', '#b79ce6', '#f27ba5', '#7fd1c0'], rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const thick = (pts, d = .34) => { const s = new T.Shape(); if (typeof pts === 'function') pts(s); else s.setFromPoints(pts.map(p => new T.Vector2(...p))); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .09, bevelThickness: .09, bevelSegments: 3, curveSegments: 14 }); return g.translate(0, 0, -d / 2); };
const star = () => thick(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? .48 : .98; return [Math.sin(a) * r, Math.cos(a) * r]; }));
const heart = () => thick(s => { s.moveTo(0, -.85); s.bezierCurveTo(-.45, -.45, -1, -.1, -1, .35); s.bezierCurveTo(-1, .95, -.2, 1.05, 0, .45); s.bezierCurveTo(.2, 1.05, 1, .95, 1, .35); s.bezierCurveTo(1, -.1, .45, -.45, 0, -.85); });
const arch = (r, t) => new T.TorusGeometry(r, t, 12, 30, Math.PI);
// jenis: daftar [warna, bentuk[]]; 'A' = warna acak yang berganti saat diklik; bentuk = [geometri, x, y, z, rx, ry, rz]
const KIND = {
  krayon: () => [['A', [[tube(.24, .24, 1.7), 0, .1, 0], [cone(.17, .4), 0, 1.15, 0]]], ['#fff6e6', [[tube(.255, .255, 1.05), 0, .05, 0]]], ['A', [[tube(.262, .262, .1), 0, .42, 0], [tube(.262, .262, .1), 0, -.32, 0]]]],
  pensil: () => [['A', [[tube(.2, .2, 1.6, 6), 0, .1, 0]]], ['#ffe0b5', [[cone(.2, .42, 6), 0, -.91, 0, Math.PI]]], ['A', [[cone(.085, .18, 6), 0, -1.06, 0, Math.PI]]], ['#f7a8c4', [[tube(.2, .2, .24, 20), 0, 1.02, 0]]]],
  spidol: () => [['#ffffff', [[box(.42, 1.15, .42, .1), 0, -.25, 0]]], ['A', [[box(.46, .75, .46, .12), 0, .68, 0], [box(.45, .16, .45, .05), 0, -.72, 0]]]],
  kuas: () => [['A', [[tube(.1, .06, 1.5), 0, -.35, 0]]], ['#c9d2e4', [[tube(.15, .12, .34), 0, .55, 0]]], ['A', [[cone(.17, .62), 0, 1.02, 0], [ball(.17), 0, .74, 0]]]],
  palet: () => [['#e6b274', [[tube(1, 1, .14, 40), 0, 0, 0, 1.35]]], ...[[-.5, .3], [0, .58], [.52, .3], [.55, -.28]].map(([x, y], i) => [RAIN[i * 2 % 8], [[ball(.2, .5), x, y * .97, .1 + .22 * y, 1.35]]]), ['#ffffff', [[tube(.17, .17, .16, 20), -.35, -.42, -.09, 1.35]]]],
  donat: () => [['#e6b274', [[new T.TorusGeometry(.62, .32, 16, 34)]]], ['A', [[new T.TorusGeometry(.62, .3, 16, 34), 0, 0, .09]]], ['#ffffff', [0, 1, 2, 3, 4, 5, 6].map(i => { const a = i * .9; return [box(.06, .19, .06, .03), Math.cos(a) * .62, Math.sin(a) * .62, .39, 0, 0, a * 2.3]; })]],
  pelangi: () => [['#ee5a52', [[arch(.95, .13)]]], ['#ffd23f', [[arch(.7, .13)]]], ['#7cc6e8', [[arch(.45, .13)]]], ['#ffffff', [[ball(.27), -.72, -.06, .05], [ball(.21), -.98, -.1, .05], [ball(.27), .72, -.06, .05], [ball(.21), .98, -.1, .05]]]],
  ember: () => [['#dfe6f2', [[tube(.62, .5, .95), 0, -.1, 0], [new T.TorusGeometry(.62, .05, 10, 30), 0, .38, 0, Math.PI / 2]]], ['A', [[tube(.56, .56, .1), 0, .4, 0], [ball(.15, 1.7), .42, .12, .44], [ball(.12, 1.9), .1, .18, .58]]]],
  bunga: () => [['A', [0, 1, 2, 3, 4].map(i => [ball(.38), Math.cos(i * 1.257) * .5, Math.sin(i * 1.257) * .5, 0])], ['#ffb02e', [[ball(.32), 0, 0, .18]]]],
  bintang: () => [['A', [[star()]]]], hati: () => [['A', [[heart()]]]], kubus: () => [['A', [[box(1.15, 1.15, 1.15, .22)]]]],
};
// letak: [jenis, elemen, x (0..1 lebar layar), y (0..1 tinggi elemen, atau piksel kalau > 1), ukuran px, juga di HP]
const PLACE = [
  ['bintang', '#hero', .345, .07, 25], ['krayon', '#hero', .2, .05, 36, 0], ['donat', '#hero', .035, .1, 27], ['palet', '#hero', .3, .9, 42], ['kubus', '#hero', .035, .92, 26], ['hati', '#hero', .425, .86, 25], ['pelangi', '#hero', .95, .07, 40], ['ember', '#hero', .965, .9, 32],
  ['bunga', '#hero', .9, .055, 24, 2], ['hati', '#hero', .93, .97, 17, 2],
  ['spidol', '#library', .72, 84, 40, 1], ['kuas', '#library', .83, 118, 44, 0], ['bunga', '#library', .935, 78, 32, 1], ['bintang', '#library', .97, .9, 24], ['pensil', '#library', .02, .8, 36],
  ['pelangi', '#sketsa', .72, 88, 38, 0], ['krayon', '#sketsa', .84, 92, 38, 1], ['donat', '#sketsa', .945, 84, 32, 0], ['kubus', '#sketsa', .985, .35, 24], ['hati', '#sketsa', .015, .5, 24], ['spidol', '#sketsa', .985, .7, 34], ['bintang', '#sketsa', .015, .86, 24],
  ['kubus', '#game', .74, 84, 30, 0], ['bunga', '#game', .85, 92, 34, 1], ['bintang', '#game', .945, 80, 32, 0], ['pensil', '#game', .02, .55, 36], ['ember', '#game', .98, .6, 28],
  ['kuas', '#bye', .1, .3, 46, 1], ['palet', '#bye', .9, .32, 46, 1], ['pensil', '#bye', .2, .78, 42, 0], ['ember', '#bye', .82, .8, 38, 0],
];

export function createToys(still) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 10, 9000), ink = new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), toys = [], ray = new T.Raycaster(), hits = [], v3 = new T.Vector3();
  const key = new T.DirectionalLight(0xfff4e0, 1.35); key.position.set(-5, 9, 8); scene.add(new T.HemisphereLight(0xffffff, 0xffeedd, 2.45), key);
  const cache = {}, geos = kind => cache[kind] ||= KIND[kind]().map(([color, list]) => {
    const M = list.map(([, x = 0, y = 0, z = 0, a = 0, b = 0, c = 0]) => new T.Matrix4().makeRotationFromEuler(new T.Euler(a, b, c)).setPosition(x, y, z)); return { color, fill: merge(list.map(([g], i) => g.clone().applyMatrix4(M[i]))), edge: merge(list.map(([g], i) => hull(g, .042).applyMatrix4(M[i]))) };
  });
  PLACE.forEach(([kind, el, x, y, size, phone], i) => {
    const g = new T.Group(), color = RAIN[(i * 3 + Math.floor(rnd(0, 8))) % 8], own = new T.MeshStandardMaterial({ color, roughness: .6 }), q = { g, el, x, y, size, phone, own, color, ox: 0, oy: 0, vx: 0, vy: 0, spin: 0, turn: 0, p: rnd(0, 6), tilt: rnd(-.5, .5), hx: 0, hy: 0, on: true, pop: 0 };
    for (const p of geos(kind)) { const m = new T.Mesh(p.fill, p.color === 'A' ? own : new T.MeshStandardMaterial({ color: p.color, roughness: .7 })); m.userData.toy = q; g.add(m, new T.Mesh(p.edge, ink)); hits.push(m); } scene.add(g); toys.push(q);
  });
  /* kolam bola */
  const MAX = 46, sph = new T.SphereGeometry(1, 26, 18), fill = new T.InstancedMesh(sph, new T.MeshStandardMaterial({ roughness: .45 }), MAX), edge = new T.InstancedMesh(sph, ink, MAX), balls = Array.from({ length: MAX }, () => ({ x: rnd(-300, 300), y: rnd(-120, 120), z: rnd(-60, 60), vx: 0, vy: 0, vz: 0, r: rnd(.35, 1) ** 1.4 })); fill.frustumCulled = edge.frustumCulled = false; scene.add(fill, edge);
  balls.forEach((_, i) => fill.setColorAt(i, new T.Color(RAIN[i % 8]))); const mat = new T.Matrix4(), pool = { x: 0, y: 0, n: 0, R: 50, near: false };
  let w = 1, h = 1, D = 1, mx = null, my = 0, px = 0, py = 0;

  const put = () => balls.forEach((b, i) => { const r = i < pool.n ? pool.R * b.r : 0; mat.makeScale(r, r, r).setPosition(b.x, b.y, b.z); fill.setMatrixAt(i, mat); mat.makeScale(r && r + 2, r && r + 2, r && r + 2).setPosition(b.x, b.y, b.z); edge.setMatrixAt(i, mat); });
  function roll(dt) {
    const near = mx !== null, cx = mx - pool.x, cy = pool.y - my, R = Math.min(105, w * .13);
    for (let i = 0; i < pool.n; i++) {
      const b = balls[i], r = pool.R * b.r; b.vx -= b.x * (w < 700 ? 5 : 2.4) * dt; b.vy -= b.y * 6.5 * dt; b.vz -= b.z * 7 * dt; const k = Math.exp(-dt * 1.5); b.vx *= k; b.vy *= k; b.vz *= k;
      if (near) { const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy, b.z) || 1; if (d < R + r) { const f = (R + r - d) * 26 * dt; b.vx += dx / d * f; b.vy += dy / d * f; b.vz += b.z / d * f; } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    }
    for (let n = 0; n < 3; n++) for (let i = 0; i < pool.n; i++) for (let j = i + 1; j < pool.n; j++) {      // bola tidak boleh saling menembus
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, m = pool.R * (a.r + b.r) + 3, q = dx * dx + dy * dy + dz * dz; if (q >= m * m || !q) continue; const d = Math.sqrt(q), s = (m - d) / d * .5; a.x -= dx * s; a.y -= dy * s; a.z -= dz * s; b.x += dx * s; b.y += dy * s; b.z += dz * s;
      const rv = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy + (b.vz - a.vz) * dz) / q; if (rv < 0) { const f = rv * .75; a.vx += dx * f; a.vy += dy * f; a.vz += dz * f; b.vx -= dx * f; b.vy -= dy * f; b.vz -= dz * f; }
    }
  }
  const pose = (q, time) => { const s = q.size * (w < 860 ? .62 : 1) * (1 + Math.sin(q.pop * Math.PI) * .35); q.g.scale.setScalar(s); q.g.position.set(q.hx + q.ox - w / 2, -(q.hy + q.oy + Math.sin(time * .9 + q.p) * 7), 0); q.g.rotation.set(.18 + q.vy * .0016, Math.sin(time * .5 + q.p) * .45 + q.turn, q.tilt + Math.sin(time * .7 + q.p) * .1 - q.vx * .0016); };
  function look(top) { cam.position.set(0, -(top + h / 2), D); cam.updateMatrixWorld(); pool.g = pool.y; fill.position.set(pool.x - w / 2, -pool.y, 0); edge.position.copy(fill.position); }
  const cast = (x, y, top) => { look(top); scene.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - (y - top) / h * 2), cam); return ray.intersectObjects(hits.filter(m => m.userData.toy.on), false)[0]?.object.userData.toy; };
  return {
    layout(W, H, top, calm) {
      w = W; h = H; cam.aspect = w / h; D = h / 2 / Math.tan(cam.fov * Math.PI / 360); cam.updateProjectionMatrix(); still = calm; const box = {};
      for (const q of toys) { const r = box[q.el] ||= document.querySelector(q.el).getBoundingClientRect(); q.hx = r.left + r.width * q.x; q.hy = r.top + top + (q.y > 1 ? q.y * (w < 860 ? .5 : 1) : r.height * q.y); q.on = q.g.visible = w < 860 ? q.phone > 0 : q.phone !== 2; pose(q, 0); }
      const b = document.querySelector('#bye').getBoundingClientRect(); pool.x = b.left + b.width / 2; pool.y = b.top + top + b.height * .62; pool.n = w < 700 ? 26 : MAX; pool.R = w < 700 ? 42 : 74; put();
    },
    step(dt, time, top) {
      for (const q of toys) {
        if (!q.on) continue; if (q.hy < top - 400 || q.hy > top + h + 400) { q.ox = q.oy = q.vx = q.vy = 0; pose(q, time); continue; }
        if (mx !== null) { const dx = q.hx + q.ox - mx, dy = q.hy + q.oy - my, d = Math.hypot(dx, dy) || 1, R = 95 + q.size; if (d < R) { const f = (R - d) * 42 * dt; q.vx += dx / d * f; q.vy += dy / d * f; q.spin += dx / d * f * .012; } }
        q.vx += (-q.ox * 16 - q.vx * 3) * dt; q.vy += (-q.oy * 16 - q.vy * 3) * dt; q.ox += q.vx * dt; q.oy += q.vy * dt; q.spin *= Math.exp(-dt * 1.4); q.turn += q.spin * dt; q.turn -= Math.sin(q.turn) * dt * 1.2; q.pop = Math.max(0, q.pop - dt * 2.4); pose(q, time);
      }
      pool.near = pool.y > top - 500 && pool.y < top + h + 500; if (pool.near) { roll(dt); put(); fill.instanceMatrix.needsUpdate = edge.instanceMatrix.needsUpdate = true; }
    },
    render(gl, top) { look(top); fill.visible = edge.visible = still ? pool.y < h : pool.near; gl.render(scene, cam); },
    pointer(x, y) { if (x === null) { mx = null; return; } mx = x; my = y; },
    find: (x, y, top) => cast(x, y, top),
    tap(x, y, top) {      // mainan yang kena berputar dan ganti warna; yang di dekatnya terdorong
      const hit = cast(x, y, top); if (hit) { let c; do c = pick(RAIN); while (c === hit.color); hit.color = c; hit.own.color.set(c); hit.spin += 13; hit.pop = 1; }
      for (const q of toys) { const dx = q.hx + q.ox - x, dy = q.hy + q.oy - y, d = Math.hypot(dx, dy) || 1; if (q !== hit && d < 330) { q.vx += dx / d * (330 - d) * 2.2; q.vy += dy / d * (330 - d) * 2.2; } }
      const cx = x - pool.x, cy = pool.y - y; if (Math.hypot(cx, cy) < 420) { for (const b of balls) { const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 420 - d) * 4.5; b.vx += dx / d * f; b.vy += dy / d * f; b.vz += rnd(-200, 200); } const n = Math.floor(rnd(0, 8)); balls.forEach((_, i) => fill.setColorAt(i, new T.Color(RAIN[(i * 3 + n) % 8]))); fill.instanceColor.needsUpdate = true; }
      return hit?.color;
    },
    stats: () => ({ n: toys.filter(q => q.on).length, moved: Math.round(Math.max(...toys.map(q => Math.hypot(q.ox, q.oy)))), ball: Math.round(Math.max(...balls.slice(0, pool.n).map(b => Math.hypot(b.vx, b.vy)))), over: pool.n && balls.slice(0, pool.n).some((a, i) => balls.slice(i + 1, pool.n).some(b => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < pool.R * (a.r + b.r) * .7)), poolY: pool.y }),
  };
}
