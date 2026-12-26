import test from 'node:test';
import assert from 'node:assert/strict';
import { POTS, blend, deltaE, percent, points, samples, draw, MAXDROPS, lab } from '../docs/js/mix.js';

const mix = o => blend(POTS.map(([n]) => o[n] || 0));
test('campuran cat: kuning + biru hijau, merah + kuning oranye, biru + pink ungu, putih menerangkan', () => {
  let [r, g, b] = mix({ Kuning: 1, Biru: 1 }); assert.ok(g > r && g > b, `${r},${g},${b}`); [r, g, b] = mix({ Merah: 1, Kuning: 1 }); assert.ok(r > g && g > b); [r, g, b] = mix({ Biru: 1, Pink: 1 }); assert.ok(b > g && r > g);
  assert.ok(lab(mix({ Merah: 1, Putih: 2 }))[0] > lab(mix({ Merah: 1 }))[0]); assert.ok(lab(mix({ Merah: 2, Hitam: 1 }))[0] < lab(mix({ Merah: 1 }))[0]); assert.equal(mix({}), null); assert.deepEqual(mix({ Merah: 1, Biru: 2 }), mix({ Merah: 2, Biru: 4 }));
});
test('jarak warna sesuai contoh resmi CIEDE2000', () => {
  for (const [a, b, d] of [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[50, 2.5, 0], [50, 0, -2.5], 4.3065], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644], [[2.0776, .0795, -1.135], [.9033, -.0636, -.5514], .9082]]) assert.ok(Math.abs(deltaE(a, b) - d) < 1e-3, `${deltaE(a, b)} ${d}`);
});
test('nilai: sama = 100, makin jauh makin kecil, dan bonus mulai 98', () => {
  assert.equal(percent([90, 160, 100], [90, 160, 100]), 100); const p = [[92, 160, 100], [110, 160, 100], [150, 150, 100], [230, 40, 60]].map(c => percent(c, [90, 160, 100])); assert.ok(p.every((v, i) => !i || v < p[i - 1]), p.join()); assert.ok(p[0] > 95 && p.at(-1) < 25, p.join());
  assert.equal(points(80), 80); assert.equal(points(97), 97); assert.equal(points(98), 148); assert.equal(points(100), 150);
});
test('contoh warna: banyak, semua berbeda, bisa dicapai 100%, dan tidak berulang sampai habis', () => {
  const all = samples(); assert.ok(all.length >= 300, String(all.length)); assert.equal(new Set(all.map(s => s.color.join())).size, all.length);
  for (const s of all) { const sum = s.n.reduce((a, b) => a + b); assert.ok(sum >= 2 && sum <= MAXDROPS); assert.equal(percent(blend(s.n), s.color), 100); }
  const used = [], seen = new Set(); let last = -1; for (let i = 0; i < all.length; i++) { const s = draw(used, last); assert.ok(!seen.has(s.id)); seen.add(s.id); last = s.id; } assert.equal(seen.size, all.length); const s = draw(used, last); assert.notEqual(s.id, last); assert.equal(used.length, 1);
});
