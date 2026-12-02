const express = require('express');
const router = express.Router();
const c = require('../controllers/scheduleController');
const { requireRole } = require('../middleware/auth');

router.get('/mine', requireRole('perawat'), c.mine);
router.get('/distribution', requireRole('karu'), c.distribution);
router.get('/swaps', c.listSwaps);
router.post('/swap', requireRole('perawat'), c.requestSwap);
router.post('/swaps/:id/handle', requireRole('karu'), c.handleSwap);
router.get('/', requireRole('karu'), c.listUnit);
router.post('/', requireRole('karu'), c.create);
router.put('/:id', requireRole('karu'), c.update);
router.delete('/:id', requireRole('karu'), c.remove);

module.exports = router;
