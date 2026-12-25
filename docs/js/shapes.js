// Bentuk garis siap pakai. Dua jenis: lentur (deretan titik yang bisa digeser) dan kotak batas (pusat, lebar, tinggi, putaran).
export const SHAPES = [
  ['bebas', 'Bebas', 'M4 17c3-9 5-9 7-4s4 4 9-6'], ['garis', 'Garis lurus', 'M5 19L19 5'], ['lentur', 'Garis lentur', 'M3 15c4-14 7-6 9-3s5 11 9-3'],
  ['lingkaran', 'Lingkaran', 'M12 4a8 8 0 100 16 8 8 0 000-16z'], ['kotak', 'Kotak', 'M5 5h14v14H5z'], ['segitiga', 'Segitiga', 'M12 5l8 14H4z'],
  ['bintang', 'Bintang', 'M12 3l2.6 5.9 6.4.6-4.8 4.3 1.4 6.2L12 16.8 6.4 20l1.4-6.2L3 9.5l6.4-.6z'], ['hati', 'Hati', 'M12 20C-2 10 7 1 12 8c5-7 14 2 0 12z'],
];
const STAR = (() => {
  const p = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? .45 : 1; return [Math.sin(a) * r, -Math.cos(a) * r]; });
  const X = Math.max(...p.map(q => q[0])), y0 = -1, y1 = Math.max(...p.map(q => q[1]));
  return p.map(([x, y]) => [x / X / 2, (y - y0) / (y1 - y0) - .5]);
})();
const open = s => !!s.nodes;
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const at = (s, x, y) => { const [a, b] = rot(x, y, s.rot); return [s.cx + a, s.cy + b]; };
const local = (s, x, y) => rot(x - s.cx, y - s.cy, -s.rot);

// Luruskan ke datar, tegak, atau miring 45 derajat kalau sudah hampir pas
function snapLine([ax, ay], [bx, by]) {
  const q = Math.PI / 4, a = Math.atan2(by - ay, bx - ax), t = Math.round(a / q) * q;
  if (Math.abs(a - t) > .07) return [bx, by];
  const d = Math.hypot(bx - ax, by - ay) * Math.cos(a - t); return [ax + Math.cos(t) * d, ay + Math.sin(t) * d];
}
const even = (w, h) => Math.abs(w - h) < Math.max(w, h) * .08 ? [(w + h) / 2, (w + h) / 2] : [w, h];

export function makeShape(kind, x0, y0, x1, y1) {
  if (kind === 'garis' || kind === 'lentur') {
    const [bx, by] = snapLine([x0, y0], [x1, y1]), dx = bx - x0, dy = by - y0, n = kind === 'garis' ? 2 : 4;
    const nodes = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = kind === 'garis' ? 0 : Math.sin(t * Math.PI * 2) * .2; return [x0 + dx * t + dy * k, y0 + dy * t - dx * k]; });
    return { kind, nodes, straight: kind === 'garis' };
  }
  const [w, h] = even(Math.max(4, Math.abs(x1 - x0)), Math.max(4, Math.abs(y1 - y0)));
  return { kind, cx: x0 + Math.sign(x1 - x0 || 1) * w / 2, cy: y0 + Math.sign(y1 - y0 || 1) * h / 2, w, h, rot: 0 };
}

