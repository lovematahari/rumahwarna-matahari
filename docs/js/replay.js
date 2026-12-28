// Proses mewarnai: direkam sebagai foto kecil tiap langkah, diputar ulang, lalu dijadikan video.
// Rekaman tersimpan di perangkat ini saja (IndexedDB), tidak ikut ke akun.
const SIDE = 960, MAX = 300, KEEP = 300e6, INK = '#2a2233';      // KEEP: batas semua rekaman di satu perangkat

/* ---------- gudang di perangkat ---------- */
const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ended = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
let opened; const open = () => opened ||= new Promise((ok, no) => {
  const r = indexedDB.open('rw-proses', 1); r.onupgradeneeded = () => { r.result.createObjectStore('foto', { keyPath: ['id', 'n'] }); r.result.createObjectStore('karya', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { opened = null; no(r.error); };
});
const all = id => IDBKeyRange.bound([id, 0], [id, Infinity]);
export async function recorded() { try { return new Set(await done((await open()).transaction('karya').objectStore('karya').getAllKeys())); } catch { return new Set(); } }
export async function loadSteps(id) { try { return (await done((await open()).transaction('foto').objectStore('foto').getAll(all(id)))).map(f => ({ ...f, saved: true, d: -1 })); } catch { return []; } }
export async function forget(id) { try { const t = (await open()).transaction(['foto', 'karya'], 'readwrite'); t.objectStore('foto').delete(all(id)); t.objectStore('karya').delete(id); await ended(t); } catch { /* tidak ada yang perlu dihapus */ } }

/* ---------- perekam ---------- */
// Langkah yang berlebih digabung dengan tetangganya yang paling ringan, jadi seluruh proses tetap terwakili merata.
export function thin(list, max, drop = () => {}) {
  while (list.length > max) {
    let k = 1, best = Infinity; for (let i = 1; i < list.length - 1; i++) { const s = list[i].w + list[i + 1].w; if (s < best) { best = s; k = i; } }
    list[k + 1].w += list[k].w; drop(list[k]); list.splice(k, 1);
  }
  return list;
}
export function createRecorder(eng) {
  let list = [], gone = [], off = [0, 0], turn = 0, last = 0, cost = 0, n = 0, ready = Promise.resolve(); const cv = document.createElement('canvas');
  const drop = f => { if (f.saved) gone.push(f.n); };
  function shot(more = {}, plain) {
    const t = performance.now(), k = Math.min(1, SIDE / Math.max(eng.w, eng.h)); cv.width = Math.round(eng.w * k); cv.height = Math.round(eng.h * k);
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; const put = c => x.drawImage(c, 0, 0, cv.width, cv.height);
    if (plain) { put(eng.lineCv); x.globalCompositeOperation = 'source-in'; x.fillStyle = INK; x.fillRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = 'destination-over'; }
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); if (!plain) { put(eng.colorCv); put(eng.lineCv); }
    const f = { n: n = Math.max(n + 1, Date.now()), W: eng.w, H: eng.h, x: off[0] + eng.ox, y: off[1] + eng.oy, w: 1, d: eng.depth, ...more };
    f.wait = new Promise(ok => cv.toBlob(b => { f.b = b; ok(); }, 'image/jpeg', .8)); list.push(f); thin(list, MAX, drop); last = performance.now(); cost = cost * .8 + (last - t) * .2;
  }
  const trim = () => { while (list.length > 1 && list.at(-1).d > eng.depth) drop(list.pop()); };      // yang diurungkan tidak ikut di video
  return {
    on: true,
    begin(id) {
      const me = ++turn; list = []; gone = []; off = [0, 0]; cost = 0; if (id) shot({}, true); shot(); const first = list.slice();
      ready = !id ? Promise.resolve() : loadSteps(id).then(old => {
        if (me !== turn || !old.length) return; const o = old.at(-1); o.d = 0; off = [o.x, o.y]; n = Math.max(n, o.n);
        list = [...old, ...list.filter(f => !first.includes(f)).map(f => Object.assign(f, { x: f.x + o.x, y: f.y + o.y }))]; thin(list, MAX, drop);
      });
      return ready;
    },
    edited() { trim(); if (this.on && (!list.length || list.at(-1).d < eng.depth || list.at(-1).mid)) shot(); },
    mid() { if (this.on && cost < 22 && performance.now() - last > 180) shot({ d: eng.depth + 1, mid: true }); },
    trim, mark: () => n,
    async steps() { await ready; const l = list.slice(); await Promise.all(l.map(f => f.wait)); return l.filter(f => f.b); },
    // Simpan yang baru saja; upTo = langkah terakhir yang ikut tersimpan di karya
    async save(id, upTo) {
      if (!this.on || !id) return; const me = turn, src = list, out = gone; await ready; if (me !== turn && src !== list) return;
      const fresh = list.filter(f => !f.saved && f.n <= upTo), del = gone.splice(0); await Promise.all(fresh.map(f => f.wait));
      try {
        const db = await open(), t = db.transaction(['foto', 'karya'], 'readwrite'), s = t.objectStore('foto'), end = ended(t);
        for (const k of del) s.delete([id, k]); for (const f of fresh) if (f.b) s.put({ id, n: f.n, W: f.W, H: f.H, x: f.x, y: f.y, w: f.w, b: f.b });
        t.objectStore('karya').put({ id, t: Date.now(), size: list.reduce((a, f) => a + (f.b?.size || 0), 0) }); await end; for (const f of fresh) f.saved = true;
        // kalau penuh, rekaman yang paling lama tidak disentuh dilepas dulu
        const m = (await done(db.transaction('karya').objectStore('karya').getAll())).sort((a, b) => b.t - a.t); let sum = 0; for (const q of m) { sum += q.size; if (sum > KEEP && q.id !== id) await forget(q.id); }
      } catch (e) { out.push(...del); console.warn('Rekaman proses tidak tersimpan', e); }
    },
  };
}

/* ---------- susunan gambar video ---------- */
const HOLD = [.8, 2.2], FPS = 30, even = v => Math.round(v / 2) * 2;
let logo; const getLogo = () => logo ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'logo.svg'; });
// steps -> film: ukuran, lama, dan draw(ctx, detik)
export async function makeFilm(steps, { title = '', shape = 'gambar', target = 20 } = {}) {
  const end = steps.at(-1), n = steps.length, per = n > 1 ? Math.min(.45, Math.max(1 / FPS, (target - HOLD[0] - HOLD[1]) / (n - 1))) : 0, time = HOLD[0] + per * (n - 1) + HOLD[1], mark = await getLogo();
  await document.fonts?.load('600 40px Fredoka').catch(() => {});
  const tall = shape === 'tegak', k = tall ? Math.min(980 / end.W, 1380 / end.H) : 1000 / Math.max(end.W, end.H), pw = end.W * k, ph = end.H * k, w = tall ? 1080 : even(pw + 80), h = tall ? 1920 : even(ph + 144), px = (w - pw) / 2, py = tall ? (h - ph) / 2 - 10 : 40;
  const base = document.createElement('canvas'); base.width = w; base.height = h; const c = base.getContext('2d'), F = "Fredoka, 'Nunito Sans', sans-serif";
  c.fillStyle = '#ffe9b0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdf8e'; for (const [x, y, r] of [[.04, .06, .2], [.98, .3, .15], [.02, .82, .17], [.96, .96, .22]]) { c.beginPath(); c.arc(x * w, y * h, r * Math.min(w, h), 0, 7); c.fill(); }
  c.save(); c.shadowColor = 'rgba(80,50,10,.3)'; c.shadowBlur = 26; c.shadowOffsetY = 8; c.fillStyle = '#fff'; c.fillRect(px, py, pw, ph); c.restore();
  c.fillStyle = INK; c.textBaseline = 'middle'; const fit = (t, size, max) => { do c.font = `600 ${size}px ${F}`; while (c.measureText(t).width > max && --size > 12); };
  const sz = tall ? 58 : 36, lh = tall ? 100 : 62, name = 'rumahwarna-matahari'; fit(name, sz, w - 60 - lh * 1.2); const lw = mark ? lh * .94 : 0, gap = mark ? 14 : 0, tw = c.measureText(name).width, x0 = (w - lw - gap - tw) / 2, cy = tall ? h - 210 : py + ph + 54;
  if (mark) c.drawImage(mark, x0, cy - lh / 2 - 3, lw, lh); c.fillText(name, x0 + lw + gap, cy); if (tall && title) { c.textAlign = 'center'; fit(title, 74, w - 120); c.fillText(title, w / 2, Math.max(150, py - 110)); }
  const cache = new Map(), bmp = i => { if (!cache.has(i)) { const p = createImageBitmap(steps[i].b).then(b => p.done = b); cache.set(i, p); if (cache.size > 10) { const [k0, q] = cache.entries().next().value; cache.delete(k0); q.then(b => b.close(), () => {}); } } return cache.get(i); };
  const at = t => { const p = Math.min(n - 1, Math.max(0, (t - HOLD[0]) / (per || 1))), i = Math.floor(p), f = p - i; return [i, i < n - 1 && per > .07 ? f * f * (3 - 2 * f) : 0]; };
  const paint = (x, i, b, a) => { const s = steps[i]; x.globalAlpha = a; if (a === 1) { x.fillStyle = '#fff'; x.fillRect(px, py, pw, ph); } x.drawImage(b, px + (end.x - s.x) * k, py + (end.y - s.y) * k, s.W * k, s.H * k); x.globalAlpha = 1; };
  return {
    w, h, time, count: n, need: t => { const [i, a] = at(t); return a ? [i, i + 1] : [i]; }, ahead(t) { const i = at(t)[0]; for (let j = i; j < Math.min(n, i + 4); j++) bmp(j); },
    async draw(x, t) {
      const [i, a] = at(t), A = await bmp(i), B = a && await bmp(i + 1); x.drawImage(base, 0, 0); x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); paint(x, i, A, 1); if (B) paint(x, i + 1, B, a); x.restore();
    },
    close() { for (const q of cache.values()) q.then(b => b.close(), () => {}); cache.clear(); },
  };
}

