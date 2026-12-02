/**
 * Controller Intervensi Keperawatan.
 * Membedakan RENCANA intervensi (is_plan=1) dan TINDAKAN yang sudah dilakukan.
 * KARU memverifikasi: approved / revision.
 */
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');
const { notifyHeadNurseOf, notifyUser } = require('../utils/notify');

const SELECT_BASE = `
  SELECT i.*, p.name AS patient_name, p.code AS patient_code, p.room AS patient_room,
         un.full_name AS nurse_name, n.unit AS nurse_unit
    FROM nursing_interventions i
    JOIN patients p ON p.id = i.patient_id
    JOIN nurses n   ON n.id = i.nurse_id
    JOIN users un   ON un.id = n.user_id`;

async function listMine(req, res) {
  const nurseId = req.session.user.nurse_id;
  if (!nurseId) return res.status(403).json({ error: 'Profil perawat tidak ditemukan.' });
  const { status, type, search } = req.query; // type: plan|done
  let sql = SELECT_BASE + ` WHERE i.nurse_id = ?`;
  const params = [nurseId];
  if (status) { sql += ` AND i.status = ?`; params.push(status); }
  if (type === 'plan') sql += ` AND i.is_plan = 1`;
  if (type === 'done') sql += ` AND i.is_plan = 0`;
  if (search) { sql += ` AND (p.name LIKE ? OR i.nursing_diagnosis LIKE ?)`; params.push(`%${search}%`, `%${search}%`); }
  sql += ` ORDER BY i.created_at DESC LIMIT 300`;
  res.json({ data: await query(sql, params) });
}

async function listMonitor(req, res) {
  const headId = req.session.user.head_nurse_id;
  if (!headId) return res.status(403).json({ error: 'Profil kepala ruang tidak ditemukan.' });
  const { status, nurse_id, date, search } = req.query;
  let sql = SELECT_BASE + ` WHERE n.head_nurse_id = ? AND i.status <> 'draft'`;
  const params = [headId];
  if (status)   { sql += ` AND i.status = ?`; params.push(status); }
  if (nurse_id) { sql += ` AND i.nurse_id = ?`; params.push(nurse_id); }
  if (date)     { sql += ` AND DATE(i.created_at) = ?`; params.push(date); }
  if (search)   { sql += ` AND (p.name LIKE ? OR un.full_name LIKE ?)`; params.push(`%${search}%`, `%${search}%`); }
  sql += ` ORDER BY i.created_at DESC LIMIT 400`;
  res.json({ data: await query(sql, params) });
}

