import { Engine, TOOLS, mixRGB, loadImage, pixels, toInk, guessKind, splitLine } from './engine.js';
import { OHUHU } from './ohuhu.js';
import { TEMPLATES, templateURL } from './templates.js';
import { store } from './store.js';
import { drawPen, drawLoupe } from './pens.js';
import { createSound, SONGS, NATURE } from './sound.js';
import { createGame } from './game.js';
import { createAdmin } from './admin.js';
import { createRecorder, createPlayer, recorded, loadSteps, forget } from './replay.js';
import { SHAPES, makeShape, tracePath, hitShape, dragShape, copyShape, drawHandles, bounds, moveShape, pickShape } from './shapes.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const ICON = {
  putar: 'M8 4.5l11 7.5-11 7.5z', jeda: 'M8.5 5v14M15.5 5v14',
  awal: 'M4 4h16v16H4zM12 4v16M15 8h2M15 12h2M15 16h2',
  suara: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11', senyap: 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5',
  back: 'M15 5l-7 7 7 7', mata: 'M2 12c5-9 15-9 20 0c-5 9-15 9-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z', matatutup: 'M2 12c5-9 15-9 20 0c-5 9-15 9-20 0zM12 9a3 3 0 100 6 3 3 0 000-6zM4 20L20 4', undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 010 12h-3', redo: 'M16 5l5 5-5 5M21 10H10a6 6 0 000 12h3', menu: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', swap: 'M4 8h15l-4-4M20 16H5l4 4',
  isi: 'M4 12l8-8 8 8-8 8zM4 12h16M21 16c1.5 2 1.5 4 0 4s-1.5-2 0-4M9 7L6 3', gradasi: 'M4 4h16v16H4zM8 4v16M11 4v16M14.5 7v2M14.5 13v2M18 9v2M18 15v2', alkohol: 'M9 14l9-10 3 3-10 9zM9 14l-3 1-3 6 6-2 2-3', akrilik: 'M8 3h8v9H8zM8 12l1.5 4h5l1.5-4M10.5 16v3l3 2v-5', pensil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', cat: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11zM9 14a3 3 0 003 3', airbrush: 'M9 10h7v11H9zM10 10V6h5v4M6 4h.01M3 7h.01M3 3h.01M6 8h.01', blend: 'M9 15a6 6 0 110-12 6 6 0 010 12zM15 21a6 6 0 110-12 6 6 0 010 12z',
  hapus: 'M8 20l-5-5L14 4l7 7-9 9zM9 9l7 7M8 20h13', pena: 'M4 20c3-9 6-2 9-9 2-5 4-7 7-7M3 20h2', hapusgaris: 'M3 18c4-6 6 2 9-3M13 13l5-5 4 4-5 5h-3l-2-2z', pipet: 'M13 6l5 5M10 9l6 6M4 20l1-4 8-8 3 3-8 8zM16 8l3-3', teks: 'M5 7V4h14v3M12 4v16M9 20h6', geser: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"${n === 'menu' ? ' stroke-width="4"' : ''}/></svg>`;
for (const [id, n] of Object.entries({ back: 'back', undo: 'undo', redo: 'redo', menu: 'menu', zin: 'plus', zout: 'minus', cswap: 'swap', 'before-i': 'awal', 'proses-i': 'putar', cclose: 'x' })) $(id).innerHTML = icon(n);
document.querySelectorAll('[data-close]').forEach(b => { b.innerHTML = icon('x'); b.onclick = () => b.closest('dialog').close(''); });

const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('rw-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rw-' + k, JSON.stringify(v)); } catch { /* penyimpanan peramban dimatikan */ } } };

/* ---------- beranda 3D ---------- */
// Gambar biasa (wipe) tetap tampil sampai 3D siap, dan dipakai seterusnya kalau perangkat tidak mendukung.
(async () => {
  try {
    const { createStage } = await import('./house3d.js'), root = $('home'), spot = $('wipe'), show3 = on => { root.classList.toggle('d3', on); spot.classList.toggle('off', on); };
    const h = createStage($('house'), $('paper'), { spot, still: matchMedia('(prefers-reduced-motion: reduce)').matches });
    h.onlost = () => show3(false); h.oncalm = () => root.classList.add('calm'); $('shuffle').onclick = h.shuffle; show3(true); h.start();
  } catch (e) { console.info('Tampilan 3D tidak tersedia:', e.message); }
})();
// Kartu miring mengikuti kursor
if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) $('home').addEventListener('pointermove', e => {
  const c = e.target.closest('.cat:not([open])>summary,.open'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5).toFixed(3)); c.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height).toFixed(3));
});

/* ---------- suara ---------- */
const sound = createSound({ bg: false, kind: 'musik', fx: false, gfx: true, vol: 60, ...mem.get('sound', {}) });
$('s-kind').append(...[['Musik', SONGS], ['Suara alam', NATURE]].flatMap(([name, list]) => [el('h3', { textContent: name }), el('div', { className: 'seg' }, ...list.map(([v, t]) => { const r = el('input', { type: 'radio', name: 'skind', value: v }); r.onchange = () => { sound.set.kind = v; sound.set.bg = true; soundUI(); }; return el('label', {}, r, el('span', { textContent: t })); }))]));
const fxKey = () => $('game').hidden ? 'fx' : 'gfx';
function soundUI() {
  const s = sound.set, fx = s[fxKey()], on = s.bg || fx; $('s-bg').checked = s.bg; $('s-fx').checked = fx; $('s-fxname').textContent = $('game').hidden ? 'Suara saat mewarnai' : 'Suara tuang dan kuas'; $('s-vol').value = s.vol; $('s-out').textContent = s.vol + '%'; for (const r of document.querySelectorAll('[name=skind]')) r.checked = r.value === s.kind;
  for (const b of [$('sound'), $('g-sound')]) { b.innerHTML = icon(on ? 'suara' : 'senyap'); b.setAttribute('aria-label', on ? 'Suara menyala' : 'Suara mati'); b.title = 'Suara'; } mem.set('sound', s); sound.sync();
}
$('s-bg').onchange = e => { sound.set.bg = e.target.checked; soundUI(); }; $('s-fx').onchange = e => { sound.set[fxKey()] = e.target.checked; soundUI(); if (e.target.checked) sound.hit('isi'); }; $('s-vol').oninput = e => { sound.set.vol = +e.target.value; soundUI(); };
$('sound').onclick = $('g-sound').onclick = () => $('d-sound').showModal(); for (const ev of ['pointerup', 'keydown']) addEventListener(ev, () => sound.wake(), true); soundUI();

/* ---------- dialog & pesan ---------- */
let toastT; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); };
const show = d => new Promise(ok => { d.returnValue = ''; d.addEventListener('close', () => ok(d.returnValue), { once: true }); d.showModal(); });
function ask(h, p, buttons) {
  $('ask-h').textContent = h; $('ask-p').textContent = p;
  $('ask-b').replaceChildren(...buttons.map(([v, t, main]) => el('button', { value: v, textContent: t, className: 'btn' + (main ? ' main' : '') })));
  return show($('d-ask'));
}

