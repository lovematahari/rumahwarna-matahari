import { SONGS, soundtrack } from './sound.js';
import { drawPen } from './pens.js';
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
const few = (l, max = 24) => { while (l.length > max) l = l.filter((_, i) => i % 2 === 0 || i === l.length - 1); return l; };      // jejak alat secukupnya
export function thin(list, max, drop = () => {}) {
  while (list.length > max) {
    let k = 1, best = Infinity; for (let i = 1; i < list.length - 1; i++) { const s = list[i].w + list[i + 1].w; if (s < best) { best = s; k = i; } }
    const a = list[k], b = list[k + 1]; if (a.p && b.p && a.p.tool === b.p.tool) b.p = { ...b.p, at: few([...a.p.at.map(([x, y]) => [Math.round(x - a.x + b.x), Math.round(y - a.y + b.y)]), ...b.p.at]) };
    b.w += a.w; drop(list[k]); list.splice(k, 1);
  }
  return list;
}
export function createRecorder(eng) {
  let list = [], gone = [], off = [0, 0], turn = 0, last = 0, cost = 0, n = 0, ready = Promise.resolve(), pen = null; const cv = document.createElement('canvas');
  const drop = f => { if (f.saved) gone.push(f.n); };
  function shot(more = {}, plain) {
    const t = performance.now(), k = Math.min(1, SIDE / Math.max(eng.w, eng.h)); cv.width = Math.round(eng.w * k); cv.height = Math.round(eng.h * k);
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; const put = c => x.drawImage(c, 0, 0, cv.width, cv.height);
    if (plain) { put(eng.lineCv); x.globalCompositeOperation = 'source-in'; x.fillStyle = INK; x.fillRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = 'destination-over'; }
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); if (!plain) { put(eng.colorCv); put(eng.lineCv); }
    const f = { n: n = Math.max(n + 1, Date.now()), W: eng.w, H: eng.h, x: off[0] + eng.ox, y: off[1] + eng.oy, w: 1, d: eng.depth, ...more };
    if (pen) { f.p = { tool: pen.tool, color: pen.color, at: few(pen.at).map(([x, y]) => [Math.round(x + eng.ox), Math.round(y + eng.oy)]) }; pen = null; }
    f.wait = new Promise(ok => cv.toBlob(b => { f.b = b; ok(); }, 'image/jpeg', .8)); list.push(f); thin(list, MAX, drop); last = performance.now(); cost = cost * .8 + (last - t) * .2;
  }
  const trim = () => { while (list.length > 1 && list.at(-1).d > eng.depth) drop(list.pop()); };      // yang diurungkan tidak ikut di video
  return {
    on: true,
    begin(id) {
      const me = ++turn; list = []; gone = []; pen = null; off = [0, 0]; cost = 0; if (id) shot({}, true); shot(); const first = list.slice();
      ready = !id ? Promise.resolve() : loadSteps(id).then(old => {
        if (me !== turn || !old.length) return; const o = old.at(-1); o.d = 0; off = [o.x, o.y]; n = Math.max(n, o.n);
        list = [...old, ...list.filter(f => !first.includes(f)).map(f => Object.assign(f, { x: f.x + o.x, y: f.y + o.y }))]; thin(list, MAX, drop);
      });
      return ready;
    },
    edited() { trim(); if (this.on && (!list.length || list.at(-1).d < eng.depth || list.at(-1).mid)) shot(); },
    mid() { if (this.on && cost < 22 && performance.now() - last > 180) shot({ d: eng.depth + 1, mid: true }); },
    // posisi alat di kertas, dicatat sejak langkah sebelumnya
    track(tool, color, x, y) { if (pen?.tool !== tool || pen.color !== color) pen = { tool, color, at: [] }; pen.at.push([x - eng.ox, y - eng.oy]); if (pen.at.length > 200) pen.at = few(pen.at, 100); },
    trim() { trim(); pen = null; }, mark: () => n,
    async steps() { await ready; const l = list.slice(); await Promise.all(l.map(f => f.wait)); return l.filter(f => f.b); },
    // Simpan yang baru saja; upTo = langkah terakhir yang ikut tersimpan di karya
    async save(id, upTo) {
      if (!this.on || !id) return; const me = turn, src = list, out = gone; await ready; if (me !== turn && src !== list) return;
      const fresh = list.filter(f => !f.saved && f.n <= upTo), del = gone.splice(0); await Promise.all(fresh.map(f => f.wait));
      try {
        const db = await open(), t = db.transaction(['foto', 'karya'], 'readwrite'), s = t.objectStore('foto'), end = ended(t);
        for (const k of del) s.delete([id, k]); for (const f of fresh) if (f.b) s.put({ id, n: f.n, W: f.W, H: f.H, x: f.x, y: f.y, w: f.w, b: f.b, ...(f.p && { p: f.p }) });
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
export async function makeFilm(steps, { title = '', shape = 'gambar', target = 20, tool = true } = {}) {
  const end = steps.at(-1), n = steps.length, per = n > 1 ? Math.min(.55, Math.max(1 / FPS, (target - HOLD[0] - HOLD[1]) / (n - 1))) : 0, time = HOLD[0] + per * (n - 1) + HOLD[1], mark = await getLogo();
  await document.fonts?.load('600 40px Fredoka').catch(() => {});
  const tall = shape === 'tegak', k = tall ? Math.min(980 / end.W, 1380 / end.H) : 1000 / Math.max(end.W, end.H), pw = end.W * k, ph = end.H * k, w = tall ? 1080 : even(pw + 80), h = tall ? 1920 : even(ph + 144), px = (w - pw) / 2, py = tall ? (h - ph) / 2 - 10 : 40;
  const base = document.createElement('canvas'); base.width = w; base.height = h; const c = base.getContext('2d'), F = "Fredoka, 'Nunito Sans', sans-serif";
  c.fillStyle = '#ffe9b0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdf8e'; for (const [x, y, r] of [[.04, .06, .2], [.98, .3, .15], [.02, .82, .17], [.96, .96, .22]]) { c.beginPath(); c.arc(x * w, y * h, r * Math.min(w, h), 0, 7); c.fill(); }
  c.save(); c.shadowColor = 'rgba(80,50,10,.3)'; c.shadowBlur = 26; c.shadowOffsetY = 8; c.fillStyle = '#fff'; c.fillRect(px, py, pw, ph); c.restore();
  c.fillStyle = INK; c.textBaseline = 'middle'; const fit = (t, size, max) => { do c.font = `600 ${size}px ${F}`; while (c.measureText(t).width > max && --size > 12); };
  const sz = tall ? 58 : 36, lh = tall ? 100 : 62, name = 'rumahwarna-matahari'; fit(name, sz, w - 60 - lh * 1.2); const lw = mark ? lh * .94 : 0, gap = mark ? 14 : 0, tw = c.measureText(name).width, x0 = (w - lw - gap - tw) / 2, cy = tall ? h - 210 : py + ph + 54;
  if (mark) c.drawImage(mark, x0, cy - lh / 2 - 3, lw, lh); c.fillText(name, x0 + lw + gap, cy); if (tall && title) { c.textAlign = 'center'; fit(title, 74, w - 120); c.fillText(title, w / 2, Math.max(150, py - 110)); }
  const cache = new Map(), bmp = i => { if (!cache.has(i)) { const p = createImageBitmap(steps[i].b).then(b => p.done = b); cache.set(i, p); if (cache.size > 10) { const [k0, q] = cache.entries().next().value; cache.delete(k0); q.then(b => b.close(), () => {}); } } return cache.get(i); };
  // jejak alat tiap langkah dalam koordinat video; go = bagian waktu untuk pindah dari titik sebelumnya
  const ease = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); }, away = [w + 90, h * .45]; let prev = null;
  const moves = steps.map(s => {
    if (!s.p?.at.length) return null; const at = s.p.at.map(([x, y]) => [px + (end.x - s.x + x) * k, py + (end.y - s.y + y) * k]), sum = [0]; for (let i = 1; i < at.length; i++) sum.push(sum[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
    const far = !prev || Math.hypot(at[0][0] - prev[0], at[0][1] - prev[1]) > 40, tap = sum.at(-1) < 6, m = { ...s.p, at, sum, tap, from: prev || away, go: tap ? .5 : far ? .3 : 0 }; prev = at.at(-1); return m;
  });
  const cut = t => { const p = Math.min(n - 1, Math.max(0, (t - HOLD[0]) / (per || 1))), i = Math.min(n - 1, Math.floor(p)); return [i, p - i]; };
  const at = t => { const [i, f] = cut(t), go = tool && moves[i + 1]?.go || 0; return [i, i < n - 1 && per > .07 ? ease((f - go) / (1 - go)) : 0]; };
  const spot = t => {
    const [i, f] = cut(t), m = moves[i + 1]; if (!m) { const l = moves[i]; return l && l.at.at(-1); }
    if (f < m.go) { const q = ease(f / m.go), [a, b] = [m.from, m.at[0]]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - Math.sin(q * Math.PI) * 24]; }
    const L = (f - m.go) / (1 - m.go) * m.sum.at(-1); let j = 1; while (j < m.at.length - 1 && m.sum[j] < L) j++; if (m.at.length < 2) return m.at[0]; const u = Math.min(1, (L - m.sum[j - 1]) / (m.sum[j] - m.sum[j - 1] || 1)), a = m.at[j - 1], b = m.at[j]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  function hand(x, t) {
    const [i, f] = cut(t), stop = HOLD[0] + per * (n - 1), bye = ease((t - stop - .1) / .6), m = moves[i + 1] || (i === n - 1 && moves[i]); if (!m || bye >= 1) return;
    let q = spot(t); if (per < .2) { let sx = 0, sy = 0, c = 0; for (let j = -3; j <= 3; j++) { const r = spot(Math.min(stop, t + j * .04)); if (r) { sx += r[0]; sy += r[1]; c++; } } q = [sx / c, sy / c]; }      // video cepat: gerakannya dihaluskan supaya tidak melompat
    if (!q) return; const down = i < n - 1 && f >= m.go && t >= HOLD[0], pour = down ? Math.min(1, (f - m.go) * 5) * (1 - ease((f - .85) / .15)) : 0;
    drawPen(x, m.tool === 'gradasi' ? 'akrilik' : m.tool, m.color,      // Gradasi tidak punya gambar alat, jadi memakai marker
       q[0] + (away[0] + 120 - q[0]) * bye, q[1] - 60 * bye, down, 1.25, m.tool === 'isi' ? per < .2 ? .9 : pour : undefined);
  }
  const paint = (x, i, b, a) => { const s = steps[i]; x.globalAlpha = a; if (a === 1) { x.fillStyle = '#fff'; x.fillRect(px, py, pw, ph); } x.drawImage(b, px + (end.x - s.x) * k, py + (end.y - s.y) * k, s.W * k, s.H * k); x.globalAlpha = 1; };
  return {
    w, h, time, count: n, need: t => { const [i, a] = at(t); return a ? [i, i + 1] : [i]; }, ahead(t) { const i = at(t)[0]; for (let j = i; j < Math.min(n, i + 4); j++) bmp(j); },
    async draw(x, t) {
      const [i, a] = at(t), A = await bmp(i), B = a && await bmp(i + 1); x.drawImage(base, 0, 0); x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); paint(x, i, A, 1); if (B) paint(x, i + 1, B, a); x.restore(); if (tool) hand(x, t);
    },
    close() { for (const q of cache.values()) q.then(b => b.close(), () => {}); cache.clear(); },
  };
}

/* ---------- jadi video ---------- */
const CODECS = [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['vp09.00.40.08', 'vp9']];
const AAC = 'video/mp4;codecs=avc1.42E01E,mp4a.40.2';
async function audioKind() {
  if (!window.AudioEncoder) return null;
  for (const [codec, kind] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const cfg = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }; if ((await AudioEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) return { cfg, kind }; }
  return null;
}
// audio: AudioBuffer atau null; ctx: AudioContext, hanya dipakai jalur rekam langsung
export async function encode(film, tick = () => {}, stop = { aborted: false }, audio = null, ctx = null) {
  const cv = document.createElement('canvas'); cv.width = film.w; cv.height = film.h; const x = cv.getContext('2d', { alpha: false }), halt = () => { if (stop.aborted) throw new DOMException('batal', 'AbortError'); };
  const canRec = t => window.MediaRecorder && cv.captureStream && MediaRecorder.isTypeSupported(t), ak = audio && await audioKind();
  // AAC paling aman untuk TikTok dan WhatsApp. Kalau hanya perekam yang bisa membuatnya (Safari lama), pakai perekam.
  const live = audio && ctx && ak?.kind !== 'aac' && canRec(AAC);
  if (window.VideoEncoder && !live && (!audio || ak)) for (const [codec, kind] of CODECS) {
    const cfg = { codec, width: film.w, height: film.h, bitrate: 6e6, framerate: FPS }; if (!(await VideoEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) continue;
    const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.js'), mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: kind, width: film.w, height: film.h, frameRate: FPS }, ...(ak && { audio: { codec: ak.kind, numberOfChannels: 2, sampleRate: 48000 } }), fastStart: 'in-memory' });
    let bad = null, heard = 0; const snd = ak && new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: e => bad = e }), size = 4800;
    const hear = until => { while (snd && heard < Math.min(audio.length, until * 48000)) { const n = Math.min(size, audio.length - heard), d = new Float32Array(n * 2); for (const k of [0, 1]) d.set(audio.getChannelData(k).subarray(heard, heard + n), n * k); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(heard / 48000 * 1e6), data: d }); snd.encode(a); a.close(); heard += n; } };
    const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => bad = e });
    try {
      enc.configure(cfg); snd?.configure(ak.cfg); const N = Math.round(film.time * FPS);
      for (let i = 0; i < N; i++) {
        await film.draw(x, i / FPS); halt(); if (bad) throw bad; hear(i / FPS + .4); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); tick((i + 1) / N);
        while (enc.encodeQueueSize > 6 && !bad) await new Promise(r => setTimeout(r, 4)); if (i % 8 === 0) await new Promise(r => setTimeout(r));
      }
      hear(Infinity); await Promise.all([enc.flush(), snd?.flush()]); if (bad) throw bad; mux.finalize(); return new Blob([mux.target.buffer], { type: 'video/mp4' });
    } catch (e) { if (e.name === 'AbortError') throw e; console.warn(codec, e); } finally { for (const q of [enc, snd]) if (q && q.state !== 'closed') q.close(); }
  }
  // peramban lama: direkam sambil diputar, jadi lamanya sama dengan videonya
  const type = [...(audio && ctx ? [AAC, 'video/mp4', 'video/webm;codecs=vp9,opus'] : []), 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(canRec); if (!type) throw new Error('Peramban ini belum bisa membuat video. Coba Chrome atau Safari terbaru.');
  const flow = cv.captureStream(FPS); let src = null; if (audio && ctx) { await ctx.resume().catch(() => {}); const to = ctx.createMediaStreamDestination(); src = ctx.createBufferSource(); src.buffer = audio; src.connect(to); flow.addTrack(to.stream.getAudioTracks()[0]); }
  await film.draw(x, 0); const rec = new MediaRecorder(flow, { mimeType: type, videoBitsPerSecond: 6e6 }), parts = [], fin = new Promise(ok => rec.onstop = ok); rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.start(500); src?.start(); const t0 = performance.now();
  try { for (;;) { const t = (performance.now() - t0) / 1000; await film.draw(x, Math.min(t, film.time)); halt(); tick(Math.min(1, t / film.time)); if (t >= film.time) break; await new Promise(r => setTimeout(r, 1000 / FPS)); } } finally { rec.stop(); try { src?.stop(); } catch { /* belum mulai */ } }
  await fin; return new Blob(parts, { type: type.split(';')[0] });
}

