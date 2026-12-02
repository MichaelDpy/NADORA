/**
 * Controller Jadwal Dinas.
 * KARU: membuat/ubah/hapus jadwal, deteksi bentrok, distribusi shift.
 * Perawat: melihat jadwal sendiri & mengajukan tukar jadwal (tidak mengubah langsung).
 */
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');
const { notifyUser, notifyHeadNurseOf } = require('../utils/notify');

/** GET /api/schedules?from=&to=  (KARU: seluruh unit) */
async function listUnit(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { from, to, nurse_id } = req.query;
  let sql = `
    SELECT s.*, un.full_name AS nurse_name
      FROM schedules s
      JOIN nurses n ON n.id = s.nurse_id
      JOIN users un ON un.id = n.user_id
     WHERE n.head_nurse_id = ?`;
  const params = [headId];
  if (from) { sql += ' AND s.work_date >= ?'; params.push(from); }
  if (to)   { sql += ' AND s.work_date <= ?'; params.push(to); }
  if (nurse_id) { sql += ' AND s.nurse_id = ?'; params.push(nurse_id); }
  sql += ' ORDER BY s.work_date ASC, FIELD(s.shift, "pagi","siang","malam","libur")';
  res.json({ data: await query(sql, params) });
}

/** GET /api/schedules/mine (perawat) */
async function mine(req, res) {
  const nurseId = req.session.user.nurse_id;
  const { from, to } = req.query;
  let sql = `
    SELECT s.*, hn_u.full_name AS head_nurse_name
      FROM schedules s
      LEFT JOIN head_nurses hn ON hn.id = s.head_nurse_id
      LEFT JOIN users hn_u ON hn_u.id = hn.user_id
     WHERE s.nurse_id = ?`;
  const params = [nurseId];
  if (from) { sql += ' AND s.work_date >= ?'; params.push(from); }
  if (to)   { sql += ' AND s.work_date <= ?'; params.push(to); }
  sql += ' ORDER BY s.work_date ASC';
  res.json({ data: await query(sql, params) });
}

/** GET /api/schedules/distribution?date= (KARU) jumlah perawat per shift */
async function distribution(req, res) {
  const headId = req.session.user.head_nurse_id;
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const rows = await query(
    `SELECT s.shift, COUNT(*) AS total
       FROM schedules s JOIN nurses n ON n.id = s.nurse_id
      WHERE n.head_nurse_id = ? AND s.work_date = ?
      GROUP BY s.shift`,
    [headId, date]
  );
  const dist = { pagi: 0, siang: 0, malam: 0, libur: 0 };
  rows.forEach((r) => { dist[r.shift] = r.total; });
  res.json({ date, data: dist });
}