/* ---------- akun ---------- */
let ready = store.init().catch(e => { console.warn(e); store.offline = true; });
let signup = false;
function authMode(s) {
  signup = s; $('auth-h').textContent = $('auth-go').textContent = s ? 'Daftar' : 'Masuk'; $('f-name').hidden = !s;
  $('auth-flip').textContent = s ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'; $('auth-err').textContent = ''; $('au-pass').autocomplete = s ? 'new-password' : 'current-password';
}
function peekPass(on) { $('au-pass').type = on ? 'text' : 'password'; $('au-eye').innerHTML = icon(on ? 'matatutup' : 'mata'); $('au-eye').setAttribute('aria-pressed', on); $('au-eye').setAttribute('aria-label', on ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'); }
$('au-eye').onclick = () => { peekPass($('au-pass').type === 'password'); $('au-pass').focus(); };
$('auth-flip').onclick = () => authMode(!signup);
$('d-auth').querySelector('form').onsubmit = async e => {
  e.preventDefault(); $('auth-go').disabled = true; $('auth-err').textContent = '';
  try { await store[signup ? 'register' : 'login']({ name: $('au-name').value, email: $('au-email').value, password: $('au-pass').value }); $('au-pass').value = ''; $('d-auth').close('ok'); }
  catch (x) { $('auth-err').textContent = x.message; } finally { $('auth-go').disabled = false; }
};
async function signIn(asNew) { authMode(!!asNew); peekPass(false); const v = await show($('d-auth')); if (store.user) refresh(); if (v === 'ok' && store.user && store.status && !store.canSave) await tellWait(); return !!store.user; }
// Akun yang belum disetujui tetap bisa mewarnai dan mengunduh, hanya belum bisa menyimpan
const waitText = () => store.status === 'blokir' ? 'Akunmu tidak diizinkan menyimpan karya. Kamu tetap bisa mewarnai dan mengunduh hasilnya.' : 'Akunmu sedang menunggu persetujuan admin. Sambil menunggu, kamu tetap bisa mewarnai dan mengunduh hasilnya.';
const tellWait = () => ask(store.status === 'blokir' ? 'Akun belum bisa dipakai' : 'Pendaftaranmu diterima', waitText() + (store.status === 'blokir' || $('editor').hidden ? '' : ' Unduh PNG lewat menu titik tiga supaya gambar ini tidak hilang.'), [['', 'Mengerti', 1]]);
const recheck = async () => { try { await store.check?.(); } catch (e) { toast(e.message); } return store.canSave; };
$('account').onclick = async () => {
  if (!store.user) return signIn();
  if (store.mode !== 'claude' && await ask('Keluar dari akun?', `Kamu masuk sebagai ${store.user.name} (${store.user.email}).`, [['ya', 'Keluar', 1], ['', 'Batal']]) === 'ya') { await store.logout().catch(() => {}); refresh(); }
};

/* ---------- beranda ---------- */
const doll = TEMPLATES[0];
$('wipe-line').src = templateURL(doll, false); $('wipe-color').src = templateURL(doll, true);
$('wipe-range').oninput = e => $('wipe').style.setProperty('--p', e.target.value + '%');
// gambar contoh baru dibuat saat kartunya hampir terlihat, supaya beranda cepat terbuka
const peek = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { peek.unobserve(e.target); e.target.draw(); } }), { rootMargin: '600px' });
const tplCard = t => {
  const pic = el('span', { className: 'pic' }), b = el('button', { className: 'open' }, pic, el('b', { textContent: t.name }), el('small', { textContent: t.note }));
  peek.observe(Object.assign(b, { draw: () => pic.append(el('img', { alt: '', src: templateURL(t, false) }), el('img', { alt: '', className: 'c', src: templateURL(t, true) })) }));
  b.onclick = () => openTemplate(t); const del = el('button', { textContent: 'Hapus' }); del.setAttribute('aria-label', 'Hapus sketsa ' + t.name);
  del.onclick = async () => {
    if (await ask('Hapus sketsa ini?', `"${t.name}" tidak akan tampil lagi di perangkat ini. Karya yang sudah kamu simpan tetap aman.`, [['ya', 'Hapus', 1], ['', 'Batal']]) !== 'ya') return;
    away.add(t.id); mem.set('buang', [...away]); tidy();
  };
  const c = el('div', { className: 'card' }, b, el('div', { className: 'acts' }, del)); c.dataset.id = t.id; return c;
};
// Sketsa yang dihapus hanya disembunyikan di perangkat ini, jadi masih bisa dikembalikan
const away = new Set(mem.get('buang', []).filter(id => TEMPLATES.some(t => t.id === id))), left = list => list.filter(t => !away.has(t.id));
function tidy() {
  for (const d of document.querySelectorAll('.cat')) {
    const n = left(d.list).length; d.hidden = !n; d.querySelector('small').textContent = `${n} gambar. ${d.note}`; for (const c of d.querySelectorAll('.card')) c.hidden = away.has(c.dataset.id); d.pics();
  }
  $('gone').hidden = !away.size; $('gone-t').textContent = `${away.size} sketsa dihapus: ${TEMPLATES.filter(t => away.has(t.id)).map(t => t.name).join(', ')}.`;
}
$('gone-b').onclick = () => { away.clear(); mem.set('buang', []); tidy(); };
// kategori sketsa: hanya satu yang terbuka, dan yang terakhir dibuka diingat
const CATS = [['cozy', 'Cozy', 'Garis luwes, hewan lucu, penuh detail kecil', 'cozy'], ['cerita', 'Bunga, pesta, dan Temanggung', 'Toko bunga, lili, Pride, dan Temanggung', 'cerita'], ['pojok', 'Little corner', 'Pojok kecil dengan bidang yang besar', 'pojok'], ['dunia', 'Jalan-jalan', 'Tempat dan suasana nyata', 'dunia'], ['klasik', 'Sketsa klasik', 'Rumah boneka, mandala, dan lainnya', undefined]];
$('cats').append(...CATS.map(([id, name, note, set]) => {
  const list = TEMPLATES.filter(t => t.set === set), thumbs = el('span', { className: 'thumbs' });
  let shown = null; const pics = () => { if (!shown) return; const l = left(list).slice(0, 3), k = l.map(t => t.id).join(); if (k !== shown) { shown = k; thumbs.replaceChildren(...l.map(t => el('img', { alt: '', src: templateURL(t, true) }))); } };
  peek.observe(Object.assign(thumbs, { draw: () => { shown = '-'; pics(); } }));
  const d = el('details', { className: 'cat', id: 'cat-' + id, open: mem.get('cat', '') === id }, el('summary', {}, thumbs, el('span', { className: 'ct' }, el('b', { textContent: name }), el('small', { textContent: `${list.length} gambar. ${note}` })), el('span', { className: 'chev' })), el('div', { className: 'grid', id: 'tpl-' + id }));
  Object.assign(d, { list, note, pics }); d.lastChild.append(...list.map(tplCard));
  d.firstChild.onclick = e => {
    e.preventDefault(); const on = !d.open; for (const o of document.querySelectorAll('.cat')) o.open = on && o === d;
    mem.set('cat', on ? id : ''); if (d.getBoundingClientRect().top < 0) d.scrollIntoView({ block: 'start' });
  };
  return d;
})); tidy();
$('go-doll').onclick = () => openTemplate(doll);
/* ---------- halaman game ---------- */
// Punya alamat sendiri (#campur-warna), jadi bisa dibagikan dan tombol kembali peramban ikut jalan.
const game = createGame({ $, el, mem, store, sound }), GAME = '#campur-warna', ADMIN = '#admin', title0 = document.title;
const badge = n => { $('ad-badge').textContent = n > 99 ? '99+' : n; $('ad-badge').hidden = !n; $('go-admin').setAttribute('aria-label', n ? `Admin, ${n} menunggu persetujuan` : 'Admin'); };
const admin = createAdmin({ $, el, store, ask, toast, changed: badge });
function route() {
  if (cur) return; const on = location.hash === GAME, adm = location.hash === ADMIN; if (on === !$('game').hidden && adm === !$('admin').hidden) return;
  const played = !$('game').hidden; $('home').hidden = on || adm; $('game').hidden = !on; $('admin').hidden = !adm; document.title = (on ? 'Game campur warna - ' : adm ? 'Kelola akun - ' : '') + title0;
  sound.active(on && 'game'); soundUI(); if (!on && played) game.stop(); if (adm) ready.then(() => admin.load()); if (on || adm) scrollTo(0, 0); else scrollTo(0, homeY);
}
let homeY = 0; $('g-back').innerHTML = $('ad-back').innerHTML = $('back').innerHTML;
const goTo = hash => { homeY = scrollY; history.pushState({ game: 1 }, '', hash); route(); };
$('go-game').onclick = () => goTo(GAME); $('go-admin').onclick = () => goTo(ADMIN);
$('g-back').onclick = $('ad-back').onclick = () => { if (history.state?.game) history.back(); else { history.replaceState(null, '', location.pathname + location.search); route(); } };
addEventListener('popstate', route); addEventListener('hashchange', route);
$('go-upload').onclick = () => $('file').click();
$('go-draw').onclick = async () => { const v = await show($('d-new')); if (v) { const [w, h] = v.split('x').map(Number); openWork({ title: 'Gambarku' }, { w, h, gap: 2 }, 'pena'); } };

const when = t => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
async function refresh() {
  await ready; game.sync();
  $('account').hidden = store.mode === 'claude' && !store.user;
  $('account').textContent = store.user ? store.user.name : 'Masuk'; $('account').disabled = store.mode === 'claude'; $('account').style.cursor = store.mode === 'claude' ? 'default' : '';
  $('go-admin').hidden = !store.admin; if (store.admin) store.waiting().then(badge, () => {}); if (!$('admin').hidden) admin.load();
  const note = $('lib-note'), grid = $('lib-grid'); grid.replaceChildren();
  if (store.offline) { note.textContent = 'Server penyimpanan tidak tersambung. Kamu tetap bisa mewarnai dan mengunduh hasilnya.'; return; }
  if (store.user && !store.canSave && store.status) {
    note.textContent = waitText(); if (store.status !== 'menunggu') return;
    const b = el('button', { className: 'btn', textContent: 'Cek lagi', style: 'justify-self:start' }); b.onclick = async () => { b.disabled = true; if (await recheck()) toast('Akunmu sudah disetujui. Selamat mewarnai!'); else if (store.status === 'menunggu') toast('Masih menunggu persetujuan'); refresh(); }; grid.append(b); return;
  }
  if (!store.user || !store.canSave) {
    note.textContent = store.mode === 'claude' ? 'Library hanya bisa dipakai pemilik halaman ini. Kamu tetap bisa mewarnai.' : 'Masuk atau daftar supaya karyamu tersimpan dan bisa dilanjutkan dari perangkat mana pun.';
    if (store.mode !== 'claude') { const b = el('button', { className: 'btn main', textContent: 'Buat akun', style: 'justify-self:start' }); b.onclick = () => signIn(true); grid.append(b); }
    return;
  }
  note.textContent = 'Memuat karyamu…';
  const films = await recorded(); let works; try { works = await store.list(); } catch (e) { note.textContent = 'Library gagal dimuat. ' + e.message; return; }
  note.textContent = works.length ? `${works.length} karya tersimpan. Ketuk untuk melanjutkan.` : 'Belum ada karya. Pilih satu sketsa di bawah, hasilnya tersimpan otomatis di sini.';
  grid.replaceChildren(...works.map(w => {
    const open = el('button', { className: 'open' }, el('span', { className: 'pic' }, el('img', { alt: '', src: w.thumb, loading: 'lazy' })), el('b', { textContent: w.title }), el('small', { textContent: when(w.updated) }));
    open.onclick = () => openSaved(w);
    const del = el('button', { textContent: 'Hapus' });
    del.onclick = async () => {
      if (await ask('Hapus karya ini?', `"${w.title}" akan hilang selamanya.`, [['ya', 'Hapus', 1], ['', 'Batal']]) !== 'ya') return;
      try { await store.remove(w.id); await forget(w.id); } catch (e) { note.textContent = e.message; return; } refresh();
    };
    // Before: garisnya baru diunduh saat diminta
    const pic = open.firstChild, bef = el('button', { textContent: 'Before' }); let plain = null; bef.setAttribute('aria-pressed', false);
    bef.onclick = async () => {
      const on = !pic.classList.contains('awal');
      if (on && !plain) { bef.disabled = true; bef.textContent = 'Memuat…'; try { plain = await plainOf(w); pic.append(plain); await new Promise(requestAnimationFrame); } catch (e) { note.textContent = 'Gambar kosongnya gagal dimuat. ' + e.message; bef.textContent = 'Before'; return; } finally { bef.disabled = false; } }
      pic.classList.toggle('awal', on); bef.setAttribute('aria-pressed', on); bef.textContent = on ? 'After' : 'Before';
    };
    return el('div', { className: 'card' }, open, el('div', { className: 'acts' }, bef, ...(films.has(w.id) ? [filmBtn(w)] : []), del));
  }));
}