/* ---------- jadi video ---------- */
const CODECS = [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['vp09.00.40.08', 'vp9']];
export async function encode(film, tick = () => {}, stop = { aborted: false }) {
  const cv = document.createElement('canvas'); cv.width = film.w; cv.height = film.h; const x = cv.getContext('2d', { alpha: false }), halt = () => { if (stop.aborted) throw new DOMException('batal', 'AbortError'); };
  if (window.VideoEncoder) for (const [codec, kind] of CODECS) {
    const cfg = { codec, width: film.w, height: film.h, bitrate: 6e6, framerate: FPS }; if (!(await VideoEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) continue;
    const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.js'), mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: kind, width: film.w, height: film.h, frameRate: FPS }, fastStart: 'in-memory' });
    let bad = null; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => bad = e });
    try {
      enc.configure(cfg); const N = Math.round(film.time * FPS);
      for (let i = 0; i < N; i++) {
        await film.draw(x, i / FPS); halt(); if (bad) throw bad; const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); tick((i + 1) / N);
        while (enc.encodeQueueSize > 6 && !bad) await new Promise(r => setTimeout(r, 4)); if (i % 8 === 0) await new Promise(r => setTimeout(r));
      }
      await enc.flush(); if (bad) throw bad; mux.finalize(); return new Blob([mux.target.buffer], { type: 'video/mp4' });
    } catch (e) { if (e.name === 'AbortError') throw e; console.warn(codec, e); } finally { if (enc.state !== 'closed') enc.close(); }
  }
  // peramban lama: direkam sambil diputar, jadi lamanya sama dengan videonya
  const type = window.MediaRecorder && cv.captureStream && ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) throw new Error('Peramban ini belum bisa membuat video. Coba Chrome atau Safari terbaru.');
  await film.draw(x, 0); const rec = new MediaRecorder(cv.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 6e6 }), parts = [], fin = new Promise(ok => rec.onstop = ok); rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.start(500); const t0 = performance.now();
  try { for (;;) { const t = (performance.now() - t0) / 1000; await film.draw(x, Math.min(t, film.time)); halt(); tick(Math.min(1, t / film.time)); if (t >= film.time) break; await new Promise(r => setTimeout(r, 1000 / FPS)); } } finally { rec.stop(); }
  await fin; return new Blob(parts, { type: type.split(';')[0] });
}

