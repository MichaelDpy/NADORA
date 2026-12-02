/**
 * Controller Laporan SBAR.
 * Perawat: membuat, mengedit (selama belum diverifikasi), mengirim, melihat riwayat.
 * KARU: memonitor seluruh laporan perawat di unitnya, memberi catatan/evaluasi.
 */
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');
const { notifyHeadNurseOf, notifyUser } = require('../utils/notify');

const SELECT_BASE = `
  SELECT s.*, p.name AS patient_name, p.code AS patient_code, p.room AS patient_room,
         un.full_name AS nurse_name, n.unit AS nurse_unit
    FROM sbar_reports s
    JOIN patients p ON p.id = s.patient_id
    JOIN nurses n   ON n.id = s.nurse_id
    JOIN users un   ON un.id = n.user_id`;

/** GET /api/sbar/mine  — riwayat SBAR milik perawat login */
async function listMine(req, res) {
  const nurseId = req.session.user.nurse_id;
  if (!nurseId) return res.status(403).json({ error: 'Profil perawat tidak ditemukan.' });
  const { status, search } = req.query;
  let sql = SELECT_BASE + ` WHERE s.nurse_id = ?`;
  const params = [nurseId];
  if (status) { sql += ` AND s.status = ?`; params.push(status); }
  if (search) { sql += ` AND (p.name LIKE ? OR p.code LIKE ?)`; params.push(`%${search}%`, `%${search}%`); }
  sql += ` ORDER BY s.created_at DESC LIMIT 300`;
  res.json({ data: await query(sql, params) });
}

/** GET /api/sbar/monitor — monitoring untuk KARU (perawat di unitnya) */
async function listMonitor(req, res) {
  const headId = req.session.user.head_nurse_id;
  if (!headId) return res.status(403).json({ error: 'Profil kepala ruang tidak ditemukan.' });
  const { status, nurse_id, date, search } = req.query;
  let sql = SELECT_BASE + ` WHERE n.head_nurse_id = ? AND s.status <> 'draft'`;
  const params = [headId];
  if (status)   { sql += ` AND s.status = ?`; params.push(status); }
  if (nurse_id) { sql += ` AND s.nurse_id = ?`; params.push(nurse_id); }
  if (date)     { sql += ` AND DATE(s.created_at) = ?`; params.push(date); }
  if (search)   { sql += ` AND (p.name LIKE ? OR un.full_name LIKE ?)`; params.push(`%${search}%`, `%${search}%`); }
  sql += ` ORDER BY s.created_at DESC LIMIT 400`;
  res.json({ data: await query(sql, params) });
}

