// Cat di atas kertas putih: jejak kursor, percikan saat diklik, dan bercak besar di belakang rumah. Koordinatnya mengikuti halaman.
export const PAINTS = ['#ffd75e', '#ff9fc0', '#8fd3f4', '#a4e3b8', '#c9b4f5', '#ffb37a'];
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const lobes = n => Array.from({ length: n }, (_, i) => [i / n * TAU + rnd(-.12, .12), rnd(.72, 1.18), rnd(0, TAU)]);

export function createPaint(cv) {
  const c = cv.getContext('2d'), line = [], spots = [], deco = [[-.62, -.42, .5], [.66, -.5, .36], [.74, .34, .3], [-.74, .36, .34], [.02, -.1, .72]].map(([x, y, r]) => ({ x, y, r, shape: lobes(9) })); let w = 0, h = 0, dpr = 1, base = null, hue = Math.floor(rnd(0, 6)), run = 0;
  deco.forEach((d, i) => { d.color = PAINTS[(hue + i) % 6]; }); deco[4].color = '#eef8ff';
  function blob(x, y, r, shape, time) {      // bentuk cat yang tepinya pelan-pelan bergerak
    const p = shape.map(([a, k, f]) => { const q = r * k * (1 + Math.sin(time * .8 + f) * .05); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.beginPath(); c.moveTo(...m(p.at(-1), p[0])); p.forEach((q, i) => c.quadraticCurveTo(...q, ...m(q, p[(i + 1) % p.length]))); c.fill();
  }
  return {
    resize(W, H, D) { w = W; h = H; dpr = D; cv.width = W * D; cv.height = H * D; cv.style.width = W + 'px'; cv.style.height = H + 'px'; },
    ground(x, y, u) { base = { x, y, u }; },
    trail(x, y, t) { const l = line.at(-1); if (l && t - l.t < .25) { const d = Math.hypot(x - l.x, y - l.y); if (d < 5) return; run += d; if (run > 420) { run = 0; hue++; } } else hue++; line.push({ x, y, t, cut: !l || t - l.t > .25, r: 15, color: PAINTS[hue % 6] }); if (line.length > 160) line.shift(); },
    splash(x, y, t, color) { spots.push({ x, y, t, r: rnd(46, 78), color: color || pick(PAINTS), shape: lobes(11), drops: Array.from({ length: 13 }, () => [rnd(0, TAU), rnd(1.15, 2.6), rnd(.06, .2)]) }); if (spots.length > 14) spots.shift(); },
    count: () => line.length + spots.length,
    draw(time, top, still) {
      c.setTransform(dpr, 0, 0, dpr, 0, -top * dpr); c.clearRect(0, top, w, h);
      if (base && base.y - base.u * 12 < top + h && base.y + 80 > top) {
        const { x, y, u } = base, grow = still ? 1 : Math.min(1, time / 1.4), k = 1 - (1 - grow) ** 3; for (const d of [deco[4], ...deco.slice(0, 4)]) { c.fillStyle = d.color; blob(x + d.x * u * 5.6, y - u * 4.6 + d.y * u * 5.6, d.r * u * 5 * k, d.shape, time); }
        c.fillStyle = 'rgba(60,40,90,.13)'; c.beginPath(); c.ellipse(x, y + u * .25, u * 3.4, u * .32, 0, 0, TAU); c.fill();
      }
      while (spots.length && time - spots[0].t > 7) spots.shift();
      for (const s of spots) {
        const a = time - s.t, k = Math.min(1, a / .28), on = (1 + 1.9 * (k - 1) ** 3 + .9 * (k - 1) ** 2) * (a > 5.6 ? Math.max(0, 1 - (a - 5.6) / 1.4) : 1); c.fillStyle = s.color; blob(s.x, s.y, s.r * on, s.shape, time);
        for (const [q, d, r] of s.drops) { const e = 1 - (1 - Math.min(1, a / .45)) ** 3; c.beginPath(); c.arc(s.x + Math.cos(q) * s.r * d * e, s.y + Math.sin(q) * s.r * d * e, Math.max(0, s.r * r * on), 0, TAU); c.fill(); }
      }
      while (line.length && time - line[0].t > 1.5) line.shift(); c.lineCap = 'round';
      for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i]; if (q.cut) continue; const k = 1 - (time - q.t) / 1.5; c.strokeStyle = q.color; c.lineWidth = Math.max(.1, q.r * 2 * Math.sqrt(Math.max(0, k))); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
    },
  };
}
