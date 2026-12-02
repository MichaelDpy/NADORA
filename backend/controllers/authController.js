/**
 * Controller Autentikasi: login, logout, info user aktif.
 */
const bcrypt = require('bcryptjs');
const { pool, query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');

/** POST /api/auth/login  { username, password } */
async function login(req, res) {
  try {
    const username = (req.body.username || '').trim();
    const password = req.body.password || '';

    if (!username || !password) {
      return res.status(400).json({ error: 'ID pengguna dan password wajib diisi.' });
    }

    const user = await queryOne(
      `SELECT u.id, u.username, u.password_hash, u.full_name, u.email, u.phone,
              u.photo_url, u.is_active, r.name AS role
         FROM users u
         JOIN roles r ON r.id = u.role_id
        WHERE u.username = ?`,
      [username]
    );

    // Pesan seragam untuk mencegah enumerasi akun.
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'ID pengguna atau password salah.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'ID pengguna atau password salah.' });
    }

    // Ambil profil peran (id perawat / kepala ruang) untuk otorisasi data.
    let profile = { nurse_id: null, head_nurse_id: null, unit: null };
    if (user.role === 'perawat') {
      const n = await queryOne('SELECT id, unit FROM nurses WHERE user_id = ?', [user.id]);
      if (n) { profile.nurse_id = n.id; profile.unit = n.unit; }
    } else if (user.role === 'karu') {
      const h = await queryOne('SELECT id, unit FROM head_nurses WHERE user_id = ?', [user.id]);
      if (h) { profile.head_nurse_id = h.id; profile.unit = h.unit; }
    }

    // Regenerasi session untuk mencegah session fixation.
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Gagal membuat sesi.' });
      req.session.user = {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        photo_url: user.photo_url,
        role: user.role,
        nurse_id: profile.nurse_id,
        head_nurse_id: profile.head_nurse_id,
        unit: profile.unit,
      };
      query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]).catch(() => {});
      logAudit(req, { action: 'login', entity: 'users', entityId: user.id, detail: 'Berhasil login' });

      return res.json({
        message: 'Login berhasil',
        user: req.session.user,
        redirect: user.role === 'karu' ? '/karu/dashboard.html' : '/perawat/dashboard.html',
      });
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ error: 'Terjadi kesalahan server.' });
  }
}

/** POST /api/auth/logout */
async function logout(req, res) {
  const user = req.session.user;
  if (user) logAudit(req, { action: 'logout', entity: 'users', entityId: user.id });
  req.session.destroy(() => {
    res.clearCookie('nc.sid');
    res.json({ message: 'Logout berhasil', redirect: '/login.html' });
  });
}

/** GET /api/auth/me */
async function me(req, res) {
  if (!req.session.user) return res.status(401).json({ error: 'Belum login.' });
  res.json({ user: req.session.user });
}

/** GET /api/auth/units — daftar unit/ruangan untuk pendaftaran (publik). */
async function units(req, res) {
  try {
    const rows = await query(
      `SELECT hn.unit, u.full_name AS karu_name
         FROM head_nurses hn JOIN users u ON u.id = hn.user_id
        ORDER BY hn.unit`
    );
    res.json({ data: rows });
  } catch (err) {
    console.error('Units error:', err.message);
    res.status(500).json({ error: 'Gagal memuat daftar unit.' });
  }
}

/**
 * POST /api/auth/register — pendaftaran mandiri untuk publik.
 * Akun yang dibuat SELALU berperan 'perawat' (peran KARU tidak bisa didaftarkan sendiri).
 */
async function register(req, res) {
  try {
    const full_name = (req.body.full_name || '').trim();
    const username = (req.body.username || '').trim().toLowerCase();
    const password = req.body.password || '';
    const unit = (req.body.unit || '').trim();

    if (!full_name || full_name.length < 3) return res.status(400).json({ error: 'Nama lengkap minimal 3 karakter.' });
    if (!/^[a-z0-9_.]{4,30}$/.test(username)) return res.status(400).json({ error: 'ID pengguna 4–30 karakter: huruf kecil, angka, titik, atau garis bawah.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password minimal 6 karakter.' });
    if (!unit) return res.status(400).json({ error: 'Unit/ruangan wajib dipilih.' });

    const head = await queryOne('SELECT id FROM head_nurses WHERE unit = ? LIMIT 1', [unit]);
    if (!head) return res.status(400).json({ error: 'Unit/ruangan tidak valid.' });

    const dup = await queryOne('SELECT id FROM users WHERE username = ?', [username]);
    if (dup) return res.status(409).json({ error: 'ID pengguna sudah dipakai. Silakan pilih yang lain.' });

    const role = await queryOne("SELECT id FROM roles WHERE name = 'perawat'");
    if (!role) return res.status(500).json({ error: 'Konfigurasi peran tidak ditemukan.' });

    const hash = await bcrypt.hash(password, 10);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [u] = await conn.execute(
        'INSERT INTO users (username, password_hash, role_id, full_name) VALUES (?, ?, ?, ?)',
        [username, hash, role.id, full_name]
      );
      await conn.execute(
        'INSERT INTO nurses (user_id, unit, head_nurse_id, join_date) VALUES (?, ?, ?, CURDATE())',
        [u.insertId, unit, head.id]
      );
      await conn.commit();
      await logAudit(req, { action: 'create', entity: 'users', entityId: u.insertId, detail: 'Registrasi mandiri (perawat)' });
      res.status(201).json({ message: 'Pendaftaran berhasil. Silakan login.', redirect: '/login.html' });
    } catch (e) {
      await conn.rollback();
      console.error('Register tx error:', e.message);
      res.status(500).json({ error: 'Gagal menyimpan akun. Coba lagi.' });
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ error: 'Terjadi kesalahan server.' });
  }
}

module.exports = { login, logout, me, units, register };
