// Hitungan untuk game campur warna: mencampur cat, membuat soal, dan menilai kemiripan. Tanpa tampilan supaya mudah diuji.
export const POTS = [['Merah', [226, 48, 58]], ['Kuning', [255, 214, 48]], ['Biru', [44, 104, 214]], ['Pink', [240, 76, 160]], ['Putih', [252, 250, 246]], ['Hitam', [44, 39, 48]]];
const E = .02;
// Cat asli saling menyerap cahaya, jadi dicampur di skala logaritma: kuning + biru = hijau, bukan abu-abu
export function blend(n) {
  const sum = n.reduce((a, b) => a + b, 0); if (!sum) return null;
  return [0, 1, 2].map(k => Math.round(Math.min(255, Math.max(0, (Math.exp(n.reduce((a, c, i) => a + c * Math.log(POTS[i][1][k] / 255 + E), 0) / sum) - E) * 255))));
}
export function lab(c) {
  const [r, g, b] = c.map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; }), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((r * .4124564 + g * .3575761 + b * .1804375) / .95047), y = f(r * .2126729 + g * .7151522 + b * .072175), z = f((r * .0193339 + g * .119192 + b * .9503041) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
// CIEDE2000: jarak dua warna menurut mata manusia. Sekitar 1 = hampir tidak terlihat bedanya.
export function deltaE([L1, a1, b1], [L2, a2, b2]) {
  const R = Math.PI / 180, C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = .5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7))), p1 = a1 * (1 + G), p2 = a2 * (1 + G), c1 = Math.hypot(p1, b1), c2 = Math.hypot(p2, b2);
  const hue = (b, a) => a || b ? (Math.atan2(b, a) / R + 360) % 360 : 0, h1 = hue(b1, p1), h2 = hue(b2, p2), gray = !(c1 * c2); let dh = gray ? 0 : h2 - h1; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
  const dL = L2 - L1, dC = c2 - c1, dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 * R), Lm = (L1 + L2) / 2, Cm = (c1 + c2) / 2, hm = gray ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
  const t = 1 - .17 * Math.cos((hm - 30) * R) + .24 * Math.cos(2 * hm * R) + .32 * Math.cos((3 * hm + 6) * R) - .2 * Math.cos((4 * hm - 63) * R), q = (Lm - 50) ** 2, sL = 1 + .015 * q / Math.sqrt(20 + q), sC = 1 + .045 * Cm, sH = 1 + .015 * Cm * t;
  const rT = -2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * R); return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * dC / sC * dH / sH);
}
export const percent = (a, b) => { const d = deltaE(lab(a), lab(b)); return d < .4 ? 100 : Math.min(99, Math.round(100 / (1 + (d / 15) ** 1.5))); };
export const points = pct => pct + (pct >= 98 ? 50 : 0);
// Semua contoh warna: setiap resep sampai 8 tetes dan 4 jenis cat, dari yang paling sederhana. Yang terlalu mirip satu sama lain,
// terlalu gelap, atau sama dengan cat aslinya dibuang. Karena dari resep sungguhan, 100% pasti bisa dicapai.
export const MAXDROPS = 8;
let list = null;
export function samples() {
  if (list) return list; const kept = [], near = (a, b, d) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 < d * d, pure = POTS.map(p => lab(p[1])); list = [];
  const n = POTS.map(() => 0), walk = (i, left) => {
    if (i === POTS.length - 1) { n[i] = left; if (n.filter(Boolean).length > 4) return; const color = blend(n), q = lab(color); if (q[0] < 32 || pure.some(p => near(p, q, 9)) || kept.some(k => near(k, q, 3.2))) return; kept.push(q); list.push({ n: [...n], color }); return; }
    for (let k = 0; k <= left; k++) { n[i] = k; walk(i + 1, left - k); }
  };
  for (let d = 2; d <= MAXDROPS; d++) walk(0, d); return list;
}
// Ambil satu warna yang belum pernah keluar; dari dua calon dipilih yang lebih cerah. used = nomor yang sudah keluar; kalau habis, mulai dari awal lagi.
export function draw(used, last = -1, rand = Math.random) {
  const all = samples(); let left = all.map((_, i) => i).filter(i => !used.includes(i)); if (!left.length) { used.length = 0; left = all.map((_, i) => i).filter(i => i !== last); }
  const far = left.filter(i => last < 0 || !all[last] || deltaE(lab(all[i].color), lab(all[last].color)) > 14), from = far.length ? far : left, any = () => from[Math.floor(rand() * from.length)], vivid = i => Math.hypot(...lab(all[i].color).slice(1)), a = any(), b = any(), id = vivid(a) > vivid(b) ? a : b; used.push(id); return { id, ...all[id] };
}
// Petunjuk singkat: beda paling besar antara campuran dan contoh
export function hint(mix, goal) {
  const m = lab(mix), g = lab(goal), d = g.map((v, i) => v - m[i]), i = d.reduce((b, v, k) => Math.abs(v) > Math.abs(d[b]) ? k : b, 0); if (Math.abs(d[i]) < 2.5) return '';
  return [['Campuranmu sedikit terlalu terang.', 'Campuranmu sedikit terlalu gelap.'], ['Campuranmu terlalu kemerahan.', 'Campuranmu kurang kemerahan.'], ['Campuranmu kurang kebiruan.', 'Campuranmu kurang kekuningan.']][i][d[i] > 0 ? 1 : 0];
}
