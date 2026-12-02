/**
 * Controller Profil Pengguna (data pribadi & ganti password).
 * Catatan privasi: KARU tidak dapat membuka pengaturan akun perawat;
 * endpoint ini hanya untuk akun milik sendiri (berbasis session).
 */
const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');

/** GET /api/profile */
async function get(req, res) {
  const u = req.session.user;
  const base = await queryOne(
    'SELECT id, username, full_name, email, phone, photo_url FROM users WHERE id = ?', [u.id]);
  let extra = {};
  if (u.role === 'perawat') {
    extra = await queryOne('SELECT nip, unit, position, join_date FROM nurses WHERE user_id = ?', [u.id]) || {};
  } else if (u.role === 'karu') {
    extra = await queryOne('SELECT nip, unit, position FROM head_nurses WHERE user_id = ?', [u.id]) || {};
  }
  res.json({ data: { ...base, role: u.role, ...extra } });
}

/** PUT /api/profile — perbarui data kontak pribadi */
async function update(req, res) {
  const u = req.session.user;
  const { full_name, email, phone } = req.body;
  if (!full_name || full_name.trim().length < 2) return res.status(400).json({ error: 'Nama wajib diisi.' });
  await query('UPDATE users SET full_name=?, email=?, phone=? WHERE id=?',
    [full_name.trim(), email || null, phone || null, u.id]);
  req.session.user.full_name = full_name.trim();
  req.session.user.email = email || null;
  req.session.user.phone = phone || null;
  await logAudit(req, { action: 'update', entity: 'users', entityId: u.id, detail: 'Perbarui profil' });
  res.json({ message: 'Profil diperbarui.' });
}

/** POST /api/profile/change-password { current_password, new_password } */
async function changePassword(req, res) {
  const u = req.session.user;
  const { current_password, new_password } = req.body;
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
  const row = await queryOne('SELECT password_hash FROM users WHERE id = ?', [u.id]);
  const ok = await bcrypt.compare(current_password || '', row.password_hash);
  if (!ok) return res.status(400).json({ error: 'Password lama salah.' });
  const hash = await bcrypt.hash(new_password, 10);
  await query('UPDATE users SET password_hash=? WHERE id=?', [hash, u.id]);
  await logAudit(req, { action: 'update', entity: 'users', entityId: u.id, detail: 'Ganti password' });
  res.json({ message: 'Password berhasil diubah.' });
}

module.exports = { get, update, changePassword };
