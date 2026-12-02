const express = require('express');
const router = express.Router();
const c = require('../controllers/messageController');

router.get('/contacts', c.contacts);
router.get('/thread/:userId', c.thread);
router.post('/', c.send);

module.exports = router;