async function getOne(req, res) {
  const row = await queryOne(SELECT_BASE + ` WHERE i.id = ?`, [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
  if (!(await canAccess(req, row))) return res.status(403).json({ error: 'Akses ditolak.' });
  res.json({ data: row });
}

async function create(req, res) {
  const nurseId = req.session.user.nurse_id;
  if (!nurseId) return res.status(403).json({ error: 'Hanya perawat yang dapat mendokumentasikan intervensi.' });
  const b = req.body;
  const err = validate(b);
  if (err) return res.status(400).json({ error: err });

  const isPlan = b.is_plan ? 1 : 0;
  const status = b.submit ? 'submitted' : 'draft';
  const r = await query(
    `INSERT INTO nursing_interventions
      (nurse_id, patient_id, nursing_diagnosis, goal, intervention_type, is_plan, executed_at,
       performer_name, detail_description, patient_response, result, evaluation, follow_up, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [nurseId, b.patient_id, b.nursing_diagnosis, b.goal || null, b.intervention_type, isPlan,
     isPlan ? null : (b.executed_at || null), b.performer_name || req.session.user.full_name,
     b.detail_description, b.patient_response || null, b.result || null, b.evaluation || null,
     b.follow_up || null, status]
  );
  await logAudit(req, { action: 'create', entity: 'nursing_interventions', entityId: r.insertId });
  if (b.submit) {
    await notifyHeadNurseOf(nurseId, {
      type: 'intervensi', title: 'Dokumentasi intervensi baru',
      message: `${req.session.user.full_name} mengirim dokumentasi intervensi.`, link: '/karu/intervensi.html',
    });
  }
  res.status(201).json({ message: b.submit ? 'Dokumentasi terkirim ke KARU.' : 'Draft tersimpan.', id: r.insertId });
}

async function update(req, res) {
  const nurseId = req.session.user.nurse_id;
  const row = await queryOne('SELECT * FROM nursing_interventions WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
  if (row.nurse_id !== nurseId) return res.status(403).json({ error: 'Bukan dokumentasi Anda.' });
  if (row.status === 'approved') return res.status(409).json({ error: 'Sudah disetujui, tidak dapat diubah.' });

  const b = req.body;
  const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  const isPlan = b.is_plan ? 1 : 0;
  // Bila sebelumnya revision lalu dikirim lagi → submitted.
  const status = b.submit ? 'submitted' : (row.status === 'revision' ? 'revision' : row.status);
  await query(
    `UPDATE nursing_interventions SET patient_id=?, nursing_diagnosis=?, goal=?, intervention_type=?, is_plan=?,
       executed_at=?, performer_name=?, detail_description=?, patient_response=?, result=?, evaluation=?,
       follow_up=?, status=? WHERE id=?`,
    [b.patient_id, b.nursing_diagnosis, b.goal || null, b.intervention_type, isPlan,
     isPlan ? null : (b.executed_at || null), b.performer_name || req.session.user.full_name,
     b.detail_description, b.patient_response || null, b.result || null, b.evaluation || null,
     b.follow_up || null, status, row.id]
  );
  await logAudit(req, { action: 'update', entity: 'nursing_interventions', entityId: row.id });
  if (b.submit) {
    await notifyHeadNurseOf(nurseId, {
      type: 'intervensi', title: 'Dokumentasi intervensi diperbarui',
      message: `${req.session.user.full_name} mengirim/merevisi dokumentasi intervensi.`, link: '/karu/intervensi.html',
    });
  }
  res.json({ message: b.submit ? 'Dokumentasi terkirim.' : 'Perubahan tersimpan.' });
}

/** POST /api/interventions/:id/verify (KARU)  body: { decision: 'approved'|'revision', karu_note } */
async function verify(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { decision, karu_note } = req.body;
  if (!['approved', 'revision'].includes(decision)) {
    return res.status(400).json({ error: 'Keputusan harus approved atau revision.' });
  }
  if (decision === 'revision' && (!karu_note || karu_note.trim().length < 3)) {
    return res.status(400).json({ error: 'Catatan revisi wajib diisi.' });
  }
  const row = await queryOne(
    `SELECT i.*, n.head_nurse_id, n.user_id AS nurse_user_id
       FROM nursing_interventions i JOIN nurses n ON n.id = i.nurse_id WHERE i.id = ?`,
    [req.params.id]
  );
  if (!row) return res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
  if (row.head_nurse_id !== headId) return res.status(403).json({ error: 'Bukan perawat di unit Anda.' });

  await query(
    `UPDATE nursing_interventions SET status=?, karu_note=?, verified_by=?, verified_at=NOW() WHERE id=?`,
    [decision, karu_note || null, headId, row.id]
  );
  await logAudit(req, { action: 'verify', entity: 'nursing_interventions', entityId: row.id, detail: decision });
  await notifyUser(row.nurse_user_id, {
    type: 'intervensi',
    title: decision === 'approved' ? 'Intervensi disetujui' : 'Intervensi perlu revisi',
    message: decision === 'approved' ? 'Dokumentasi intervensi Anda disetujui KARU.' : 'KARU meminta revisi dokumentasi.',
    link: '/perawat/intervensi.html',
  });
  res.json({ message: 'Verifikasi tersimpan.' });
}

async function remove(req, res) {
  const u = req.session.user;
  const row = await queryOne('SELECT * FROM nursing_interventions WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
  if (u.role === 'karu') {
    await query('DELETE FROM nursing_interventions WHERE id = ?', [row.id]);
    await logAudit(req, { action: 'delete', entity: 'nursing_interventions', entityId: row.id, detail: 'Dihapus oleh KARU' });
    return res.json({ message: 'Dokumentasi intervensi dihapus.' });
  }
  if (row.nurse_id !== u.nurse_id) return res.status(403).json({ error: 'Bukan dokumentasi Anda.' });
  if (row.status !== 'draft') return res.status(409).json({ error: 'Hanya draft yang dapat dihapus.' });
  await query('DELETE FROM nursing_interventions WHERE id = ?', [row.id]);
  await logAudit(req, { action: 'delete', entity: 'nursing_interventions', entityId: row.id });
  res.json({ message: 'Draft dihapus.' });
}

function validate(b) {
  if (!b.patient_id) return 'Pasien wajib dipilih.';
  if (!b.nursing_diagnosis || b.nursing_diagnosis.trim().length < 3) return 'Diagnosis keperawatan wajib diisi.';
  if (!b.intervention_type || b.intervention_type.trim().length < 2) return 'Jenis intervensi wajib diisi.';
  if (!b.detail_description || b.detail_description.trim().length < 20)
    return 'Penjelasan detail intervensi wajib diisi minimal 20 karakter.';
  if (!b.is_plan && !b.executed_at) return 'Tanggal/waktu pelaksanaan wajib diisi untuk tindakan yang sudah dilakukan.';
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

module.exports = { listMine, listMonitor, getOne, create, update, verify, remove };