const filmBtn = w => { const b = el('button', { className: 'film', innerHTML: icon('putar'), title: 'Putar proses mewarnai' }); b.setAttribute('aria-label', 'Proses mewarnai'); b.onclick = async () => { b.disabled = true; const s = await loadSteps(w.id); b.disabled = false; player(s, w.title); }; return b; };
// Gambar kosong sebuah karya tersimpan: garisnya saja, warna garis dikembalikan ke hitam
async function plainOf(w) {
  const u = await store.open(w, ['line']);
  try {
    const im = await loadImage(u.line), k = Math.min(1, 640 / Math.max(w.w, w.h)), c = el('canvas', { className: 'plain', width: Math.round(w.w * k), height: Math.round(w.h * k) }), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#2a2233'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c;
  } finally { URL.revokeObjectURL(u.line); }
}

/* ---------- membuka karya ---------- */
const eng = new Engine($('canvas')), rec = createRecorder(eng); rec.on = mem.get('rekam', true);
let txt = null, shp = null, cur = null, dirty = false, saveT = 0, chain = Promise.resolve();
const homeErr = m => ask('Tidak bisa dibuka', m, [['', 'Tutup', 1]]);

function openWork(meta, data, tool) {
  txt = shp = null; cur = { id: null, tpl: null, ...meta }; dirty = false; clearTimeout(saveT);
  $('home').hidden = true; $('editor').hidden = false; sound.active('editor'); soundUI(); $('title').value = cur.title; $('m-ref').hidden = !cur.tpl; $('status').textContent = '';
  eng.vw = 0; eng.load(data); $('lines').checked = false; eng.resize(); $('gap').value = eng.gap; $('gap-out').textContent = eng.gap; setTool(tool || (TOOLS[state.tool]?.line ? 'isi' : state.tool));
  rec.begin(cur.id); setTimeout(() => eng.labels(), 60);
}
async function openTemplate(t) {
  const im = await loadImage(templateURL(t, false));
  openWork({ title: t.name, tpl: t }, { w: t.w, h: t.h, ink: inkOf(pixels(im, t.w, t.h, true)), gap: 0 });
}
const inkOf = d => { const o = new Uint8Array(d.length / 4); for (let i = 0; i < o.length; i++) o[i] = Math.min(255, Math.max(0, (255 - d[i * 4 + 1]) * 1.153)); return o; };
async function openSaved(w) {
  try {
    const u = await store.open(w), [l, c] = await Promise.all([loadImage(u.line), loadImage(u.color)]);
    URL.revokeObjectURL(u.line); URL.revokeObjectURL(u.color);
    openWork({ id: w.id, title: w.title }, { w: w.w, h: w.h, gap: w.gap, ...splitLine(pixels(l, w.w, w.h)), px: new Uint8ClampedArray(pixels(c, w.w, w.h)) }); $('status').textContent = 'Tersimpan';
  } catch (e) { homeErr(e.message); }
}

/* ---------- upload ---------- */
let up = null;
const dims = (im, max) => { const m = Math.max(im.width, im.height), k = max / m; return [Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k))]; };
function upDraw() {
  if (!up) return; const { w, h, data } = up, ink = toInk(data, w, h, $('k-foto').checked ? 'foto' : 'garis', +$('up-level').value), c = $('up-prev');
  c.width = w; c.height = h; const im = new ImageData(w, h);
  for (let i = 0; i < ink.length; i++) { im.data[i * 4] = 42; im.data[i * 4 + 1] = 34; im.data[i * 4 + 2] = 51; im.data[i * 4 + 3] = ink[i]; } c.getContext('2d').putImageData(im, 0, 0);
}
async function startUpload(file) {
  if (!file) return; const url = URL.createObjectURL(file);
  try {
    const im = await loadImage(url), [w, h] = dims(im, 700); up = { im, w, h, data: pixels(im, w, h, true) };
    $(guessKind(up.data) === 'garis' ? 'k-garis' : 'k-foto').checked = true; $('up-level').value = 60; upDraw();
    if (await show($('d-up')) === '') return;
    const [W, H] = dims(im, Math.min(2000, Math.max(1500, im.width, im.height)));
    openWork({ title: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Gambarku' }, { w: W, h: H, gap: 2, ink: toInk(pixels(im, W, H, true), W, H, $('k-foto').checked ? 'foto' : 'garis', +$('up-level').value) });
  } catch (e) { homeErr(e.message + '. Coba file JPG atau PNG.'); } finally { URL.revokeObjectURL(url); up = null; }
}
$('up-go').value = 'ok'; $('up-level').oninput = $('k-garis').onchange = $('k-foto').onchange = upDraw;
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; startUpload(f); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (!$('home').hidden) startUpload(e.dataTransfer.files[0]); });

/* ---------- simpan ---------- */
eng.onchange = edited => {
  $('undo').disabled = !txt && !shp && !eng.undoStack.length; $('redo').disabled = !eng.redoStack.length;
  setBefore(false); if (!edited) return; rec.edited(); markDirty();
};
function markDirty() {
  dirty = true; if (store.offline || !store.user || !store.canSave) return;
  $('status').textContent = 'Belum tersimpan'; clearTimeout(saveT); saveT = setTimeout(() => save(true), store.delay);
}
function save(auto) {
  clearTimeout(saveT); const work = cur;
  return chain = chain.then(async () => {
    if (work !== cur || (auto && !dirty)) return true;
    if (eng.st || eng.lifted) { saveT = setTimeout(() => save(true), 1500); return false; }
    dirty = false; $('status').textContent = 'Menyimpan…';
    const m = { title: $('title').value.trim() || 'Tanpa judul', w: eng.w, h: eng.h, gap: eng.gap };
    try {
      const upTo = rec.mark(); work.id = await store.save(work.id, m, await eng.export()); if (work === cur) await rec.save(work.id, upTo);
      if (work === cur) $('status').textContent = dirty ? 'Belum tersimpan' : 'Tersimpan'; if (!auto) toast('Tersimpan di library kamu'); return true;
    } catch (e) {
      if (work === cur) { dirty = true; $('status').textContent = 'Gagal menyimpan'; }
      if (e.status === 401) { store.user = null; toast('Sesi habis. Tekan Simpan untuk masuk lagi.'); } else if (store.status && !await recheck()) { $('status').textContent = ''; toast(waitText()); } else toast(e.message); return false;
    }
  });
}
async function saveNow() {
  placeText();
  await ready;
  if (store.offline) { toast('Server tidak tersambung. Unduh PNG lewat menu titik tiga.'); return false; }
  if (!store.user && store.mode !== 'claude' && !await signIn(true)) return false;
  if (store.status && !store.canSave && !await recheck()) { toast(waitText()); return false; }
  if (!store.canSave) { toast('Di tampilan ini karya belum bisa disimpan. Unduh PNG lewat menu titik tiga.'); return false; }
  return save(false);
}
$('save').onclick = async () => { $('save').disabled = true; await saveNow(); $('save').disabled = false; };
$('title').oninput = markDirty; $('title').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('back').onclick = async () => {
  placeText();
  if (dirty) {
    if (store.user && store.canSave) { if (!await save(false) && await ask('Belum tersimpan', 'Perubahan terakhir gagal disimpan. Tetap keluar?', [['ya', 'Keluar'], ['', 'Tetap di sini', 1]]) !== 'ya') return; }
    else { const v = await ask('Simpan dulu?', 'Karyamu belum disimpan dan akan hilang kalau kamu keluar.', [['simpan', 'Simpan', 1], ['buang', 'Keluar saja'], ['', 'Batal']]); if (!v || (v === 'simpan' && !await saveNow())) return; }
  }
  await chain; clearTimeout(saveT); cur = null; dirty = false; sound.active(false); $('editor').hidden = true; $('home').hidden = false; $('panel').classList.remove('open'); route(); refresh();
};
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

