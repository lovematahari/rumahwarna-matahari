// Alat gambar bergaya tangan: sisi sedikit melengkung, sudut membulat, tepi berbulu, bentuk luwes.
// Semua titik dihitung langsung ke posisi akhir, jadi tebal garis selalu sama walau bentuk diperkecil atau diputar.
import { f, INK } from './draw.js';

let M = [1, 0, 0, 1, 0, 0], ids = 0;
const LINE = 7;
const n1 = v => Math.round(v * 10) / 10, tp = ([x, y, k]) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5], k], zoom = () => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]));
const xy = p => `${n1(p[0])} ${n1(p[1])}`;
const rnd = (a, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };   // -1 sampai 1, selalu sama untuk angka yang sama
const flatten = k => k.flat(9).map(v => typeof v === 'function' ? flatten([v()]) : v).filter(v => typeof v === 'string').join('');     // isi berupa fungsi digambar di posisi tempatnya berada
// at(x, y, skala, () => [...], putar, cermin): semua yang digambar di dalamnya ikut pindah
export const at = (x, y, s, fn, rot = 0, flip = 1) => {
  const old = M, r = rot * Math.PI / 180, c = Math.cos(r) * s, d = Math.sin(r) * s, n = [c * flip, d * flip, -d, c, x, y];
  M = [old[0] * n[0] + old[2] * n[1], old[1] * n[0] + old[3] * n[1], old[0] * n[2] + old[2] * n[3], old[1] * n[2] + old[3] * n[3], old[0] * x + old[2] * y + old[4], old[1] * x + old[3] * y + old[5]];
  const out = flatten([fn()]); M = old; return out;
};
// Kurva mulus lewat semua titik. Titik [x, y, 1] = sudut tajam.
const smooth = (raw, closed) => {
  const p = raw.map(tp), n = p.length, g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
  const dir = (i, to) => { const a = p[i][2] ? p[i] : g(i - 1), b = p[i][2] ? to : g(i + 1), x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const back = (i, from) => { if (!p[i][2]) return dir(i); const x = p[i][0] - from[0], y = p[i][1] - from[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  let d = 'M' + xy(p[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, a = p[i], b = p[j], h = Math.hypot(b[0] - a[0], b[1] - a[1]) * .345, u = dir(i, b), v = back(j, a); d += `C${xy([a[0] + u[0] * h, a[1] + u[1] * h])} ${xy([b[0] - v[0] * h, b[1] - v[1] * h])} ${xy(b)}`; }
  return d + (closed ? 'Z' : '');
};
const path = (d, c) => `<path d="${d}" fill="${c ? f(c) : 'none'}"/>`;
export const S = (pts, c) => path(smooth(pts, true), c);
export const O = (...pts) => path(smooth(pts, false));
export const dot = (x, y, r = 5) => { const p = tp([x, y]); return `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${n1(Math.max(2.6, r * zoom()))}" fill="${INK}" stroke="none"/>`; };
const ring = (x, y, a, b, rot = 0, n = 8) => { const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI, k = 1 + rnd(x + i, y + a) * .014, u = Math.cos(t) * a * k, v = Math.sin(t) * b * k; return [x + u * c - v * s, y + u * s + v * c]; }); };
export const oval = (x, y, a, b, c, rot) => S(ring(x, y, a, b, rot), c);
export const ball = (x, y, r, c) => oval(x, y, r, r, c);
const boxPath = (x, y, w, h, r) => {
  r = Math.min(r, w / 2, h / 2); const k = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], q = [];
  for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o = Math.min(5, l * .014) * (.5 + rnd(x + i * 7, y + w)); q.push([a[0] + u[0] * r, a[1] + u[1] * r], [(a[0] + b[0]) / 2 + u[1] * o, (a[1] + b[1]) / 2 - u[0] * o], [b[0] - u[0] * r, b[1] - u[1] * r], b); }
  const p = q.map(tp); let d = 'M' + xy(p[0]); for (let i = 0; i < 4; i++) d += `Q${xy(p[i * 4 + 1])} ${xy(p[i * 4 + 2])}Q${xy(p[i * 4 + 3])} ${xy(p[(i * 4 + 4) % 16])}`; return d + 'Z';
};
export const box = (x, y, w, h, c, r = 14) => path(boxPath(x, y, w, h, r), c);
// Tepi berbulu atau bergelombang: bulatan kecil di sepanjang bentuk
const dense = (pts, closed) => { const p = pts, n = p.length, out = []; for (let i = 0; i < (closed ? n : n - 1); i++) { const g = j => closed ? p[(j + n) % n] : p[Math.max(0, Math.min(n - 1, j))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; for (let t = 0; t < 1; t += .05) out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } if (!closed) out.push(p[n - 1]); return out; };
const bumps = (pts, step, closed) => {
  const q = dense(pts, closed).map(tp); if (closed) q.push(q[0]); let len = 0; for (let i = 1; i < q.length; i++) len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
  const n = Math.max(3, Math.round(len / (step * zoom()))), out = [q[0]]; let acc = 0, k = 1;
  for (let i = 1; i < q.length && k < n; i++) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); while (k < n && acc + l >= len * (k + rnd(k, len) * .13) / n) { out.push(q[i]); k++; } acc += l; }
  let area = 0; for (let i = 0; i < q.length - 1; i++) area += q[i][0] * q[i + 1][1] - q[i + 1][0] * q[i][1];
  if (closed) out.push(q[0]); else out.push(q.at(-1)); const way = area > 0 ? 1 : 0;
  return 'M' + xy(out[0]) + out.slice(1).map((p, i) => { const r = n1(Math.hypot(p[0] - out[i][0], p[1] - out[i][1]) * .6); return `A${r} ${r} 0 0 ${way} ${xy(p)}`; }).join('') + (closed ? 'Z' : '');
};
export const fluff = (pts, step, c) => path(bumps(pts, step, true), c);
export const fur = (x, y, a, b, step, c, rot) => fluff(ring(x, y, a, b, rot), step, c);
// Batang luwes (lengan, tangkai, pegangan) setebal w
export const tube = (pts, w, c) => { const d = smooth(pts, false), z = w * zoom(); return `<path d="${d}" fill="none" stroke-width="${n1(z + LINE)}"/><path d="${d}" fill="none" stroke="${f(c)}" stroke-width="${n1(z - LINE)}"/>`; };
// Bentuk berisi motif: isinya tidak pernah keluar dari bentuk
const within = (d, c, fn) => { const id = 'k' + (++ids); return `<clipPath id="${id}"><path d="${d}"/></clipPath>${path(d, c)}<g clip-path="url(#${id})">${flatten([fn()])}</g>${path(d)}`; };
export const pat = (pts, c, fn) => within(smooth(pts, true), c, fn);
export const patBox = (x, y, w, h, r, c, fn) => within(boxPath(x, y, w, h, r), c, fn);
export const card = (c, fn) => `<rect width="1000" height="1000" fill="#fff" stroke="none"/>` + within(boxPath(30, 30, 940, 940, 46), c, fn) + `<path d="${boxPath(30, 30, 940, 940, 46)}" fill="none" stroke-width="${LINE * 1.7}"/>`;
export const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
export const tick = (x, y, a = 0) => at(x, y, 1, () => [O([-5, -7], [-7, 7]), O([7, -7], [5, 7])], a);
export const lines = (x, y, n, gap, len, a = 0) => at(x, y, 1, () => many(n, i => O([rnd(i, x) * 4, i * gap], [len + rnd(i, y) * len * .15, i * gap + 1])), a);

