/**
 * Helper pembuatan notifikasi.
 */
const { query, queryOne } = require('../config/db');

/** Kirim notifikasi ke satu user. */
async function notifyUser(userId, { type, title, message = null, link = null }) {
  if (!userId) return;
  await query(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, ?, ?, ?, ?)`,
    [userId, type, title, message, link]
  );
}

/** Kirim notifikasi ke KARU penanggung jawab seorang perawat. */
async function notifyHeadNurseOf(nurseId, payload) {
  const row = await queryOne(
    `SELECT hn.user_id AS head_user_id
       FROM nurses n
       JOIN head_nurses hn ON hn.id = n.head_nurse_id
      WHERE n.id = ?`,
    [nurseId]
  );
  if (row && row.head_user_id) {
    await notifyUser(row.head_user_id, payload);
  }
}

module.exports = { notifyUser, notifyHeadNurseOf };