export function tracePath(c, s) {
  c.beginPath();
  if (open(s)) {
    const p = s.nodes; c.moveTo(...p[0]);
    if (s.straight) c.lineTo(...p[2]);
    else if (p.length === 3) c.quadraticCurveTo(2 * p[1][0] - (p[0][0] + p[2][0]) / 2, 2 * p[1][1] - (p[0][1] + p[2][1]) / 2, ...p[2]);   // melewati titik tengah
    else for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], d = p[i + 1], e = p[i + 2] || d;
      c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, ...d);
    }
    return;
  }
  const { w, h } = s, P = (x, y) => at(s, x * w, y * h);
  if (s.kind === 'lingkaran') { c.ellipse(s.cx, s.cy, w / 2, h / 2, s.rot, 0, Math.PI * 2); c.closePath(); return; }
  if (s.kind === 'hati') {
    c.moveTo(...P(0, .5)); c.bezierCurveTo(...P(-.2, .3), ...P(-.5, .12), ...P(-.5, -.2)); c.bezierCurveTo(...P(-.5, -.6), ...P(-.08, -.6), ...P(0, -.25));
    c.bezierCurveTo(...P(.08, -.6), ...P(.5, -.6), ...P(.5, -.2)); c.bezierCurveTo(...P(.5, .12), ...P(.2, .3), ...P(0, .5)); c.closePath(); return;
  }
  const pts = s.kind === 'kotak' ? [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]] : s.kind === 'segitiga' ? [[0, -.5], [.5, .5], [-.5, .5]] : STAR;
  pts.forEach(([x, y], i) => i ? c.lineTo(...P(x, y)) : c.moveTo(...P(x, y))); c.closePath();
}

// Kotak yang benar-benar dilewati garisnya: [x0, y0, x1, y1]
export function bounds(s) {
  const b = [Infinity, Infinity, -Infinity, -Infinity]; let p = [0, 0];
  const add = (x, y) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); p = [x, y]; };
  const curve = (...q) => { const a = [p, ...q]; for (let i = 1; i <= 24; i++) { let k = a; const t = i / 24; while (k.length > 1) k = k.slice(1).map((v, j) => [k[j][0] + (v[0] - k[j][0]) * t, k[j][1] + (v[1] - k[j][1]) * t]); add(...k[0]); } };
  tracePath({ beginPath() {}, closePath() {}, moveTo: add, lineTo: add, quadraticCurveTo: (a, c, x, y) => curve([a, c], [x, y]), bezierCurveTo: (a, c, d, e, x, y) => curve([a, c], [d, e], [x, y]),
    ellipse: (cx, cy, rx, ry, r) => { const X = Math.hypot(rx * Math.cos(r), ry * Math.sin(r)), Y = Math.hypot(rx * Math.sin(r), ry * Math.cos(r)); add(cx - X, cy - Y); add(cx + X, cy + Y); } }, s);
  return b;
}
export function moveShape(s, dx, dy) { if (open(s)) s.nodes = s.nodes.map(([x, y]) => [x + dx, y + dy]); else { s.cx += dx; s.cy += dy; } }