/* ---------- huruf tulisan tangan ---------- */
const ABC = {
  A: [[[0, 1], [.38, 0, 1], [.76, 1]], [[.16, .64], [.6, .64]]], B: [[[0, 0, 1], [0, 1, 1]], [[0, 0], [.5, .1], [.48, .42], [0, .47, 1], [.6, .6], [.56, .93], [0, 1]]], D: [[[0, 0, 1], [0, 1, 1], [.5, .86], [.66, .5], [.46, .1], [0, 0, 1]]], E: [[[.55, 0, 1], [0, 0, 1], [0, 1, 1], [.58, 1, 1]], [[0, .48], [.46, .48]]],
  I: [[[.1, 0], [.1, 1]]], K: [[[0, 0], [0, 1]], [[.58, 0, 1], [.04, .56, 1], [.62, 1, 1]]], M: [[[0, 1, 1], [.06, 0, 1], [.42, .6, 1], [.78, 0, 1], [.84, 1, 1]]], N: [[[0, 1, 1], [0, 0, 1], [.62, 1, 1], [.62, 0, 1]]], O: [[[.36, 0], [.03, .3], [.05, .75], [.38, 1], [.7, .74], [.7, .26], [.36, 0]]], P: [[[0, 1], [0, 0, 1], [.5, .08], [.54, .42], [0, .54, 1]]],
  R: [[[0, 1], [0, 0, 1], [.5, .08], [.52, .4], [0, .52, 1], [.6, 1, 1]]], S: [[[.56, .12], [.28, 0], [.02, .2], [.28, .48], [.58, .74], [.3, 1], [0, .86]]], T: [[[0, 0], [.7, 0]], [[.35, 0], [.35, 1]]], U: [[[0, 0], [.02, .7], [.32, 1], [.62, .7], [.62, 0]]], G: [[[.6, .14], [.34, 0], [.03, .4], [.12, .86], [.42, 1], [.66, .82], [.64, .54, 1], [.4, .54]]], L: [[[0, 0], [0, 1, 1], [.54, 1]]],
};
export const word = (x, y, h, text) => { let u = 0; const out = [], wide = { I: .2, M: .86, A: .76, ' ': .36 }; for (const ch of text) { out.push([u, ABC[ch] || []]); u += (wide[ch] || .66) + .24; } const s = x - (u - .24) * h / 2; return flatten(out.map(([a, st]) => st.map(p => O(...p.map(([px, py, k]) => [s + (a + px) * h, y + py * h, k]))))); };