/* ---------- jendela pemutar ---------- */
export function createPlayer({ $, icon, mem, download }) {
  const d = $('d-rep'), cv = $('rp'), x = cv.getContext('2d', { alpha: false }), opt = mem.get('proses', { shape: 'gambar', target: 20 });
  let steps = [], title = '', film = null, t = 0, playing = false, tok = 0, job = null, file = null;
  const face = () => { $('rp-play').innerHTML = icon(playing ? 'jeda' : 'putar'); $('rp-play').setAttribute('aria-label', playing ? 'Jeda' : 'Putar'); };
  async function run() {
    const me = ++tok; let before = performance.now(); face();
    while (me === tok && film) {
      const f = film; f.ahead(t); try { await f.draw(x, t); } catch { if (me !== tok) return; } if (me !== tok) return; $('rp-seek').value = t / f.time * 1000; if (!playing) return;
      await new Promise(requestAnimationFrame); const now = performance.now(); t += Math.min(.1, (now - before) / 1000); before = now; if (t >= f.time) { t = f.time; playing = false; face(); }
    }
  }
  async function build(from = 0) {
    tok++; const old = film; film = null; file = null; $('rp-share').hidden = true; const f = await makeFilm(steps, { title, ...opt }); old?.close(); if (!d.open) return f.close(); film = f; cv.width = f.w; cv.height = f.h; t = from; playing = true;
    $('rp-info').textContent = `${steps.length} langkah, videonya ${Math.round(f.time)} detik`; run();
  }
  for (const [name, key] of [['rshape', 'shape'], ['rlen', 'target']]) for (const r of d.querySelectorAll(`[name=${name}]`)) { r.checked = String(opt[key]) === r.value; r.onchange = () => { opt[key] = key === 'target' ? +r.value : r.value; mem.set('proses', opt); job && (job.aborted = true); build(); }; }
  $('rp-play').onclick = () => { if (!film) return; if (!playing && t >= film.time) t = 0; playing = !playing; run(); };
  $('rp-seek').oninput = e => { if (!film) return; playing = false; t = e.target.value / 1000 * film.time; run(); };
  const fileName = b => title.replace(/[\\/:*?"<>|]+/g, '-') + ' - proses.' + (b.type.includes('webm') ? 'webm' : 'mp4');
  $('rp-get').onclick = async () => {
    if (job) { job.aborted = true; return; } if (!film) return; if (file) { download(fileName(file), file); return; }
    const me = job = { aborted: false }; playing = false; tok++; face(); const f = await makeFilm(steps, { title, ...opt }); $('rp-err').textContent = '';
    try {
      const b = await encode(f, p => { $('rp-get').textContent = `Membuat video ${Math.round(p * 100)}% (ketuk untuk batal)`; }, me); if (me.aborted) return; file = b; await download(fileName(b), b);
      const s = new File([b], fileName(b), { type: b.type }); $('rp-share').hidden = !navigator.canShare?.({ files: [s] }); $('rp-share').onclick = () => navigator.share({ files: [s] }).catch(() => {});
      $('rp-err').textContent = `Videonya terunduh (${(b.size / 1e6).toFixed(1).replace('.', ',')} MB).`;
    } catch (e) { if (e.name !== 'AbortError') $('rp-err').textContent = e.message; } finally { f.close(); if (job === me) job = null; $('rp-get').textContent = file ? 'Unduh lagi' : 'Unduh video'; }
  };
  d.addEventListener('close', () => { tok++; playing = false; if (job) job.aborted = true; film?.close(); film = null; steps = []; file = null; cv.width = cv.height = 1; });
  return function show(list, name, editing) {
    steps = list; title = name; $('rp-rec').hidden = !editing; $('rp-err').textContent = ''; $('rp-get').textContent = 'Unduh video'; const ok = list.length > 1; $('rp-main').hidden = !ok; $('rp-none').hidden = ok; $('rp-share').hidden = true; d.showModal(); if (ok) build();
  };
}
