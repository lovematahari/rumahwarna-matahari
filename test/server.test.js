import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const dir = process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-')); process.env.PORT = '0';
const { server } = await import('../server.js'); if (!server.listening) await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}/`;
after(() => { server.close(); server.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });

const client = () => { let sid = ''; return async (p, method = 'GET', data, headers = {}) => {
  const r = await fetch(base + 'api/' + p, { method, headers: { cookie: sid, ...(data ? { 'content-type': 'application/json' } : {}), ...headers }, body: data && JSON.stringify(data) });
  const c = r.headers.get('set-cookie'); if (c) sid = c.split(';')[0]; return { status: r.status, cookie: c, body: /json/.test(r.headers.get('content-type')) ? await r.json() : Buffer.from(await r.arrayBuffer()) }; }; };
const png = Buffer.from([137, 80, 78, 71, 1, 2]).toString('base64'), jpg = Buffer.from([255, 216, 255, 9]).toString('base64');
const work = { title: 'Rumah', w: 20, h: 10, gap: 0, line: png, color: png, thumb: jpg };
const A = client(), B = client();

test('daftar, simpan, buka, ubah, hapus', async () => {
  assert.equal((await A('works')).status, 401);
  assert.equal((await A('register', 'POST', { email: 'a@contoh.id', password: 'pendek' })).status, 400);
  const r = await A('register', 'POST', { name: 'Ana', email: 'A@contoh.id', password: 'rahasia123' }); assert.equal(r.status, 200); assert.match(r.cookie, /HttpOnly; SameSite=Lax/);
  assert.equal((await A('register', 'POST', { email: 'a@contoh.id', password: 'rahasia123' })).status, 409);
  const { id } = (await A('works', 'POST', work)).body;
  assert.equal((await A(`works/${id}/line`)).body.toString('base64'), png);
  assert.equal((await A('works/' + id, 'PUT', { ...work, title: 'Baru' })).status, 200);
  assert.equal((await A('works')).body.works[0].title, 'Baru');
  assert.equal((await A('works', 'POST', { ...work, line: 'eHg=' })).status, 400);

  // akun lain tidak bisa melihat, mengubah, atau menghapus
  await B('register', 'POST', { email: 'b@contoh.id', password: 'rahasia123' });
  assert.equal((await B('works')).body.works.length, 0);
  assert.equal((await B(`works/${id}/color`)).status, 404); assert.equal((await B('works/' + id, 'PUT', work)).status, 404); assert.equal((await B('works/' + id, 'DELETE')).status, 404);

  assert.equal((await A('works/' + id, 'DELETE')).status, 200); assert.equal((await A('works')).body.works.length, 0);
  await A('logout', 'POST'); assert.equal((await A('works')).status, 401);
});
test('masuk salah ditolak dan dibatasi; situs lain ditolak; berkas di luar public tertutup', async () => {
  assert.equal((await A('logout', 'POST', undefined, { origin: 'https://jahat.example' })).status, 403);
  let s; for (let i = 0; i < 12; i++) s = (await A('login', 'POST', { email: 'a@contoh.id', password: 'salahsalah' })).status; assert.equal(s, 429);
  assert.equal((await fetch(base + '..%2fserver.js')).status, 404); assert.equal((await fetch(base)).status, 200);
});
