const express = require('express');
const router = express.Router();
const c = require('../controllers/auditController');

router.get('/', c.list);

module.exports = router;
