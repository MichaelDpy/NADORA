# Laporan Audit QA — NADORA (Putaran 1)

Audit & perbaikan langsung terhadap source code. Fokus putaran ini: error yang membuat fitur tidak berfungsi, rebranding, waktu WIB, dan pendaftaran publik.

## Ringkasan Temuan & Perbaikan

| # | Temuan | Prioritas | Penyebab | Perbaikan | File |
|---|--------|-----------|----------|-----------|------|
| 1 | Tombol **Batal/Tutup** (ghost/putih) tidak merespons klik | **Critical** | `Content-Security-Policy` memblokir event handler inline (`onclick="..."`) karena `script-src-attr` default mewarisi `script-src` tanpa `unsafe-inline` | Menambahkan `scriptSrcAttr: ["'unsafe-inline'"]` pada Helmet CSP (mengizinkan handler atribut, tetap memblokir `<script>` inline → proteksi XSS terjaga) | `backend/server.js` |
| 2 | Nama produk masih **NURSINGCARE** | High | Branding lama | Rebranding menyeluruh ke **NADORA** (34 file: judul, sidebar, login, footer, server log, docs, package.json) | seluruh `frontend/`, `backend/server.js`, `docs/`, `README.md`, `package.json` |
| 3 | Jam tidak sesuai **WIB** (server Railway = UTC) | High | `new Date().toISOString()` menghasilkan UTC; `NOW()`/`CURRENT_TIMESTAMP` memakai zona server (UTC) | Helper waktu WIB (`utils/time.js`); `SET time_zone='+07:00'` pada setiap koneksi MySQL; `process.env.TZ='Asia/Jakarta'`; absensi/dashboard/seed memakai WIB | `backend/utils/time.js`, `backend/config/db.js`, `backend/controllers/attendanceController.js`, `backend/controllers/dashboardController.js`, `database/seed.js`, `database/init.js`, `backend/server.js` |
| 4 | Belum ada **pendaftaran akun publik** | High (permintaan) | Fitur belum ada | Endpoint `POST /api/auth/register` + `GET /api/auth/units` (rate-limited, role dipaksa `perawat`, transaksi, hash bcrypt, cek unik); halaman `register.html` + `register.js`; tautan dari login | `backend/controllers/authController.js`, `backend/routes/authRoutes.js`, `frontend/register.html`, `frontend/js/register.js`, `frontend/login.html` |

## Pengujian yang Dilakukan

- **Syntax check** seluruh file yang diubah → lolos.
- **Boot server** lokal → berjalan, log menampilkan "NADORA".
- **Header CSP** → `script-src-attr 'unsafe-inline'` aktif (tombol inline kini berfungsi), `script-src` tetap ketat.
- **Helper WIB** → `nowSql()` menghasilkan waktu UTC+7 yang benar.
- **Route baru** `/register.html` (200), `/api/health`, `/api/auth/units` terdaftar.
- Pengujian alur penuh yang menyentuh database (register, login, seed) dilakukan di lingkungan Railway yang memiliki MySQL (lokal tidak ada MySQL).

## Belum Dikerjakan (Fase Berikutnya)

Fitur besar dari prompt QA yang memerlukan pembangunan modul baru (akan dikerjakan sebagai fase lanjutan):

- **B. Integrasi dokumentasi bersama** — SBAR & intervensi dapat dilihat seluruh perawat di ruangan yang sama + KARU; halaman "Monitoring Dokumentasi Pasien"; halaman detail pasien (tab Informasi, SBAR, Intervensi, Timeline); mekanisme revisi/addendum dengan riwayat.
- **D. Nursing Handover** — serah terima antarshift berbasis data SBAR/intervensi, dengan status & konfirmasi penerimaan.

Pendekatan "ruangan" akan memakai kolom `unit` + relasi `head_nurse_id` yang sudah ada (tanpa tabel `rooms` baru), dengan validasi akses di backend.