/** GET /api/sbar/:id */
async function getOne(req, res) {
  const row = await queryOne(SELECT_BASE + ` WHERE s.id = ?`, [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
  if (!(await canAccess(req, row))) return res.status(403).json({ error: 'Akses ditolak.' });
  res.json({ data: row });
}

/** POST /api/sbar  (perawat) — simpan draft / kirim */
async function create(req, res) {
  const nurseId = req.session.user.nurse_id;
  if (!nurseId) return res.status(403).json({ error: 'Hanya perawat yang dapat membuat SBAR.' });
  const { patient_id, situation, background, assessment, recommendation, submit } = req.body;

  const err = validateSbar({ patient_id, situation, background, assessment, recommendation });
  if (err) return res.status(400).json({ error: err });

  const status = submit ? 'submitted' : 'draft';
  const r = await query(
    `INSERT INTO sbar_reports (nurse_id, patient_id, situation, background, assessment, recommendation, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [nurseId, patient_id, situation, background, assessment, recommendation, status]
  );
  await logAudit(req, { action: 'create', entity: 'sbar_reports', entityId: r.insertId, detail: `Status ${status}` });
  if (submit) {
    await notifyHeadNurseOf(nurseId, {
      type: 'sbar', title: 'Laporan SBAR baru',
      message: `${req.session.user.full_name} mengirim laporan SBAR.`,
      link: '/karu/sbar.html',
    });
  }
  res.status(201).json({ message: submit ? 'Laporan SBAR terkirim.' : 'Draft tersimpan.', id: r.insertId });
}

/** PUT /api/sbar/:id (perawat, hanya miliknya & belum reviewed) */
async function update(req, res) {
  const nurseId = req.session.user.nurse_id;
  const row = await queryOne('SELECT * FROM sbar_reports WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
  if (row.nurse_id !== nurseId) return res.status(403).json({ error: 'Bukan laporan Anda.' });
  if (row.status === 'reviewed') return res.status(409).json({ error: 'Laporan sudah diverifikasi, tidak dapat diubah.' });

  const { patient_id, situation, background, assessment, recommendation, submit } = req.body;
  const err = validateSbar({ patient_id, situation, background, assessment, recommendation });
  if (err) return res.status(400).json({ error: err });

  const status = submit ? 'submitted' : row.status;
  await query(
    `UPDATE sbar_reports SET patient_id=?, situation=?, background=?, assessment=?, recommendation=?, status=?
      WHERE id=?`,
    [patient_id, situation, background, assessment, recommendation, status, row.id]
  );
  await logAudit(req, { action: 'update', entity: 'sbar_reports', entityId: row.id });
  if (submit && row.status === 'draft') {
    await notifyHeadNurseOf(nurseId, {
      type: 'sbar', title: 'Laporan SBAR baru',
      message: `${req.session.user.full_name} mengirim laporan SBAR.`, link: '/karu/sbar.html',
    });
  }
  res.json({ message: submit ? 'Laporan terkirim.' : 'Perubahan tersimpan.' });
}

/** POST /api/sbar/:id/review (KARU) */
async function review(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { karu_note } = req.body;
  const row = await queryOne(
    `SELECT s.*, n.head_nurse_id, n.user_id AS nurse_user_id
       FROM sbar_reports s JOIN nurses n ON n.id = s.nurse_id WHERE s.id = ?`,
    [req.params.id]
  );
  if (!row) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
  if (row.head_nurse_id !== headId) return res.status(403).json({ error: 'Bukan perawat di unit Anda.' });

  await query(
    `UPDATE sbar_reports SET status='reviewed', karu_note=?, reviewed_by=?, reviewed_at=NOW() WHERE id=?`,
    [karu_note || null, headId, row.id]
  );
  await logAudit(req, { action: 'verify', entity: 'sbar_reports', entityId: row.id, detail: 'SBAR direview' });
  await notifyUser(row.nurse_user_id, {
    type: 'sbar', title: 'SBAR Anda telah direview',
    message: 'Kepala ruang memberikan catatan pada laporan SBAR Anda.', link: '/perawat/sbar.html',
  });
  res.json({ message: 'Laporan berhasil direview.' });
}

/** DELETE /api/sbar/:id — perawat: hanya draft miliknya; KARU: boleh menghapus laporan apa pun. */
async function remove(req, res) {
  const u = req.session.user;
  const row = await queryOne('SELECT * FROM sbar_reports WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
  if (u.role === 'karu') {
    await query('DELETE FROM sbar_reports WHERE id = ?', [row.id]);
    await logAudit(req, { action: 'delete', entity: 'sbar_reports', entityId: row.id, detail: 'Dihapus oleh KARU' });
    return res.json({ message: 'Laporan SBAR dihapus.' });
  }
  if (row.nurse_id !== u.nurse_id) return res.status(403).json({ error: 'Bukan laporan Anda.' });
  if (row.status !== 'draft') return res.status(409).json({ error: 'Hanya draft yang dapat dihapus.' });
  await query('DELETE FROM sbar_reports WHERE id = ?', [row.id]);
  await logAudit(req, { action: 'delete', entity: 'sbar_reports', entityId: row.id });
  res.json({ message: 'Draft dihapus.' });
}

// --- helpers ---
function validateSbar({ patient_id, situation, background, assessment, recommendation }) {
  if (!patient_id) return 'Pasien wajib dipilih.';
  if (!situation || situation.trim().length < 5) return 'Situation wajib diisi (min. 5 karakter).';
  if (!background || background.trim().length < 5) return 'Background wajib diisi.';
  if (!assessment || assessment.trim().length < 5) return 'Assessment wajib diisi.';
  if (!recommendation || recommendation.trim().length < 5) return 'Recommendation wajib diisi.';
  return null;
}

async function canAccess(req, row) {
  const u = req.session.user;
  if (u.role === 'perawat') return row.nurse_id === u.nurse_id;
  if (u.role === 'karu') {
    const n = await queryOne('SELECT head_nurse_id FROM nurses WHERE id = ?', [row.nurse_id]);
    return n && n.head_nurse_id === u.head_nurse_id;
  }
  return false;
}

module.exports = { listMine, listMonitor, getOne, create, update, review, remove };
