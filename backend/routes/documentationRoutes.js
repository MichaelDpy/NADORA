const express = require('express');
const router = express.Router();
const c = require('../controllers/documentationController');

// Dapat diakses kedua peran (perawat & KARU) — dokumentasi terpusat lintas ruangan.
router.get('/patients', c.patients);
router.get('/patients/:id', c.patientInfo);
router.get('/patients/:id/sbar', c.patientSbar);
router.get('/patients/:id/interventions', c.patientInterventions);
router.get('/patients/:id/timeline', c.patientTimeline);

module.exports = router;
