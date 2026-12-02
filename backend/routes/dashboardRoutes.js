const express = require('express');
const router = express.Router();
const c = require('../controllers/dashboardController');
const { requireRole } = require('../middleware/auth');

router.get('/karu', requireRole('karu'), c.karu);
router.get('/perawat', requireRole('perawat'), c.perawat);

module.exports = router;
