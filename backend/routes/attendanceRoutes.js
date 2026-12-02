const express = require('express');
const router = express.Router();
const c = require('../controllers/attendanceController');
const { requireRole } = require('../middleware/auth');

router.get('/today', requireRole('perawat'), c.today);
router.post('/check-in', requireRole('perawat'), c.checkIn);
router.post('/check-out', requireRole('perawat'), c.checkOut);
router.post('/leave', requireRole('perawat'), c.leave);
router.get('/mine', requireRole('perawat'), c.mine);
router.get('/monitor', requireRole('karu'), c.monitor);
router.delete('/:id', requireRole('karu'), c.remove);

module.exports = router;
