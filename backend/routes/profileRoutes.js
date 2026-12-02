const express = require('express');
const router = express.Router();
const c = require('../controllers/profileController');

router.get('/', c.get);
router.put('/', c.update);
router.post('/change-password', c.changePassword);

module.exports = router;
