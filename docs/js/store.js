import { SUPABASE } from './config.js';

// Penyimpanan karya. Tiga cara jalan dengan antarmuka yang sama:
//  - supabase : akun email dan library di Supabase (dipakai kalau js/config.js terisi)
//  - server : server.js di proyek ini (akun email + kata sandi sendiri)
//  - claude : halaman yang dibuka sebagai artifact di claude.ai (akun Claude pengunjung)
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('Gagal membaca gambar')); r.readAsDataURL(blob); });
const getBlobURL = async url => { const r = await fetch(url); if (!r.ok) throw new Error('Gambar tidak bisa dimuat'); return URL.createObjectURL(await r.blob()); };

const saveFile = async (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

function supabaseStore({ url, key }) {
  const base = url.replace(/\/+$/, ''), KEY = 'rw-sesi', B = 'karya', PARTS = { line: 'png', color: 'png', thumb: 'jpg' };
  const PESAN = {
    invalid_credentials: 'Email atau kata sandi salah.', user_already_exists: 'Email ini sudah terdaftar. Silakan masuk.', email_exists: 'Email ini sudah terdaftar. Silakan masuk.',
    weak_password: 'Kata sandi terlalu lemah. Pakai minimal 8 karakter.', email_not_confirmed: 'Email belum dikonfirmasi. Cek kotak masukmu.', email_address_invalid: 'Alamat email belum benar.', validation_failed: 'Alamat email belum benar.',
    over_request_rate_limit: 'Terlalu banyak percobaan. Coba lagi nanti.', over_email_send_rate_limit: 'Terlalu banyak pendaftaran sekarang. Coba lagi nanti.', signup_disabled: 'Pendaftaran sedang ditutup.',
  };
  let ses = null, renewing = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const keep = s => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* sesi hanya di tab ini */ } };
  const fail = (msg, status) => Object.assign(new Error(msg), { status });
  async function raw(path, { method = 'GET', json, body, headers = {}, token } = {}) {
    const h = { apikey: key, ...headers }; if (token) h.Authorization = 'Bearer ' + token; if (json) h['Content-Type'] = 'application/json';
    try { return await fetch(base + path, { method, headers: h, body: json ? JSON.stringify(json) : body }); }
    catch { throw fail('Tidak tersambung ke penyimpanan. Cek koneksi internetmu.', 0); }
  }
  async function auth(path, json, token) {
    const r = await raw('/auth/v1/' + path, { method: 'POST', json, token }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw fail(PESAN[j.error_code] || (r.status === 429 ? PESAN.over_request_rate_limit : 'Belum berhasil. Coba lagi.'), r.status);
    return j;
  }
  function accept(j) { keep({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000, id: j.user.id, name: j.user.user_metadata?.name || j.user.email.split('@')[0], email: j.user.email }); S.user = { name: ses.name, email: ses.email }; }
  // Perbarui kunci masuk sebelum habis; satu permintaan saja, dan pakai hasil dari tab lain kalau ada.
  async function token() {
    if (!ses) throw fail('Silakan masuk dulu.', 401);
    if (ses.exp - Date.now() > 60e3) return ses.access;
    const other = read(); if (other?.id === ses.id && other.exp - Date.now() > 60e3) { ses = other; return ses.access; }
    renewing ||= auth('token?grant_type=refresh_token', { refresh_token: ses.refresh }).then(accept, e => { if (e.status >= 400 && e.status < 429) { keep(null); throw fail('Sesi habis. Silakan masuk lagi.', 401); } throw e; }).finally(() => { renewing = null; });
    await renewing; return ses.access;
  }
  async function call(path, opt = {}) {
    const r = await raw(path, { ...opt, token: await token() });
    if (!r.ok) {
      const j = await r.json().catch(() => ({})); console.warn('Supabase', r.status, j);
      if (r.status === 401) { keep(null); throw fail('Sesi habis. Silakan masuk lagi.', 401); }
      throw fail(r.status === 413 || j.statusCode === '413' ? 'Gambar terlalu besar untuk disimpan.' : 'Penyimpanan menolak permintaan. Coba lagi.', r.status);
    }
    return r;
  }
  const file = (id, ver, k) => `${ses.id}/${id}/${ver}-${k}.${PARTS[k]}`;
  const files = (id, ver) => Object.keys(PARTS).map(k => file(id, ver, k));
  const drop = prefixes => call(`/storage/v1/object/${B}`, { method: 'DELETE', json: { prefixes } }).catch(() => {});
  const row = async id => (await (await call(`/rest/v1/works?id=eq.${id}&select=ver`)).json())[0];
  // Status akun: 'aktif', 'menunggu' persetujuan admin, atau 'blokir'. Tabelnya belum dipasang = semua akun aktif seperti dulu.
  async function check() {
    if (!ses) { S.status = ''; S.admin = false; S.canSave = true; return; }
    let m; try { m = (await (await call(`/rest/v1/members?user_id=eq.${ses.id}&select=status,admin`)).json())[0] || { status: 'menunggu' }; } catch (e) { if (e.status !== 404) throw e; m = { status: 'aktif' }; }
    S.status = m.status; S.canSave = m.status === 'aktif'; S.admin = S.canSave && !!m.admin;
  }
  const S = {
    mode: 'supabase', user: null, canSave: true, status: '', admin: false, check, delay: 6000,
    async init() {
      ses = read(); if (!ses) return; S.user = { name: ses.name, email: ses.email };
      try { await token(); await check(); } catch (e) { if (e.status !== 401) throw e; S.user = null; }
    },
    async register(v) {
      const email = v.email.trim(), j = await auth('signup', { email, password: v.password, data: { name: v.name.trim().slice(0, 40) || email.split('@')[0] } });
      if (!j.access_token) throw fail('Akun dibuat. Buka email konfirmasi, lalu masuk.', 0);
      accept(j); await check();
    },
    async login(v) { accept(await auth('token?grant_type=password', { email: v.email.trim(), password: v.password })); await check(); },
    async logout() { const t = ses?.access; keep(null); S.user = null; await check(); if (t) await auth('logout?scope=local', {}, t).catch(() => {}); },
    async list() {
      const works = await (await call('/rest/v1/works?select=id,title,w,h,gap,ver,updated&order=updated.desc')).json(); if (!works.length) return [];
      const signed = await (await call(`/storage/v1/object/sign/${B}`, { method: 'POST', json: { expiresIn: 3600, paths: works.map(w => file(w.id, w.ver, 'thumb')) } })).json();
      return works.map((w, i) => ({ ...w, thumb: signed[i]?.signedURL ? base + '/storage/v1' + signed[i].signedURL : '' }));
    },
    // File baru diunggah dulu, baru datanya menunjuk ke sana. Kalau putus di tengah, versi lama tetap utuh.
    async save(id, m, f) {
      const old = id && await row(id), ver = crypto.randomUUID(); id ||= crypto.randomUUID();
      await token(); const made = files(id, ver);
      try {
        await Promise.all(Object.keys(PARTS).map(k => call(`/storage/v1/object/${B}/${file(id, ver, k)}`, { method: 'POST', body: f[k], headers: { 'Content-Type': f[k].type } })));
        await call('/rest/v1/works?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, json: { id, title: m.title.slice(0, 80), w: m.w, h: m.h, gap: m.gap, ver, updated: new Date().toISOString() } });
      } catch (e) { if (ses) drop(made); throw e; }
      if (old) drop(files(id, old.ver)); return id;
    },
    rename: (id, title) => call('/rest/v1/works?id=eq.' + id, { method: 'PATCH', json: { title } }),
    async remove(id) { const o = await row(id); await call('/rest/v1/works?id=eq.' + id, { method: 'DELETE' }); if (o) await drop(files(id, o.ver)); },
    async open(w, keys = ['line', 'color']) {      // keys: bagian yang diunduh
      const get = async k => URL.createObjectURL(await (await call(`/storage/v1/object/authenticated/${B}/${file(w.id, w.ver, k)}`)).blob());
      return Object.fromEntries(await Promise.all(keys.map(async k => [k, await get(k)])));
    },
    // Poin game ikut data akun, jadi tidak perlu tabel baru
    async getGame() { return (await (await call('/auth/v1/user')).json()).user_metadata?.game; },
    setGame: game => call('/auth/v1/user', { method: 'PUT', json: { data: { game } } }),
    // Halaman admin
    members: async () => (await call('/rest/v1/rpc/admin_users', { method: 'POST', json: {} })).json(),
    setMember: (target, new_status) => call('/rest/v1/rpc/admin_set', { method: 'POST', json: { target, new_status } }),
    waiting: async () => (await (await call('/rest/v1/members?status=eq.menunggu&select=user_id')).json()).length,
    download: saveFile,
  };
  return S;
}

function serverStore() {
  const call = async (path, method = 'GET', data) => {
    let r;
    try { r = await fetch('api/' + path, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, body: data && JSON.stringify(data) }); }
    catch { throw new Error('Tidak tersambung ke server. Cek koneksi internetmu.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Ada gangguan. Coba lagi.'); e.status = r.status; throw e; }
    return j;
  };
  const S = {
    mode: 'server', user: null, canSave: true, delay: 4000,
    async init() { S.user = (await call('me')).user; },
    async register(v) { S.user = (await call('register', 'POST', v)).user; },
    async login(v) { S.user = (await call('login', 'POST', v)).user; },
    async logout() { await call('logout', 'POST'); S.user = null; },
    async list() { return (await call('works')).works.map(w => ({ ...w, thumb: `api/works/${w.id}/thumb?v=${w.updated}` })); },
    async save(id, m, f) {
      const d = { ...m, line: await b64(f.line), color: await b64(f.color), thumb: await b64(f.thumb) };
      return (await call(id ? 'works/' + id : 'works', id ? 'PUT' : 'POST', d)).id;
    },
    rename: (id, title) => call('works/' + id, 'PATCH', { title }),
    remove: id => call('works/' + id, 'DELETE'),
    async open(w, keys = ['line', 'color']) { return Object.fromEntries(await Promise.all(keys.map(async k => [k, await getBlobURL(`api/works/${w.id}/${k}?v=${w.updated}`)]))); },
    download: saveFile,
  };
  return S;
}

