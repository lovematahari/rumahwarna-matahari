// Alat gambar sketsa: tiap bentuk punya warna contoh. Mode garis = isi putih, mode warna = isi contoh.
let tint = false, W = 5;                       // W = tebal garis sketsa yang sedang digambar
export const setMode = (color, width = 5) => { tint = color; W = width; };
export const INK = '#2a2233';
export const f = c => (c === 'none' ? 'none' : tint && c ? c : '#fff');
export const R = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f(c)}"/>`;
export const C = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f(c)}"/>`;
export const E = (x, y, a, b, c, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f(c)}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
export const P = (d, c) => `<path d="${d}" fill="${f(c)}"/>`;
export const L = d => `<path d="${d}" fill="none"/>`;
export const D = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>`;
// Garis tetap sama tebal walau bentuknya diperkecil atau diperbesar.
export const G = (t, ...k) => {
  const s = Math.abs(+(/scale\((-?[\d.]+)/.exec(t)?.[1] ?? 1));
  return `<g transform="${t}"${s !== 1 ? ` stroke-width="${(W / s).toFixed(2)}"` : ''}>${k.join('')}</g>`;
};
export const thin = (...k) => `<g stroke-width="${(W * .72).toFixed(1)}">${k.join('')}</g>`;
export const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
export const pol = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [+(r * Math.cos(a)).toFixed(1), +(r * Math.sin(a)).toFixed(1)]; };

/* ---------- potongan yang dipakai berulang ---------- */
export const flower = (x, y, r, c, mid = '#ffd23f', n = 6) => G(`translate(${x} ${y})`,
  rep(n, i => G(`rotate(${i * 360 / n})`, E(0, -r * .62, r * .34, r * .46, c))), C(0, 0, r * .3, mid));
export const leaf = (x, y, len, rot, c = '#6cbf6a') => G(`translate(${x} ${y}) rotate(${rot})`,
  P(`M0 0C${len * .35} ${-len * .35} ${len * .35} ${-len * .75} 0 ${-len}C${-len * .35} ${-len * .75} ${-len * .35} ${-len * .35} 0 0Z`, c), L(`M0 0V${-len * .72}`));
export const pot = (x, y, s, c = '#e8825a') => G(`translate(${x} ${y}) scale(${s})`,
  leaf(0, -50, 80, -48), leaf(0, -50, 80, 48), leaf(0, -50, 100, -18, '#8bd17c'), leaf(0, -50, 96, 20, '#4fa866'),
  P('M-34 -50H34L24 0H-24Z', c), R(-40, -62, 80, 18, c, 5));
export const cloud = (x, y, s) => G(`translate(${x} ${y}) scale(${s})`,
  P('M-110 40C-160 40 -165 -20 -115 -25C-115 -75 -45 -90 -20 -50C10 -95 90 -80 90 -25C145 -30 150 40 100 40Z', '#ffffff'));
export const bush = (x, y, s, c = '#6cbf6a') => G(`translate(${x} ${y}) scale(${s})`,
  P('M-120 0C-165 -10 -155 -80 -105 -78C-100 -135 -25 -145 -5 -100C25 -145 100 -125 98 -72C150 -75 155 -5 115 0Z', c),
  thin(L('M-70 -50q15 -18 30 0M20 -70q15 -18 30 0M-20 -30q15 -18 30 0M62 -32q12 -14 24 0')));
export const frame = (x, y, w, h, c, inner) => R(x, y, w, h, c, 4) + R(x + 11, y + 11, w - 22, h - 22, '#fff6dc') + inner;
export const heart = (x, y, s, c) => G(`translate(${x} ${y}) scale(${s})`, P('M0 14C-28 -4 -18 -26 0 -12C18 -26 28 -4 0 14Z', c));
