# SIGERAK

Agen cerdas deteksi gerakan pemanasan untuk siswa tunarungu (BlazePose + Random Forest + SVM).

## Struktur
- `index.html` : halaman utama (login, latihan, pustaka, progres/dasbor guru, Lab AI)
- `css/style.css` : tampilan (tema terang/gelap)
- `js/core.js` : daftar 16 gerakan, forward kinematics pose, ekstraksi 57 fitur, Random Forest, SVM RBF
- `js/app.js` : animasi stickman & kartun, kamera + BlazePose, sesi latihan, akun siswa/guru, dasbor
- `js/audio.js` : suara opsional (nada dan ucapan, bawaan mati)
- `js/api.js`, `js/config.js` : klien API dan alamat server
- `server/` : server Node.js + MySQL (`server.js`, `db-mysql.js`, `schema.sql`, `.env.example`)

## Menjalankan di VS Code
1. Pasang ekstensi **Live Server** (Ritwick Dey).
2. Klik kanan `index.html` > **Open with Live Server** (alamat `http://127.0.0.1:5500`, kamera diizinkan karena localhost).
3. Izinkan kamera. Model BlazePose diunduh dari CDN, jadi perlu internet.

Alternatif tanpa VS Code: `python3 -m http.server 8000` lalu buka `http://localhost:8000`.

## Akun contoh
- Siswa: `siswa` / `siswa123` (kata sandi minimal 6 karakter)
- Guru: `guru` / `guru123` (kode daftar guru baru: `SIGERAK-GURU`)

Akun dan riwayat disimpan di localStorage browser (belum memakai server).

## Catatan fitur
- Pengaturan (ikon roda gigi): profil, tema, ukuran teks, pilihan karakter Sigi/Rara, keluar.
- Pilihan model AI (RF + SVM / Random Forest / SVM) hanya ada di **Lab AI** (akun guru/administrator).
- Dasbor guru: filter tahun ajaran (Juli–Juni) dan pencarian nama/kode/kelas. Kode siswa (nama pengguna) tetap, riwayat tahun lama tidak hilang; siswa lama dapat didaftarkan ke tahun ajaran baru.

## Pembaruan: kode siswa, warna penilaian, rekaman kerangka

**Siswa**
- Daftar akun cukup nama, kelas, nama pengguna, dan kata sandi. **Kode siswa dimasukkan saat Masuk** (satu kode per tahun ajaran, bawaan `KELAS-2627`). Bila guru mengganti kode, siswa tinggal memakai kode baru tanpa membuat akun lagi.
- Tombol *Tentang* menjadi ikon **(?)** di halaman Latihan. Tab *Pustaka Gerakan* dan *Lab AI* tidak tampil untuk siswa.
- Stickman berwarna **hijau = benar, kuning = kurang tepat, merah = salah**, **abu-abu = belum terdeteksi**. Warna dinilai **per sendi** (13 titik BlazePose), langsung pada stickman, disertai ikon dan teks untuk penilaian keseluruhan. Sendi yang tidak terlihat kamera juga abu-abu. Dengan kamera atau video, stickman berwarna tampil besar di latar polos, dan gambar kamera menjadi kotak kecil di pojok.

**Guru**
- Dasbor Guru memuat kode siswa untuk tahun ajaran yang dipilih: salin, ganti acak, atau tulis sendiri. Tahun ajaran berbeda wajib berkode berbeda.
- Latihan guru memakai penilaian warna yang sama.
- *Pustaka Gerakan*: saklar per gerakan menentukan gerakan yang muncul untuk siswa.
- Riwayat sesi punya kolom **Rekaman** → ▶ Putar (stickman contoh dan stickman siswa berdampingan, garis waktu warna, kecepatan, ringkasan).

## Suara opsional
Pengaturan → *Suara (opsional)*: **Mati** (bawaan), **Bunyi**, atau **Bunyi + ucapan**, dengan pengatur volume. Untuk siswa pengguna alat bantu dengar. Nada pendek di rentang 400–1400 Hz, dibedakan lewat pola: **naik = benar, datar dua ketukan = kurang tepat, turun = salah**. Ada juga bunyi hitung mundur, ulangan berhasil, dan sesi selesai. Mode ucapan memakai suara bahasa Indonesia dari browser (Web Speech). Warna, tulisan, dan getar tetap aktif.

## Database MySQL (server/)

Akun, kode tahun ajaran, kelas, riwayat sesi, rekaman kerangka, dan pengaturan Pustaka/model AI disimpan di **MySQL** lewat server Node.js kecil. Browser tidak bisa terhubung langsung ke MySQL, jadi server ini perantaranya.