$('menu').onclick = async () => {
  placeText();
  const v = await show($('d-menu')), name = ($('title').value.trim() || 'karya').replace(/[\\/:*?"<>|]+/g, '-');
  if (v === 'ref') { $('ref-img').src = templateURL(cur.tpl, true); show($('d-ref')); }
  if (v === 'clear') eng.clearColor(), toast(eng.lineMode ? 'Semua garis kembali hitam. Tekan urungkan untuk membatalkan.' : 'Warna dihapus. Tekan urungkan untuk mengembalikan.');
  if (v === 'png' || v === 'line') {
    const c = v === 'line' ? eng.sketch() : eng.flat();
    c.toBlob(async b => { try { await store.download(name + (v === 'line' ? ' (garis)' : '') + '.png', b); } catch (e) { toast(e.message); } }, 'image/png');
  }
};

/* ---------- alat ---------- */
const LIST = [['isi', 'Isi', 'f'], ['gradasi', 'Gradasi', 'g'], ['alkohol', 'Marker alkohol', 'b'], ['akrilik', 'Marker akrilik', 'm'], ['pensil', 'Pensil', 'p'], ['cat', 'Cat air', 'w'], ['airbrush', 'Airbrush', 'a'], ['blend', 'Blend', 's'], ['hapus', 'Hapus', 'e'], 0, ['pena', 'Pena garis', 'l'], ['hapusgaris', 'Hapus garis', 'k'], 0, ['teks', 'Teks', 't'], ['pipet', 'Pipet', 'i'], ['geser', 'Geser', 'h']];
const TIP = { hapus: 'Gosok warnanya untuk menghapus. Untuk warna garis, mulai dari garisnya', isi: 'Ketuk satu bidang untuk mengisinya', gradasi: 'Tarik di dalam bidang: warna A ke warna B', alkohol: 'Tinta transparan: melebur dengan warna lain, makin pekat kalau ditumpuk', akrilik: 'Tinta pekat: menutup warna di bawahnya, sambungannya tetap halus', blend: 'Gosok di pertemuan dua warna untuk mencampurnya', pena: 'Gambar garis baru. Pilih warna garisnya di panel warna', geser: 'Tarik untuk menggeser kertas, ketuk bentuk untuk memindahkannya, cubit atau gulir untuk zoom', teks: 'Ketuk gambar untuk menulis nama atau teks', pipet: 'Ketuk gambar untuk mengambil warnanya' };
const LINETIP = { isi: 'Ketuk garisnya: semua garis yang tersambung ikut berwarna', gradasi: 'Tarik dari sebuah garis: warnanya berubah dari A ke B' };
const HITAM = '#2a2233';      // pena punya warna sendiri, terpisah dari warna untuk mewarnai
const state = { pen: mem.get('penc', HITAM), fill: '', drawing: false, tool: mem.get('tool', 'isi'), sets: mem.get('sets', {}), a: mem.get('a', '#ee5a52'), b: mem.get('b', '#ffd23f'), slot: 'a', recent: mem.get('recent', []) };
if (!LIST.some(t => t && t[0] === state.tool)) state.tool = 'isi';
$('tools').append(...LIST.map(t => {
  if (!t) return el('hr'); const b = el('button', { innerHTML: icon(t[0]) + `<span>${t[1]}</span>`, title: `${t[1]} (${t[2].toUpperCase()})` }); b.dataset.t = t[0]; b.onclick = () => { const was = state.tool; setTool(t[0]); if (t[0] === 'teks') { if (!txt && (was === 'teks' || !eng.liveTexts().length)) writeText(); else if (!txt) toast('Ketuk ✕ untuk menghapus teks, ketuk teksnya untuk mengubah, atau ketuk kertas untuk menulis baru'); return; } if (TIP[t[0]] && TOOLS[t[0]]) toast(TIP[t[0]]); }; return b;
}));
const cfg = () => state.sets[state.tool] ||= { size: TOOLS[state.tool].size, op: TOOLS[state.tool].op };
const toSize = v => Math.round(2 * Math.pow(200, v / 100) * 10) / 10, fromSize = s => Math.log(s / 2) / Math.log(200) * 100;   // 2 sampai 400 px
function setTool(t) {
  if (t !== 'teks') placeText(); else placeShape();
  setBefore(false); state.tool = t; mem.set('tool', t);
  if ((t === 'pena') !== state.drawing) { if (state.drawing) { state.pen = state.a; state.a = state.fill; } else { state.fill = state.a; state.a = state.pen; state.slot = 'a'; } state.drawing = !state.drawing; setColor(state[state.slot], 'tool'); } const T = TOOLS[t];
  for (const b of $('tools').querySelectorAll('button')) { const on = b.dataset.t === t; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  $('o-size').hidden = $('o-op').hidden = !T; $('o-guard').hidden = !T || T.line || eng.lineMode; textUI(); shapeUI(); $('tip').hidden = !!T || !!txt; $('tip').textContent = eng.lineMode && LINETIP[t] || TIP[t] || '';
  if (T) { const c = cfg(); $('size').value = fromSize(c.size); $('op').value = c.op; $('op-name').textContent = t === 'blend' ? 'Kekuatan' : 'Kepekatan'; outs(); }
  $('canvas').className = t === 'geser' ? 'hand' : T || t === 'pipet' || (t === 'isi' && $('pen').checked) ? '' : 'aim'; eng.cursor = null; eng.paint();
}
const outs = () => { const c = cfg(); $('size-out').textContent = c.size < 10 ? c.size.toFixed(1) : Math.round(c.size); $('op-out').textContent = c.op + '%'; };
$('size').oninput = e => { cfg().size = toSize(+e.target.value); outs(); mem.set('sets', state.sets); eng.cursor = { x: eng.vw / 2, y: eng.vh / 2, r: cfg().size / 2 }; eng.paint(); };
$('size').onchange = () => { eng.cursor = null; eng.paint(); };
$('op').oninput = e => { cfg().op = +e.target.value; outs(); mem.set('sets', state.sets); };
$('lines').onchange = e => {      // on: semua alat warna hanya mengenai garis
  placeText(); eng.setLineMode(e.target.checked);
  setTool(eng.lineMode && ['pena', 'hapusgaris', 'teks', 'geser', 'pipet'].includes(state.tool) ? 'akrilik' : state.tool);
  toast(eng.lineMode ? 'Sekarang kamu mewarnai garisnya. Warna di dalam bidang aman' : 'Garis dikunci lagi. Sekarang kamu mewarnai bidangnya');
};
$('guard').onchange = e => { eng.guard = e.target.checked; toast(eng.guard ? 'Warna dikunci di bidang tempat kamu mulai' : 'Warna bebas melewati garis'); };
$('pigment').onchange = e => { eng.pigment = e.target.checked; drawMix(); };
$('gap').oninput = e => $('gap-out').textContent = e.target.value; $('gap').onchange = e => { eng.setGap(+e.target.value); markDirty(); };
const undo = () => eng.peeking ? setBefore(false) : shp ? dropShape() : txt ? undoText() : eng.undo();
$('undo').onclick = undo; const redo = () => { dropShape(); eng.redo(); }; $('redo').onclick = redo;
$('zin').onclick = () => eng.zoomAt(1.5); $('zout').onclick = () => eng.zoomAt(1 / 1.5); $('zfit').onclick = () => eng.fit();
eng.onview = () => { $('zfit').textContent = Math.round(eng.view.s / (eng.minS * 2) * 100) + '%'; };

/* ---------- teks ---------- */
const FONTS = [['Fredoka', 600], ['Chewy', 400], ['Pacifico', 400], ['Patrick Hand', 400]];
$('tx-fonts').append(...FONTS.map(([f], i) => { const r = el('input', { type: 'radio', name: 'tfont', id: 'tf-' + i, value: i, checked: !i }), s = el('span', { textContent: f === 'Patrick Hand' ? 'Tulisan' : 'Matahari' }); s.style.fontFamily = `"${f}", cursive`; r.setAttribute('aria-label', f); return el('label', {}, r, s); }));
const fontOf = (t, size) => `${FONTS[t.font][1]} ${size}px "${FONTS[t.font][0]}", cursive`;
function paintText(c, t, color) {
  const lines = t.text.split('\n'), lh = t.size * 1.2;
  c.save(); c.translate(t.x, t.y); c.rotate(t.rot * Math.PI / 180); c.font = fontOf(t, t.size); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const each = fn => lines.forEach((l, i) => fn(l, (i - (lines.length - 1) / 2) * lh));
  if (t.style === 'garis') { c.lineWidth = Math.max(8, Math.min(14, t.size * .06)); c.strokeStyle = '#000'; each((l, y) => c.strokeText(l, 0, y)); c.fillStyle = '#fff'; } else c.fillStyle = color;
  each((l, y) => c.fillText(l, 0, y)); c.restore();
  return { lines, lh };
}
function textBox(t) { const c = eng.cx; c.save(); c.font = fontOf(t, t.size); const l = t.text.split('\n'), w = Math.max(...l.map(s => c.measureText(s).width)); c.restore(); return [w + t.size * .5, l.length * t.size * 1.2 + t.size * .3]; }
async function writeText(x, y) {
  const old = txt; if (old) $('tx').value = old.text;
  if (await show($('d-text')) !== 'ok' || !cur) return;
  const text = $('tx').value.replace(/\s+$/, ''); if (!text.trim()) return;
  const font = +document.querySelector('[name=tfont]:checked').value, style = $('ts-garis').checked ? 'garis' : 'isi';
  await Promise.race([document.fonts.load(fontOf({ font }, 40), text).catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
  if (!cur) return;
  const mid = eng.toDoc(eng.vw / 2, eng.vh / 2);
  txt = { rot: 0, size: 0, x: x ?? Math.min(eng.w, Math.max(0, mid[0])), y: y ?? Math.min(eng.h, Math.max(0, mid[1])), ...old, text, font, style };
  if (!old) { txt.size = 200; txt.size = Math.max(24, Math.min(320, 200 * Math.min(eng.w * .8, eng.vw / eng.view.s * .7) / textBox(txt)[0])); }
  $('tx-size').value = txt.size; $('tx-rot').value = txt.rot; setTool('teks'); toast('Geser teksnya, atur ukuran, lalu tekan Pasang');
}
function textUI() { $('o-text').hidden = !txt; if (txt) $('undo').disabled = false; else if (!shp) $('undo').disabled = !eng.undoStack.length; }
function dropText() { txt = null; setTool('teks'); }
function undoText() { const back = txt.lifted; dropText(); if (back) eng.undo(); }      // teks yang tadi diangkat kembali ke tempatnya
/* teks yang sudah dipasang: ✕ untuk menghapus, ketuk untuk mengubah */
const placed = q => ({ ...q.info, x: q.info.x + eng.ox - q.ox, y: q.info.y + eng.oy - q.oy });
function crossOf(t, keep) {
  const [w, h] = textBox(t), a = t.rot * Math.PI / 180, v = eng.view, X = w / 2, Y = -h / 2, x = (t.x + X * Math.cos(a) - Y * Math.sin(a)) * v.s + v.x, y = (t.y + X * Math.sin(a) + Y * Math.cos(a)) * v.s + v.y, c = (n, m) => Math.min(m - 20, Math.max(20, n)); return keep ? [c(x, eng.vw), c(y, eng.vh)] : [x, y];
}
const crosses = () => state.tool !== 'teks' ? [] : txt ? [[null, crossOf(txt, true)]] : eng.liveTexts().map(q => [q, crossOf(placed(q))]);
const crossAt = p => crosses().reverse().find(([, c]) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 22);
function textAt(x, y) { return eng.liveTexts().slice().reverse().find(q => { const t = placed(q), [w, h] = textBox(t), a = -t.rot * Math.PI / 180, X = x - t.x, Y = y - t.y; return Math.abs(X * Math.cos(a) - Y * Math.sin(a)) < w / 2 && Math.abs(X * Math.sin(a) + Y * Math.cos(a)) < h / 2; }); }
function killText(q) { if (q) { eng.removeText(q); textUI(); } else { dropText(); } toast(q ? 'Teks dihapus. Tekan urungkan untuk mengembalikan' : 'Teks dihapus'); }
function liftText(q) {
  const t = placed(q); eng.removeText(q); setTool('teks'); txt = { ...t, lifted: true }; if (t.style === 'isi') setColor(t.color); $('tx').value = t.text; $('tf-' + t.font).checked = true; $(t.style === 'garis' ? 'ts-garis' : 'ts-isi').checked = true;
  $('tx-size').value = t.size; $('tx-rot').value = t.rot; textUI(); $('tip').hidden = true; toast('Geser atau ubah teksnya, lalu tekan Pasang. Ketuk ✕ untuk menghapus'); eng.paint();
}
// Kotak yang dibutuhkan bentuk atau teks yang belum dipasang; kosong kalau semuanya masih di dalam kertas
const penW = () => state.sets.pena?.size || TOOLS.pena.size;
function needBox() {
  if (shp) { const r = penW() / 2 + 2, [a, b, c, d] = bounds(shp); return a < 0 || b < 0 || c > eng.w || d > eng.h ? [a - r, b - r, c + r, d + r] : null; }
  if (txt) { const [w, h] = textBox(txt), a = txt.rot * Math.PI / 180, W = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2, H = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2; return [txt.x - W, txt.y - H, txt.x + W, txt.y + H]; }
}
eng.ghost = () => { const q = needBox(); return q && eng.room(...q); };
eng.onfull = () => toast('Kertasnya sudah ukuran paling besar');
function placeText() {
  placeShape();
  if (!txt) return; const t = txt, [mx, my] = eng.makeRoom(...needBox()); txt = null; t.x += mx; t.y += my; delete t.lifted; rec.track('pena', state.a, t.x, t.y);
  const [w, h] = textBox(t), a = t.rot * Math.PI / 180, W = Math.ceil(Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) + 4, H = Math.ceil(Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) + 4;
  // batasi ke bagian yang ada di dalam kertas
  const x0 = Math.max(0, Math.floor(t.x - W / 2)), y0 = Math.max(0, Math.floor(t.y - H / 2)), x1 = Math.min(eng.w, Math.ceil(t.x + W / 2)), y1 = Math.min(eng.h, Math.ceil(t.y + H / 2));
  if (x1 > x0 && y1 > y0) {
    const c = document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0; paintText(c.getContext('2d'), { ...t, x: t.x - x0, y: t.y - y0 }, state.a);
    eng.stamp(c, x0, y0, t.style === 'garis', { ...t, color: state.a }); if (t.style === 'isi') used(state.a);
  }
  eng.undoGrow(); eng.settleView();
  textUI(); eng.paint();
}
$('tx-size').oninput = e => { if (txt) { txt.size = +e.target.value; eng.paint(); } }; $('tx-rot').oninput = e => { if (txt) { const v = +e.target.value; txt.rot = Math.abs(v) < 3 ? 0 : v; eng.paint(); } };
$('tx-edit').onclick = () => writeText(); $('tx-ok').onclick = () => { const g = txt?.style === 'garis'; placeText(); sound.hit('pasang'); setTool(g ? 'isi' : 'teks'); toast(g ? 'Teks terpasang. Sekarang warnai hurufnya' : 'Teks terpasang. Ketuk ✕ untuk menghapusnya'); };

/* ---------- bentuk garis ---------- */
let shape = SHAPES.some(s => s[0] === mem.get('shape', 'bebas')) ? mem.get('shape', 'bebas') : 'bebas';
$('sh-list').append(...SHAPES.map(([id, name, d]) => { const b = el('button', { title: name, innerHTML: `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` }); b.dataset.s = id; b.setAttribute('aria-label', name);
  b.onclick = () => { placeShape(); shape = id; mem.set('shape', id); shapeUI(); if (id !== 'bebas') toast(`${name}: tarik di kertas untuk membuatnya`); }; return b; }));
function shapeUI() {
  $('shapes').hidden = state.tool !== 'pena'; $('sh-act').hidden = !shp; if (TOOLS[state.tool]) $('o-op').hidden = state.tool === 'pena' && shape !== 'bebas'; for (const b of $('sh-list').children) b.setAttribute('aria-pressed', b.dataset.s === shape);
  $('undo').disabled = !txt && !shp && !eng.undoStack.length;
}
function strokeShape(c, s, width, color) { tracePath(c, s); c.lineWidth = width; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = color; c.stroke(); }
function dropShape() { shp = null; eng.drop(); shapeUI(); eng.paint(); }
function placeShape() {
  if (!shp) return; const was = eng.lifted;
  if (was && was.lw === penW() && rgbHex(was.c || hexRGB(HITAM)) === state.a && JSON.stringify(shp) === JSON.stringify(shapeOf(was))) { dropShape(); return; }      // tidak ada yang diubah
  const s = shp, lw = penW(), q = needBox(); if (q) moveShape(s, ...eng.makeRoom(...q)); shp = null;
  const c = document.createElement('canvas'); c.width = eng.w; c.height = eng.h; const x = c.getContext('2d', { willReadFrequently: true }); strokeShape(x, s, lw, '#000');
  // cari kotak terkecil yang berisi garis
  const d = x.getImageData(0, 0, eng.w, eng.h).data; let x0 = eng.w, y0 = eng.h, x1 = -1, y1 = -1;
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i]) { const u = n % eng.w, v = n / eng.w | 0; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
  if (x1 >= 0) { const k = document.createElement('canvas'); k.width = x1 - x0 + 1; k.height = y1 - y0 + 1; k.getContext('2d').drawImage(c, -x0, -y0); eng.setShape(k, x0, y0, s, lw, hexRGB(state.a)); if (state.a !== HITAM) used(state.a); } else eng.setShape();
  eng.undoGrow(); if (!act) eng.settleView(); shapeUI(); eng.paint();
}
// Bentuk yang sudah terpasang bisa diketuk lagi untuk digeser atau diubah
const shapeOf = q => { const s = copyShape(q.s); moveShape(s, q.dx, q.dy); return s; };
function liftAt(x, y, touch) {
  const i = pickShape(eng.shapes.map(shapeOf), x, y, 1 / eng.view.s, touch); if (i < 0) return false;
  const q = eng.shapes[i]; shape = q.s.kind; mem.set('shape', shape); (state.sets.pena ||= { size: TOOLS.pena.size, op: TOOLS.pena.op }).size = q.lw; setTool('pena'); setColor(rgbHex(q.c || hexRGB(HITAM)));
  shp = shapeOf(q); toast(eng.hasColor(q) ? 'Geser bentuknya. Warnanya tetap di tempat lama' : 'Geser bentuknya, lalu tekan Pasang'); eng.lift(q); shapeUI(); eng.paint(); return true;
}
$('sh-no').onclick = dropShape; $('sh-ok').onclick = () => { placeShape(); sound.hit('pasang'); toast('Terpasang. Ketuk lagi bentuknya kalau mau digeser'); };

/* ---------- alat yang terlihat ---------- */
$('pen').checked = mem.get('pen', true); $('pen').onchange = e => { mem.set('pen', e.target.checked); if (state.tool === 'isi') setTool('isi'); };
const penSize = () => eng.vw < 600 ? .64 : .75;      // besar gambar alat di kursor
let pourT = -1e4;      // saat ember terakhir menuang (alat Isi)
let dip = 0;      // saat pipet terakhir menyedot warna
eng.overlay = c => {
  const k = eng.cursor;
  if (txt) {
    const v = eng.view, [w, h] = textBox(txt); c.save(); c.translate(v.x, v.y); c.scale(v.s, v.s); paintText(c, txt, state.a);
    c.translate(txt.x, txt.y); c.rotate(txt.rot * Math.PI / 180); c.setLineDash([8 / v.s, 6 / v.s]); c.lineWidth = 1.8 / v.s; c.strokeStyle = '#3a7bd5'; c.strokeRect(-w / 2, -h / 2, w, h); c.restore();
  }
  for (const [, [x, y]] of crosses()) { c.beginPath(); c.arc(x, y, 14, 0, 7); c.fillStyle = '#d63d44'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke(); c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.lineCap = 'round'; c.stroke(); }
  if (shp) { const v = eng.view; c.save(); c.translate(v.x, v.y); c.scale(v.s, v.s); strokeShape(c, shp, cfg().size, state.a); c.restore(); drawHandles(c, shp, v); }
  if (k?.pick) {
    const t = Math.min(1, (performance.now() - dip) / 380), z = penSize();
    if ($('pen').checked) drawPen(c, 'pipet', state[state.slot], k.x, k.y, act?.k === 'pick', z, 1 - (1 - t) ** 3, act?.k === 'pick' ? 1 - t * .6 : 0);
    if (k.hex) drawLoupe(c, k.hex, k.x, k.y, k.touch); if (t < 1) eng.paint();
  }
  if (k?.pail) {
    const t = Math.min(1, (performance.now() - pourT) / 480); drawPen(c, 'isi', state.a, k.x, k.y, t < 1, penSize(), t < 1 ? Math.min(1, t * 5) * Math.min(1, (1 - t) * 4) : 0); if (t < 1) eng.paint();
  }
  if (k?.pen && $('pen').checked) drawPen(c, state.tool, state.a, k.x, k.y, act?.k === 'draw' || act?.k === 'baru', penSize());
};

/* ---------- warna ---------- */
const PAL = {
  'Semua (224)': '',
  'Ohuhu 320': '',
  'Rumah boneka': '#ee5a52 #ff8f6b #ffb067 #ffd23f #fff0b8 #f27ba5 #ffb7cf #ffd9e6 #8f7fe0 #b79ce0 #3d5a98 #7cc6e8 #cfeefa #7ed0c0 #6cbf6a #a5dc86 #a8703f #e6b980 #fff3e0 #5b6478 #2a2233 #8a8396 #c9ccd6 #ffffff',
  'Little corner': '#ee7d72 #f7a89e #fbd3de #f3a3b8 #f2a066 #f3c9a0 #f7c65b #fff0b8 #a9cf8c #c6e2a8 #6aae72 #7ec3b4 #b6ded3 #cfe9f5 #8fb8e8 #4f5f9c #b7a0de #dcd6f2 #8a7f9c #5b5470 #a8754c #c98f5e #e6b98a #fff1de',
  'Bunga': '#fde4ec #f9b4c8 #f07fa6 #d94a7e #a82456 #ffd9c7 #ff9f80 #ee5f4f #c0332f #fff3b0 #ffd84d #f2a81d #e6d6f7 #bb97e0 #8456b8 #553082 #cfe0fb #86a9ec #4a68c4 #dcefc4 #9cc973 #5b9a4b #2f6238 #fffdf8',
  'Sakura': '#fff5f7 #fde3ea #fbd0de #f7b9cd #f29bb8 #ee8fb4 #d96b95 #b34a73 #7d3150 #f6e6ee #e3c9da #c9a5c4 #a583a8 #cfe4f6 #a9c8e6 #8fa3d4 #6f7fae #dcebc6 #a9cf8c #7fa66a #e0675c #8a6248 #5a4038 #fffaf2',
  'Laut': '#e9f7fb #c4e8f2 #93d3e6 #5bb8d6 #2e95bd #1b7199 #124f75 #0c2f4d #d3f3ec #9fe0d2 #5cc4b4 #2f9c91 #1b6f6c #f7dda6 #e9c98c #cfa468 #ff8f7a #ee5a52 #ffb7a8 #f7c65b #b79ce0 #6a5bb0 #5b6478 #ffffff',
  'Musim gugur': '#fbe9cf #f3cf9c #e8a95b #d98232 #bf5f1f #96421a #f7c948 #e0a100 #a87400 #e2573b #b93425 #7e1f1f #d8c98f #a99a4c #74702f #4a4d22 #c98f5e #9a6238 #6b3f24 #432616 #8c5a6b #5e3a4e #efe3d3 #fffaf2',
  'Permen': '#ff5fa2 #ff8cc3 #ffb9dc #ffe1f0 #ff6b6b #ff9e7a #ffc59e #ffe9d1 #ffd400 #ffe45c #fff3a8 #b5e655 #7ed957 #c9f7b5 #3ddbc0 #8ff0df #3fc1ff #8fdcff #cdf1ff #6f8cff #a9b8ff #a66bff #d2b0ff #ffffff',
  'Neon': '#ff1744 #ff4081 #ff00aa #e040fb #aa00ff #7c4dff #3d5afe #2979ff #00b0ff #00e5ff #1de9b6 #00e676 #76ff03 #c6ff00 #eeff41 #ffea00 #ffc400 #ff9100 #ff3d00 #ff6e6e #101018 #2b2b3a #b8b8c8 #ffffff',
  'Vintage': '#f4ead5 #e8d5b0 #d9b779 #c4933f #8f6a2a #e7b7a0 #cf8469 #a9523f #73322a #dcae9f #b97f7f #8a5560 #c5cfae #98a881 #68795a #3f4f3e #b4cbc9 #7fa3a3 #4c7377 #2c4a52 #8c86a3 #5a5570 #3b332c #fffaf0',
  'Batik Nusantara': '#f6ead2 #e7cf9f #cfa862 #a9772f #7a4b1c #4c2a12 #2b170b #8c2f1b #b9432a #d9714a #1f2d52 #34508c #6483bd #a9bfe0 #1f5245 #3d7f66 #86b596 #d9a514 #f3cd57 #6a2747 #9c4a73 #d79db6 #58504a #fffdf6',
  'Buah': '#ff4d4f #ff7a75 #c21f3a #7a1230 #ff9f1c #ffc15e #e07a00 #ffe14d #fff6a8 #d9c400 #b7dd4f #7fb800 #4f7f12 #2b4a14 #ff9ab0 #ffd0d8 #7b4fa3 #4f2d73 #b58fd6 #4a5fb5 #8a5a34 #c99763 #f3e2c4 #ffffff',
  'Kopi dan kue': '#fffaf2 #fbeedb #f3dcbc #e6c08f #d49c5f #b87a3f #935a2b #6e3f1f #4b2915 #2e190e #fde4e4 #f7b9b9 #e57f84 #c04a55 #fff0b8 #f7d06a #e9a83a #dcecc8 #a7c98a #7a9f62 #cfe0ea #9db8c9 #7f7068 #c9bdb2',
  'Malam': '#0b1026 #141c3f #22305f #344a87 #4f6db3 #7d9ad6 #b3c7ee #1c1236 #35205c #553687 #8159b8 #b08fdc #dcc9f2 #0f2f3a #1e5461 #3d8a94 #86c5c7 #fff6c8 #ffe07a #f7b23b #d9774a #4a4a5e #8b8ba3 #f4f4fb',
  'Logam dan permata': '#fff3c4 #f0cf65 #d4a017 #9a6f0a #5e430a #f4f5f8 #c9ccd6 #9498a6 #5f6372 #33363f #f3cdb8 #d6936f #a55d3d #6d3520 #e0115f #9b0b3f #0f52ba #0a2f73 #50c878 #1c7a45 #9966cc #5b2f8f #40e0d0 #ffffff',
  'Pastel': '#ffc9d6 #ffd8c2 #ffe9b8 #f7f3b5 #d6efc2 #bfe8d4 #bfe6f0 #c5d8f7 #d2cbf5 #e8c9ef #f7cfe3 #f4e3d3 #ff9fb5 #ffb996 #ffd77d #b9e09a #8fd6b8 #8dcde0 #96b8ee #b0a2ea #d49fe0 #e8dcd0 #cbbfd1 #ffffff',
  'Senja': '#2b1b4d #4b2a7b #7a3b9c #b1489f #e0568c #f97068 #ff9455 #ffb84d #ffdb70 #fff1b0 #1d3b6f #2f6690 #58a4b0 #a9d6d5 #5c2c3f #93385f #c75146 #e88d67 #f3c9a5 #453750 #0e1b3d #6f5e76 #d7c4d3 #ffffff',
  'Hutan': '#1f3d2b #2f5d3a #47803f #6cab4e #a0cc6a #d6e8a0 #3a5a40 #588157 #a3b18a #dad7b8 #5b3a21 #8a5a34 #b98652 #dfb98a #f2dfc2 #c44536 #e2773d #f2b04a #7b5e9e #4a7fa5 #97c1d9 #2d2a26 #7d776c #ffffff',
  'Kulit dan rambut': '#ffe5d4 #fcd3b6 #f3bd97 #e5a47a #cf8a5f #b37048 #935636 #734027 #56301d #3a2015 #f7b8a8 #e58a80 #c95f5a #1b1512 #3d2619 #6b4226 #96613a #c18e52 #e3bd76 #f5dfa5 #a63d2f #7a7a80 #b9b9c0 #ffffff',
};
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgbHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
const lum = h => { const [r, g, b] = hexRGB(h); return r * .299 + g * .587 + b * .114; };
const rgbHsv = ([r, g, b]) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b); let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, M ? d / M : 0, M / 255]; };
const hsvRgb = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255); });
// Palet lengkap: 24 rona, lalu cokelat, kulit, dan abu-abu. Tiap baris 8 warna dari muda ke tua.
PAL['Semua (224)'] = [...Array.from({ length: 24 }, (_, i) => [[.13, 1], [.28, 1], [.46, .98], [.68, .95], [.88, .88], [.92, .68], [.92, .48], [.88, .3]].map(([s, v]) => rgbHex(hsvRgb(i * 15, s, v)))).flat(),
  '#f7e6d2 #e8c9a4 #d3a574 #b98250 #966238 #724626 #4f2e18 #331c0e #ffe9dc #fbd2b9 #f0b48f #dc9168 #be7049 #95502f #6b361f #42200f #f3efe6 #dcd5c6 #bdb5a3 #988f7d #766e5f #575045 #3a352e #211e1a #ffffff #e6e6ea #c8c8d0 #a4a4b0 #7d7d8b #585866 #33333f #000000'].join(' ');