// px = panjang satu piksel layar dalam satuan gambar
export function handles(s, px) {
  if (open(s)) return s.nodes.map(([x, y], i) => ({ id: 'n' + i, x, y, mid: i > 0 && i < s.nodes.length - 1 }));
  const out = [], add = (id, x, y, mid) => { const [a, b] = at(s, x, y); out.push({ id, x: a, y: b, mid }); }, { w, h } = s;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(`c${i},${j}`, i * w / 2, j * h / 2);
  if (w > 80 * px) { add('c0,-1', 0, -h / 2, true); add('c0,1', 0, h / 2, true); }
  if (h > 80 * px) { add('c-1,0', -w / 2, 0, true); add('c1,0', w / 2, 0, true); }
  add('putar', 0, -h / 2 - 34 * px); return out;
}
export function hitShape(s, x, y, px, touch) {
  const R = (touch ? 26 : 15) * px; let best = null, d = R;
  for (const h of handles(s, px)) { const q = Math.hypot(h.x - x, h.y - y); if (q < d) { d = q; best = h.id; } }
  if (best) return best;
  if (!open(s)) { const [u, v] = local(s, x, y); return Math.abs(u) < s.w / 2 + 10 * px && Math.abs(v) < s.h / 2 + 10 * px ? 'geser' : null; }
  const c = document.createElement('canvas').getContext('2d'); tracePath(c, s); c.lineWidth = R * 2; return c.isPointInStroke(x, y) ? 'geser' : null;
}
// Bentuk terpasang mana yang diketuk? Garisnya didahulukan, lalu bentuk tertutup terkecil yang berisi titik itu.
export function pickShape(list, x, y, px, touch) {
  const c = document.createElement('canvas').getContext('2d'); let best = null, size = Infinity;
  for (const s of list.toReversed()) { tracePath(c, s); c.lineWidth = (touch ? 40 : 24) * px; if (c.isPointInStroke(x, y)) return list.indexOf(s); if (!open(s) && s.w * s.h < size && c.isPointInPath(x, y)) { best = s; size = s.w * s.h; } }
  return best ? list.indexOf(best) : -1;
}
export function dragShape(s, id, from, x, y) {   // from: { s: salinan awal, x, y } saat mulai digeser
  const o = from.s, dx = x - from.x, dy = y - from.y;
  if (id === 'geser') { if (open(s)) s.nodes = o.nodes.map(([a, b]) => [a + dx, b + dy]); else { s.cx = o.cx + dx; s.cy = o.cy + dy; } return; }
  if (id === 'putar') { const q = Math.PI / 4, a = Math.atan2(y - s.cy, x - s.cx) + Math.PI / 2, t = Math.round(a / q) * q; s.rot = Math.abs(a - t) < .06 ? t : a; return; }
  if (open(s)) {
    const i = +id.slice(1), n = s.nodes.length - 1, p = [o.nodes[i][0] + dx, o.nodes[i][1] + dy], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (s.kind === 'garis') {
      if (i === 1) { const m = mid(s.nodes[0], s.nodes[2]), len = Math.hypot(s.nodes[0][0] - s.nodes[2][0], s.nodes[0][1] - s.nodes[2][1]); s.straight = Math.hypot(p[0] - m[0], p[1] - m[1]) < len * .025; s.nodes[1] = s.straight ? m : p; }
      else { const f = s.nodes[2 - i]; s.nodes[i] = s.straight ? snapLine(f, p) : p; s.nodes[1] = s.straight ? mid(s.nodes[0], s.nodes[2]) : [o.nodes[1][0] + dx / 2, o.nodes[1][1] + dy / 2]; }
    } else if (i === 0 || i === n) s.nodes = o.nodes.map(([a, b], j) => { const t = i ? j / n : 1 - j / n; return [a + dx * t, b + dy * t]; });   // ujung menarik titik lain ikut
    else s.nodes[i] = p;
    return;
  }
  const [i, j] = id.slice(1).split(',').map(Number), fix = at(o, -i * o.w / 2, -j * o.h / 2), h0 = at(o, i * o.w / 2, j * o.h / 2);
  const [u, v] = rot(h0[0] + dx - fix[0], h0[1] + dy - fix[1], -o.rot); let w = i ? Math.max(4, Math.abs(u)) : o.w, h = j ? Math.max(4, Math.abs(v)) : o.h; [w, h] = even(w, h);
  const [a, b] = rot(i * Math.sign(u * i || 1) * w / 2, j * Math.sign(v * j || 1) * h / 2, o.rot);
  s.w = w; s.h = h; s.cx = fix[0] + a; s.cy = fix[1] + b;
}
export const copyShape = s => structuredClone(s);
export function drawHandles(c, s, view) {      // c dalam piksel layar
  const px = 1 / view.s, H = handles(s, px), P = h => [view.x + h.x * view.s, view.y + h.y * view.s];
  c.save(); c.strokeStyle = '#3a7bd5'; c.lineWidth = 1.5;
  if (!open(s)) {
    const k = H.filter(h => /^c-?1,-?1$/.test(h.id)).map(P); c.setLineDash([6, 5]); c.beginPath(); k.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.stroke(); c.setLineDash([]);
    const r = P(H.at(-1)); c.beginPath(); c.moveTo((k[0][0] + k[1][0]) / 2, (k[0][1] + k[1][1]) / 2); c.lineTo(...r); c.stroke();
  }
  for (const h of H) { c.beginPath(); c.arc(...P(h), h.mid ? 6 : 8, 0, 7); c.fillStyle = h.id === 'putar' ? '#ffd23f' : h.mid ? '#bfe0ff' : '#fff'; c.fill(); c.lineWidth = 2.5; c.stroke(); }
  c.restore();
}
