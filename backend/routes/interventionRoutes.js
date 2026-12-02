const express = require('express');
const router = express.Router();
const c = require('../controllers/interventionController');
const { requireRole } = require('../middleware/auth');

router.get('/mine', requireRole('perawat'), c.listMine);
router.get('/monitor', requireRole('karu'), c.listMonitor);
router.get('/:id', c.getOne);
router.post('/', requireRole('perawat'), c.create);
router.put('/:id', requireRole('perawat'), c.update);
router.delete('/:id', requireRole('perawat', 'karu'), c.remove);
router.post('/:id/verify', requireRole('karu'), c.verify);

module.exports = router;
