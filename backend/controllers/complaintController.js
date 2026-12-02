/**
 * Controller Keluhan & Kendala.
 */
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');
const { notifyHeadNurseOf, notifyUser } = require('../utils/notify');
const { COMPLAINT_CATEGORIES } = require('../config/constants');

const CAT_KEYS = COMPLAINT_CATEGORIES.map((c) => c.key);

/** GET /api/complaints/mine (perawat) */
async function listMine(req, res) {
  const nurseId = req.session.user.nurse_id;
  const data = await query('SELECT * FROM complaints WHERE nurse_id = ? ORDER BY created_at DESC', [nurseId]);
  res.json({ data });
}

/** GET /api/complaints (KARU) */
async function listUnit(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { status, category } = req.query;
  let sql = `
    SELECT co.*, un.full_name AS nurse_name, n.unit
      FROM complaints co JOIN nurses n ON n.id = co.nurse_id JOIN users un ON un.id = n.user_id
     WHERE n.head_nurse_id = ?`;
  const params = [headId];
  if (status)   { sql += ' AND co.status = ?'; params.push(status); }
  if (category) { sql += ' AND co.category = ?'; params.push(category); }
  sql += " ORDER BY FIELD(co.status,'baru','diproses','selesai'), co.created_at DESC";
  res.json({ data: await query(sql, params) });
}

/** GET /api/complaints/:id */
async function getOne(req, res) {
  const u = req.session.user;
  const row = await queryOne(
    `SELECT co.*, un.full_name AS nurse_name, n.head_nurse_id
       FROM complaints co JOIN nurses n ON n.id = co.nurse_id JOIN users un ON un.id = n.user_id
      WHERE co.id = ?`, [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Keluhan tidak ditemukan.' });
  const allowed = (u.role === 'perawat' && row.nurse_id === u.nurse_id)
    || (u.role === 'karu' && row.head_nurse_id === u.head_nurse_id);
  if (!allowed) return res.status(403).json({ error: 'Akses ditolak.' });
  res.json({ data: row });
}

/** POST /api/complaints (perawat) */
async function create(req, res) {
  const nurseId = req.session.user.nurse_id;
  const { category, title, description, image_url, priority } = req.body;
  if (!category || !CAT_KEYS.includes(category)) return res.status(400).json({ error: 'Kategori keluhan tidak valid.' });
  if (!title || title.trim().length < 3) return res.status(400).json({ error: 'Judul keluhan wajib diisi.' });
  if (!description || description.trim().length < 10) return res.status(400).json({ error: 'Penjelasan keluhan minimal 10 karakter.' });

  const r = await query(
    `INSERT INTO complaints (nurse_id, category, title, description, image_url, priority)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [nurseId, category, title, description, image_url || null,
     ['rendah', 'sedang', 'tinggi'].includes(priority) ? priority : 'sedang']
  );
  await logAudit(req, { action: 'create', entity: 'complaints', entityId: r.insertId });
  await notifyHeadNurseOf(nurseId, {
    type: 'keluhan', title: 'Keluhan baru dari perawat',
    message: `${req.session.user.full_name}: ${title}`, link: '/karu/keluhan.html',
  });
  res.status(201).json({ message: 'Keluhan terkirim.', id: r.insertId });
}

/** POST /api/complaints/:id/respond (KARU) body {status, karu_response} */
async function respond(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { status, karu_response } = req.body;
  if (!['diproses', 'selesai'].includes(status)) return res.status(400).json({ error: 'Status tidak valid.' });
  const row = await queryOne(
    `SELECT co.*, n.head_nurse_id, n.user_id AS nurse_user_id
       FROM complaints co JOIN nurses n ON n.id = co.nurse_id WHERE co.id = ?`, [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Keluhan tidak ditemukan.' });
  if (row.head_nurse_id !== headId) return res.status(403).json({ error: 'Bukan keluhan di unit Anda.' });

  await query('UPDATE complaints SET status=?, karu_response=?, handled_by=?, handled_at=NOW() WHERE id=?',
    [status, karu_response || row.karu_response, headId, row.id]);
  await logAudit(req, { action: 'update', entity: 'complaints', entityId: row.id, detail: status });
  await notifyUser(row.nurse_user_id, {
    type: 'keluhan', title: `Keluhan Anda ${status}`,
    message: 'KARU memberikan tanggapan atas keluhan Anda.', link: '/perawat/keluhan.html',
  });
  res.json({ message: 'Tanggapan tersimpan.' });
}

/** DELETE /api/complaints/:id (KARU) — hapus keluhan. */
async function remove(req, res) {
  const headId = req.session.user.head_nurse_id;
  const row = await queryOne(
    `SELECT co.id FROM complaints co JOIN nurses n ON n.id = co.nurse_id
      WHERE co.id = ? AND n.head_nurse_id = ?`, [req.params.id, headId]);
  if (!row) return res.status(404).json({ error: 'Keluhan tidak ditemukan.' });
  await query('DELETE FROM complaints WHERE id = ?', [row.id]);
  await logAudit(req, { action: 'delete', entity: 'complaints', entityId: row.id, detail: 'Dihapus oleh KARU' });
  res.json({ message: 'Keluhan dihapus.' });
}

module.exports = { listMine, listUnit, getOne, create, respond, remove };
