// Server rumahwarna-matahari. Tanpa paket tambahan: hanya modul bawaan Node 22.13 ke atas.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const ROOT = path.join(import.meta.dirname, 'docs');
const DATA = process.env.DATA_DIR || path.join(import.meta.dirname, 'data');
const PORT = +(process.env.PORT ?? 3000);
const MAX_BODY = 40e6, MAX_WORKS = +(process.env.MAX_WORKS || 200), DAYS = 30;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
fs.mkdirSync(DATA, { recursive: true });

const db = new DatabaseSync(path.join(DATA, 'rumah-warna.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS works(id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, gap INTEGER NOT NULL, updated INTEGER NOT NULL, line BLOB NOT NULL, color BLOB NOT NULL, thumb BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS works_user ON works(user, updated);`);
const q = Object.fromEntries(Object.entries({
  addUser: 'INSERT INTO users VALUES(?,?,?,?,?)', byEmail: 'SELECT * FROM users WHERE email=?',
  addSess: 'INSERT INTO sessions VALUES(?,?,?)', delSess: 'DELETE FROM sessions WHERE token=?', purge: 'DELETE FROM sessions WHERE expires<?',
  sess: 'SELECT u.id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?',
  list: 'SELECT id,title,w,h,gap,updated FROM works WHERE user=? ORDER BY updated DESC', count: 'SELECT count(*) n FROM works WHERE user=?',
  add: 'INSERT INTO works(title,w,h,gap,updated,line,color,thumb,id,user) VALUES(?,?,?,?,?,?,?,?,?,?)',
  put: 'UPDATE works SET title=?,w=?,h=?,gap=?,updated=?,line=?,color=?,thumb=? WHERE id=? AND user=?',
  rename: 'UPDATE works SET title=? WHERE id=? AND user=?', del: 'DELETE FROM works WHERE id=? AND user=?',
  line: 'SELECT line b FROM works WHERE id=? AND user=?', color: 'SELECT color b FROM works WHERE id=? AND user=?', thumb: 'SELECT thumb b FROM works WHERE id=? AND user=?',
}).map(([k, s]) => [k, db.prepare(s)]));

class Fail extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const kdf = promisify(scrypt), sha = s => createHash('sha256').update(s).digest('hex');
const hash = async (p, salt = randomBytes(16).toString('hex')) => `${salt}:${(await kdf(p, salt, 64)).toString('hex')}`;
const same = async (p, stored) => timingSafeEqual(Buffer.from(await hash(p, stored.split(':')[0])), Buffer.from(stored));
const DUMMY = await hash('x');

// Batasi percobaan masuk: 10 kali per 10 menit untuk tiap alamat IP dan tiap email.
const tries = new Map();
function limit(key) {
  const now = Date.now(), t = tries.get(key);
  if (!t || t.until < now) { tries.set(key, { n: 1, until: now + 6e5 }); return; }
  if (++t.n > 10) throw new Fail(429, 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.');
}
setInterval(() => { const n = Date.now(); for (const [k, t] of tries) if (t.until < n) tries.delete(k); q.purge.run(n); }, 6e5).unref();

async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Fail(415, 'Format data salah.');
  const parts = []; let n = 0;
  for await (const c of req) { if ((n += c.length) > MAX_BODY) throw new Fail(413, 'Gambar terlalu besar.'); parts.push(c); }
  let v; try { v = JSON.parse(Buffer.concat(parts)); } catch { throw new Fail(400, 'Data tidak terbaca.'); }
  if (!v || typeof v !== 'object') throw new Fail(400, 'Data tidak terbaca.');
  return v;
}
const PNG = Buffer.from([137, 80, 78, 71]), JPG = Buffer.from([255, 216, 255]);
function image(v, magic) {
  const b = typeof v === 'string' ? Buffer.from(v, 'base64') : Buffer.alloc(0);
  if (!b.subarray(0, magic.length).equals(magic)) throw new Fail(400, 'File gambar tidak valid.');
  return b;
}
const title = v => String(v ?? '').trim().slice(0, 80) || 'Tanpa judul';
function work(v) {
  const w = v.w | 0, h = v.h | 0, gap = Math.min(12, Math.max(0, v.gap | 0));
  if (w < 1 || h < 1 || w > 4096 || h > 4096) throw new Fail(400, 'Ukuran gambar tidak valid.');
  return [title(v.title), w, h, gap, Date.now(), image(v.line, PNG), image(v.color, PNG), image(v.thumb, JPG)];
}

const cookie = req => /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
const userOf = req => { const t = cookie(req); return t && q.sess.get(sha(t), Date.now()); };
function setCookie(req, res, val, age) {
  const https = TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `sid=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${https ? '; Secure' : ''}`);
}
function login(req, res, u) {
  const t = randomBytes(32).toString('hex');
  q.addSess.run(sha(t), u.id, Date.now() + DAYS * 864e5); setCookie(req, res, t, DAYS * 86400);
  return { user: { name: u.name, email: u.email } };
}

async function api(req, res, p) {
  const M = req.method;
  if (M !== 'GET') {      // tolak permintaan dari situs lain
    const o = req.headers.origin; let host; try { host = o && new URL(o).host; } catch { host = '?'; }
    if (o && host !== req.headers.host) throw new Fail(403, 'Permintaan dari situs lain ditolak.');
  }
  if (p === 'me' && M === 'GET') { const u = userOf(req); return { user: u ? { name: u.name, email: u.email } : null }; }
  if ((p === 'register' || p === 'login') && M === 'POST') {
    const v = await body(req), email = String(v.email ?? '').trim().toLowerCase(), pass = String(v.password ?? '');
    const ip = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : req.socket.remoteAddress;
    limit('ip:' + ip); if (p === 'login') limit('em:' + email);
    if (p === 'login') {
      const u = q.byEmail.get(email), ok = await same(pass.slice(0, 200), u ? u.pass : DUMMY);
      if (!u || !ok) throw new Fail(401, 'Email atau kata sandi salah.');
      tries.delete('em:' + email); return login(req, res, u);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Fail(400, 'Alamat email belum benar.');
    if (pass.length < 8 || pass.length > 200) throw new Fail(400, 'Kata sandi minimal 8 karakter.');
    const u = { id: randomUUID(), email, name: String(v.name ?? '').trim().slice(0, 40) || email.split('@')[0] }, h = await hash(pass);
    if (q.byEmail.get(email)) throw new Fail(409, 'Email ini sudah terdaftar. Silakan masuk.');
    q.addUser.run(u.id, u.name, u.email, h, Date.now()); return login(req, res, u);
  }
  if (p === 'logout' && M === 'POST') { const t = cookie(req); if (t) q.delSess.run(sha(t)); setCookie(req, res, '', 0); return {}; }

  const u = userOf(req); if (!u) throw new Fail(401, 'Silakan masuk dulu.');
  const [root, id, part] = p.split('/'); if (root !== 'works') throw new Fail(404, 'Tidak ditemukan.');
  if (!id) {
    if (M === 'GET') return { works: q.list.all(u.id) };
    if (M === 'POST') {
      if (q.count.get(u.id).n >= MAX_WORKS) throw new Fail(409, `Library penuh (${MAX_WORKS} gambar). Hapus beberapa dulu.`);
      const nid = randomUUID(); q.add.run(...work(await body(req)), nid, u.id); return { id: nid };
    }
  } else if (part && M === 'GET' && ['line', 'color', 'thumb'].includes(part)) {
    const r = q[part].get(id, u.id); if (!r) throw new Fail(404, 'Gambar tidak ditemukan.');
    res.setHeader('Content-Type', part === 'thumb' ? 'image/jpeg' : 'image/png'); res.setHeader('Cache-Control', 'private, no-cache');
    return Buffer.from(r.b);
  } else if (!part) {
    let r;
    if (M === 'PUT') r = q.put.run(...work(await body(req)), id, u.id);
    else if (M === 'PATCH') r = q.rename.run(title((await body(req)).title), id, u.id);
    else if (M === 'DELETE') r = q.del.run(id, u.id);
    if (r) { if (!r.changes) throw new Fail(404, 'Gambar tidak ditemukan.'); return { id }; }
  }
  throw new Fail(405, 'Aksi tidak dikenal.');
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
export const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin');
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      const out = await api(req, res, url.pathname.slice(5));
      if (Buffer.isBuffer(out)) return res.end(out);
      res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); return res.end(JSON.stringify(out));
    }
    let file; try { file = path.join(ROOT, decodeURIComponent(url.pathname)); } catch { throw new Fail(400, 'Alamat salah.'); }
    if (url.pathname === '/') file = path.join(ROOT, 'index.html');
    if (!file.startsWith(ROOT + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Fail(404, 'Halaman tidak ditemukan.');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    if (res.headersSent) return res.destroy();
    if (e.code === 413) res.setHeader('Connection', 'close');
    res.statusCode = e instanceof Fail ? e.code : 500; res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: e instanceof Fail ? e.message : 'Ada gangguan di server. Coba lagi.' }));
  }
});
server.listen(PORT, () => console.log(`rumahwarna-matahari jalan di http://localhost:${server.address().port}`));
