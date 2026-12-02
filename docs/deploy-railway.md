# Panduan Deploy NURSINGCARE ke Railway

Railway menjalankan server Express apa adanya dan menyediakan MySQL dalam satu proyek, sehingga aplikasi ini bisa online dengan sedikit konfigurasi. Panduan ini mengasumsikan kode sudah di-push ke GitHub (lihat bagian akhir).

---

## Ringkasan Alur

1. Push repo ke GitHub.
2. Buat proyek Railway dari repo tersebut.
3. Tambahkan database MySQL di proyek yang sama.
4. Set variabel lingkungan (terutama `DATABASE_URL` dan `AUTO_MIGRATE`).
5. Railway build & deploy → tabel + data demo terbuat otomatis saat start.
6. Generate domain → buka website.

---

## Langkah Detail

### 1. Buat proyek dari GitHub
- Masuk ke <https://railway.app> (login dengan GitHub).
- **New Project → Deploy from GitHub repo →** pilih repo NURSINGCARE.
- Railway mendeteksi Node.js otomatis (Nixpacks), menjalankan `npm install` lalu `npm start`.

> Jika package.json **tidak** berada di root repo (mis. repo Anda berisi folder `nursingcare/`), buka **service → Settings → Root Directory** dan isi `nursingcare`.

### 2. Tambahkan database MySQL
- Di dalam proyek: **New → Database → Add MySQL**.
- Railway membuat service MySQL bernama **MySQL** beserta variabel koneksinya (`MYSQL_URL`, dll).

### 3. Set variabel lingkungan pada service aplikasi
Buka **service aplikasi → Variables**, tambahkan:

| Variabel | Nilai | Keterangan |
|---|---|---|
| `DATABASE_URL` | `${{ MySQL.MYSQL_URL }}` | Referensi ke URL MySQL (ketik persis, termasuk `${{ }}`) |
| `AUTO_MIGRATE` | `true` | Buat tabel + isi data demo otomatis saat start pertama |
| `NODE_ENV` | `production` | Mengaktifkan cookie `secure` (HTTPS) |
| `SESSION_SECRET` | *(string acak panjang)* | Rahasia session — jangan pakai default |

Untuk membuat `SESSION_SECRET` acak, jalankan di terminal lokal:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

(Opsional) variabel jam shift & geolokasi dapat ditambahkan sesuai `.env.example`.

### 4. Deploy
- Railway otomatis build & deploy setiap kali ada perubahan.
- Pada start pertama, `AUTO_MIGRATE=true` membuat 16 tabel lalu mengisi data demo. Cek **Deploy Logs**, akan muncul:
  ```
  → Skema belum ada, membuat tabel...
  ✓ Skema tabel dibuat.
  → Database kosong, mengisi data demo...
  ✓ Seed selesai.
  ```
- Inisialisasi ini **idempoten**: pada deploy berikutnya, tabel & data yang sudah ada tidak ditimpa.

### 5. Buka website
- **service aplikasi → Settings → Networking → Generate Domain**.
- Buka URL yang muncul → halaman login NURSINGCARE.
- Masuk dengan akun demo: **karu / karu123** atau **perawat1 / perawat123**.

### 6. (Opsional) Setelah berhasil
- Ubah `AUTO_MIGRATE` menjadi `false` bila tidak ingin pengecekan inisialisasi tiap start.
- Pertimbangkan mengganti password akun demo dari dalam aplikasi.

---

## Catatan Penting

- **Session di memori:** login disimpan di memori server. Saat Railway me-redeploy (update kode), pengguna perlu login ulang. Ini normal untuk satu instance dan tidak menghilangkan data (data ada di MySQL). Untuk persistensi penuh, session store eksternal (mis. Redis) bisa ditambahkan nanti.
- **Satu instance:** jangan menaikkan replica menjadi >1 selama session masih di memori, karena sesi tidak terbagi antar-instance.
- **Biaya:** Railway memberi kredit coba-coba; penggunaan berkelanjutan memerlukan paket berbayar (Hobby). Periksa halaman pricing Railway.
- **Keamanan:** `.env` tidak ikut ke GitHub (sudah di `.gitignore`). Semua kredensial produksi diisi lewat Variables di Railway, bukan di dalam kode.

---

## Push ke GitHub (bila belum)

Dari dalam folder `nursingcare/`:
```bash
git init
git add .
git commit -m "Initial commit: NURSINGCARE"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
Pastikan `.env` **tidak** muncul di daftar `git status` (harus terabaikan oleh `.gitignore`).
