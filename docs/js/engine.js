// Mesin gambar. Lapisan: warna (RGBA) di bawah, `ink` (alfa garis sketsa) di atas, dan warna garis (RGBA, kosong = hitam).
// `px` menunjuk lapisan yang sedang diwarnai: warna, atau warna garis saat lineMode menyala.
// Supaya warna tidak keluar garis, kanvas dibagi jadi "bidang" (peta `lab`) yang dibatasi garis;
// satu goresan hanya boleh mengubah piksel di bidang tempat goresan itu dimulai.

export const INK_RGB = [42, 34, 51];
const WALL = 90;               // alfa garis yang dianggap tembok
const EPS = 0.02;              // batas bawah pantulan cahaya untuk campuran pigmen
const LOG = new Float32Array(256).map((_, i) => Math.log(i / 255 + EPS));
const unlog = v => (Math.exp(v) - EPS) * 255;

// Campuran ala cat (rata-rata geometris): kuning + biru jadi hijau, bukan abu-abu.
export function mixRGB(a, b, t, pigment = true) {
  return a.map((v, i) => Math.round(Math.min(255, Math.max(0,
    pigment ? unlog(LOG[v] * (1 - t) + LOG[b[i]] * t) : v * (1 - t) + b[i] * t))));
}

export const TOOLS = {
  // Marker basah. ink: porsi tinta baru saat bertemu warna lama, melt: lebar peralihan setelah meresap, bleed: jauh rembesan (kali jari-jari)
  alkohol:  { size: 70, op: 85, space: .1, mode: 'wet', ink: .7, melt: .46, bleed: 1.2 },
  akrilik:  { size: 60, op: 100, space: .1, mode: 'wet', ink: .94, melt: .28, bleed: .8 },
  pensil:   { size: 26, op: 70, hard: .35, space: .14, mode: 'build', flow: .3, grain: true },
  cat:      { size: 90, op: 45, hard: .72, space: .12, mode: 'max' },
  airbrush: { size: 180, op: 60, hard: 0, space: .14, mode: 'build', flow: .17 },
  blend:    { size: 90, op: 70, hard: .2, space: .12, mode: 'smudge' },
  hapus:    { size: 60, op: 100, hard: .85, space: .12, mode: 'max', erase: true },
  pena:     { size: 7, op: 100, hard: .8, space: .15, mode: 'max', line: true },
  hapusgaris: { size: 34, op: 100, hard: .85, space: .15, mode: 'max', line: true, erase: true },
};

// Peta bidang: isi tiap ruang tertutup dengan nomor, lalu lebarkan sampai tengah garis.
export function labelRegions(ink, w, h, gap = 0) {
  const n = w * h, lab = new Int32Array(n), q = new Int32Array(n);
  const open = new Uint8Array(n);
  for (let i = 0; i < n; i++) open[i] = ink[i] < WALL ? 1 : 0;
  let core = open;
  if (gap > 0) core = erode(open, w, h, gap);     // tembok ditebalkan agar celah kecil tertutup
  let next = 1;
  const flood = (mask, min) => {
    for (let s = 0; s < n; s++) {
      if (!mask[s] || lab[s]) continue;
      const id = next++; let a = 0, b = 0;
      q[b++] = s; lab[s] = id;
      while (a < b) {
        const i = q[a++], x = i % w;
        if (x > 0 && mask[i - 1] && !lab[i - 1]) { lab[i - 1] = id; q[b++] = i - 1; }
        if (x < w - 1 && mask[i + 1] && !lab[i + 1]) { lab[i + 1] = id; q[b++] = i + 1; }
        if (i >= w && mask[i - w] && !lab[i - w]) { lab[i - w] = id; q[b++] = i - w; }
        if (i < n - w && mask[i + w] && !lab[i + w]) { lab[i + w] = id; q[b++] = i + w; }
      }
      if (b < min) for (let k = 0; k < b; k++) { lab[q[k]] = 0; mask[q[k]] = 0; }  // bintik kecil: ikut tetangga
    }
  };
  const grow = mask => {
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) if (lab[i]) {
      const x = i % w;
      if ((x > 0 && !lab[i - 1]) || (x < w - 1 && !lab[i + 1]) || (i >= w && !lab[i - w]) || (i < n - w && !lab[i + w])) q[b++] = i;
    }
    while (a < b) {
      const i = q[a++], x = i % w, id = lab[i];
      if (x > 0 && !lab[i - 1] && (!mask || mask[i - 1])) { lab[i - 1] = id; q[b++] = i - 1; }
      if (x < w - 1 && !lab[i + 1] && (!mask || mask[i + 1])) { lab[i + 1] = id; q[b++] = i + 1; }
      if (i >= w && !lab[i - w] && (!mask || mask[i - w])) { lab[i - w] = id; q[b++] = i - w; }
      if (i < n - w && !lab[i + w] && (!mask || mask[i + w])) { lab[i + w] = id; q[b++] = i + w; }
    }
  };
  flood(core, 12);
  if (gap > 0) { grow(open); flood(open, 12); }
  grow(null);
  return lab;
}
function erode(src, w, h, r) {
  const tmp = new Uint8Array(src.length), out = new Uint8Array(src.length);
  for (let y = 0; y < h; y++) {
    let last = -1e9;
    for (let x = 0, i = y * w; x < w; x++, i++) { if (!src[i]) last = x; tmp[i] = x - last > r ? 1 : 0; }
    last = 1e9;
    for (let x = w - 1, i = y * w + w - 1; x >= 0; x--, i--) { if (!src[i]) last = x; if (last - x <= r) tmp[i] = 0; }
  }
  for (let x = 0; x < w; x++) {
    let last = -1e9;
    for (let y = 0, i = x; y < h; y++, i += w) { if (!tmp[i]) last = y; out[i] = y - last > r ? 1 : 0; }
    last = 1e9;
    for (let y = h - 1, i = x + (h - 1) * w; y >= 0; y--, i -= w) { if (!tmp[i]) last = y; if (last - y <= r) out[i] = 0; }
  }
  return out;
}

const LIN = new Float32Array(256).map((_, i) => i);
const BLK = 32;                 // ukuran petak rembesan marker
const DITHER = new Float32Array(4096).map(() => Math.random() - .5);   // cegah garis-garis pada gradasi halus
function blur3(g, w, h) {         // tiga kali kabur kotak 3x3
  for (let p = 0; p < 3; p++) for (const [n, m, a, b] of [[w, h, 1, w], [h, w, w, 1]]) {
    const t = new Float32Array(g.length);
    for (let l = 0; l < m; l++) for (let i = 0; i < n; i++) { const k = l * b + i * a; t[k] = g[k] + (i ? g[k - a] : 0) + (i < n - 1 ? g[k + a] : 0); }
    g = t;
  }
  return g;
}
const GRAIN = (() => {          // tekstur kertas 256x256 untuk pensil
  const g = new Float32Array(65536); let s = 7;
  for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
  const o = new Float32Array(65536);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let v = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += g[((y + dy) & 255) * 256 + ((x + dx) & 255)];
    o[y * 256 + x] = Math.min(1, Math.max(0, (v / 9 - .5) * 3.2 + .55));
  }
  return o;
})();

const over = (v, a) => Math.round(v + (255 - v) * a / 255);      // garis hitam sepekat a di atas v
const cut = (src, w, b) => { const n = b.x1 - b.x0, o = new Uint8Array(n * (b.y1 - b.y0)); for (let y = b.y0; y < b.y1; y++) o.set(src.subarray(y * w + b.x0, y * w + b.x1), (y - b.y0) * n); return o; };
const bytes = e => e.patch.length + (e.more ? e.more.bare.length : 0) + (e.also || []).reduce((a, q) => a + q.patch.length, 0);
const cut4 = (src, w, b) => { const n = (b.x1 - b.x0) * 4, o = new Uint8Array(n * (b.y1 - b.y0)); for (let y = b.y0; y < b.y1; y++) o.set(src.subarray((y * w + b.x0) * 4, (y * w + b.x1) * 4), (y - b.y0) * n); return o; };
const put4 = (dst, w, b, p) => { const n = (b.x1 - b.x0) * 4; for (let y = b.y0; y < b.y1; y++) dst.set(p.subarray((y - b.y0) * n, (y - b.y0 + 1) * n), (y * w + b.x0) * 4); };
const isInk = c => c.every((v, i) => v === INK_RGB[i]);
// Kertas melebar sendiri: PAD = tambahan setelah garis yang lewat tepi. Batas: 4096 per sisi (batas database) dan 7,5 juta piksel (memori tablet dan ukuran file).
const PAD = 240, SIDE = 4096, AREA = 7.5e6;