**Menjalankan (sekali siapkan)**
1. Pasang **Node.js LTS** dan **MySQL** (atau MariaDB/XAMPP) lalu nyalakan MySQL.
2. Buka terminal di folder `server/`:
   ```
   npm install
   copy .env.example .env        (Mac/Linux: cp .env.example .env)
   ```
3. Buka `server/.env`, isi `DB_PASSWORD` (kosongkan bila MySQL tanpa kata sandi) dan `TOKEN_SECRET` (teks acak panjang).
4. Jalankan: `npm start`. Database `sigerak` dan semua tabel dibuat otomatis.
5. Buka **http://localhost:3000**. Akun contoh: `guru / guru123` dan `siswa / siswa123` (kode siswa `KELAS-2627`). Setelah dipakai sungguhan, ubah `SEED_DEMO=false` dan ganti kata sandi akun contoh.

Web juga bisa dibuka lewat Live Server (port lain); alamat API otomatis mengarah ke `http://localhost:3000` (lihat `js/config.js`). Kamera hanya jalan di `localhost` atau HTTPS.

**Tabel**: `users`, `ta_codes` (satu kode per tahun ajaran), `enrollments` (siswa per tahun ajaran dan kelas), `session_logs`, `recordings` (13 sendi, gzip), `settings`. Skema lengkap: `server/schema.sql`.

**Keamanan**: kata sandi di-hash (scrypt) di server, sesi memakai token bertanda tangan, siswa hanya bisa membaca datanya sendiri, hanya guru yang bisa mengubah kode, pengaturan, dan menghapus akun. Untuk dipakai di internet gunakan HTTPS (mis. di belakang Nginx atau layanan hosting).

- Dasbor guru: tombol **Unduh CSV** mengunduh laporan sesi sesuai tahun ajaran, pencarian, dan siswa yang dipilih (satu baris per gerakan; pemisah titik koma, siap dibuka di Excel).

## Keamanan akun guru (CAPTCHA + verifikasi dua langkah)

Tujuannya menjaga privasi siswa: hanya guru yang terverifikasi yang bisa membuka rekaman.

- **CAPTCHA** (gambar buatan server sendiri, tanpa layanan luar) wajib saat guru **masuk** dan **mendaftar**. Sekali pakai, berlaku 5 menit, diperiksa sebelum kata sandi.
- **2FA Authenticator (TOTP, RFC 6238)**: Google Authenticator, Microsoft Authenticator, Authy, dll. Guru yang belum memasang akan diarahkan memasangnya (pindai QR atau ketik kunci) sebelum bisa memakai aplikasi. Masuk berikutnya: kata sandi + CAPTCHA, lalu kode 6 digit.
- **Kode cadangan**: 8 kode sekali pakai, ditampilkan sekali. Guru bisa membuat yang baru di Pengaturan → Keamanan akun (butuh kata sandi + kode).
- **Rekaman hanya untuk guru**: siswa (termasuk pemilik rekaman) ditolak oleh server. Guru harus lolos 2FA dalam **30 menit terakhir**; bila lewat, muncul jendela verifikasi ulang. Setiap pembukaan rekaman dicatat di tabel `audit_log`.
- **Penguncian**: 5 kali gagal (kata sandi atau kode) dalam 10 menit mengunci akun guru 10 menit. Kode TOTP yang sudah dipakai tidak bisa dipakai lagi. Sesi guru berlaku 12 jam.
- Rahasia 2FA disimpan **terenkripsi** (AES-256-GCM) dan kode cadangan **di-hash**.
- **Guru kehilangan ponsel dan kode cadangan?** Pengelola menjalankan di server: `node reset-2fa.js namaguru`; guru memasang ulang saat masuk.

Pengaturan di `server/.env` (opsional): `REQUIRE_2FA=true` (bawaan; `false` membuat 2FA opsional) dan `TOTP_KEY=` (teks acak panjang untuk mengenkripsi rahasia 2FA; jangan diganti setelah dipakai). Database lama otomatis ditambah kolom 2FA saat server dijalankan. Gunakan HTTPS saat dipakai di internet. Bila server berada di belakang proxy (Nginx dll), batas percobaan per alamat IP perlu IP asli dari proxy.

Catatan: video kamera siswa saat ini belum diunggah ke server (`vrSave` di `js/app.js` masih kosong). Bila nanti diisi, pasang rute unduhnya dengan jenis akses `'mfa'` seperti `/api/recordings/:id` agar tetap hanya guru yang bisa membukanya.
