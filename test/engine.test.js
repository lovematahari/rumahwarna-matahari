import test from 'node:test';
import assert from 'node:assert/strict';
import { labelRegions, mixRGB } from '../docs/js/engine.js';

const box = (w, h, gapAt) => { const k = new Uint8Array(w * h); for (let i = 20; i <= 80; i++) for (const t of [0, 1, 2]) { k[(20 + t) * w + i] = k[(80 - t) * w + i] = k[i * w + 20 + t] = k[i * w + 80 - t] = 255; } if (gapAt) for (let x = 48; x < 48 + gapAt; x++) for (const t of [0, 1, 2]) k[(20 + t) * w + x] = 0; return k; };
const at = (l, x, y) => l[y * 100 + x];

test('dalam dan luar kotak jadi bidang berbeda, tiap piksel punya bidang', () => {
  const l = labelRegions(box(100, 100), 100, 100);
  assert.notEqual(at(l, 50, 50), at(l, 5, 5)); assert.equal(at(l, 25, 25), at(l, 70, 70)); assert.ok(l.every(v => v > 0));
});
test('garis putus bocor tanpa penutup celah, tertutup dengan penutup celah', () => {
  let l = labelRegions(box(100, 100, 4), 100, 100, 0); assert.equal(at(l, 50, 50), at(l, 5, 5));
  l = labelRegions(box(100, 100, 4), 100, 100, 3); assert.notEqual(at(l, 50, 50), at(l, 5, 5));
  assert.equal(at(l, 23, 50), at(l, 50, 50)); assert.equal(at(l, 19, 50), at(l, 5, 5));
});
test('campuran pigmen: kuning dan biru muda jadi hijau', () => {
  const [r, g, b] = mixRGB([255, 211, 63], [40, 150, 230], .5); assert.ok(g > r && g > b, `${r},${g},${b}`);
  assert.deepEqual(mixRGB([10, 20, 30], [200, 100, 0], 0), [10, 20, 30]); assert.deepEqual(mixRGB([10, 20, 30], [200, 100, 0], 1), [200, 100, 0]);
});
