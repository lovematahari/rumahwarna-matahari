# rumahwarna-matahari

Web mewarnai digital: jaga garis, blend, gradasi, zoom, upload gambar, gambar sendiri, akun, dan library pribadi.

## Versi gratis: GitHub Pages dan Supabase

1. Supabase: buat proyek, buka SQL Editor, tempel isi `supabase.sql`, klik Run.
2. Supabase: Authentication, Sign In / Providers, Email, matikan **Confirm email** (email bawaan Supabase tidak cocok untuk pengguna umum).
3. Isi `docs/js/config.js` dengan Project URL dan publishable key. Jangan pernah memakai secret atau service_role key.
4. GitHub: Settings, Pages, Deploy from a branch, `main`, folder `/docs`.

### Persetujuan akun dan admin

Pendaftar baru masuk daftar tunggu dan belum bisa menyimpan karya sampai disetujui di halaman `#admin`. Pasang dengan menjalankan ulang `supabase.sql` (akun lama tetap aktif). Lalu jadikan akunmu admin: daftar dulu di web, kemudian jalankan ini di SQL Editor dengan emailmu.

```sql
update public.members set admin = true, status = 'aktif'
where user_id = (select id from auth.users where lower(email) = lower('EMAIL-KAMU'))
returning 'berhasil jadi admin' as hasil;
```

Mencabutnya: ganti `admin = true` dengan `admin = false`. Izinnya dijaga aturan database, bukan tampilan. Mewarnai dan mengunduh tetap terbuka tanpa akun. `server.js` belum punya daftar tunggu.

Kalau `config.js` kosong, aplikasi memakai `server.js` di bawah ini.

## Menjalankan server sendiri

Butuh Node 22.13 atau lebih baru. Tidak ada paket yang perlu dipasang.

```bash
npm start
```

Buka http://localhost:3000. Tes: `npm test`.

## Memasang online

Pakai hosting yang menjalankan Node atau Docker dan punya **disk permanen** (akun dan karya disimpan di satu file SQLite).

| Variabel | Bawaan | Guna |
| --- | --- | --- |
| `PORT` | 3000 | Port server |
| `DATA_DIR` | `./data` | Folder database. Arahkan ke disk permanen dan cadangkan |
| `TRUST_PROXY` | kosong | Isi `1` kalau ada di belakang proxy HTTPS milik hosting, supaya cookie aman dan batas percobaan masuk memakai IP asli |
| `MAX_WORKS` | 200 | Batas karya per akun |

Wajib pakai HTTPS di internet. Belum ada: reset kata sandi dan verifikasi email (butuh layanan pengirim email).

## Isi

- `docs/js/engine.js` mesin gambar: peta bidang, kuas, blend, isi, undo, foto jadi sketsa
- `docs/js/corners.js` 10 pojok cozy, `docs/js/scenes.js` 10 tempat nyata, `docs/js/ohuhu.js` palet Ohuhu Honolulu 320 (warna perkiraan, bukan data resmi Ohuhu), `docs/js/cozy.js` sketsa cozy (alat garis tangannya di `docs/js/hand.js`), `docs/js/stories.js` toko bunga, lili, Pride, Temanggung, `docs/js/draw.js` alat gambarnya
- `docs/js/templates.js` sketsa bawaan. Tambah sketsa: tulis satu fungsi gambar, daftarkan di `TEMPLATES`
- `docs/js/shapes.js` bentuk garis siap pakai (garis, lentur, lingkaran, kotak, segitiga, bintang, hati)
- `docs/js/pens.js` gambar alat (pensil, marker, kuas) yang mengikuti kursor
- `docs/js/store.js` penyimpanan (server ini, atau akun Claude saat dibuka sebagai artifact)
- `docs/js/app.js` tampilan dan alat
- `server.js` akun, sesi, library

## Proses mewarnai

`docs/js/replay.js` merekam tiap langkah sebagai foto kecil (maksimal 300 per karya), memutarnya ulang, dan membuat video MP4 di peramban, dengan musik dari `sound.js`. Rekaman hanya ada di perangkat itu (IndexedDB `rw-proses`, batas sekitar 300 MB), tidak ikut ke akun. Pembuat MP4: `mp4-muxer` (MIT) di `docs/js/vendor`.

## Pintasan

F isi, G gradasi, B marker alkohol, M marker akrilik, P pensil, W cat air, A airbrush, S blend, E hapus, L pena garis, K hapus garis, T teks, N tampilkan alat, V lihat gambar kosongnya (before), C warnai garis, I pipet, H geser. `[` `]` ukuran, X tukar warna, spasi geser, 0 paskan layar, Ctrl+Z / Ctrl+Y, Ctrl+S.

## Tencent Cloud (Lighthouse atau CVM, Ubuntu)

1. Arahkan A record domain ke IP server, lalu buka port 80 dan 443 di firewall.
2. Pasang Docker, unggah folder ini, lalu di dalam foldernya:

```bash
echo "DOMAIN=warna.domainmu.com" > .env
docker compose up -d --build
```

HTTPS diurus otomatis oleh Caddy. Semua akun dan karya ada di folder `data`; cadangkan folder itu.

**Hapus** juga menghapus warna garis walau "Warnai garis" mati: mulai gosok dari garisnya, atau dari bidang yang masih kosong. Garis hitamnya tetap ada.

**Bentuk bisa dipindah lagi.** Dengan alat Pena garis (bentuk apa pun selain Bebas) atau Geser, ketuk bentuk yang sudah terpasang. Berlaku selama gambar belum ditutup; bentuk yang sebagian dihapus menjadi garis biasa, dan warna tidak ikut pindah.

**Suara** (`docs/js/sound.js`) dibuat dengan Web Audio, tanpa file: latar (enam lagu yang disusun kode, lihat `STYLE`; hujan; api unggun) dan suara tiap alat. Awalnya mati; pilihan pengguna diingat. Hanya bunyi saat gambar terbuka dan berhenti saat pindah tab.

**Beranda 3D** memakai Three.js 0.170 di `docs/js/vendor` (lisensi MIT). `house3d.js`: panggung dan rumah; `toys3d.js`: alat melayang dan kolam bola; `paint.js`: jejak dan percikan cat; `shapes3d.js`: bentuk dasar. Perangkat lambat dan pengaturan "kurangi gerakan" mendapat versi diam; tanpa WebGL tampil gambar rumah biasa. Beranda selalu putih; layar menggambar tetap mengikuti mode gelap.

**Game campur warna** punya halaman sendiri di `#campur-warna` (`mix.js` hitungan, `bowl.js` mangkuk dan adukan kuas, `game.js` tampilan). Kemiripan dihitung dengan CIEDE2000. Contoh warna dibuat dari semua resep sampai 8 tetes, yang terlalu mirip dibuang, dan tidak berulang sampai habis. Poin = persen, bonus 50 mulai 98%. Poin disimpan di peramban, dan di data akun Supabase kalau pengguna masuk; pengguna yang paham teknis bisa mengubahnya sendiri, jadi jangan dipakai untuk hadiah bernilai uang.

**Kertas melebar sendiri.** Garis, bentuk, atau teks yang lewat tepi membuat kertas bertambah, paling besar 4096 per sisi dan 7,5 juta piksel (`PAD`, `SIDE`, `AREA` di `docs/js/engine.js`; batas sisi juga ada di `supabase.sql`).
