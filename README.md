    # NURSINGCARE
### Integrated Nursing Supervision and Documentation System

Sistem informasi berbasis web yang mengintegrasikan **supervisi kepala ruang (KARU)** dengan **dokumentasi asuhan keperawatan (ASKEP)** oleh perawat. Dibangun dengan HTML/CSS/JavaScript murni di sisi frontend serta Node.js + Express + MySQL di sisi backend, dengan keamanan berbasis peran (RBAC).

---

## ✨ Fitur Utama

| Modul | KARU (Kepala Ruang) | Perawat |
|-------|---------------------|---------|
| **Dashboard** | Statistik + 3 grafik (tren dokumentasi, kehadiran, predikat kinerja) | Ringkasan tugas, grafik aktivitas & nilai |
| **SBAR** | Monitoring + filter + review/evaluasi | Form S-B-A-R, draft, kirim, edit, riwayat |
| **Intervensi** | Monitoring + verifikasi (setuju/revisi) | Form uraian luas, rencana vs tindakan, status revisi |
| **Absensi** | Monitoring + rekap + filter | Check-in/out, izin/sakit, rekap pribadi |
| **Jadwal Dinas** | CRUD shift, deteksi bentrok, distribusi, tukar jadwal | Lihat jadwal + ajukan tukar |
| **Penilaian Kinerja** | Form 9 aspek (skala 1–5), **skor otomatis berbobot**, riwayat | Lihat nilai, grafik, rekomendasi (read-only) |
| **Keluhan** | Baca, tanggapi, ubah status | Lapor kendala + pantau status |
| **Komunikasi** | Chat dengan perawat | Chat dengan KARU |
| **Notifikasi** | Real-time antar aktivitas | Real-time antar aktivitas |
| **Audit Trail** | Jejak semua aktivitas penting | — |

**Inovasi:** dokumentasi terpusat, monitoring real-time, penilaian kinerja otomatis & objektif, smart notification, audit trail, communication center.

---

## 🛠️ Teknologi

- **Frontend:** HTML5, CSS3 (design system sendiri), JavaScript murni (tanpa framework), Chart.js (grafik)
- **Backend:** Node.js, Express.js, REST API
- **Database:** MySQL 8.x (16 tabel relasional)
- **Keamanan:** bcrypt (hash password), express-session (cookie httpOnly + SameSite strict), proteksi CSRF, middleware RBAC, rate-limit login, Helmet + Content-Security-Policy, prepared statement (anti SQL-Injection), escaping output (anti XSS), audit log.

---

## 📋 Prasyarat

1. **Node.js** v18+ — <https://nodejs.org>
2. **MySQL** 8.x yang berjalan. Opsi mudah di Windows: **XAMPP**, **Laragon**, atau MySQL Installer.    

Pastikan perintah berikut berfungsi: `node -v` dan server MySQL aktif di `localhost:3306`.

---

## 🚀 Instalasi & Menjalankan

```bash
# 1. Masuk ke folder proyek
cd nursingcare

# 2. Install dependency
npm install

# 3. Salin konfigurasi lingkungan, lalu sesuaikan user/password MySQL Anda
copy .env.example .env        # Windows
# cp .env.example .env        # Mac/Linux
#   → edit DB_USER, DB_PASSWORD sesuai MySQL Anda

# 4. Buat tabel + isi data demo (sekaligus)
npm run setup
#   atau terpisah:  npm run migrate   lalu   npm run seed

# 5. Jalankan server
npm start
```

Buka browser ke **<http://localhost:3000>** → otomatis diarahkan ke halaman login.

> Jika port 3000 dipakai, ubah `PORT` di `.env`.

### ☁️ Deploy online (Railway)

Aplikasi siap di-deploy ke **Railway** (menjalankan server + MySQL). Panduan langkah demi langkah ada di **[docs/deploy-railway.md](docs/deploy-railway.md)**. Ringkasnya: push ke GitHub → buat proyek Railway dari repo → tambah database MySQL → set `DATABASE_URL=${{ MySQL.MYSQL_URL }}`, `AUTO_MIGRATE=true`, `NODE_ENV=production`, dan `SESSION_SECRET` → generate domain. Tabel & data demo terbuat otomatis saat start pertama.

---

## 👤 Akun Demo

| Peran | ID Pengguna | Password |
|-------|-------------|----------|
| **Kepala Ruang (KARU)** | `karu` | `karu123` |
| **Perawat** | `perawat1` | `perawat123` |
| Perawat lain | `perawat2` … `perawat5` | `perawat123` |

Setelah login, sistem otomatis mengarahkan ke dashboard sesuai peran. Perawat tidak dapat membuka halaman KARU, dan sebaliknya (termasuk saat mengakses URL langsung).

---

## 🧪 Alur Pengujian yang Disarankan

1. Login sebagai **perawat1** → buat laporan **SBAR** → **Kirim ke KARU**.
2. Buat **dokumentasi Intervensi** dengan penjelasan detail → kirim.
3. Lakukan **check-in** absensi, lihat **jadwal dinas**, ajukan **tukar jadwal**, laporkan **keluhan**.
4. **Logout**, login sebagai **karu** → cek **Dashboard** (kartu & grafik terisi).
5. **Monitoring SBAR** → review laporan perawat1.
6. **Monitoring Intervensi** → setujui / minta revisi.
7. **Penilaian Kinerja** → nilai perawat1 (9 aspek) → skor akhir muncul otomatis.
8. Tangani **keluhan**, cek **absensi**, atur **jadwal**, lihat **Audit Trail**.
9. Login kembali sebagai perawat → cek **Notifikasi** & **Evaluasi Kinerja** masuk.

---

## 📁 Struktur Proyek

```
nursingcare/
├─ backend/
│  ├─ server.js            # entry point Express
│  ├─ config/              # koneksi DB, konstanta (bobot penilaian, kategori)
│  ├─ routes/              # definisi endpoint REST per modul
│  ├─ controllers/         # logika bisnis tiap fitur
│  ├─ middleware/          # auth (RBAC), csrf
│  └─ utils/               # audit log, notifikasi
├─ database/
│  ├─ schema.sql           # 16 tabel relasional
│  ├─ migrate.js           # buat database + tabel
│  └─ seed.js              # data demo (hash bcrypt)
├─ frontend/
│  ├─ login.html, css/, js/shared/
│  ├─ karu/                # 10 halaman KARU
│  ├─ perawat/             # 10 halaman perawat
│  └─ assets/
├─ docs/                   # konsep ilmiah & referensi (terpisah)
├─ .env.example
└─ package.json
```

---

## 🔐 Catatan Keamanan

- Password tidak pernah disimpan dalam bentuk teks biasa (bcrypt, 10 rounds).
- Setiap request pengubah data memerlukan token CSRF yang valid.
- Otorisasi diterapkan **berlapis**: level URL (middleware) **dan** level data (query difilter per pemilik/unit), sehingga perawat hanya dapat mengakses datanya sendiri.
- Ganti `SESSION_SECRET` dengan nilai acak panjang untuk produksi, dan aktifkan `NODE_ENV=production` agar cookie `secure` aktif (HTTPS).

---

© 2026 Kelompok NURSINGCARE — untuk keperluan akademik/inovasi pelayanan keperawatan.
