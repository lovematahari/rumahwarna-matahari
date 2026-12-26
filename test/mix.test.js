import test from 'node:test';
import assert from 'node:assert/strict';
import { POTS, LEVELS, blend, deltaE, percent, points, puzzle, lab } from '../docs/js/mix.js';

const mix = o => blend(POTS.map(([n]) => o[n] || 0));
test('campuran cat: kuning + biru hijau, merah + kuning oranye, biru + pink ungu, putih menerangkan', () => {
  let [r, g, b] = mix({ Kuning: 1, Biru: 1 }); assert.ok(g > r && g > b, `${r},${g},${b}`); [r, g, b] = mix({ Merah: 1, Kuning: 1 }); assert.ok(r > g && g > b); [r, g, b] = mix({ Biru: 1, Pink: 1 }); assert.ok(b > g && r > g);
  assert.ok(lab(mix({ Merah: 1, Putih: 2 }))[0] > lab(mix({ Merah: 1 }))[0]); assert.ok(lab(mix({ Merah: 2, Hitam: 1 }))[0] < lab(mix({ Merah: 1 }))[0]); assert.equal(mix({}), null); assert.deepEqual(mix({ Merah: 1, Biru: 2 }), mix({ Merah: 2, Biru: 4 }));
});
test('jarak warna sesuai contoh resmi CIEDE2000', () => {
  for (const [a, b, d] of [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[50, 2.5, 0], [50, 0, -2.5], 4.3065], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644], [[2.0776, .0795, -1.135], [.9033, -.0636, -.5514], .9082]]) assert.ok(Math.abs(deltaE(a, b) - d) < 1e-3, `${deltaE(a, b)} ${d}`);
});
test('nilai: sama = 100, makin jauh makin kecil, dan poin sesuai tingkat', () => {
  assert.equal(percent([90, 160, 100], [90, 160, 100]), 100); const p = [[92, 160, 100], [110, 160, 100], [150, 150, 100], [230, 40, 60]].map(c => percent(c, [90, 160, 100])); assert.ok(p.every((v, i) => !i || v < p[i - 1]), p.join()); assert.ok(p[0] > 95 && p.at(-1) < 25, p.join());
  assert.equal(points(80, 'mudah'), 80); assert.equal(points(80, 'sulit'), 240); assert.equal(points(100, 'sedang'), 250);
});
test('soal selalu sesuai tingkat dan bisa dicapai 100%', () => {
  for (const k in LEVELS) { let last; for (let i = 0; i < 300; i++) { const q = puzzle(k, last), sum = q.n.reduce((a, b) => a + b), kinds = q.n.filter(Boolean).length; assert.ok(sum >= LEVELS[k].drops[0] && sum <= LEVELS[k].drops[1] && kinds >= LEVELS[k].pots[0] && kinds <= LEVELS[k].pots[1], k + q.n); assert.equal(percent(blend(q.n), q.color), 100); if (last) assert.ok(percent(last, q.color) < 100); last = q.color; } }
});