/* ---------- benda ---------- */
export const bloom = (x, y, r, c, mid = '#f9d874', n = 5, a = 0) => at(x, y, r / 50, () => [many(n, i => at(0, 0, 1, () => S([[-6, -8], [-21, -34], [0, -52], [21, -34], [6, -8]], c), a + i * 360 / n)), ball(0, 0, 15, mid)]);
export const daisy = (x, y, r, c, mid = '#f9d874', a = 0) => at(x, y, r / 50, () => [many(9, i => at(0, 0, 1, () => S([[-4, -12], [-14, -36], [0, -52], [14, -36], [4, -12]], c), a + i * 40)), ball(0, 0, 17, mid)]);
export const leaf = (x, y, len, a, c = '#9ccf8f') => at(x, y, len / 100, () => [S([[0, 0, 1], [-24, -34], [-18, -76], [0, -100, 1], [20, -72], [23, -30]], c), O([0, -4], [2, -40], [0, -76])], a);
export const frond = (x, y, len, a, c = '#8cc58a') => at(x, y, len / 100, () => [S([[0, 0, 1], [-17, -22], [-25, -44], [-20, -72], [0, -100, 1], [23, -74], [25, -42], [15, -20]], c), O([0, 0], [3, -46], [0, -84]), [[-15, -46, 1, -30], [-14, -68, 0, -52], [17, -50, 2, -32], [16, -72, 1, -56]].map(([u, v, w, z]) => O([w, z], [u, v]))], a);
export const heart = (x, y, s, c, a = 0) => at(x, y, s, () => S([[0, 16, 1], [-20, -2], [-13, -18], [0, -9, 1], [13, -18], [20, -2]], c), a);
export const star = (x, y, r, c, a = 0) => at(x, y, r / 50, () => S(many(10, i => { const t = (i * 36 - 90) * Math.PI / 180, k = i % 2 ? 27 : 50; return [Math.cos(t) * k, Math.sin(t) * k]; }), c), a);
export const moon = (x, y, r, c, a = 0) => at(x, y, r / 50, () => S([[14, -48, 1], [-34, -34], [-46, 10], [-16, 46], [26, 40, 1], [-6, 18], [-10, -18]], c), a);
export const cloud = (x, y, s, c = '#ffffff') => at(x, y, s, () => fluff([[-90, 26], [-84, -14], [-34, -38], [24, -42], [80, -16], [92, 24], [0, 34]], 56, c));
export const grass = (x, y, s = 1) => at(x, y, s, () => O([-26, 4], [-22, -14, 1], [-10, -2, 1], [-2, -28, 1], [8, -2, 1], [22, -16, 1], [24, 4]));
export const pot = (x, y, s, c, face) => at(x, y, s, () => [S([[-46, -74, 1], [46, -74, 1], [38, -8], [28, 0], [-28, 0], [-38, -8]], c), box(-54, -92, 108, 26, c, 10), face ? [dot(-14, -42, 4), dot(14, -42, 4), O([-6, -34], [0, -29], [6, -34])] : O([-34, -48], [-18, -40], [0, -48], [18, -40], [34, -48])]);
export const plant = (x, y, s, c, g = '#8cc58a') => at(x, y, s, () => [frond(-8, -84, 150, -46, g), frond(8, -84, 150, 48, '#a9d79a'), frond(-4, -84, 190, -14, '#a9d79a'), frond(6, -84, 170, 18, g), pot(0, 0, 1, c)]);
export const tulip = (x, y, s, c, a = 0) => at(x, y, s, () => [S([[0, 0], [-27, -12], [-28, -44], [-20, -62, 1], [0, -46], [20, -62, 1], [28, -44], [27, -12]], c), S([[0, 0], [-15, -20], [-14, -48], [0, -66, 1], [14, -48], [15, -20]], c)], a);
export const tulips = (x, y, s, c, cs) => at(x, y, s, () => [leaf(-20, -84, 130, -58, '#a9d79a'), leaf(20, -84, 130, 56, '#a9d79a'), [[-52, -168, -14], [54, -164, 14], [2, -196, 0]].map(([a, b, r], i) => [tube([[a * .3, -80], [a * .8, -120], [a, b + 6]], 14, '#8cc58a'), tulip(a, b, 1, cs[i % cs.length], r)]), leaf(-8, -84, 100, -24), leaf(12, -84, 104, 22), pot(0, 0, 1, c)]);
export const cactus = (x, y, s, c, g = '#a3cf9a') => at(x, y, s, () => [S([[-44, -112], [-62, -150], [-52, -188], [-30, -184], [-26, -150]], g), S([[34, -130], [32, -176], [56, -204], [74, -184], [60, -140]], g), S([[-38, -80], [-42, -150], [-28, -206], [4, -220], [34, -200], [44, -150], [38, -80]], g), bloom(4, -224, 24, '#f7a8b8'), [[-20, -180], [16, -186], [-22, -136], [20, -140], [0, -160], [2, -112]].map(p => tick(...p)), pot(0, 0, 1, c)]);
export const mug = (x, y, s, c, steam = true) => at(x, y, s, () => [tube([[36, -62], [68, -58], [62, -24], [34, -20]], 14, c), S([[-42, -78, 1], [42, -78, 1], [40, -20], [24, 0], [-24, 0], [-40, -20]], c), oval(0, -78, 42, 11, '#c99a76'), heart(-2, -36, .8, '#fff8ee'), steam ? [O([-12, -100], [-20, -114], [-8, -126], [-14, -140]), O([14, -100], [6, -114], [18, -126], [12, -140])] : '']);
export const book = (x, y, w, h, c) => h * zoom() < 32 ? [box(x, y, w, h, c, 10), O([x + w * .72, y + 4], [x + w * .72, y + h - 4])] : [box(x, y, w, h, c, 10), box(x + w * .1, y + h * .24, w * .92, h * .52, '#fffaf0', 6), O([x + w * .2, y + h * .5], [x + w * .84, y + h * .5])];
export const books = (x, y, s, cs) => at(x, y, s, () => cs.map((c, i) => book(-70 + rnd(i, x) * 10, -34 * (i + 1), 140 - (i % 3) * 12, 34, c)));
export const spines = (x, y, w, cs, seed = 1) => { let u = x, i = 0; const out = []; while (u < x + w - 18) { const b = Math.min(26 + Math.abs(rnd(i, seed)) * 20, x + w - u), h = 92 + rnd(i + 3, seed) * 20; out.push(box(u, y - h, b, h, cs[(i * 3 + seed) % cs.length], 8), i % 3 === 0 ? [O([u + 7, y - h + 18], [u + b - 7, y - h + 18]), O([u + 7, y - 16], [u + b - 7, y - 16])] : i % 3 === 1 ? ball(u + b / 2, y - h * .55, 6, '#fffaf0') : O([u + b / 2, y - h + 20], [u + b / 2, y - h * .45])); u += b; i++; } return out; };
export const lampShroom = (x, y, s, c, base = '#fff0dc') => at(x, y, s, () => [S([[-26, -96, 1], [26, -96, 1], [32, -30], [48, -4, 1], [-48, -4, 1], [-32, -30]], base), S([[-104, -96], [-96, -150], [-50, -190], [10, -198], [66, -182], [102, -140], [104, -98], [78, -88], [52, -98], [26, -88], [0, -98], [-26, -88], [-52, -98], [-78, -88]], c), oval(-46, -150, 15, 11, '#fffaf0', -30), oval(12, -164, 17, 11, '#fffaf0'), oval(62, -134, 13, 10, '#fffaf0', 30), O([66, -90], [68, -66]), ball(68, -56, 9, '#f9d874')]);
export const radio = (x, y, s, c) => at(x, y, s, () => [tube([[-70, -110], [-66, -148], [66, -148], [70, -110]], 13, c), box(-104, -116, 208, 116, c, 24), ball(-58, -56, 36, '#fff6e6'), ball(-58, -56, 16, c), ball(58, -56, 36, '#fff6e6'), ball(58, -56, 16, c), box(-18, -92, 36, 20, '#fff6e6', 6), heart(0, -36, .7, '#f58f8f')]);
export const lantern = (x, y, s, c) => at(x, y, s, () => [tube([[-22, -104], [-18, -138], [18, -138], [22, -104]], 9, c), box(-26, -114, 52, 18, c, 7), S([[-30, -96], [-42, -56], [-30, -16], [30, -16], [42, -56], [30, -96]], '#fff3c4'), S([[0, -24], [-13, -38], [0, -72, 1], [13, -40]], '#f7b267'), box(-40, -18, 80, 18, c, 7)]);
export const shroom = (x, y, s, c, face) => at(x, y, s, () => [S([[-22, -60], [-26, -14], [-18, 0], [18, 0], [26, -14], [22, -60]], '#fff6e6'), S([[-66, -52], [-58, -92], [-22, -116], [24, -114], [60, -88], [66, -52], [0, -42]], c), oval(-30, -78, 12, 10, '#fffaf0'), oval(8, -94, 13, 9, '#fffaf0'), oval(38, -70, 11, 9, '#fffaf0'), face ? [dot(-9, -26, 3.6), dot(9, -26, 3.6), O([-4, -18], [0, -15], [4, -18])] : '']);
export const garland = (x0, y0, x1, y1, sag, n, cs) => [O([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 + sag], [x1, y1]), many(n, i => { const t = (i + .5) / n, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t); return ball(x0 + (x1 - x0) * t, y + 15, 14, cs[i % cs.length]); })];
export const butterfly = (x, y, s, c, c2, a = 0) => at(x, y, s, () => [S([[2, 0], [-16, -46], [-44, -62], [-58, -30], [-34, -2]], c), S([[2, 2], [-34, 2], [-46, 24], [-22, 38]], c2), S([[4, 0], [14, -52], [42, -68], [54, -34], [34, -2]], c), S([[4, 2], [36, 2], [42, 26], [20, 38]], c2), tube([[2, -14], [4, 26]], 13, '#fff0dc'), O([-1, -22], [-10, -42]), O([5, -22], [16, -40])], a);
export const cushion = (x, y, s, c, a = 0) => at(x, y, s, () => [S([[-88, -58, 1], [0, -48], [88, -60, 1], [78, 0], [90, 56, 1], [0, 48], [-90, 58, 1], [-78, 0]], c), O([-70, -40], [-56, -30]), O([70, -42], [58, -30])], a);
export const frame = (x, y, s, c, inner) => at(x, y, s, () => [fur(0, 0, 62, 72, 34, c), oval(0, 0, 42, 52, '#fffaf0'), inner]);
export const curtain = (x, y, w, h, c, d = 1) => at(x, y, 1, () => [S([[0, 0, 1], [w, 0, 1], [w * .92, h * .4], [w * .5, h * .66, 1], [w * .66, h, 1], [0, h, 1]], c), O([w * .3, 14], [w * .3, h * .36], [w * .2, h * .6]), O([w * .64, 14], [w * .6, h * .3], [w * .4, h * .54]), O([w * .26, h * .74], [w * .24, h * .94]), O([w * .44, h * .74], [w * .46, h * .92]), box(-6, h * .62, w * .58, 26, '#fff6e6', 10)], 0, d);

