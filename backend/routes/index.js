/**
 * Agregator seluruh route API /api/*
 */
const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../middleware/auth');
const { query } = require('../config/db');

// Token CSRF untuk frontend.
router.get('/csrf-token', (req, res) => {
  res.json({ csrfToken: req.session.csrfToken });
});

// Diagnosa koneksi database & kesiapan data (untuk memeriksa deployment).
router.get('/health', async (req, res) => {
  try {
    const rows = await query('SELECT COUNT(*) AS n FROM users');
    res.json({
      ok: true,
      db: 'terhubung',
      usersCount: rows[0].n,
      ready: rows[0].n > 0,
      hint: rows[0].n > 0
        ? 'Data siap. Coba login: karu / karu123'
        : 'Database kosong — seed belum berjalan. Lihat Deploy Logs Railway.',
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      db: 'gagal',
      error: err.code || err.message,
      hint: 'Periksa variabel DATABASE_URL pada service aplikasi di Railway.',
    });
  }
});

// --- Modul route ---
router.use('/auth', require('./authRoutes'));
router.use('/dashboard', requireAuth, require('./dashboardRoutes'));
router.use('/patients', requireAuth, require('./patientRoutes'));
router.use('/documentation', requireAuth, require('./documentationRoutes'));
router.use('/sbar', requireAuth, require('./sbarRoutes'));
router.use('/interventions', requireAuth, require('./interventionRoutes'));
router.use('/attendance', requireAuth, require('./attendanceRoutes'));
router.use('/schedules', requireAuth, require('./scheduleRoutes'));
router.use('/complaints', requireAuth, require('./complaintRoutes'));
router.use('/assessments', requireAuth, require('./assessmentRoutes'));
router.use('/notifications', requireAuth, require('./notificationRoutes'));
router.use('/messages', requireAuth, require('./messageRoutes'));
router.use('/nurses', requireAuth, requireRole('karu'), require('./nurseRoutes'));
router.use('/audit', requireAuth, requireRole('karu'), require('./auditRoutes'));
router.use('/profile', requireAuth, require('./profileRoutes'));

module.exports = router;
