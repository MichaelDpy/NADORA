/**
 * Middleware autentikasi & otorisasi berbasis peran (RBAC).
 */

/** Wajib sudah login. Menolak akses jika tidak ada session user. */
function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  // Untuk request API → JSON 401; untuk halaman → redirect ke login.
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(401).json({ error: 'Belum login atau sesi berakhir.' });
  }
  return res.redirect('/login.html');
}

/**
 * Membatasi akses berdasarkan peran.
 * Contoh: requireRole('karu')  atau requireRole('perawat')
 */
function requireRole(...allowed) {
  return (req, res, next) => {
    const user = req.session && req.session.user;
    if (!user) {
      if (req.originalUrl.startsWith('/api/')) {
        return res.status(401).json({ error: 'Belum login.' });
      }
      return res.redirect('/login.html');
    }
    if (!allowed.includes(user.role)) {
      if (req.originalUrl.startsWith('/api/')) {
        return res.status(403).json({ error: 'Akses ditolak untuk peran Anda.' });
      }
      return res.status(403).sendFile(require('path').join(__dirname, '..', '..', 'frontend', '403.html'));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
