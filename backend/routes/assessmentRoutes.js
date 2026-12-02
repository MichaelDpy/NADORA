const express = require('express');
const router = express.Router();
const c = require('../controllers/assessmentController');
const { requireRole } = require('../middleware/auth');

router.get('/config', c.config);
router.get('/mine', requireRole('perawat'), c.mine);
router.get('/nurse/:nurseId', requireRole('karu'), c.byNurse);
router.get('/:id', c.getOne);
router.post('/', requireRole('karu'), c.create);

module.exports = router;
