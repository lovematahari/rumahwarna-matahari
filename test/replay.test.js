import test from 'node:test';
import assert from 'node:assert/strict';
import { thin } from '../docs/js/replay.js';

test('langkah yang kepanjangan diringkas merata, awal dan akhir tetap ada', () => {
  const list = [], gone = []; for (let i = 0; i < 1000; i++) { list.push({ i, w: 1 }); thin(list, 100, f => gone.push(f.i)); }
  assert.equal(list.length, 100); assert.equal(gone.length, 900); assert.equal(list[0].i, 0); assert.equal(list.at(-1).i, 999);
  assert.equal(list.reduce((a, f) => a + f.w, 0), 1000);
  const jumps = list.slice(1).map((f, k) => f.i - list[k].i); assert.ok(Math.max(...jumps) <= 32, 'tidak ada lompatan besar: ' + Math.max(...jumps));
});