/** POST /api/schedules (KARU) — cek bentrok sebelum simpan */
async function create(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { nurse_id, work_date, shift, note } = req.body;
  if (!nurse_id || !work_date || !shift) return res.status(400).json({ error: 'Perawat, tanggal, dan shift wajib diisi.' });
  if (!['pagi', 'siang', 'malam', 'libur'].includes(shift)) return res.status(400).json({ error: 'Shift tidak valid.' });

  // Pastikan perawat berada di unit KARU ini.
  const n = await queryOne('SELECT id FROM nurses WHERE id = ? AND head_nurse_id = ?', [nurse_id, headId]);
  if (!n) return res.status(403).json({ error: 'Perawat bukan anggota unit Anda.' });

  // Deteksi bentrok (sudah ada jadwal di tanggal yang sama).
  const clash = await queryOne('SELECT id, shift FROM schedules WHERE nurse_id = ? AND work_date = ?', [nurse_id, work_date]);
  if (clash) return res.status(409).json({ error: `Bentrok: perawat sudah terjadwal shift "${clash.shift}" pada tanggal tersebut.` });

  const r = await query(
    `INSERT INTO schedules (nurse_id, work_date, shift, head_nurse_id, note, created_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [nurse_id, work_date, shift, headId, note || null, req.session.user.id]
  );
  await logAudit(req, { action: 'create', entity: 'schedules', entityId: r.insertId });
  const nurseUser = await queryOne('SELECT user_id FROM nurses WHERE id = ?', [nurse_id]);
  if (nurseUser) await notifyUser(nurseUser.user_id, {
    type: 'jadwal', title: 'Jadwal dinas diperbarui',
    message: `Anda dijadwalkan shift ${shift} pada ${work_date}.`, link: '/perawat/jadwal.html',
  });
  res.status(201).json({ message: 'Jadwal dibuat.', id: r.insertId });
}

/** PUT /api/schedules/:id (KARU) */
async function update(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { shift, note, work_date } = req.body;
  const row = await queryOne(
    `SELECT s.* FROM schedules s JOIN nurses n ON n.id = s.nurse_id WHERE s.id = ? AND n.head_nurse_id = ?`,
    [req.params.id, headId]
  );
  if (!row) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
  const newDate = work_date || row.work_date;
  if (newDate !== row.work_date) {
    const clash = await queryOne('SELECT id FROM schedules WHERE nurse_id = ? AND work_date = ? AND id <> ?',
      [row.nurse_id, newDate, row.id]);
    if (clash) return res.status(409).json({ error: 'Bentrok dengan jadwal lain pada tanggal tersebut.' });
  }
  await query('UPDATE schedules SET shift=?, note=?, work_date=? WHERE id=?',
    [shift || row.shift, note ?? row.note, newDate, row.id]);
  await logAudit(req, { action: 'update', entity: 'schedules', entityId: row.id });
  res.json({ message: 'Jadwal diperbarui.' });
}

/** DELETE /api/schedules/:id (KARU) */
async function remove(req, res) {
  const headId = req.session.user.head_nurse_id;
  const row = await queryOne(
    `SELECT s.id FROM schedules s JOIN nurses n ON n.id = s.nurse_id WHERE s.id = ? AND n.head_nurse_id = ?`,
    [req.params.id, headId]
  );
  if (!row) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
  await query('DELETE FROM schedules WHERE id = ?', [row.id]);
  await logAudit(req, { action: 'delete', entity: 'schedules', entityId: row.id });
  res.json({ message: 'Jadwal dihapus.' });
}

// ---------- Pengajuan tukar jadwal ----------

/** POST /api/schedules/swap (perawat) */
async function requestSwap(req, res) {
  const nurseId = req.session.user.nurse_id;
  const { schedule_id, reason, desired_date, desired_shift } = req.body;
  if (!reason || reason.trim().length < 5) return res.status(400).json({ error: 'Alasan pertukaran wajib diisi.' });
  const r = await query(
    `INSERT INTO schedule_swaps (nurse_id, schedule_id, reason, desired_date, desired_shift)
     VALUES (?, ?, ?, ?, ?)`,
    [nurseId, schedule_id || null, reason, desired_date || null, desired_shift || null]
  );
  await logAudit(req, { action: 'create', entity: 'schedule_swaps', entityId: r.insertId });
  await notifyHeadNurseOf(nurseId, {
    type: 'jadwal', title: 'Permohonan tukar jadwal',
    message: `${req.session.user.full_name} mengajukan pertukaran jadwal.`, link: '/karu/jadwal.html',
  });
  res.status(201).json({ message: 'Permohonan tukar jadwal terkirim.' });
}

/** GET /api/schedules/swaps  (perawat: milik sendiri; KARU: unitnya) */
async function listSwaps(req, res) {
  const u = req.session.user;
  if (u.role === 'perawat') {
    const data = await query('SELECT * FROM schedule_swaps WHERE nurse_id = ? ORDER BY created_at DESC', [u.nurse_id]);
    return res.json({ data });
  }
  const data = await query(
    `SELECT sw.*, un.full_name AS nurse_name
       FROM schedule_swaps sw JOIN nurses n ON n.id = sw.nurse_id JOIN users un ON un.id = n.user_id
      WHERE n.head_nurse_id = ? ORDER BY FIELD(sw.status,'diajukan','disetujui','ditolak'), sw.created_at DESC`,
    [u.head_nurse_id]
  );
  res.json({ data });
}

/** POST /api/schedules/swaps/:id/handle (KARU) body {decision, karu_note} */
async function handleSwap(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { decision, karu_note } = req.body;
  if (!['disetujui', 'ditolak'].includes(decision)) return res.status(400).json({ error: 'Keputusan tidak valid.' });
  const row = await queryOne(
    `SELECT sw.*, n.user_id AS nurse_user_id FROM schedule_swaps sw JOIN nurses n ON n.id = sw.nurse_id
      WHERE sw.id = ? AND n.head_nurse_id = ?`, [req.params.id, headId]
  );
  if (!row) return res.status(404).json({ error: 'Permohonan tidak ditemukan.' });
  await query('UPDATE schedule_swaps SET status=?, karu_note=?, handled_by=?, handled_at=NOW() WHERE id=?',
    [decision, karu_note || null, headId, row.id]);
  await logAudit(req, { action: 'update', entity: 'schedule_swaps', entityId: row.id, detail: decision });
  await notifyUser(row.nurse_user_id, {
    type: 'jadwal', title: `Permohonan tukar jadwal ${decision}`,
    message: `KARU ${decision} permohonan tukar jadwal Anda.`, link: '/perawat/jadwal.html',
  });
  res.json({ message: 'Permohonan diproses.' });
}

module.exports = { listUnit, mine, distribution, create, update, remove, requestSwap, listSwaps, handleSwap };