// Ohuhu 320: tiap kotak memuat kode spidolnya, dan bisa dicari dengan kode baru, kode lama, atau nama
PAL['Ohuhu 320'] = OHUHU.flatMap(g => g[1].map(m => m.hex)).join(' ');
const MARKER = new Map(OHUHU.flatMap(g => g[1].map(m => [m.hex, m])));
function drawOhuhu() {
  const q = $('mk-find').value.trim().toLowerCase(), hit = m => !q || m.code.toLowerCase().startsWith(q) || m.old.toLowerCase().startsWith(q) || m.name.toLowerCase().includes(q);
  const out = OHUHU.flatMap(([group, list]) => { const l = list.filter(hit); return l.length ? [el('h4', { textContent: `${group} (${l.length})` }), ...l.map(m => { const b = swatch(m.hex, `${m.code} ${m.name}`); b.title = `${m.code} ${m.name}, kode lama ${m.old}`; b.textContent = m.code; b.style.color = lum(m.hex) > 125 ? '#1d1626' : '#fff'; return b; })] : []; });
  $('swatches').replaceChildren(...(out.length ? out : [el('p', { textContent: 'Tidak ada yang cocok. Coba kode lain, misalnya YR11.' })]));
}
$('mk-find').oninput = () => { drawOhuhu(); $('swatches').scrollTop = 0; };
const markerName = () => { const m = MARKER.get(state[state.slot]); $('mk-name').textContent = m ? `${m.code} ${m.name} (kode lama ${m.old})` : 'Ketuk warna untuk melihat namanya'; };
let hsv = [0, 0, 1];
const swatch = (c, name) => { const b = el('button', { title: c }); b.setAttribute('aria-label', name || 'Warna ' + c); b.style.setProperty('--c', c); b.onclick = () => setColor(c); return b; };
function drawMix() { const a = hexRGB(state.a), b = hexRGB(state.b); $('mix').replaceChildren(...Array.from({ length: 8 }, (_, i) => swatch(rgbHex(mixRGB(a, b, i / 7, eng.pigment)), 'Campuran ' + (i + 1)))); }
function setColor(hex, from) {
  state[state.slot] = hex; if (state.drawing) mem.set('penc', state.a); mem.set('a', state.drawing ? state.fill : state.a); mem.set('b', state.b); $('p-ink').hidden = !state.drawing || state.a === HITAM;
  if (from !== 'hsv') hsv = rgbHsv(hexRGB(hex));
  for (const k of ['a', 'b']) { const e = $('c' + k); e.style.setProperty('--c', state[k]); e.style.setProperty('--t', lum(state[k]) > 140 ? '#2a2233' : '#fff'); e.setAttribute('aria-pressed', state.slot === k); }
  $('chip').style.setProperty('--c', state.a); if (from !== 'hex') $('hex').value = hex; if (from !== 'hue') $('hue').value = hsv[0];
  $('sv').style.setProperty('--h', `hsl(${hsv[0]} 100% 50%)`); $('sv').setAttribute('aria-valuetext', hex); const d = $('sv').firstElementChild; d.style.left = hsv[1] * 100 + '%'; d.style.top = (1 - hsv[2]) * 100 + '%'; d.style.background = hex;
  markerName(); if (txt || shp) eng.paint(); drawMix(); if (from !== 'tool' && (!TOOLS[state.tool] || TOOLS[state.tool].erase || state.tool === 'blend') && cur && !['isi', 'gradasi', 'pipet', 'teks'].includes(state.tool)) setTool('alkohol');
}
$('p-ink').onclick = () => { state.slot = 'a'; setColor(HITAM); };
$('ca').onclick = () => { state.slot = 'a'; setColor(state.a); }; $('cb').onclick = () => { state.slot = 'b'; setColor(state.b); };
$('cswap').onclick = () => { [state.a, state.b] = [state.b, state.a]; setColor(state[state.slot]); };
$('hue').oninput = e => { hsv[0] = +e.target.value; if (hsv[1] < .05) hsv[1] = .7; if (hsv[2] < .1) hsv[2] = .9; setColor(rgbHex(hsvRgb(...hsv)), 'hsv'); };
$('hex').oninput = e => { let v = e.target.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) setColor(v.toLowerCase(), 'hex'); }; $('hex').onblur = () => $('hex').value = state[state.slot];
const svAt = e => { const r = $('sv').getBoundingClientRect(), k = v => Math.min(1, Math.max(0, v)); hsv[1] = k((e.clientX - r.left) / r.width); hsv[2] = 1 - k((e.clientY - r.top) / r.height); setColor(rgbHex(hsvRgb(...hsv)), 'hsv'); };
$('sv').onpointerdown = e => { $('sv').setPointerCapture(e.pointerId); svAt(e); }; $('sv').onpointermove = e => { if (e.buttons) svAt(e); };
$('sv').onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); hsv[1] = Math.min(1, Math.max(0, hsv[1] + d[0] * .03)); hsv[2] = Math.min(1, Math.max(0, hsv[2] + d[1] * .03)); setColor(rgbHex(hsvRgb(...hsv)), 'hsv'); };
$('pal').append(...Object.keys(PAL).map(k => el('option', { textContent: k }))); $('pal').value = PAL[mem.get('pal', '')] ? mem.get('pal', '') : 'Rumah boneka';
$('pal').onchange = () => { mem.set('pal', $('pal').value); const o = $('pal').value === 'Ohuhu 320'; $('mk').hidden = !o; $('swatches').classList.toggle('mk', o); $('swatches').scrollTop = 0; if (o) drawOhuhu(); else $('swatches').replaceChildren(...PAL[$('pal').value].split(' ').map(c => swatch(c))); }; $('pal').onchange();
const drawRecent = () => { $('recent').parentElement.hidden = !state.recent.length; $('recent').replaceChildren(...state.recent.map(c => swatch(c))); };
function used(c) { if (state.recent[0] === c) return; state.recent = [c, ...state.recent.filter(x => x !== c)].slice(0, 16); mem.set('recent', state.recent); drawRecent(); }
const panel = o => { $('panel').classList.toggle('open', o); $('chip').setAttribute('aria-expanded', $('panel').classList.contains('open')); };
$('chip').onclick = () => panel(); $('cclose').onclick = () => panel(false);

