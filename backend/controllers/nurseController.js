/**
 * Controller Daftar Perawat (akses KARU) — untuk dropdown & filter.
 */
const { query, queryOne } = require('../config/db');

/** GET /api/nurses — perawat di unit KARU */
async function list(req, res) {
  const headId = req.session.user.head_nurse_id;
  const data = await query(
    `SELECT n.id, n.nip, n.unit, n.position, un.full_name, un.photo_url, un.id AS user_id
       FROM nurses n JOIN users un ON un.id = n.user_id
      WHERE n.head_nurse_id = ? AND un.is_active = 1
      ORDER BY un.full_name`, [headId]);
  res.json({ data });
}

/** GET /api/nurses/:id — ringkasan seorang perawat */
async function getOne(req, res) {
  const headId = req.session.user.head_nurse_id;
  const row = await queryOne(
    `SELECT n.id, n.nip, n.unit, n.position, n.join_date, un.full_name, un.email, un.phone, un.photo_url
       FROM nurses n JOIN users un ON un.id = n.user_id
      WHERE n.id = ? AND n.head_nurse_id = ?`, [req.params.id, headId]);
  if (!row) return res.status(404).json({ error: 'Perawat tidak ditemukan.' });
  res.json({ data: row });
}

module.exports = { list, getOne };