function claudeStore() {
  let col, assets, downloads;
  const url = id => '/_blob/' + id;
  const drop = async ids => { for (const id of ids) if (id) await assets.delete(id).catch(() => {}); };
  const explain = e => new Error({ quota_or_state: 'Ruang simpan penuh. Hapus beberapa karya dulu.', rate_limited: 'Terlalu sering menyimpan. Tunggu sebentar.', upstream_auth: 'Sesi habis. Muat ulang halaman ini.' }[e?.code] || e?.message || 'Gagal menyimpan. Coba lagi.');
  const S = {
    mode: 'claude', user: null, canSave: false, delay: 9000,
    async init() {
      const [db, a, user, d] = await Promise.all(['db', 'assets', 'user', 'downloads'].map(n => window.claude.use(n).catch(() => null)));
      assets = a; downloads = d; const id = await user?.id().catch(() => null);
      if (db && id) { col = db.collection('data/users/' + id); S.user = { name: 'Akun Claude' }; }
      S.canSave = !!(col && assets);
    },
    async list() {
      if (!col) return [];
      return (await col.get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(w => w.lineId).sort((x, y) => y.updated - x.updated).map(w => ({ ...w, thumb: url(w.thumbId) }));
    },
    async save(id, m, f) {
      const made = [];
      try {
        for (const k of ['line', 'color', 'thumb']) made.push((await assets.upload(f[k])).id);
        id ||= crypto.randomUUID();
        const ref = col.doc(id), snap = await ref.get(), old = snap.exists ? { ...snap.data() } : null;
        await ref.set({ ...m, updated: Date.now(), lineId: made[0], colorId: made[1], thumbId: made[2] });
        if (old) drop([old.lineId, old.colorId, old.thumbId]);   // versi lama sudah diganti
        return id;
      } catch (e) { drop(made); throw explain(e); }
    },
    rename: (id, title) => col.doc(id).update({ title }),
    async remove(id) { const r = col.doc(id), s = await r.get(), o = s.exists ? { ...s.data() } : null; await r.delete(); if (o) drop([o.lineId, o.colorId, o.thumbId]); },
    async open(w, keys = ['line', 'color']) { return Object.fromEntries(await Promise.all(keys.map(async k => [k, await getBlobURL(url(w[k + 'Id']))]))); },
    async download(filename, data) {
      if (!downloads) throw new Error('Unduhan tidak tersedia di tampilan ini.');
      try { await downloads.save({ filename, data }); } catch { throw new Error('Unduhan dibatalkan.'); }
    },
  };
  return S;
}

export const store = window.claude?.use ? claudeStore() : SUPABASE.url ? supabaseStore(SUPABASE) : serverStore();