/* ---------- proses mewarnai ---------- */
const player = createPlayer({ $, icon, mem, download: (n, b) => store.download(n, b), quiet: on => { if (cur) sound.active(on ? false : 'editor'); } });
$('proses').onclick = async () => { placeText(); placeShape(); setBefore(false); const work = cur, s = await rec.steps(); if (work === cur && !$('d-rep').open) player(s, $('title').value.trim() || 'Karyaku', true); };
$('rp-on').checked = rec.on; $('rp-on').onchange = e => { rec.on = e.target.checked; mem.set('rekam', rec.on); };

/* ---------- gambar awal (before) ---------- */
const calmUI = matchMedia('(prefers-reduced-motion: reduce)');
let backT = -1e4, tap2 = null;
function setBefore(on) {
  if (on) { placeText(); placeShape(); } if (on === eng.peeking && on === ($('before').getAttribute('aria-pressed') === 'true')) return;
  eng.setPeek(on, !calmUI.matches); $('before').setAttribute('aria-pressed', on); $('before').lastElementChild.textContent = on ? 'After' : 'Before'; $('before').title = on ? 'Kembali ke warnamu (V)' : 'Lihat gambar kosongnya (V)';
  if (on) toast('Ini gambar kosongnya. Ketuk lagi untuk kembali ke warnamu'); else $('toast').classList.remove('on');
}
$('before').onclick = () => setBefore(!eng.peeking);
// Ketuk 2 kali di titik yang sama. Isian dari ketukan pertama dibatalkan, jadi mengintip tidak mengubah karya.
function doubleTap(e, p, a) {
  const id = eng.regionAt(...eng.toDoc(...p)), o = tap2, yes = o && o.k === a.k && o.id === id && e.timeStamp - o.t < 350 && Math.hypot(p[0] - o.p[0], p[1] - o.p[1]) < 16;
  if (!yes) { tap2 = { k: a.k, id, p, t: e.timeStamp }; return false; }
  tap2 = null; if (o.filled) { eng.undo(); eng.redoStack.pop(); eng.onchange(true); } setBefore(true); return true;
}
// Setetes warna terbang dari ujung pipet ke kotak warna
function fly(p) {
  const to = $('chip').offsetParent ? $('chip') : $('c' + state.slot), r = cv.getBoundingClientRect(), q = to.getBoundingClientRect(); if (calmUI.matches || !q.width) return;
  const d = document.body.appendChild(el('i', { className: 'drop' })); d.style.background = state[state.slot]; const x = r.left + p[0], y = r.top + p[1], X = q.left + q.width / 2, Y = q.top + q.height / 2;
  d.animate([{ transform: `translate(${x}px,${y}px) scale(.5)` }, { transform: `translate(${(x + X) / 2}px,${Math.min(y, Y) - 40}px) scale(1.25)`, offset: .45 }, { transform: `translate(${X}px,${Y}px) scale(.7)` }], { duration: 480, easing: 'ease-in-out' }).onfinish = () => { d.remove(); to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); };
}

