const express = require('express');
const router = express.Router();
const c = require('../controllers/nurseController');

router.get('/', c.list);
router.get('/:id', c.getOne);

module.exports = router;
