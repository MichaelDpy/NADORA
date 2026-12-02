const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, logout, me, units, register } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Batasi percobaan login untuk mencegah brute force.
const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 menit
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan login. Coba lagi dalam beberapa menit.' },
});

// Batasi pendaftaran untuk mencegah spam akun.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 jam
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak pendaftaran. Coba lagi nanti.' },
});

router.post('/login', loginLimiter, login);
router.post('/logout', requireAuth, logout);
router.get('/me', me);
router.get('/units', units);
router.post('/register', registerLimiter, register);

module.exports = router;