/* ---------- pena, jari, mouse ---------- */
const cv = $('canvas'), pts = new Map(); let act = null, pinch = null, space = false, penSeen = false;
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const press = e => e.pointerType === 'pen' && e.pressure ? Math.min(1, e.pressure * 1.3) : 1;
const two = () => { const [a, b] = [...pts.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); document.activeElement?.blur(); panel(false); cv.setPointerCapture(e.pointerId); const p = pos(e); pts.set(e.pointerId, p);
  $('toast').classList.remove('on'); if (e.pointerType === 'pen') penSeen = true;
  if (pts.size === 2) { sound.stop(); eng.cancel(); rec.trim(); if (act?.made) dropShape(); act = null; eng.cursor = null; pinch = two(); return; } if (pts.size > 2) return;
  if (eng.peeking) { act = { k: 'pan', p, back: true }; return; } if (e.timeStamp - backT < 400) return;      // ketukan kedua saat kembali jangan ikut mewarnai
  const t = state.tool, [x, y] = eng.toDoc(...p);
  if (t === 'geser' || space || e.button === 1 || (penSeen && e.pointerType === 'touch')) { act = { k: 'pan', p, tap: t === 'geser' && !space && !e.button && [x, y] }; return; }
  if (e.button) return;
  if (t === 'pipet' || e.altKey) { act = { k: 'pick' }; dip = performance.now(); pick(x, y); ring(p, e); return; }
  if (t === 'teks') { const c = crossAt(p); if (c) { act = { k: 'x', q: c[0], p }; return; } act = txt ? { k: 'teks', dx: txt.x - x, dy: txt.y - y } : { k: 'tulis', x, y, p }; return; }
  if (t === 'isi' || t === 'gradasi') { act = { k: t, x, y, p }; return; }
  if (t === 'pena' && shape !== 'bebas') {
    const id = shp && hitShape(shp, x, y, 1 / eng.view.s, e.pointerType !== 'mouse');
    act = id ? { k: 'ubah', id, from: { s: copyShape(shp), x, y } } : { k: 'baru', x, y, p }; ring(p, e); return;
  }
  const c = cfg(), color = hexRGB(state.a);
  rec.track(t, state.a, x, y); if (eng.begin(t, x, y, { color, size: c.size, opacity: c.op / 100, pressure: press(e) })) { act = { k: 'draw' }; sound.start(t); if (!TOOLS[t].erase && (!TOOLS[t].line || state.a !== HITAM) && t !== 'hapusgaris' && t !== 'blend') used(state.a); }
  ring(p, e);
});
const ring = (p, e) => { const T = TOOLS[state.tool], touch = e.pointerType === 'touch'; if (act?.k === 'pick' || (state.tool === 'pipet' && !act && !touch)) { const c = eng.pick(...eng.toDoc(...p)); eng.cursor = { x: p[0], y: p[1], r: 0, pick: true, touch, hex: c && rgbHex(c) }; eng.paint(); return; } if (state.tool === 'isi' && !touch && $('pen').checked && act?.k !== 'pan') { eng.cursor = { x: p[0], y: p[1], r: 0, pail: true }; eng.paint(); return; } eng.cursor = T && (e.pointerType !== 'touch' || act?.k === 'draw') ? { x: p[0], y: p[1], r: cfg().size / 2, pen: true } : null; eng.paint(); };
let moveT = 0; const noisy = (e, p, q) => { sound.move(Math.hypot(p[0] - q[0], p[1] - q[1]) / Math.max(4, Math.min(60, e.timeStamp - moveT))); moveT = e.timeStamp; };
cv.addEventListener('pointermove', e => {
  const p = pos(e); const prev = pts.get(e.pointerId); if (prev) pts.set(e.pointerId, p);
  if (pinch) { if (pts.size >= 2) { const n = two(); eng.pan(n.x - pinch.x, n.y - pinch.y); eng.zoomAt(n.d / pinch.d, n.x, n.y); pinch = n; } return; }
  if (act && prev) {
    if (act.k === 'pan') eng.pan(p[0] - prev[0], p[1] - prev[1]);
    else if (act.k === 'pick') pick(...eng.toDoc(...p));
    else if (act.k === 'teks') { const [x, y] = eng.toDoc(...p); txt.x = x + act.dx; txt.y = y + act.dy; }
    else if (act.k === 'ubah') rec.track('pena', state.a, ...eng.toDoc(...p)), dragShape(shp, act.id, act.from, ...eng.toDoc(...p));
    else if (act.k === 'baru') { if (act.made || Math.hypot(p[0] - act.p[0], p[1] - act.p[1]) > 8) { if (!act.made) { placeShape(); [act.x, act.y] = eng.toDoc(...act.p); act.made = true; } if (!act.snd) { act.snd = true; sound.start('pena'); } noisy(e, p, prev); rec.track('pena', state.a, ...eng.toDoc(...p)); shp = makeShape(shape, act.x, act.y, ...eng.toDoc(...p)); } }
    else if (act.k === 'gradasi') { eng.cursor = { x: act.p[0], y: act.p[1], to: p }; eng.paint(); return; }
    else if (act.k === 'draw') { noisy(e, p, prev); const all = e.getCoalescedEvents?.() || []; rec.track(state.tool, state.a, ...eng.toDoc(...p)); for (const c of all.length ? all : [e]) eng.move(...eng.toDoc(...pos(c)), press(c)); eng.flush(); rec.mid(); }
  }
  ring(p, e);
});
const up2 = (e, cancelled) => {
  const p = pos(e); if (!pts.delete(e.pointerId)) return; if (pinch) { if (!pts.size) pinch = null; return; }
  const a = act; act = null; sound.stop(); if (!a) return;
  if (a.back) { if (!cancelled && Math.hypot(p[0] - a.p[0], p[1] - a.p[1]) < 8) { backT = e.timeStamp; setBefore(false); } return; }
  if (a.k === 'pick') {
    if (!cancelled && eng.pick(...eng.toDoc(...p))) { sound.hit('pasang'); fly(p); }
    if (e.pointerType === 'touch') { const k = eng.cursor; setTimeout(() => { if (eng.cursor === k) { eng.cursor = null; eng.paint(); } }, 650); } eng.paint(); return;
  }
  if (a.k === 'baru' && !cancelled) {   // ketuk: pasang yang lama, atau taruh bentuk ukuran sedang
    if (!a.made) { const had = shp; placeShape(); if (liftAt(...eng.toDoc(...a.p), e.pointerType !== 'mouse')) return; if (!had) { const r = Math.min(eng.vw, eng.vh) * .16 / eng.view.s, flat = shape === 'garis' || shape === 'lentur'; shp = makeShape(shape, a.x - r, flat ? a.y : a.y - r, a.x + r, flat ? a.y : a.y + r); } }
    shapeUI();
  }
  if (cancelled) {
    if (a.made) dropShape(); eng.cancel(); rec.trim(); return; }
  if (a.k === 'draw') { eng.end(); rec.trim(); }
  const far = a.p && Math.hypot(p[0] - a.p[0], p[1] - a.p[1]);
  if (a.k === 'isi' && far < 24 && !cancelled) {
    if (doubleTap(e, a.p, a)) return; rec.trim(); rec.track('isi', state.a, a.x, a.y); if (eng.fill(a.x, a.y, hexRGB(state.a))) { used(state.a); sound.hit('isi'); if (tap2) tap2.filled = true; pourT = performance.now(); if (e.pointerType === 'touch' && $('pen').checked) { const k = eng.cursor = { x: a.p[0], y: a.p[1], r: 0, pail: true, touch: true }; setTimeout(() => { if (eng.cursor === k) { eng.cursor = null; eng.paint(); } }, 520); } }
  }
  if (a.k === 'pan' && a.tap && !cancelled && Math.hypot(p[0] - a.p[0], p[1] - a.p[1]) < 8 && liftAt(...a.tap, e.pointerType !== 'mouse')) return;
  if (a.k === 'pan' && a.tap && !cancelled && far < 8) { const q = textAt(...a.tap); if (q) { liftText(q); return; } }
  if (a.k === 'pan' && !cancelled && far < 8 && !e.button && doubleTap(e, a.p, a)) return;
  if (a.k === 'x' && far < 20) { killText(a.q); return; }
  if (a.k === 'tulis' && far < 24) { const q = textAt(a.x, a.y); if (q) { liftText(q); return; } writeText(a.x, a.y); }
  if (a.k === 'gradasi') {
    eng.cursor = null; const [x, y] = eng.toDoc(...p);
    if (far < 8) toast(TIP.gradasi); else if (rec.trim(), rec.track('gradasi', state.a, a.x, a.y), rec.track('gradasi', state.a, x, y), eng.fill(a.x, a.y, hexRGB(state.a), { x, y, color: hexRGB(state.b) })) { used(state.b); used(state.a); sound.hit('gradasi'); }
  }
  if (e.pointerType === 'touch' && !eng.cursor?.pail) eng.cursor = null; if (a.k === 'baru') eng.settleView(); eng.paint();
};
cv.addEventListener('pointerup', e => up2(e)); cv.addEventListener('pointercancel', e => up2(e, true));
cv.addEventListener('pointerleave', () => { if (!act && !eng.cursor?.touch) { eng.cursor = null; eng.paint(); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  e.preventDefault(); const u = e.deltaMode ? 16 : 1;
  if (e.shiftKey) eng.pan(-(e.deltaX || e.deltaY) * u, 0); else eng.zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * u)) * (e.ctrlKey ? .01 : .0022)), ...pos(e)); ring(pos(e), e);
}, { passive: false });
function pick(x, y) { const c = eng.pick(x, y); if (c) setColor(rgbHex(c)); }

