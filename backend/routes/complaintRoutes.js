const express = require('express');
const router = express.Router();
const c = require('../controllers/complaintController');
const { requireRole } = require('../middleware/auth');

router.get('/mine', requireRole('perawat'), c.listMine);
router.get('/', requireRole('karu'), c.listUnit);
router.get('/:id', c.getOne);
router.post('/', requireRole('perawat'), c.create);
router.post('/:id/respond', requireRole('karu'), c.respond);
router.delete('/:id', requireRole('karu'), c.remove);

module.exports = router;
