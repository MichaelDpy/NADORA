/**
 * NADORA - Server utama (Node.js + Express)
 */
// Zona waktu default proses → WIB (Asia/Jakarta).
process.env.TZ = process.env.TZ || 'Asia/Jakarta';

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const cookieParser = require('cookie-parser');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { requireRole } = require('./middleware/auth');
const { csrfProtection } = require('./middleware/csrf');
const apiRoutes = require('./routes');

const app = express();
const FRONTEND = path.join(__dirname, '..', 'frontend');
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);

// --- Keamanan header (Helmet + CSP) ---
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        // Izinkan event handler inline (onclick dsb) — TIDAK mengizinkan <script> inline,
        // sehingga proteksi XSS tetap terjaga (semua output di-escape).
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// --- Session (cookie httpOnly + SameSite strict) ---
app.use(
  session({
    name: 'nc.sid',
    secret: process.env.SESSION_SECRET || 'nursingcare-dev-secret',
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'strict',
      secure: isProd,
      maxAge: 1000 * 60 * 60 * 8, // 8 jam
    },
  })
);

// --- Proteksi CSRF (membuat token & memvalidasi non-GET) ---
app.use(csrfProtection);

// --- API ---
app.use('/api', apiRoutes);

// --- Proteksi halaman berdasarkan peran (RBAC level URL) ---
// Perawat tidak bisa membuka /karu/*, KARU tidak bisa membuka /perawat/*.
app.use('/karu', requireRole('karu'), express.static(path.join(FRONTEND, 'karu')));
app.use('/perawat', requireRole('perawat'), express.static(path.join(FRONTEND, 'perawat')));

// --- Aset publik (login, css, js, gambar) ---
app.use(express.static(FRONTEND, { index: false }));

// Root → arahkan ke login.
app.get('/', (req, res) => res.redirect('/login.html'));

// 404
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  }
  res.status(404).sendFile(path.join(FRONTEND, '404.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'Terjadi kesalahan server.' });
  }
  res.status(500).send('Terjadi kesalahan server.');
});

const PORT = process.env.PORT || 3000;

async function start() {
  // Inisialisasi otomatis (buat tabel + seed bila kosong) — berjalan default.
  // Idempoten: aman diulang; set AUTO_MIGRATE=false untuk menonaktifkan.
  if (process.env.AUTO_MIGRATE !== 'false') {
    try {
      const { ensureInit } = require('../database/init');
      await ensureInit();
    } catch (err) {
      console.error('⚠ Inisialisasi database gagal:', err.message);
      // Tetap jalankan server; cek /api/health untuk diagnosa.
    }
  }

  app.listen(PORT, () => {
    console.log('='.repeat(52));
    console.log('  NADORA server berjalan');
    console.log(`  → Port: ${PORT}`);
    console.log(`  → Mode: ${isProd ? 'production' : 'development'}`);
    console.log('='.repeat(52));
  });
}

start();
