// Mangkuk cat untuk game: cat yang dituang tetap terpisah, lalu ikut terseret kuas sampai rata.
// Warna disimpan di skala logaritma supaya campurannya sama persis dengan mix.js.
const N = 120, E = .02, LN = v => Math.log(v / 255 + E), UN = v => (Math.exp(v) - E) * 255, NEED = N * 5.5;      // NEED: panjang adukan sampai rata

export function createBowl(cv, { still = false, onmix }) {
  const c = cv.getContext('2d'), P = new Float32Array(N * N * 3), Q = new Float32Array(N * N * 3), small = document.createElement('canvas'); small.width = small.height = N; const sc = small.getContext('2d'), im = sc.createImageData(N, N);
  let goal = null, mixed = 1, r = 0, goR = 0, raf = 0, W = 0, wob = 0; const clamp = v => v < 0 ? 0 : v > N - 1 ? N - 1 : v;
  function paint() {
    const w = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return; if (w !== W) W = cv.width = cv.height = w; c.clearRect(0, 0, W, W); if (r < .01) return;
    for (let i = 0, a = 0, b = 0; i < N * N; i++, a += 3, b += 4) { im.data[b] = UN(P[a]); im.data[b + 1] = UN(P[a + 1]); im.data[b + 2] = UN(P[a + 2]); im.data[b + 3] = 255; } sc.putImageData(im, 0, 0);
    const R = r * W / 2, m = W / 2, edge = () => { c.beginPath(); for (let i = 0; i <= 72; i++) { const t = i / 72 * Math.PI * 2, q = R * (1 + Math.sin(t * 3 + 1 + wob) * .012 + Math.sin(t * 5 + wob * 2) * .009); c.lineTo(m + Math.cos(t) * q, m + Math.sin(t) * q); } c.closePath(); };
    c.save(); edge(); c.shadowColor = 'rgba(40,25,30,.35)'; c.shadowBlur = W * .025; c.shadowOffsetY = W * .01; c.fillStyle = '#777'; c.fill(); c.shadowColor = 'transparent'; c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(small, 0, 0, W, W);
    c.lineWidth = W * .022; edge(); c.strokeStyle = 'rgba(0,0,0,.13)'; c.stroke(); c.lineCap = 'round'; c.lineWidth = W * .016; c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(m, m, R * .86, Math.PI * 1.08, Math.PI * 1.36); c.stroke(); c.beginPath(); c.arc(m, m, R * .86, Math.PI * 1.42, Math.PI * 1.45); c.stroke(); c.restore();
  }
  function tick() { raf = 0; const d = goR - r; r = still || Math.abs(d) < .004 ? goR : r + d * .16; paint(); if (r !== goR) wake(); }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  const size = n => n ? Math.min(.94, .5 + n * .035) : 0, fill = v => { for (let i = 0; i < P.length; i++) P[i] = v[i % 3]; };
  const api = {
    get mixed() { return mixed; },
    // tambah cat: n = jumlah tetes sekarang, target = warna akhir kalau sudah rata, kinds = banyaknya jenis cat, spot = letak olesan kuas (0..1), kosong kalau dituang
    pour(color, target, n, kinds, spot) {
      const v = color.map(LN), first = !goal; goal = target.map(LN); goR = size(n);
      if (first || kinds === 1) { fill(v); mixed = 1; if (first) r = .08; }
      else {
        const b = N / 2 * goR * Math.max(.3, Math.min(.62, 1.05 / Math.sqrt(n))) * (spot ? .62 : 1), a = Math.random() * 6.28, q = (N / 2 * goR - b) * .75, x0 = spot ? spot[0] * N : N / 2 + Math.cos(a) * q, y0 = spot ? spot[1] * N : N / 2 + Math.sin(a) * q;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = Math.atan2(y - y0, x - x0), d = Math.hypot(x - x0, y - y0) - b * (1 + Math.sin(t * 3 + a) * .1); if (d < 1) { const k = Math.min(1, 1 - d), i = (y * N + x) * 3; for (let j = 0; j < 3; j++) P[i + j] += (v[j] - P[i + j]) * k; } } mixed = Math.min(mixed, spot ? .5 : .3);
      } onmix(mixed); wake();
    },
    // isi ulang rata, dipakai setelah mengambil tetes atau mengosongkan
    set(target, n) { goR = size(n); mixed = 1; if (target) { goal = target.map(LN); fill(goal); } else goal = null; onmix(mixed); wake(); },
    at(x, y) { const i = (Math.round(clamp(y * N)) * N + Math.round(clamp(x * N))) * 3; return [UN(P[i]), UN(P[i + 1]), UN(P[i + 2])].map(Math.round); },
    inside: (x, y) => goR > 0 && Math.hypot(x - .5, y - .5) < goR / 2 * 1.05,
    // sapuan kuas dari titik a ke b (0..1): cat di bawah kuas terseret, dan seluruh isi pelan-pelan menyatu
    stir(ax, ay, bx, by) {
      if (!goal) return; const len = Math.hypot(bx - ax, by - ay) * N; if (len < .4) return; const steps = Math.min(24, Math.ceil(len / 3)), dx = (bx - ax) * N / steps, dy = (by - ay) * N / steps, B = 21;
      for (let s = 1; s <= steps; s++) {
        const px = ax * N + dx * s, py = ay * N + dy * s, x0 = Math.max(0, Math.floor(px - B)), x1 = Math.min(N - 1, Math.ceil(px + B)), y0 = Math.max(0, Math.floor(py - B)), y1 = Math.min(N - 1, Math.ceil(py + B));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const d = ((x - px) ** 2 + (y - py) ** 2) / (B * B), i = (y * N + x) * 3; if (d >= 1) { Q[i] = P[i]; Q[i + 1] = P[i + 1]; Q[i + 2] = P[i + 2]; continue; } const w = (1 - d) ** 1.5, sx = clamp(x - dx * w), sy = clamp(y - dy * w), fx = Math.min(N - 2, sx | 0), fy = Math.min(N - 2, sy | 0), u = sx - fx, t = sy - fy, o = (fy * N + fx) * 3;
          for (let j = 0; j < 3; j++) Q[i + j] = (P[o + j] * (1 - u) + P[o + 3 + j] * u) * (1 - t) + (P[o + N * 3 + j] * (1 - u) + P[o + N * 3 + 3 + j] * u) * t;
        }
        for (let y = y0; y <= y1; y++) P.set(Q.subarray((y * N + x0) * 3, (y * N + x1 + 1) * 3), (y * N + x0) * 3);
      }
      if (mixed < 1) { const was = 1 - mixed; mixed = Math.min(1, mixed + len / NEED); const k = 1 - ((1 - mixed) / was) ** 1.15; for (let i = 0; i < P.length; i++) P[i] += (goal[i % 3] - P[i]) * k; onmix(mixed); }
      wob += len * .006; wake();
    },
  };
  new ResizeObserver(wake).observe(cv); return api;
}
