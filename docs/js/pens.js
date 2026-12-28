// Gambar alat yang mengikuti kursor. Ujungnya di titik (0,0), badannya memanjang ke kanan atas.
const INK = '#2a2233';
const poly = (c, pts, fill, line = INK) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.stroke(); } };
const box = (c, w, y0, y1, fill, r = 0) => { c.beginPath(); c.roundRect(-w / 2, y1, w, y0 - y1, r); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.stroke(); };
const shade = (c, w, y0, y1) => { const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(.28, 'rgba(255,255,255,.5)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,10,40,.34)'); c.fillStyle = g; c.fillRect(-w / 2 + .6, y1, w - 1.2, y0 - y1); };
const METAL = '#c9ccd6';

const DRAW = {
  pensil(c, k) {
    box(c, 17, -34, -148, k); c.globalAlpha = .28; c.fillStyle = INK; c.fillRect(-3.2, -148, 1, 114); c.fillRect(3.2, -148, 1, 114); c.globalAlpha = 1; shade(c, 17, -34, -148);
    poly(c, [[-8.5, -34], [-2.6, -9], [2.6, -9], [8.5, -34], [4.3, -38], [0, -34], [-4.3, -38]], '#f2cf9e'); poly(c, [[-2.6, -9], [0, 0], [2.6, -9]], k);
    box(c, 17, -148, -160, METAL); shade(c, 17, -148, -160); box(c, 16, -160, -174, '#f49ab5', 5);
  },
  alkohol(c, k) {
    poly(c, [[-5, -16], [-5, -5], [3, 0], [5, -3], [5, -16]], k); poly(c, [[-9, -34], [-5.5, -16], [5.5, -16], [9, -34]], '#4d4658');
    box(c, 24, -34, -150, '#fbf8ff', 3); box(c, 24, -50, -74, k); box(c, 24, -138, -164, k, 4); shade(c, 24, -34, -164);
  },
  akrilik(c, k) {
    c.beginPath(); c.moveTo(-5, -16); c.lineTo(-5, -6); c.quadraticCurveTo(0, 3, 5, -6); c.lineTo(5, -16); c.closePath(); c.fillStyle = k; c.fill(); c.stroke();
    poly(c, [[-11, -36], [-6, -16], [6, -16], [11, -36]], '#fbf8ff'); box(c, 27, -36, -158, k, 5); box(c, 27, -72, -122, '#fbf8ff'); c.fillStyle = k; c.beginPath(); c.arc(0, -97, 7, 0, 7); c.fill(); shade(c, 27, -36, -158);
  },
  cat(c, k) {
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-13, -16, -9, -30, -6, -38); c.lineTo(6, -38); c.bezierCurveTo(9, -30, 11, -16, 0, 0); c.fillStyle = k; c.fill(); c.stroke();
    poly(c, [[-6, -38], [-7.5, -66], [7.5, -66], [6, -38]], METAL); shade(c, 13, -38, -66); poly(c, [[-7.5, -66], [-8, -90], [-3, -186], [3, -186], [8, -90], [7.5, -66]], '#c9463f'); shade(c, 8, -68, -180);
  },
  airbrush(c, k) {
    poly(c, [[-1.5, 0], [-6, -26], [6, -26], [1.5, 0]], METAL); box(c, 17, -26, -150, '#dfe2ea', 4); box(c, 17, -40, -48, k); shade(c, 17, -26, -150);
    c.beginPath(); c.roundRect(8, -80, 22, 26, [3, 3, 10, 10]); c.fillStyle = k; c.fill(); c.stroke(); box(c, 8, -150, -166, '#5b6478', 3);
  },
  blend(c) { poly(c, [[0, 0], [-8, -34], [8, -34]], '#d8d2dd'); box(c, 16, -34, -134, '#f7f3ee'); c.globalAlpha = .35; for (let y = -44; y > -130; y -= 14) { c.beginPath(); c.moveTo(-8, y); c.lineTo(8, y - 8); c.stroke(); } c.globalAlpha = 1; shade(c, 16, -34, -134); poly(c, [[-8, -134], [0, -164], [8, -134]], '#e9e4ec'); },
  hapus(c) { c.beginPath(); c.moveTo(-15, -44); c.lineTo(-15, -8); c.quadraticCurveTo(-14, 0, -4, 0); c.lineTo(8, 0); c.quadraticCurveTo(15, -1, 15, -9); c.lineTo(15, -44); c.closePath(); c.fillStyle = '#ffb7cf'; c.fill(); c.stroke(); box(c, 32, -36, -112, '#4a8fd8', 3); box(c, 32, -62, -82, '#fbf8ff'); shade(c, 32, -36, -112); },
  pena(c, k = INK) { box(c, 3, -1, -12, k === INK ? METAL : k); poly(c, [[-7, -34], [-3, -12], [3, -12], [7, -34]], '#8a8396'); box(c, 16, -34, -150, '#38304a', 4); box(c, 16, -48, k === INK ? -54 : -70, k === INK ? '#ffd23f' : k); shade(c, 16, -34, -150); },
};
DRAW.hapusgaris = DRAW.hapus;
// Pipet kaca. level 0..1 = seberapa penuh tabungnya oleh warna yang sudah diambil.
DRAW.pipet = (c, k, level, squeeze) => {
  const glass = () => { c.beginPath(); c.moveTo(-1.6, 0); c.lineTo(-3, -30); c.quadraticCurveTo(-10, -36, -10, -46); c.lineTo(-10, -118); c.lineTo(10, -118); c.lineTo(10, -46); c.quadraticCurveTo(10, -36, 3, -30); c.lineTo(1.6, 0); c.closePath(); };
  glass(); c.fillStyle = 'rgba(255,255,255,.82)'; c.fill(); c.save(); c.clip(); c.fillStyle = k; c.fillRect(-12, -104 * level, 24, 106 * level); c.restore();
  glass(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.roundRect(-6.5, -110, 3.4, 60, 2); c.fill();
  const w = 13 - 4.5 * squeeze; c.beginPath(); c.moveTo(-9, -126); c.bezierCurveTo(-w - 3, -140, -w - 3, -168, 0, -172); c.bezierCurveTo(w + 3, -168, w + 3, -140, 9, -126); c.closePath(); c.fillStyle = '#d63d44'; c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(-w * .42, -150, 2.2, 10, 0, 0, 7); c.fill(); box(c, 26, -116, -128, '#4d4658', 3);
};
// Ember cat untuk alat Isi. pour 0..1 = seberapa jauh catnya sudah mengucur.
DRAW.isi = (c, k, pour = 0) => {
  if (pour > 0) { c.beginPath(); c.moveTo(-13, -40); c.quadraticCurveTo(-5, -26 * pour - 12, -3.5, -40 + 40 * pour); c.arc(0, -40 + 40 * pour, 3.5, Math.PI, 0, true); c.quadraticCurveTo(5, -26 * pour - 12, 9, -40); c.closePath(); c.fillStyle = k; c.fill(); c.stroke(); }
  c.beginPath(); c.moveTo(-26, -76); c.bezierCurveTo(-62, -92, -46, -134, -14, -122); c.lineWidth = 2.6; c.strokeStyle = '#8a8396'; c.stroke(); c.lineWidth = 1.4; c.strokeStyle = INK;
  poly(c, [[-31, -42], [-24, -112], [24, -112], [31, -42]], '#eceef4'); poly(c, [[-29, -62], [-26, -92], [26, -92], [29, -62]], k); shade(c, 56, -42, -112);
  c.beginPath(); c.ellipse(0, -42, 32, 8.5, 0, 0, 7); c.fillStyle = METAL; c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, -41, 26, 5.6, 0, 0, 7); c.fillStyle = k; c.fill(); c.stroke();
};
// Lingkaran contoh: warna yang sedang ditunjuk ujung pipet
export function drawLoupe(c, color, x, y, touch) {
  const r = touch ? 22 : 16, d = touch ? 62 : 38, left = x > d + r + 6, up = y > d + r + 6, u = x + (left ? -d : d) * (touch && up && left ? .55 : 1), v = y + (up && left ? -d : d);
  c.save(); c.shadowColor = 'rgba(20,10,40,.35)'; c.shadowBlur = 10; c.shadowOffsetY = 3; c.beginPath(); c.arc(u, v, r + 4, 0, 7); c.fillStyle = '#fff'; c.fill(); c.restore();
  c.beginPath(); c.arc(u, v, r, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(u, v, r + 4, 0, 7); c.stroke();
}

export function drawPen(c, tool, color, x, y, down, k = 1, ...more) {
  const f = DRAW[tool]; if (!f) return;
  c.save(); c.translate(x, y); c.lineWidth = 1.4; c.lineJoin = 'round';
  // bayangan: menjauh saat alat terangkat, menempel saat menggores
  c.save(); c.rotate(down ? 1.02 : .95); c.translate(down ? 1 : 7, down ? 0 : -5); c.globalAlpha = down ? .2 : .13; c.fillStyle = '#140a28'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-8 * k, -34 * k); c.lineTo(-7 * k, -138 * k); c.lineTo(7 * k, -138 * k); c.lineTo(8 * k, -34 * k); c.fill(); c.restore();
  c.rotate(down ? .66 : .6); c.scale(k, k); c.strokeStyle = INK; f(c, color, ...more); c.restore();
}
