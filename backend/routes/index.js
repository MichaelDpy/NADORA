/**
 * Agregator seluruh route API /api/*
 */
const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../middleware/auth');

// Token CSRF untuk frontend.
router.get('/csrf-token', (req, res) => {
  res.json({ csrfToken: req.session.csrfToken });
});

// --- Modul route ---
router.use('/auth', require('./authRoutes'));
router.use('/dashboard', requireAuth, require('./dashboardRoutes'));
router.use('/patients', requireAuth, require('./patientRoutes'));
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
