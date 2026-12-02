/**
 * Controller Notifikasi.
 */
const { query } = require('../config/db');

async function list(req, res) {
  const userId = req.session.user.id;
  const onlyUnread = req.query.unread === '1';
  let sql = 'SELECT * FROM notifications WHERE user_id = ?';
  const params = [userId];
  if (onlyUnread) sql += ' AND is_read = 0';
  sql += ' ORDER BY created_at DESC LIMIT 50';
  res.json({ data: await query(sql, params) });
}

async function unreadCount(req, res) {
  const userId = req.session.user.id;
  const rows = await query('SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  res.json({ count: rows[0].total });
}

async function markRead(req, res) {
  const userId = req.session.user.id;
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, userId]);
  res.json({ message: 'Notifikasi ditandai dibaca.' });
}

async function markAll(req, res) {
  const userId = req.session.user.id;
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  res.json({ message: 'Semua notifikasi ditandai dibaca.' });
}

module.exports = { list, unreadCount, markRead, markAll };