addEventListener('keydown', e => {
  if ($('editor').hidden || document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase(), ctl = e.ctrlKey || e.metaKey, typing = e.target.matches('input[type=text],select');
  if (ctl && k === 's') { e.preventDefault(); $('save').click(); return; } if (typing) return;
  if (ctl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; } if (ctl && k === 'y') { e.preventDefault(); redo(); return; }
  if (ctl || e.altKey) return;
  if (k === ' ' && !e.target.matches('button,input')) { e.preventDefault(); space = true; cv.classList.add('hand'); return; }
  if (k === '0') eng.fit(); if (k === '+' || k === '=') eng.zoomAt(1.25); if (k === '-') eng.zoomAt(.8); if (k === 'x') $('cswap').click();
  if ((k === '[' || k === ']') && TOOLS[state.tool]) { const c = cfg(); c.size = Math.min(400, Math.max(2, c.size * (k === ']' ? 1.15 : 1 / 1.15))); $('size').value = fromSize(c.size); outs(); if (eng.cursor) { eng.cursor.r = c.size / 2; eng.paint(); } }
  if (txt && ['escape', 'delete', 'backspace'].includes(k)) { e.preventDefault(); if (k === 'escape') undoText(); else killText(null); return; }
  if (shp && k === 'enter' && !e.target.matches('button')) { placeShape(); return; } if (shp && ['escape', 'delete', 'backspace'].includes(k)) { e.preventDefault(); if (k !== 'escape' && eng.lifted) { shp = null; eng.setShape(); shapeUI(); } else dropShape(); return; }
  if (k === 'v') $('before').click(); if (k === 'n') $('pen').click(); if (k === 'c') $('lines').click();
  const t = LIST.find(t => t && t[2] === k); if (t) { setTool(t[0]); if (t[0] === 'teks' && !txt) { e.preventDefault(); writeText(); } }
});
addEventListener('keyup', e => { if (e.key === ' ') { space = false; if (state.tool !== 'geser') cv.classList.remove('hand'); } });
new ResizeObserver(() => { if (cur) eng.resize(); }).observe($('stage'));

setColor(state.a); drawRecent(); refresh();

route();      // buka langsung ke game kalau alamatnya #campur-warna
