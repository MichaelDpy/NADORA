/**
 * Proteksi CSRF sederhana berbasis session token (synchronizer token pattern).
 * - Token dibuat per-session dan dikirim ke frontend lewat GET /api/csrf-token.
 * - Semua request yang mengubah data (POST/PUT/PATCH/DELETE) wajib menyertakan
 *   header `X-CSRF-Token` yang cocok dengan token di session.
 * Dikombinasikan dengan cookie SameSite=strict untuk pertahanan berlapis.
 */
const crypto = require('crypto');

function ensureToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  return req.session.csrfToken;
}

function csrfProtection(req, res, next) {
  if (!req.session) return next();
  ensureToken(req);

  const safe = ['GET', 'HEAD', 'OPTIONS'];
  if (safe.includes(req.method)) return next();

  const sent = req.get('X-CSRF-Token') || req.body._csrf;
  if (sent && sent === req.session.csrfToken) return next();

  return res.status(403).json({ error: 'Token CSRF tidak valid. Muat ulang halaman.' });
}

module.exports = { csrfProtection, ensureToken };