/* ---------- jendela pemutar ---------- */
export function createPlayer({ $, icon, mem, download, quiet = () => {} }) {
  const d = $('d-rep'), cv = $('rp'), x = cv.getContext('2d', { alpha: false }), opt = { shape: 'gambar', target: 20, song: 'ceria', tool: true, ...mem.get('proses', {}) };
  let steps = [], title = '', film = null, t = 0, playing = false, tok = 0, job = null, file = null, tape = null, ctx = null, src = null, from0 = 0, at0 = 0;
  const mute = () => { try { src?.stop(); } catch { /* sudah berhenti */ } src?.disconnect(); src = null; };
  const sing = () => { mute(); if (!playing || !tape || !ctx || !film || t >= film.time) return; src = ctx.createBufferSource(); src.buffer = tape; src.connect(ctx.destination); from0 = t; at0 = ctx.currentTime; src.start(0, t); };
  const tune = sec => opt.song === '-' ? Promise.resolve(null) : soundtrack(opt.song, sec).catch(e => { console.warn('Musik gagal dibuat', e); return null; });
  $('rp-song').append(...[['-', 'Tanpa musik'], ...SONGS].map(([v, name]) => new Option(name, v))); if (![...$('rp-song').options].some(o => o.value === opt.song)) opt.song = 'ceria'; $('rp-song').value = opt.song;
  $('rp-song').onchange = e => { opt.song = e.target.value; mem.set('proses', opt); if (job) job.aborted = true; build(); };
  const face = () => { $('rp-play').innerHTML = icon(playing ? 'jeda' : 'putar'); $('rp-play').setAttribute('aria-label', playing ? 'Jeda' : 'Putar'); };
  async function run() {
    const me = ++tok; let before = performance.now(); face(); sing();
    while (me === tok && film) {
      const f = film; f.ahead(t); try { await f.draw(x, t); } catch { if (me !== tok) return; } if (me !== tok) return; $('rp-seek').value = t / f.time * 1000; if (!playing) return;
      await new Promise(requestAnimationFrame); const now = performance.now(); t = src && ctx.state === 'running' ? from0 + Math.max(0, ctx.currentTime - at0) : t + Math.min(.1, (now - before) / 1000); before = now; if (t >= f.time) { t = f.time; playing = false; mute(); face(); }
    }
  }
  async function build(from = 0) {
    tok++; mute(); tape = null; const old = film; film = null; file = null; $('rp-get').textContent = 'Unduh video'; $('rp-err').textContent = ''; $('rp-share').hidden = true; const f = await makeFilm(steps, { title, ...opt }); old?.close(); if (!d.open) return f.close(); film = f; cv.width = f.w; cv.height = f.h; t = from; playing = true;
    $('rp-info').textContent = `${steps.length} langkah, videonya ${Math.round(f.time)} detik`; run(); const s = await tune(f.time); if (film === f) { tape = s; if (playing) sing(); }
  }
  for (const [name, key] of [['rshape', 'shape'], ['rlen', 'target']]) for (const r of d.querySelectorAll(`[name=${name}]`)) { r.checked = String(opt[key]) === r.value; r.onchange = () => { opt[key] = key === 'target' ? +r.value : r.value; mem.set('proses', opt); job && (job.aborted = true); build(); }; }
  $('rp-tool').checked = opt.tool; $('rp-tool').onchange = e => { opt.tool = e.target.checked; mem.set('proses', opt); if (job) job.aborted = true; build(); };
  $('rp-play').onclick = () => { if (!film) return; if (!playing && t >= film.time) t = 0; playing = !playing; run(); };
  $('rp-seek').oninput = e => { if (!film) return; playing = false; t = e.target.value / 1000 * film.time; run(); };
  const fileName = b => title.replace(/[\\/:*?"<>|]+/g, '-') + ' - proses.' + (b.type.includes('webm') ? 'webm' : 'mp4');
  $('rp-get').onclick = async () => {
    if (job) { job.aborted = true; return; } if (!film) return; if (file) { download(fileName(file), file); return; }
    const me = job = { aborted: false }; playing = false; tok++; mute(); face(); $('rp-get').textContent = 'Menyiapkan…'; const f = await makeFilm(steps, { title, ...opt }); $('rp-err').textContent = '';
    try {
      const music = await tune(f.time); if (me.aborted) return; const b = await encode(f, p => { $('rp-get').textContent = `Membuat video ${Math.round(p * 100)}% (ketuk untuk batal)`; }, me, music, ctx); if (me.aborted) return; file = b; await download(fileName(b), b);
      const s = new File([b], fileName(b), { type: b.type }); $('rp-share').hidden = !navigator.canShare?.({ files: [s] }); $('rp-share').onclick = () => navigator.share({ files: [s] }).catch(() => {});
      $('rp-err').textContent = `${opt.song !== '-' && !music ? 'Musiknya gagal dibuat, jadi videonya tanpa suara. ' : ''}Videonya terunduh (${(b.size / 1e6).toFixed(1).replace('.', ',')} MB).`;
    } catch (e) { if (e.name !== 'AbortError') $('rp-err').textContent = e.message; } finally { f.close(); if (job === me) job = null; $('rp-get').textContent = file ? 'Unduh lagi' : 'Unduh video'; }
  };
  d.addEventListener('close', () => { tok++; playing = false; mute(); tape = null; ctx?.suspend(); quiet(false); if (job) job.aborted = true; film?.close(); film = null; steps = []; file = null; cv.width = cv.height = 1; });
  return function show(list, name, editing) {
    steps = list; title = name; $('rp-rec').hidden = !editing; $('rp-err').textContent = ''; $('rp-get').textContent = 'Unduh video'; const ok = list.length > 1; $('rp-main').hidden = !ok; $('rp-none').hidden = ok; $('rp-share').hidden = true; d.showModal(); if (!ok) return; quiet(true); const A = window.AudioContext || window.webkitAudioContext; if (A) { ctx ||= new A(); ctx.resume().catch(() => {}); } build();
  };
}
