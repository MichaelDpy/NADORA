/**
 * Controller Autentikasi: login, logout, info user aktif.
 */
const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../config/db');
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

module.exports = { login, logout, me };