export class Engine {
  constructor(canvas) {
    this.cv = canvas; this.cx = canvas.getContext('2d');
    this.colorCv = document.createElement('canvas'); this.lineCv = document.createElement('canvas');
    this.view = { s: 1, x: 0, y: 0 };
    this.guard = true; this.pigment = true; this.gap = 0;
    this.undoStack = []; this.redoStack = [];
    this.onchange = () => {}; this.onview = () => {}; this.onfull = () => {}; this.grown = null; this.needFit = false;
    this.cursor = null; this.w = 0; this.peeking = false; this.peek = 0; this.depth = this.ox = this.oy = 0;      // depth: jumlah langkah; ox, oy: pergeseran titik nol sejak dibuka
  }

  load({ w, h, ink, px, tint, gap = 0 }) {
    this.peeking = false; this.peek = 0; this.plain = null; this.depth = this.ox = this.oy = 0;
    this.w = w; this.h = h; this.gap = gap;
    this.ink = ink || new Uint8Array(w * h);
    const layer = a => ({ px: a, base: a.slice() });
    this.color = layer(px || new Uint8ClampedArray(w * h * 4)); this.tint = layer(tint || new Uint8ClampedArray(w * h * 4));
    this.baseInk = this.ink.slice(); this.bare = this.ink.slice(); this.shapes = []; this.lifted = null; this.texts = []; this.rev = 0;
    this.cov = new Float32Array(w * h);
    this.grown = null; this.needFit = false; this.inkChanged(); this.st = null; this.setLineMode(false); this.undoStack = []; this.redoStack = []; this.undoBytes = 0;
    for (const c of [this.colorCv, this.lineCv]) { c.width = w; c.height = h; }
    this.cc = this.colorCv.getContext('2d'); this.lc = this.lineCv.getContext('2d');
    this.push({ x0: 0, y0: 0, x1: w, y1: h }, true, true);
    this.fit(); this.onchange(false);
  }
  setLineMode(on) { if (this.st) this.cancel(); this.lineMode = on; const l = on ? this.tint : this.color; this.px = l.px; this.basePx = l.base; }
  inkChanged() { this.lab = this.mask = this.lineLab = null; }
  labels() {
    if (this.lineMode) return this.mask ||= this.ink.map(v => v ? 1 : 0);      // saat mewarnai garis: seluruh garis = satu bidang
    return this.lab ||= labelRegions(this.ink, this.w, this.h, this.gap);
  }
  // Garis yang saling tersambung dapat nomor yang sama; dipakai alat Isi. Dicari yang terdekat karena garis tipis susah diketuk tepat.
  lineAt(x, y) {
    const { w, h, ink } = this, lab = this.lineLab ||= labelRegions(ink.map(v => v > 60 ? 0 : 255), w, h).map((v, i) => ink[i] ? v : 0);
    const R = Math.ceil(16 / this.view.s); let best = R * R + 1, id = 0; x = Math.floor(x); y = Math.floor(y);
    for (let v = Math.max(0, y - R); v <= Math.min(h - 1, y + R); v++) for (let u = Math.max(0, x - R); u <= Math.min(w - 1, x + R); u++) {
      const d = (u - x) ** 2 + (v - y) ** 2; if (d < best && ink[v * w + u] > 60) { best = d; id = lab[v * w + u]; }
    }
    return id;
  }
  /* ---------- kertas melebar ---------- */
  // Berapa kertas harus bertambah supaya kotak ini muat? full = batas tercapai, jadi sebagian tidak muat.
  room(x0, y0, x1, y1) {
    const { w, h } = this, need = v => v > 0 ? Math.ceil(v) + PAD : 0, g = { l: need(-x0), t: need(-y0), r: need(x1 - w), b: need(y1 - h), full: false };
    if (!(g.l || g.t || g.r || g.b)) return null;
    const cut = (a, b, max) => { const sum = g[a] + g[b]; if (sum <= max) return; max = Math.max(0, max); const want = sum - PAD * ((g[a] > 0) + (g[b] > 0)); if (want > max) g.full = true; g[a] = Math.floor(g[a] * max / sum); g[b] = Math.floor(g[b] * max / sum); };
    cut('l', 'r', Math.min(SIDE, Math.floor(AREA / h)) - w); cut('t', 'b', Math.min(SIDE, Math.floor(AREA / (w + g.l + g.r))) - h);
    return g;
  }
  // Lebarkan kertas untuk goresan yang sedang dibuat; ikut dibatalkan kalau goresannya diurungkan. Hasil: pergeseran titik nol.
  makeRoom(x0, y0, x1, y1) {
    const g = this.room(x0, y0, x1, y1); if (!g) return [0, 0];
    if (g.l || g.t || g.r || g.b) { this.extend(g); const o = this.grown ||= { l: 0, t: 0, r: 0, b: 0 }; for (const k in o) o[k] += g[k]; }
    if (g.full && !this.st?.full) { if (this.st) this.st.full = true; this.onfull(); }
    return [g.l, g.t];
  }
  extend({ l, t, r, b }, sign = 1) {      // sign -1 = kembalikan ke ukuran sebelumnya
    l *= sign; t *= sign; r *= sign; b *= sign; this.ox += l; this.oy += t;
    const { w, h } = this, W = w + l + r, H = h + t + b, xs = Math.max(0, -l), xe = Math.min(w, w + r), ys = Math.max(0, -t), ye = Math.min(h, h + b);
    const re = (a, n) => { const o = new a.constructor(W * H * n); for (let y = ys; y < ye; y++) o.set(a.subarray((y * w + xs) * n, (y * w + xe) * n), ((y + t) * W + xs + l) * n); return o; };
    for (const k of [this.color, this.tint]) { k.px = re(k.px, 4); k.base = re(k.base, 4); }
    this.ink = re(this.ink, 1); this.baseInk = re(this.baseInk, 1); this.bare = re(this.bare, 1);
    const old = this.shapes; this.shapes = old.map(q => ({ ...q, x: q.x + l, y: q.y + t, dx: q.dx + l, dy: q.dy + t })); if (this.lifted) this.lifted = this.shapes[old.indexOf(this.lifted)];
    this.cov = re(this.cov, 1);
    const now = this.lineMode ? this.tint : this.color; this.px = now.px; this.basePx = now.base; this.w = W; this.h = H; this.inkChanged();
    for (const k of ['colorCv', 'lineCv']) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(this[k], l, t); this[k].width = 0; this[k] = c; }
    this.cc = this.colorCv.getContext('2d'); this.lc = this.lineCv.getContext('2d');
    const s = this.st; if (s) { for (const k of ['lx', 'mx', 'px']) s[k] += l; for (const k of ['ly', 'my', 'py']) s[k] += t; for (const q of new Set([s.box, s.dirty])) if (q) { q.x0 += l; q.x1 += l; q.y0 += t; q.y1 += t; } }
    this.view.x -= l * this.view.s; this.view.y -= t * this.view.s; this.minS = this.fitS() * .5;     // gambar tetap diam di layar
    if (this.fitted) { this.fitted = false; this.needFit = true; } this.onview(); this.paint();
  }
  undoGrow() { if (this.grown) { const g = this.grown; this.grown = null; this.extend(g, -1); this.settleView(); } }
  settleView() { if (this.needFit) this.fit(); }      // tadi seluruh kertas terlihat, jadi tampilkan lagi seluruhnya
  setGap(g) { this.gap = g; this.lab = null; }

  show(r, ink) { const l = !!ink || this.lineMode; this.push(r, !l, l); }
  // kirim kotak yang berubah ke kanvas pratinjau
  push(r, color, line) {
    const bw = r.x1 - r.x0, bh = r.y1 - r.y0; if (bw <= 0 || bh <= 0) return;
    const im = new ImageData(bw, bh), d = im.data, w = this.w;
    if (color) {
      for (let y = 0; y < bh; y++) { const o = ((r.y0 + y) * w + r.x0) * 4; d.set(this.color.px.subarray(o, o + bw * 4), y * bw * 4); }
      this.cc.putImageData(im, r.x0, r.y0);
    }
    if (line) {
      const T = this.tint.px;
      for (let y = 0, k = 0; y < bh; y++) for (let x = 0, i = (r.y0 + y) * w + r.x0; x < bw; x++, i++, k += 4) {
        const t = T[i * 4 + 3] / 255; for (let n = 0; n < 3; n++) d[k + n] = INK_RGB[n] + (T[i * 4 + n] - INK_RGB[n]) * t;
        d[k + 3] = this.ink[i];
      }
      this.lc.putImageData(im, r.x0, r.y0);
    }
    this.paint();
  }

  /* ---------- tampilan ---------- */
  resize() {
    const d = Math.min(devicePixelRatio || 1, 2), b = this.cv.getBoundingClientRect();
    const W = Math.round(b.width * d), H = Math.round(b.height * d);
    if (!W || !H) return;
    const first = !this.vw;
    if (W !== this.cv.width || H !== this.cv.height) { this.cv.width = W; this.cv.height = H; }
    const dx = first ? 0 : (b.width - this.vw) / 2, dy = first ? 0 : (b.height - this.vh) / 2;
    this.dpr = d; this.vw = b.width; this.vh = b.height;
    if (first || this.fitted) this.fit(); else { this.view.x += dx; this.view.y += dy; this.paint(); }
  }
  fitS() { const m = this.vw < 600 ? 12 : 28; return Math.min((this.vw - m * 2) / this.w, (this.vh - m * 2) / this.h); }
  fit() {
    if (!this.w || !this.vw) return;
    const s = this.fitS(); this.needFit = false;
    this.view = { s, x: (this.vw - this.w * s) / 2, y: (this.vh - this.h * s) / 2 };
    this.fitted = true; this.minS = s * .5; this.paint(); this.onview();
  }
  zoomAt(k, cx = this.vw / 2, cy = this.vh / 2) {
    const v = this.view, s = Math.min(24, Math.max(this.minS || .05, v.s * k)), r = s / v.s;
    v.x = cx - (cx - v.x) * r; v.y = cy - (cy - v.y) * r; v.s = s;
    this.fitted = this.needFit = false; this.clampView(); this.paint(); this.onview();
  }
  pan(dx, dy) { this.view.x += dx; this.view.y += dy; this.fitted = this.needFit = false; this.clampView(); this.paint(); }
  clampView() {
    const v = this.view, m = 60;
    v.x = Math.min(this.vw - m, Math.max(m - this.w * v.s, v.x)); v.y = Math.min(this.vh - m, Math.max(m - this.h * v.s, v.y));
  }
  toDoc(x, y) { return [(x - this.view.x) / this.view.s, (y - this.view.y) / this.view.s]; }
  paint() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  // Gambar awal: garisnya saja, tanpa warna. Hanya tampilan, karyanya tidak berubah.
  setPeek(on, soft = true) {
    if (on === this.peeking) return; this.peeking = on; this.peekT = performance.now() - (soft ? 0 : 1e4); this.peekFrom = this.peek;
    if (on) { const c = this.plain = document.createElement('canvas'); c.width = this.w; c.height = this.h; const x = c.getContext('2d'); x.drawImage(this.lineCv, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${INK_RGB})`; x.fillRect(0, 0, this.w, this.h); }
    this.paint();
  }
  draw() {
    const c = this.cx, v = this.view, d = this.dpr || 1; if (!this.w || !this.vw) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(d * v.s, 0, 0, d * v.s, d * v.x, d * v.y);
    c.save(); c.shadowColor = 'rgba(20,10,40,.28)'; c.shadowBlur = 22 * d; c.shadowOffsetY = 5 * d;
    c.fillStyle = '#fff'; c.fillRect(0, 0, this.w, this.h); c.restore();
    const g = this.ghost?.();              // calon kertas tambahan untuk bentuk atau teks yang belum dipasang
    if (g) { const q = [-g.l, -g.t, this.w + g.l + g.r, this.h + g.t + g.b]; c.save(); c.fillStyle = 'rgba(255,255,255,.86)'; c.beginPath(); c.rect(...q); c.rect(0, 0, this.w, this.h); c.fill('evenodd'); c.setLineDash([9 / v.s, 7 / v.s]); c.lineWidth = 2 / v.s; c.strokeStyle = '#3a7bd5'; c.strokeRect(...q); c.restore(); }
    c.imageSmoothingEnabled = v.s * d < 5; c.imageSmoothingQuality = 'high';
    if (this.plain) {
      const t = Math.min(1, (performance.now() - this.peekT) / 220), q = this.peek = this.peekFrom + (this.peeking - this.peekFrom) * t;
      c.globalAlpha = 1 - q; c.drawImage(this.colorCv, 0, 0); c.drawImage(this.lineCv, 0, 0); c.globalAlpha = q; c.drawImage(this.plain, 0, 0); c.globalAlpha = 1;
      if (t < 1) this.paint(); else if (!this.peeking) this.plain = null;
    } else { c.drawImage(this.colorCv, 0, 0); c.drawImage(this.lineCv, 0, 0); }
    if (this.peeking) return;
    const k = this.cursor;
    if (k) {
      c.setTransform(d, 0, 0, d, 0, 0); c.beginPath();
      if (k.to) { c.moveTo(k.x, k.y); c.lineTo(k.to[0], k.to[1]); }
      else c.arc(k.x, k.y, Math.max(2, k.r * v.s), 0, 7);
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.lineWidth = 1.25; c.strokeStyle = '#1c1428'; c.stroke();
    }
    if (this.overlay) { c.setTransform(d, 0, 0, d, 0, 0); this.overlay(c); }
  }

  /* ---------- goresan ---------- */
  regionAt(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.labels()[y * this.w + x];
  }
  begin(tool, x, y, { color, size, opacity, pressure = 1 }) {
    const T = TOOLS[tool];
    let region = 0;
    if (this.lineMode && !T.line) { region = 1; if (T.mode === 'wet') opacity = 1 - (1 - opacity) * .35; }   // di atas hitam tinta harus lebih menutup
    else if (this.guard && !T.line) { region = this.regionAt(x, y); if (!region) return false; }
    this.st = { T, color, r: Math.max(.5, size / 2), op: opacity, region, lx: x, ly: y, mx: x, my: y, px: x, py: y, p: pressure, left: 0, box: null, buf: null, seek: !!T.erase && !T.line && !this.lineMode };
    if (this.st.seek) this.seekErase(x, y, Math.min(this.st.r, Math.max(3, 5 / this.view.s)), true);
    this.dab(x, y, pressure); this.flush();
    return true;
  }
  // haluskan lintasan dengan kurva kuadratik lewat titik tengah
  move(x, y, pressure = 1) {
    const s = this.st; if (!s) return;
    if (s.T.line && !s.T.erase && (x < 0 || y < 0 || x > this.w || y > this.h)) {
      const R = s.r + 2, X = [x, s.lx, s.mx, s.px], Y = [y, s.ly, s.my, s.py], [l, t] = this.makeRoom(Math.min(...X) - R, Math.min(...Y) - R, Math.max(...X) + R, Math.max(...Y) + R); x += l; y += t;
    }
    const mx = (s.px + x) / 2, my = (s.py + y) / 2;
    const len = Math.hypot(s.px - s.mx, s.py - s.my) + Math.hypot(mx - s.px, my - s.py);
    const n = Math.max(1, Math.ceil(len / 3));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      this.walk(u * u * s.mx + 2 * u * t * s.px + t * t * mx, u * u * s.my + 2 * u * t * s.py + t * t * my, s.p + (pressure - s.p) * t);
    }
    s.mx = mx; s.my = my; s.px = x; s.py = y; s.p = pressure;
  }
  walk(x, y, p) {
    const s = this.st, step = Math.max(.6, s.r * 2 * s.T.space * (.4 + .6 * p));
    let d = Math.hypot(x - s.lx, y - s.ly);
    while (d >= step) {
      const k = step / d; s.lx += (x - s.lx) * k; s.ly += (y - s.ly) * k;
      this.dab(s.lx, s.ly, p); d = Math.hypot(x - s.lx, y - s.ly);
    }
  }
  grow(b, x0, y0, x1, y1) {
    if (!b) return { x0, y0, x1, y1 };
    b.x0 = Math.min(b.x0, x0); b.y0 = Math.min(b.y0, y0); b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1); return b;
  }
  // Penghapus saat "Warnai garis" mati: satu goresan menghapus warna garis ATAU warna bidang, tidak keduanya.
  // Mulai tepat di garis berwarna = warna garis. Selain itu ditentukan oleh warna pertama yang tersentuh; bidang didahulukan.
  seekErase(cx, cy, r, onlyLine) {
    const s = this.st, { w, h, ink } = this, C = this.color.px, T = this.tint.px, lab = s.region ? this.labels() : null; let line = false;
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, cx + r); x++) {
      if ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 > r * r) continue; const i = y * w + x;
      if (!onlyLine && C[i * 4 + 3] > 8 && (!lab || lab[i] === s.region)) { s.seek = false; return; }
      if (ink[i] > 60 && T[i * 4 + 3] > 8) line = true;
    }
    if (line) { s.seek = false; s.temp = true; s.region = 1; this.lineMode = true; this.px = this.tint.px; this.basePx = this.tint.base; }
  }
  dab(cx, cy, p) {
    const s = this.st, { T, region } = s, w = this.w, r = Math.max(.5, s.r * (.35 + .65 * p));
    if (s.seek) { this.seekErase(cx, cy, r); if (s.seek) return; return this.dab(cx, cy, p); }
    if (T.mode === 'smudge') return this.smudge(cx, cy, r, p);
    if (T.mode === 'wet') return this.wet(cx, cy, r);
    const x0 = Math.max(0, Math.floor(cx - r - 1)), y0 = Math.max(0, Math.floor(cy - r - 1));
    const x1 = Math.min(w, Math.ceil(cx + r + 1)), y1 = Math.min(this.h, Math.ceil(cy + r + 1));
    if (x1 <= x0 || y1 <= y0) return;
    const { cov, px, basePx: B, ink, baseInk } = this, lab = region ? this.labels() : null;
    const inner = Math.min(r * T.hard, r - .8), span = r + .5 - inner, build = T.mode === 'build', flow = (T.flow || 1) * (build ? .4 + .6 * p : 1);
    const [cr, cg, cb] = s.color, lr = LOG[cr], lg = LOG[cg], lb = LOG[cb], pig = this.pigment, op = s.op;
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
      if (lab && lab[i] !== region) continue;
      const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= r + .5) continue;
      let m = d <= inner ? 1 : 1 - (d - inner) / span; if (span > 2) m = m * m * (3 - 2 * m);
      if (T.grain) { const g = GRAIN[(y & 255) * 256 + (x & 255)]; m *= g * g * 1.5; }
      m *= flow;
      const old = cov[i], c = build ? old + Math.min(1, m) * (1 - old) : Math.max(old, m);
      if (c === old) continue;
      cov[i] = c;
      const t = c * op, o = i * 4;
      if (T.line && !T.erase) this.dye(i, t, baseInk[i] / 255, s.color, this.tint.base, s);
      if (T.line) { ink[i] = T.erase ? baseInk[i] * (1 - t) : Math.max(baseInk[i], t * 255); continue; }
      const ba = B[o + 3] / 255;
      if (T.erase) { px[o + 3] = Math.round(B[o + 3] * (1 - t)); continue; }
      const oa = t + ba * (1 - t), k = t / oa, u = 1 - k;
      if (k > .996) { px[o] = cr; px[o + 1] = cg; px[o + 2] = cb; }
      else if (pig) {
        px[o] = unlog(LOG[B[o]] * u + lr * k); px[o + 1] = unlog(LOG[B[o + 1]] * u + lg * k); px[o + 2] = unlog(LOG[B[o + 2]] * u + lb * k);
      } else { px[o] = B[o] * u + cr * k; px[o + 1] = B[o + 1] * u + cg * k; px[o + 2] = B[o + 2] * u + cb * k; }
      px[o + 3] = Math.round(oa * 255);
    }
    s.box = this.grow(s.box, x0, y0, x1, y1); s.dirty = this.grow(s.dirty, x0, y0, x1, y1);
  }
  // Warnai garis yang baru dibuat: t = kepekatan garis baru, was = kepekatan garis lama di bawahnya. Hitam = tanpa warna garis.
  dye(i, t, was, rgb, B, mark) {
    const o = i * 4, T = this.tint.px, ba = B[o + 3] / 255, black = isInk(rgb); if (black && !ba) return; const k = t / (t + was * (1 - t) || 1), a = black ? ba * (1 - k) : k + ba * (1 - k); mark.dyed = true;
    if (!black) for (let n = 0; n < 3; n++) T[o + n] = (rgb[n] * k + B[o + n] * ba * (1 - k)) / a;
    T[o + 3] = Math.round(a * 255);
  }
  // Marker: di kertas kosong tepinya tajam dan rata; di atas warna lain tintanya larut dan tepinya melebur.
  // cov menyimpan jarak terdalam dari tepi goresan, jadi satu goresan tidak pernah belang walau digosok berulang.
  wet(cx, cy, r) {
    const s = this.st, { region } = s, w = this.w, lab = region ? this.labels() : null, R = r + .5, cov = this.cov, B = this.basePx;
    const x0 = Math.max(0, Math.floor(cx - r - 1)), y0 = Math.max(0, Math.floor(cy - r - 1));
    const x1 = Math.min(w, Math.ceil(cx + r + 1)), y1 = Math.min(this.h, Math.ceil(cy + r + 1));
    if (x1 <= x0 || y1 <= y0) return;
    const fade = Math.max(1.3, s.r * .5);
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
      if (lab && lab[i] !== region) continue;
      const dx = x + .5 - cx, dy = y + .5 - cy, din = R - Math.sqrt(dx * dx + dy * dy);
      if (din <= cov[i]) continue;
      cov[i] = din;
      const edge = Math.min(1, din / 1.3), wet = Math.min(1, B[i * 4 + 3] / 196);
      let q = Math.min(1, din / fade); q = q * q * (3 - 2 * q);
      this.stain(x, y, i, edge * (1 - wet) + Math.min(edge, q) * wet);
    }
    s.box = this.grow(s.box, x0, y0, x1, y1); s.dirty = this.grow(s.dirty, x0, y0, x1, y1);
  }
  // Satu piksel: tujuan = tinta baru + rembesan (halus di mana pun); t = seberapa jauh warna lama diganti tujuan itu.
  stain(x, y, i, t) {
    const s = this.st, T = s.T, px = this.px, B = this.basePx, enc = this.pigment ? LOG : LIN;
    const cell = s.cell ||= Math.max(1, Math.round(s.r * T.bleed / 3));
    const u = Math.max(0, (x + .5) / cell - .5), v = Math.max(0, (y + .5) / cell - .5), ui = Math.floor(u), vi = Math.floor(v), bx = Math.floor(ui / BLK), by = Math.floor(vi / BLK);
    if (s.bx !== bx || s.by !== by) { s.bx = bx; s.by = by; s.bl = this.soak(bx, by, cell); }
    const bl = s.bl, fx = u - ui, fy = v - vi, k = ((vi - by * BLK) * (BLK + 1) + ui - bx * BLK) * 4, k2 = k + (BLK + 1) * 4;
    const a = (1 - fx) * (1 - fy), c = fx * (1 - fy), d = (1 - fx) * fy, e = fx * fy;
    const wa = bl[k + 3] * a + bl[k + 7] * c + bl[k2 + 3] * d + bl[k2 + 7] * e, o = i * 4, ba = B[o + 3] / 255;
    const ta = (1 - (1 - s.op) * (1 - wa)) * t, oa = ta + ba * (1 - t); if (oa <= 0) return;
    const f = ta / oa, m = 1 - T.ink, z = wa > .002 ? DITHER[(y & 63) * 64 + (x & 63)] : 0;
    for (let n = 0; n < 3; n++) {
      const c0 = enc[s.color[n]], old = bl[k + n] * a + bl[k + 4 + n] * c + bl[k2 + n] * d + bl[k2 + 4 + n] * e;   // sudah dikali wa
      const q = enc[B[o + n]] * (1 - f) + (c0 + (old - c0 * wa) * m) * f;
      px[o + n] = (this.pigment ? unlog(q) : q) + z;
    }
    px[o + 3] = Math.round(oa * 255);
  }
  // Saat marker diangkat tintanya meresap: batas goresan di atas warna lama dikaburkan, jadi sambungan dan belang hilang.
  settle() {
    const s = this.st, { region, T } = s, { w, h, cov, basePx: B } = this, lab = region ? this.labels() : null, b = s.box; if (!b) return;
    const cell = Math.max(1, Math.round(s.r * T.melt), Math.ceil(Math.sqrt((b.x1 - b.x0) * (b.y1 - b.y0) / 3e5))), pad = cell * 4;
    const x0 = Math.max(0, b.x0 - pad), y0 = Math.max(0, b.y0 - pad), x1 = Math.min(w, b.x1 + pad), y1 = Math.min(h, b.y1 + pad);
    const N = Math.ceil((x1 - x0) / cell) + 1, M = Math.ceil((y1 - y0) / cell) + 1; let g = new Float32Array(N * M), n = new Float32Array(N * M), any = false;
    const step = Math.max(1, cell >> 2);
    for (let y = y0; y < y1; y += step) for (let x = x0, r = Math.floor((y - y0) / cell) * N; x < x1; x += step) {
      const i = y * w + x; if (lab && lab[i] !== region) continue;
      const on = Math.min(1, cov[i] / 1.3), a = B[i * 4 + 3] / 255; if (a) any = true; if (!on && !a) continue;
      const q = r + Math.floor((x - x0) / cell); g[q] += on; n[q] += Math.max(on, a);
    }
    if (!any) return;                                  // semuanya kertas kosong: tidak ada yang perlu melebur
    g = blur3(g, N, M); n = blur3(n, N, M);
    for (let y = y0; y < y1; y++) {
      const v = Math.max(0, (y - y0 + .5) / cell - .5), j = Math.min(M - 2, Math.floor(v)), fy = v - j;
      for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
        if (lab && lab[i] !== region) continue;
        const ba = B[i * 4 + 3]; if (!ba) continue;
        const u = Math.max(0, (x - x0 + .5) / cell - .5), k = Math.min(N - 2, Math.floor(u)), fx = u - k, q = j * N + k;
        const a = (1 - fx) * (1 - fy), c = fx * (1 - fy), d = (1 - fx) * fy, e = fx * fy, den = n[q] * a + n[q + 1] * c + n[q + N] * d + n[q + N + 1] * e;
        let t = den > 0 ? Math.min(1, (g[q] * a + g[q + 1] * c + g[q + N] * d + g[q + N + 1] * e) / den) : 0;
        t = t * t * (3 - 2 * t); if (t < .004 && !cov[i]) continue;
        const wet = Math.min(1, ba / 196); this.stain(x, y, i, Math.min(1, cov[i] / 1.3) * (1 - wet) + t * wet);
      }
    }
    this.grow(s.box, x0, y0, x1, y1); s.dirty = this.grow(s.dirty, x0, y0, x1, y1);
  }
  // Rembesan: versi kabur dari warna sebelum goresan, dihitung per petak hanya saat dilewati dan hanya dari bidang yang sama.
  soak(bx, by, cell) {
    const s = this.st, cache = s.soak ||= new Map(), key = by * 4096 + bx, hit = cache.get(key); if (hit) return hit;
    const { basePx: B, w, h } = this, region = s.region, lab = region ? this.labels() : null, enc = this.pigment ? LOG : LIN;
    const P = 6, N = BLK + 1 + P * 2, step = Math.max(1, cell >> 2), gx = bx * BLK - P, gy = by * BLK - P;
    let g = new Float32Array(N * N * 5);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 5, X = (gx + i) * cell, Y = (gy + j) * cell;
      for (let y = Math.max(0, Y); y < Math.min(h, Y + cell); y += step) for (let x = Math.max(0, X); x < Math.min(w, X + cell); x += step) {
        const q = y * w + x; if (lab && lab[q] !== region) continue;
        g[o + 4]++; const a = B[q * 4 + 3] / 255; if (!a) continue;
        g[o] += enc[B[q * 4]] * a; g[o + 1] += enc[B[q * 4 + 1]] * a; g[o + 2] += enc[B[q * 4 + 2]] * a; g[o + 3] += a;
      }
    }
    for (let pass = 0; pass < 3; pass++) for (const [ma, mi] of [[N, 1], [1, N]]) {   // tiga kali kabur kotak = mendekati Gauss
      const t = new Float32Array(g.length);
      for (let l = 0; l < N; l++) for (let c = 0; c < 5; c++) {
        let sum = 0; const at = i => i < 0 || i >= N ? 0 : g[(l * ma + i * mi) * 5 + c];
        for (let i = 0; i <= 1; i++) sum += at(i);
        for (let i = 0; i < N; i++) { sum += at(i + 2); t[(l * ma + i * mi) * 5 + c] = sum; sum -= at(i - 2); }
      }
      g = t;
    }
    const out = new Float32Array((BLK + 1) * (BLK + 1) * 4);
    for (let j = 0; j <= BLK; j++) for (let i = 0; i <= BLK; i++) {
      const o = ((j + P) * N + i + P) * 5, k = (j * (BLK + 1) + i) * 4, n = g[o + 4]; if (!n) continue;
      for (let c = 0; c < 4; c++) out[k + c] = g[o + c] / n;
    }
    cache.set(key, out); return out;
  }
  // Blend: kuas membawa warna yang dilewati lalu mencampurnya dengan warna di bawah kuas.
  smudge(cx, cy, r, p) {
    const s = this.st, w = this.w, h = this.h, px = this.px, region = s.region, lab = region ? this.labels() : null;
    const N = Math.ceil(s.r) * 2 + 3, half = N >> 1;
    const first = !s.buf; if (first) s.buf = new Float32Array(N * N * 4).fill(-1);
    const buf = s.buf, ox = Math.round(cx) - half, oy = Math.round(cy) - half, pig = this.pigment;
    const enc = pig ? v => LOG[v] : v => v, dec = pig ? unlog : v => v;
    let ar = 0, ag = 0, ab = 0, aa = 0, n = 0;
    const sk = r > 40 ? 3 : 2;
    for (let j = 0; j < N; j += sk) for (let i = 0; i < N; i += sk) {
      const x = ox + i, y = oy + j; if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const q = y * w + x; if (lab && lab[q] !== region) continue;
      if ((i - half) ** 2 + (j - half) ** 2 > r * r) continue;
      const o = q * 4, a = px[o + 3] / 255; ar += enc(px[o]) * a; ag += enc(px[o + 1]) * a; ab += enc(px[o + 2]) * a; aa += a; n++;
    }
    if (!n) return;
    if (aa > 0) { ar /= aa; ag /= aa; ab /= aa; } const avgA = aa / n;
    const st = s.op * .95 * (.4 + .6 * p), inner = r * s.T.hard, span = r - inner + .001;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = ox + i, y = oy + j; if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const q = y * w + x; if (lab && lab[q] !== region) continue;
      const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (d >= r) continue;
      let m = d <= inner ? 1 : 1 - (d - inner) / span; m = m * m * (3 - 2 * m);
      const o = q * 4, b = (j * N + i) * 4, a = px[o + 3] / 255;
      const c0 = enc(px[o]), c1 = enc(px[o + 1]), c2 = enc(px[o + 2]);
      let b0 = buf[b], b1 = buf[b + 1], b2 = buf[b + 2], ba = buf[b + 3];
      if (ba < 0) { b0 = first ? c0 : ar; b1 = first ? c1 : ag; b2 = first ? c2 : ab; ba = first ? a : avgA; }
      // sedikit warna rata-rata supaya peralihan jadi lembut, bukan cuma terseret
      const z = .14, za = ba * (1 - z) + avgA * z;
      if (za > 0) { const f = avgA * z / za; b0 += (ar - b0) * f; b1 += (ag - b1) * f; b2 += (ab - b2) * f; } ba = za;
      const t = m * st, na = a * (1 - t) + ba * t;
      if (!first && na > .002) {
        const k = ba * t / na;
        px[o] = dec(c0 + (b0 - c0) * k) + Math.random() - .5; px[o + 1] = dec(c1 + (b1 - c1) * k) + Math.random() - .5; px[o + 2] = dec(c2 + (b2 - c2) * k) + Math.random() - .5;
        px[o + 3] = na * 255 + (na < .995 ? Math.random() - .5 : .5);
      }
      const keep = st, ra = a * (1 - keep) + ba * keep, f = ra > 0 ? ba * keep / ra : 0;
      buf[b] = c0 + (b0 - c0) * f; buf[b + 1] = c1 + (b1 - c1) * f; buf[b + 2] = c2 + (b2 - c2) * f; buf[b + 3] = ra;
    }
    const x0 = Math.max(0, ox), y0 = Math.max(0, oy), x1 = Math.min(w, ox + N), y1 = Math.min(h, oy + N);
    if (x1 > x0 && y1 > y0) { s.box = this.grow(s.box, x0, y0, x1, y1); s.dirty = this.grow(s.dirty, x0, y0, x1, y1); }
  }
  flush() { const s = this.st; if (s?.dirty) { this.show(s.dirty, s.T.line); s.dirty = null; } }
  end() {
    const s = this.st; if (!s) return;
    if (s.px !== s.mx || s.py !== s.my) this.walk(s.px, s.py, s.p);
    if (s.T.mode === 'wet') this.settle();
    this.flush(); this.st = null; if (s.box) this.commit(s.box, !!s.T.line, { stroke: s }, s.dyed ? ['tint'] : []); else this.undoGrow(); this.settleView(); if (s.temp) this.setLineMode(false);
  }
  cancel() {
    const s = this.st; if (!s) return; this.st = null; if (s.box) { this.copy(s.box, s.T.line); this.show(s.box, s.T.line); }
    this.undoGrow(); if (s.temp) this.setLineMode(false);
  }
  copy(b, line) {      // kembalikan isi kotak ke keadaan sebelum goresan
    for (let y = b.y0; y < b.y1; y++) {
      const i = y * this.w + b.x0, j = y * this.w + b.x1;
      if (line) { this.ink.set(this.baseInk.subarray(i, j), i); this.tint.px.set(this.tint.base.subarray(i * 4, j * 4), i * 4); } else this.px.set(this.basePx.subarray(i * 4, j * 4), i * 4);
      this.cov.fill(0, i, j);
    }
  }

  /* ---------- isi bidang ---------- */
  fill(x, y, color, grad) {
    const w = this.w, h = this.h, id = this.lineMode ? this.lineAt(x, y) : this.regionAt(x, y); if (!id) return false;
    const lab = this.lineMode ? this.lineLab : this.labels(), px = this.px; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    let gx = 0, gy = 0, g2 = 1;
    if (grad) { gx = grad.x - x; gy = grad.y - y; g2 = gx * gx + gy * gy || 1; }
    const lut = grad && Array.from({ length: 257 }, (_, i) => mixRGB(color, grad.color, i / 256, this.pigment));
    for (let yy = 0, i = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++, i++) if (lab[i] === id) {
      const o = i * 4; let c = color;
      if (lut) { const t = Math.min(1, Math.max(0, ((xx - x) * gx + (yy - y) * gy) / g2)) * 256; c = lut[Math.min(256, Math.floor(t + Math.random()))]; }
      px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
      if (xx < x0) x0 = xx; if (xx >= x1) x1 = xx + 1; if (yy < y0) y0 = yy; if (yy >= y1) y1 = yy + 1;
    }
    const b = { x0, y0, x1, y1 }; this.show(b); this.commit(b, false); return true;
  }
  /* ---------- bentuk yang masih bisa digeser ---------- */
  // bare = garis tanpa bentuk; shapes = bentuk terpasang { s, lw, x, y, w, h, a: kepekatan tiap piksel, dx, dy: pergeseran sejak dipasang }.
  // Isi daftar tidak pernah diubah di tempat, jadi riwayat urungkan cukup menyimpan daftarnya.
  overShape(q, b, fn) {
    for (let y = Math.max(0, q.y, b.y0); y < Math.min(this.h, q.y + q.h, b.y1); y++) for (let x = Math.max(0, q.x, b.x0); x < Math.min(this.w, q.x + q.w, b.x1); x++) { const a = q.a[(y - q.y) * q.w + x - q.x]; if (a) fn(y * this.w + x, a); }
  }
  boxOf(q) { return { x0: Math.max(0, q.x), y0: Math.max(0, q.y), x1: Math.min(this.w, q.x + q.w), y1: Math.min(this.h, q.y + q.h) }; }
  lift(q) {      // angkat dari kertas; baseInk tetap menyimpan keadaan semula
    const b = this.boxOf(q); this.lifted = q; this.overShape(q, b, i => { this.ink[i] = this.bare[i]; });
    for (const o of this.shapes) if (o !== q) this.overShape(o, b, (i, a) => { const k = (i % this.w - q.x) + (Math.floor(i / this.w) - q.y) * q.w; if (q.a[k]) this.ink[i] = over(this.ink[i], a); });
    this.inkChanged(); this.show(b, true);
  }
  drop() {       // taruh kembali seperti semula
    const q = this.lifted; if (!q) return; const b = this.boxOf(q); this.lifted = null;
    for (let y = b.y0; y < b.y1; y++) { const i = y * this.w + b.x0, j = y * this.w + b.x1; this.ink.set(this.baseInk.subarray(i, j), i); }
    this.inkChanged(); this.show(b, true);
  }
  // Pasang bentuk baru, atau yang sedang diangkat; tanpa cv: buang yang diangkat. Jadi satu langkah urungkan.
  setShape(cv, x, y, s, lw, color = INK_RGB) {
    const mark = {}, T = this.tint.px, old = this.lifted; let list = this.shapes.filter(q => q !== old), b = old && this.boxOf(old);
    if (old?.c) this.overShape(old, b, i => { const k = ((Math.floor(i / this.w) - old.y) * old.w + i % this.w - old.x) * 4; mark.dyed = true; for (let n = 0; n < 4; n++) T[i * 4 + n] = old.u ? old.u[k + n] : 0; });      // warna garis bentuk ikut terangkat
    if (cv) {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, q = { s, lw, x, y, w: cv.width, h: cv.height, a: new Uint8Array(d.length / 4), dx: 0, dy: 0 }; for (let i = 0; i < q.a.length; i++) q.a[i] = d[i * 4 + 3];
      const n = this.boxOf(q); if (!isInk(color)) { q.c = color; let any = false; this.overShape(q, n, i => { if (T[i * 4 + 3]) any = true; }); if (any) { q.u = new Uint8Array(q.a.length * 4); this.overShape(q, n, i => { const k = ((Math.floor(i / this.w) - q.y) * q.w + i % this.w - q.x) * 4; for (let m = 0; m < 4; m++) q.u[k + m] = T[i * 4 + m]; }); } }
      this.overShape(q, n, (i, a) => { this.dye(i, a / 255, this.ink[i] / 255, color, T, mark); this.ink[i] = over(this.ink[i], a); }); list = [...list, q]; b = b ? this.grow(b, n.x0, n.y0, n.x1, n.y1) : n;
    }
    if (!b) return; this.lifted = null; this.show(b, true); this.commit(b, true, { list }, mark.dyed ? ['tint'] : []);
  }
  hasColor(q) { let hit = false; this.overShape(q, this.boxOf(q), i => { if (this.color.px[i * 4 + 3] > 8 || (!q.c && this.tint.px[i * 4 + 3] > 8)) hit = true; }); return hit; }
  // Catat perubahan garis ke bare. how: { list } bentuk; { stroke } pena atau hapus garis; { ink } teks. Hasil: keadaan sebelumnya untuk urungkan.
  note(b, how) {
    const { w, cov, bare } = this, list = this.shapes, bb = { ...b }, st = how.stroke, each = fn => { for (let y = b.y0; y < b.y1; y++) for (let x = b.x0, i = y * w + x; x < b.x1; x++, i++) fn(i); };
    // bentuk yang sebagian dihapus atau tertutup teks tidak bisa digeser lagi: jadikan garis biasa
    const hit = how.list || st && !st.T.erase ? [] : list.filter(q => { let t = false; this.overShape(q, b, i => { if (st ? cov[i] * st.op > .02 : this.ink[i] !== this.baseInk[i]) t = true; }); return t; });
    for (const q of hit) { const n = this.boxOf(q); this.grow(bb, n.x0, n.y0, n.x1, n.y1); }
    const old = cut(bare, w, bb); for (const q of hit) this.overShape(q, bb, (i, a) => { bare[i] = over(bare[i], a); });
    if (st) each(i => { const t = cov[i] * st.op; if (t) bare[i] = st.T.erase ? bare[i] * (1 - t) : Math.max(bare[i], t * 255); });
    else if (how.ink) each(i => { if (this.ink[i] !== this.baseInk[i]) bare[i] = this.ink[i]; });
    this.shapes = how.list || list.filter(q => !hit.includes(q)); return { bb, bare: old, list };
  }
  // Tempel gambar kecil (teks) di kotak b. outline: jadi garis sketsa yang bisa diwarnai; selain itu masuk lapisan warna.
  // info: data teks, disimpan supaya teksnya masih bisa dihapus atau diubah selama karya terbuka.
  stamp(cv, x, y, outline, info) {
    const b = { x0: Math.max(0, x), y0: Math.max(0, y), x1: Math.min(this.w, x + cv.width), y1: Math.min(this.h, y + cv.height) };
    if (b.x1 <= b.x0 || b.y1 <= b.y0) return false;
    const mode = this.lineMode; if (!outline && mode) this.setLineMode(false);          // teks berwarna selalu masuk lapisan warna
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, { px, ink } = this, mark = {}, T = this.tint.px, W = this.w, old = { ink: outline && cut(ink, W, b), color: cut4(this.color.px, W, b), tint: outline && cut4(T, W, b) }, mask = new Uint8Array((b.x1 - b.x0) * (b.y1 - b.y0));
    for (let yy = b.y0; yy < b.y1; yy++) for (let xx = b.x0; xx < b.x1; xx++) {
      const k = ((yy - y) * cv.width + xx - x) * 4, a = d[k + 3] / 255; if (!a) continue; mask[(yy - b.y0) * (b.x1 - b.x0) + xx - b.x0] = 1;
      const i = yy * this.w + xx, o = i * 4;
      if (outline) { if (d[k] < 128) this.dye(i, a, 0, INK_RGB, T, mark); ink[i] = Math.round(ink[i] * (1 - a) + (255 - d[k]) * a); continue; }
      const ba = px[o + 3] / 255, oa = a + ba * (1 - a);
      for (let n = 0; n < 3; n++) px[o + n] = (d[k + n] * a + px[o + n] * ba * (1 - a)) / oa;
      px[o + 3] = Math.round(oa * 255);
    }
    this.show(b, outline); this.commit(b, outline, { ink: true }, mark.dyed ? ['tint'] : []); if (mode) this.setLineMode(true);
    if (info) this.texts.push({ info, outline, mask, old, now: outline ? cut(ink, W, b) : cut4(px, W, b), x: b.x0 - this.ox, y: b.y0 - this.oy, w: b.x1 - b.x0, h: b.y1 - b.y0, ox: this.ox, oy: this.oy }); return true;
  }
  overText(q, fn, mask = q.mask) { const X = q.x + this.ox, Y = q.y + this.oy; for (let y = 0, k = 0; y < q.h; y++) for (let x = 0; x < q.w; x++, k++) if (mask[k] && X + x >= 0 && Y + y >= 0 && X + x < this.w && Y + y < this.h) fn((Y + y) * this.w + X + x, k); }
  sameText(q, i, k) { if (q.outline) return this.ink[i] === q.now[k]; const P = this.color.px; for (let n = 0; n < 4; n++) if (P[i * 4 + n] !== q.now[k * 4 + n]) return false; return true; }
  // Teks yang masih terlihat di kertas; yang sudah diurungkan atau tertutup warna tidak dihitung
  liveTexts() {
    if (this.liveAt !== this.rev || this.liveOf !== this.texts.length) { this.liveAt = this.rev; this.liveOf = this.texts.length; this.live = this.texts.filter(q => { let a = 0, n = 0; this.overText(q, (i, k) => { n++; if (this.sameText(q, i, k)) a++; }); return a > n * .5; }); }
    return this.live;
  }
  // Warna di bekas huruf: kalau latar di sekitarnya sudah diwarnai setelah teks dipasang, ikuti latar itu; selain itu kembali seperti semula.
  behindText(q) {
    const n = q.w * q.h, from = new Int32Array(n).fill(-1), list = new Int32Array(n), out = q.old.color.slice(), X = q.x + this.ox, Y = q.y + this.oy, C = this.color.px; let a = 0, z = 0;
    const near = (k, fn) => { const x = k % q.w; if (x) fn(k - 1); if (x < q.w - 1) fn(k + 1); if (k >= q.w) fn(k - q.w); if (k < n - q.w) fn(k + q.w); };
    // mulai dari tepi kotak: yang tidak terjangkau = lubang huruf (a, o, e), dianggap bagian dari teks
    const start = j => { if (!q.mask[j] && from[j] < 0) { from[j] = j; list[z++] = j; } }; for (let k = 0; k < n; k++) { const x = k % q.w; if (!x || x === q.w - 1 || k < q.w || k >= n - q.w) start(k); }
    while (a < z) near(list[a++], start); q.hole = from.map(v => v < 0 ? 1 : 0); a = 0;
    while (a < z) { const k = list[a++]; near(k, j => { if (from[j] < 0) { from[j] = from[k]; list[z++] = j; } }); }
    for (let k = 0; k < n; k++) { const s = from[k]; if (!q.hole[k] || s < 0) continue; const x = X + s % q.w, y = Y + Math.floor(s / q.w); if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue; const o = (y * this.w + x) * 4; let same = true; for (let m = 0; m < 4; m++) if (C[o + m] !== q.old.color[s * 4 + m]) same = false; if (!same) for (let m = 0; m < 4; m++) out[k * 4 + m] = C[o + m]; }
    return out;
  }
  removeText(q) {
    const mode = this.lineMode; if (mode) this.setLineMode(false); const b = { x0: Math.max(0, q.x + this.ox), y0: Math.max(0, q.y + this.oy), x1: Math.min(this.w, q.x + this.ox + q.w), y1: Math.min(this.h, q.y + this.oy + q.h) }, C = this.color.px, T = this.tint.px;
    if (b.x1 > b.x0 && b.y1 > b.y0) {
      const back = q.outline && this.behindText(q); this.overText(q, (i, k) => { const same = this.sameText(q, i, k); if (q.outline) { if (same && q.mask[k]) this.ink[i] = q.old.ink[k]; for (let n = 0; n < 4; n++) { C[i * 4 + n] = back[k * 4 + n]; T[i * 4 + n] = q.old.tint[k * 4 + n]; } } else if (same) for (let n = 0; n < 4; n++) C[i * 4 + n] = q.old.color[k * 4 + n]; }, q.outline ? q.hole : q.mask);
      this.push(b, true, q.outline); this.commit(b, q.outline, { ink: true }, q.outline ? ['tint', 'color'] : []);
    }
    if (mode) this.setLineMode(true);
  }
  clearColor() {
    this.px.fill(0); const b = { x0: 0, y0: 0, x1: this.w, y1: this.h };
    this.show(b); this.commit(b, false);
  }
  pick(x, y) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const i = y * this.w + x, o = i * 4, line = this.ink[i] > 60 && (this.lineMode || this.tint.px[o + 3] > 127), P = line ? this.tint.px : this.color.px, a = P[o + 3] / 255;
    return [0, 1, 2].map(k => Math.round(P[o + k] * a + (line ? INK_RGB[k] : 255) * (1 - a)));
  }

  /* ---------- urungkan / ulangi ---------- */
  buffers(kind) { return kind === 'ink' ? [1, this.ink, this.baseInk] : [4, this[kind].px, this[kind].base]; }
  // also: lapisan lain yang ikut berubah di kotak yang sama, jadi tetap satu langkah urungkan
  commit(b, line, how, also = []) {
    const more = line ? this.note(b, how) : null;
    const kind = line ? 'ink' : this.lineMode ? 'tint' : 'color', bw = b.x1 - b.x0, bh = b.y1 - b.y0, [n, cur, src] = this.buffers(kind);
    const patch = new Uint8Array(bw * bh * n);
    for (let y = 0; y < bh; y++) {
      const i = (b.y0 + y) * this.w + b.x0, a = i * n, z = a + bw * n;
      patch.set(src.subarray(a, z), y * bw * n); src.set(cur.subarray(a, z), a); this.cov.fill(0, i, i + bw);
    }
    if (line) this.inkChanged();
    const e = { b, kind, patch, grow: this.grown, more, also: also.map(k => { const l = this[k], patch = cut4(l.base, this.w, b); put4(l.base, this.w, b, cut4(l.px, this.w, b)); return { kind: k, patch }; }) }; this.rev++; this.undoStack.push(e); this.depth++; this.grown = null; this.undoBytes += bytes(e); this.redoStack = [];
    while (this.undoStack.length > 1 && (this.undoStack.length > 80 || this.undoBytes > 160e6)) this.undoBytes -= bytes(this.undoStack.shift());
    this.onchange(true);
  }
  swap(from, to) {
    if (this.st || this.lifted) return; const e = from.pop(); if (!e) return;
    const { b, kind, patch, grow, more } = e, back = from === this.undoStack; this.depth += back ? -1 : 1; this.rev++; if (grow && !back) this.extend(grow);
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0, [n, cur, base] = this.buffers(kind);
    const inv = new Uint8Array(patch.length);
    for (let y = 0; y < bh; y++) {
      const a = ((b.y0 + y) * this.w + b.x0) * n, row = patch.subarray(y * bw * n, (y + 1) * bw * n);
      inv.set(cur.subarray(a, a + bw * n), y * bw * n); cur.set(row, a); base.set(row, a);
    }
    if (kind === 'ink') {
      this.inkChanged(); const { bb } = more, now = { bb, bare: cut(this.bare, this.w, bb), list: this.shapes }, n = bb.x1 - bb.x0;
      for (let y = bb.y0; y < bb.y1; y++) this.bare.set(more.bare.subarray((y - bb.y0) * n, (y - bb.y0 + 1) * n), y * this.w + bb.x0);
      this.shapes = more.list; e.more = now;
    }
    const also = (e.also || []).map(q => { const l = this[q.kind], was = cut4(l.px, this.w, b); put4(l.px, this.w, b, q.patch); put4(l.base, this.w, b, q.patch); return { kind: q.kind, patch: was }; });
    this.undoBytes += to === this.undoStack ? bytes(e) : -bytes(e);
    to.push({ b, kind, patch: inv, grow, more: e.more, also }); this.push(b, kind === 'color' || also.some(q => q.kind === 'color'), kind !== 'color');
    if (grow && back) this.extend(grow, -1); this.settleView(); this.onchange(true);
  }
  undo() { this.swap(this.undoStack, this.redoStack); }
  redo() { this.swap(this.redoStack, this.undoStack); }

  /* ---------- keluaran ---------- */
  flat(maxSide) {
    const k = maxSide ? Math.min(1, maxSide / Math.max(this.w, this.h)) : 1, c = document.createElement('canvas');
    c.width = Math.round(this.w * k); c.height = Math.round(this.h * k); const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    x.drawImage(this.colorCv, 0, 0, c.width, c.height); x.drawImage(this.lineCv, 0, 0, c.width, c.height); return c;
  }
  // sketsa polos: garis hitam di kertas putih, tanpa warna apa pun
  sketch() {
    const c = document.createElement('canvas'), im = new ImageData(this.w, this.h); c.width = this.w; c.height = this.h;
    for (let i = 0, o = 0; i < this.ink.length; i++, o += 4) { const t = this.ink[i] / 255; for (let n = 0; n < 3; n++) im.data[o + n] = 255 + (INK_RGB[n] - 255) * t; im.data[o + 3] = 255; }
    c.getContext('2d').putImageData(im, 0, 0); return c;
  }
  async export() {
    const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Gambar gagal dibuat')), type, q));
    const { w, h } = this, px = this.color.px; let [line, color, thumb] = await Promise.all([blob(this.lineCv, 'image/png'), blob(this.colorCv, 'image/png'), blob(this.flat(640), 'image/jpeg', .85)]);
    if (color.size > 14e6) {        // batas simpan 15 MB per file: kurangi kehalusan warna sedikit, hampir tidak terlihat
      const c = document.createElement('canvas'); c.width = w; c.height = h; const im = new ImageData(w, h), d = im.data; for (let i = 0; i < d.length; i++) d[i] = i % 4 === 3 ? px[i] : Math.min(255, (px[i] & 248) + 4);
      c.getContext('2d').putImageData(im, 0, 0); color = await blob(c, 'image/png');
    }
    return { line, color, thumb };
  }
}

// PNG garis yang tersimpan -> alfa garis dan warnanya (garis yang masih hitam dibiarkan kosong)
export function splitLine(d) {
  const n = d.length / 4, ink = new Uint8Array(n), tint = new Uint8ClampedArray(d.length);
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    const a = ink[i] = d[o + 3]; if (!a) continue;
    if (Math.max(Math.abs(d[o] - INK_RGB[0]), Math.abs(d[o + 1] - INK_RGB[1]), Math.abs(d[o + 2] - INK_RGB[2])) > 6 + 300 / a) { tint[o] = d[o]; tint[o + 1] = d[o + 1]; tint[o + 2] = d[o + 2]; tint[o + 3] = 255; }
  }
  return { ink, tint };
}

/* ---------- gambar -> lapisan garis ---------- */
export async function loadImage(src) {
  const im = new Image(); im.decoding = 'async';
  await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Gambar tidak bisa dibuka')); im.src = src; });
  return im;
}
export function pixels(im, w, h, white) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  if (white) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
  x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data;
}
const gray = d => { const g = new Float32Array(d.length / 4); for (let i = 0, o = 0; i < g.length; i++, o += 4) g[i] = d[o] * .299 + d[o + 1] * .587 + d[o + 2] * .114; return g; };
function blur(src, w, h, r) {
  let a = src;
  for (let pass = 0; pass < 2; pass++) for (const [n, m, sn, sm] of [[w, h, 1, w], [h, w, w, 1]]) {
    const o = new Float32Array(a.length);
    for (let j = 0; j < m; j++) {
      let sum = 0; const at = i => a[j * sm + Math.min(n - 1, Math.max(0, i)) * sn];
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) { o[j * sm + i * sn] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    a = o;
  }
  return a;
}
// kind 'garis': gambar sudah berupa line art. kind 'foto': cari tepi lalu jadikan sketsa. level 0..100
export function toInk(data, w, h, kind, level) {
  const g = gray(data), out = new Uint8Array(w * h);
  if (kind === 'garis') {
    const hi = 90 + level * 1.5, lo = hi * .55;
    for (let i = 0; i < g.length; i++) out[i] = Math.min(255, Math.max(0, (hi - g[i]) / (hi - lo) * 255));
    return out;
  }
  const u = Math.max(w, h) / 1000, a = blur(g, w, h, Math.max(1, Math.round(u))), b = blur(g, w, h, Math.max(2, Math.round(4 * u)));
  const cut = .995 - (100 - level) * .0016;
  for (let i = 0; i < g.length; i++) out[i] = Math.min(255, Math.max(0, (cut - (a[i] + 8) / (b[i] + 8)) * 5200));
  return out;
}
export function guessKind(data) {
  let light = 0, colorful = 0; const n = data.length / 4;
  for (let o = 0; o < data.length; o += 4) {
    const mx = Math.max(data[o], data[o + 1], data[o + 2]), mn = Math.min(data[o], data[o + 1], data[o + 2]);
    if (mn > 215) light++; if (mx - mn > 40) colorful++;
  }
  return light / n > .55 && colorful / n < .12 ? 'garis' : 'foto';
}
