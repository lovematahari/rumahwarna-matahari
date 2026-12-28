// Halaman admin (#admin): menyetujui, menolak, dan memblokir akun. Izinnya dijaga database (supabase.sql), halaman ini hanya tampilannya.
const NAMA = { menunggu: 'Menunggu', aktif: 'Aktif', blokir: 'Diblokir' };
const day = t => t ? new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export function createAdmin({ $, el, store, ask, toast, changed }) {
  let users = [], tab = 'menunggu', turn = 0;
  const say = m => { $('ad-note').textContent = m; $('ad-note').hidden = !m; };
  function draw() {
    const q = $('ad-find').value.trim().toLowerCase(), list = users.filter(u => u.status === tab && (!q || (u.name + ' ' + u.email).toLowerCase().includes(q)));
    for (const k in NAMA) { $('ad-n-' + k).textContent = users.filter(u => u.status === k).length; $('ad-t-' + k).checked = k === tab; }
    $('ad-list').replaceChildren(...list.map(row));
    say(list.length ? '' : q ? 'Tidak ada yang cocok dengan pencarianmu.' : { menunggu: 'Tidak ada pendaftar yang menunggu.', aktif: 'Belum ada akun aktif.', blokir: 'Tidak ada akun yang diblokir.' }[tab]);
  }
  function row(u) {
    const btn = (text, status, main) => { const b = el('button', { className: 'btn' + (main ? ' main' : ''), textContent: text }); b.setAttribute('aria-label', `${text} ${u.name}`); b.onclick = () => set(u, status, b); return b; };
    const acts = u.admin ? [el('span', { className: 'tag', textContent: 'Admin' })] : { menunggu: [btn('Setujui', 'aktif', 1), btn('Tolak', 'blokir')], aktif: [btn('Blokir', 'blokir')], blokir: [btn('Aktifkan', 'aktif')] }[u.status];
    return el('li', {}, el('div', {}, el('b', { textContent: u.name }), el('span', { textContent: u.email }), el('small', { textContent: [`Daftar ${day(u.created)}`, u.seen && `terakhir masuk ${day(u.seen)}`, `${u.works} karya`].filter(Boolean).join(' · ') })), el('div', { className: 'ad-acts' }, ...acts));
  }
  async function set(u, status, b) {
    if (status === 'blokir' && await ask(u.status === 'menunggu' ? 'Tolak pendaftar ini?' : 'Blokir akun ini?', `${u.name} (${u.email}) tidak bisa menyimpan atau membuka library. ${u.works ? 'Karyanya tidak dihapus. ' : ''}Kamu bisa mengaktifkannya lagi kapan saja.`, [['ya', u.status === 'menunggu' ? 'Tolak' : 'Blokir', 1], ['', 'Batal']]) !== 'ya') return;
    b.disabled = true;
    try { await store.setMember(u.id, status); u.status = status; toast(status === 'aktif' ? `${u.name} sekarang aktif` : `${u.name} tidak bisa memakai akunnya`); draw(); changed(users.filter(x => x.status === 'menunggu').length); }
    catch (e) { b.disabled = false; toast(e.message); }
  }
  async function load() {
    const me = ++turn; if (!store.admin) { users = []; $('ad-body').hidden = true; say(store.user ? 'Akun ini bukan admin.' : 'Masuk dulu dengan akun admin.'); return; }
    $('ad-body').hidden = false; if (!users.length) say('Memuat akun…');
    try { const u = await store.members(); if (me !== turn) return; users = u; draw(); changed(users.filter(x => x.status === 'menunggu').length); } catch (e) { if (me === turn) say('Daftar akun gagal dimuat. ' + e.message); }
  }
  for (const k in NAMA) $('ad-t-' + k).onchange = () => { tab = k; draw(); };
  $('ad-find').oninput = draw; $('ad-again').onclick = load;
  return { load };
}
