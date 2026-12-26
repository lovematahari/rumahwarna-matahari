// Hitungan untuk game campur warna: mencampur cat, membuat soal, dan menilai kemiripan. Tanpa tampilan supaya mudah diuji.
export const POTS = [['Merah', [226, 48, 58]], ['Kuning', [255, 214, 48]], ['Biru', [44, 104, 214]], ['Pink', [240, 76, 160]], ['Putih', [252, 250, 246]], ['Hitam', [44, 39, 48]]];
// tetes minimal dan maksimal, jumlah jenis cat, pengali poin
export const LEVELS = { mudah: { drops: [2, 3], pots: [2, 2], times: 1 }, sedang: { drops: [3, 5], pots: [2, 3], times: 2 }, sulit: { drops: [5, 8], pots: [3, 4], times: 3 } };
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
export const points = (pct, level) => pct * LEVELS[level].times + (pct >= 98 ? 50 : 0);
// Soal selalu dibuat dari resep sungguhan, jadi 100% pasti bisa dicapai
export function puzzle(level, last, rand = Math.random) {
  const { drops, pots } = LEVELS[level], int = (a, b) => a + Math.floor(rand() * (b - a + 1));
  for (let tries = 0; ; tries++) {
    const ids = POTS.map((_, i) => i), use = []; for (let k = int(...pots); k > 0; k--) use.push(ids.splice(int(0, ids.length - 1), 1)[0]);
    const n = POTS.map(() => 0); for (const i of use) n[i] = 1; for (let k = Math.max(0, int(...drops) - use.length); k > 0; k--) n[use[int(0, use.length - 1)]]++;
    const color = blend(n), far = c => deltaE(lab(c), lab(color)) > 9; if (tries > 60 || (POTS.every(p => far(p[1])) && (!last || far(last)) && lab(color)[0] > 36)) return { n, color };
  }
}
// Petunjuk singkat: beda paling besar antara campuran dan contoh
export function hint(mix, goal) {
  const m = lab(mix), g = lab(goal), d = g.map((v, i) => v - m[i]), i = d.reduce((b, v, k) => Math.abs(v) > Math.abs(d[b]) ? k : b, 0); if (Math.abs(d[i]) < 2.5) return '';
  return [['Campuranmu sedikit terlalu terang.', 'Campuranmu sedikit terlalu gelap.'], ['Campuranmu terlalu kemerahan.', 'Campuranmu kurang kemerahan.'], ['Campuranmu kurang kebiruan.', 'Campuranmu kurang kekuningan.']][i][d[i] > 0 ? 1 : 0];
}