/* ---------- tokoh: (0,0) = lantai, tinggi sekitar 220 ----------
   o.eye 'tidur' | 'buka'; o.l / o.r = titik-titik lengan; o.body = warna baju; o.front = benda di depan badan; o.legs false = tanpa kaki */
export const critter = (kind, x, y, s, c, o = {}) => at(x, y, s, () => {
  const inner = '#fbc9cf', cream = '#fff6e6', small = zoom() < .62, cheek = small ? '' : [-1, 1].map(d => oval(d * (kind === 'bebek' ? 44 : 52), kind === 'bebek' ? -128 : -126, 10, 6, inner)), b = o.body || c, l = o.l || [[-44, -84], [-60, -56], [-36, -40]], r = o.r || [[44, -84], [60, -56], [36, -40]], fluffy = kind === 'pudel';
  const eye = o.eye === 'tidur' ? [O([-38, -146], [-29, -139], [-20, -146]), O([20, -146], [29, -139], [38, -146])] : [dot(-29, -146, 5.5), dot(29, -146, 5.5)];
  const ears = {
    kelinci: [S([[-46, -186], [-66, -244], [-50, -288], [-26, -274], [-14, -196]], c), O([-42, -210], [-48, -244], [-42, -264]), S([[14, -196], [26, -262], [58, -284], [84, -256], [66, -238], [46, -188]], c), O([32, -214], [42, -244], [56, -258])],
    beruang: [ball(-54, -196, 26, c), ball(-54, -196, 11, inner), ball(54, -196, 26, c), ball(54, -196, 11, inner)],
    kucing: [S([[-72, -158], [-72, -224, 1], [-22, -196]], c), S([[72, -158], [72, -224, 1], [22, -196]], c)],
    kapibara: [oval(-42, -204, 15, 18, c, -20), oval(42, -204, 15, 18, c, 20)],
  }[kind] || '';
  const tail = kind === 'kucing' && !o.notail ? tube([[42, -18], [88, -22], [96, -62], [78, -82]], 20, c) : '';
  const head = kind === 'kapibara' ? S([[-56, -196], [0, -208], [56, -196], [70, -150], [72, -108], [44, -86], [-44, -86], [-72, -108], [-70, -150]], c) : kind === 'bebek' ? [S([[-6, -196], [-18, -222], [0, -216], [8, -234], [16, -214], [12, -196]], c), oval(0, -146, 64, 56, c)] : fluffy ? fur(0, -156, 66, 58, 27, c) : S([[-40, -198], [0, -204], [40, -198], [76, -158], [70, -114], [34, -92], [-34, -92], [-70, -114], [-76, -158]], c);
  const face = kind === 'bebek' ? [eye, S([[-18, -132], [0, -140], [18, -132], [0, -118]], '#f7a65a'), cheek]
    : kind === 'kapibara' ? [eye, S([[-36, -128], [0, -138], [36, -128], [42, -102], [0, -92], [-42, -102]], '#d9b08c'), O([-12, -122], [-10, -114]), O([12, -122], [10, -114]), O([-12, -104], [0, -99], [12, -104])]
    : [eye, kind === 'beruang' ? oval(0, -122, 27, 19, cream) : '', S([[-8, -134], [8, -134], [0, -125]], '#6b4a45'), O([-13, -120], [-7, -114], [0, -121, 1], [7, -114], [13, -120]), cheek, kind === 'kucing' && !small ? [O([-88, -138], [-66, -134]), O([-86, -120], [-66, -122]), O([88, -138], [66, -134]), O([86, -120], [66, -122]), O([0, -202], [0, -184]), O([-14, -200], [-13, -188]), O([14, -200], [13, -188])] : ''];
  const body = fluffy ? fur(0, -54, 56, 54, 25, b) : S([[-36, -104], [-56, -62], [-60, -20], [-40, -2], [40, -2], [60, -20], [56, -62], [36, -104]], b);
  return [tail, ears, body, o.body && !o.plain ? [O([-50, -30], [0, -24], [50, -30])] : o.body ? '' : kind !== 'bebek' && !fluffy ? oval(0, -44, 32, 36, cream) : '', o.legs === false ? '' : kind === 'bebek' ? [oval(-22, -2, 20, 10, '#f7a65a'), oval(22, -2, 20, 10, '#f7a65a')] : fluffy ? [fur(-36, -10, 28, 18, 18, c), fur(36, -10, 28, 18, 18, c)] : [oval(-36, -8, 27, 17, c), oval(36, -8, 27, 17, c)],
    o.scarf ? [tube([[-40, -92], [0, -80], [40, -92]], 22, o.scarf), tube([[24, -84], [34, -50]], 20, o.scarf)] : '', head, fluffy ? [S([[-54, -196], [-82, -188], [-96, -140], [-86, -100], [-62, -98], [-52, -140]], '#dba878'), S([[54, -196], [82, -188], [96, -140], [86, -100], [62, -98], [52, -140]], '#dba878'), fur(0, -204, 38, 22, 24, c)] : '', face, o.hat || '', o.front || '', tube(l, 26, b), tube(r, 26, b), o.hold || ''];
});
