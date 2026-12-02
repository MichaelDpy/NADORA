const express = require('express');
const router = express.Router();
const c = require('../controllers/notificationController');

router.get('/', c.list);
router.get('/unread-count', c.unreadCount);
router.post('/:id/read', c.markRead);
router.post('/read-all', c.markAll);

module.exports = router;
