/**
 * Controller Absensi.
 * Perawat: check-in, check-out, riwayat & rekap pribadi.
 * KARU: memonitor kehadiran seluruh perawat, rekap, filter.
 */
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');
const { nowSql, todaySql, wibHM } = require('../utils/time');

function todayStr() { return todaySql(); }   // tanggal hari ini (WIB)
function nowStr() { return nowSql(); }        // datetime sekarang (WIB)

/** Tentukan apakah terlambat berdasarkan shift hari ini & toleransi (jam WIB). */
async function determineLateStatus(nurseId) {
  const sch = await queryOne(
    `SELECT shift FROM schedules WHERE nurse_id = ? AND work_date = ?`, [nurseId, todayStr()]
  );
  const starts = {
    pagi: process.env.SHIFT_PAGI_START || '07:00',
    siang: process.env.SHIFT_SIANG_START || '14:00',
    malam: process.env.SHIFT_MALAM_START || '21:00',
  };
  const shift = sch ? sch.shift : 'pagi';
  if (shift === 'libur') return 'hadir';
  const start = starts[shift] || '07:00';
  const tol = Number(process.env.LATE_TOLERANCE_MINUTES || 15);
  const { h, m } = wibHM();
  const nowMin = h * 60 + m;
  const [sh, sm] = start.split(':').map(Number);
  const limitMin = sh * 60 + sm + tol;
  return nowMin > limitMin ? 'terlambat' : 'hadir';
}

/** GET /api/attendance/today (perawat) */
async function today(req, res) {
  const nurseId = req.session.user.nurse_id;
  const row = await queryOne('SELECT * FROM attendance WHERE nurse_id = ? AND work_date = ?', [nurseId, todayStr()]);
  res.json({ data: row });
}

/** POST /api/attendance/check-in (perawat) */
async function checkIn(req, res) {
  const nurseId = req.session.user.nurse_id;
  if (!nurseId) return res.status(403).json({ error: 'Profil perawat tidak ditemukan.' });
  const existing = await queryOne('SELECT * FROM attendance WHERE nurse_id = ? AND work_date = ?', [nurseId, todayStr()]);
  if (existing && existing.check_in) return res.status(409).json({ error: 'Anda sudah melakukan check-in hari ini.' });

  const status = await determineLateStatus(nurseId);
  const { latitude, longitude, method } = req.body;

  if (existing) {
    await query('UPDATE attendance SET check_in=?, status=?, method=?, latitude=?, longitude=? WHERE id=?',
      [nowStr(), status, method || 'manual', latitude || null, longitude || null, existing.id]);
  } else {
    await query(
      `INSERT INTO attendance (nurse_id, work_date, check_in, status, method, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nurseId, todayStr(), nowStr(), status, method || 'manual', latitude || null, longitude || null]
    );
  }
  await logAudit(req, { action: 'create', entity: 'attendance', detail: `Check-in (${status})` });
  res.json({ message: `Check-in berhasil (${status}).`, status });
}

/** POST /api/attendance/check-out (perawat) */
async function checkOut(req, res) {
  const nurseId = req.session.user.nurse_id;
  const row = await queryOne('SELECT * FROM attendance WHERE nurse_id = ? AND work_date = ?', [nurseId, todayStr()]);
  if (!row || !row.check_in) return res.status(409).json({ error: 'Anda belum check-in hari ini.' });
  if (row.check_out) return res.status(409).json({ error: 'Anda sudah check-out hari ini.' });
  await query('UPDATE attendance SET check_out=? WHERE id=?', [nowStr(), row.id]);
  await logAudit(req, { action: 'update', entity: 'attendance', entityId: row.id, detail: 'Check-out' });
  res.json({ message: 'Check-out berhasil.' });
}

/** POST /api/attendance/leave (perawat) ajukan izin/sakit */
async function leave(req, res) {
  const nurseId = req.session.user.nurse_id;
  const { status, note, work_date } = req.body;
  if (!['izin', 'sakit'].includes(status)) return res.status(400).json({ error: 'Status harus izin atau sakit.' });
  const date = work_date || todayStr();
  const existing = await queryOne('SELECT * FROM attendance WHERE nurse_id = ? AND work_date = ?', [nurseId, date]);
  if (existing) {
    await query('UPDATE attendance SET status=?, note=? WHERE id=?', [status, note || null, existing.id]);
  } else {
    await query('INSERT INTO attendance (nurse_id, work_date, status, note, method) VALUES (?, ?, ?, ?, ?)',
      [nurseId, date, status, note || null, 'manual']);
  }
  await logAudit(req, { action: 'create', entity: 'attendance', detail: `Pengajuan ${status}` });
  res.json({ message: `Pengajuan ${status} tersimpan.` });
}

/** GET /api/attendance/mine (perawat) riwayat + rekap */
async function mine(req, res) {
  const nurseId = req.session.user.nurse_id;
  const { month } = req.query; // YYYY-MM
  let sql = 'SELECT * FROM attendance WHERE nurse_id = ?';
  const params = [nurseId];
  if (month) { sql += ' AND DATE_FORMAT(work_date, "%Y-%m") = ?'; params.push(month); }
  sql += ' ORDER BY work_date DESC LIMIT 180';
  const data = await query(sql, params);
  res.json({ data, recap: recap(data) });
}

/** GET /api/attendance/monitor (KARU) */
async function monitor(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { date, nurse_id, month } = req.query;
  let sql = `
    SELECT a.*, un.full_name AS nurse_name, n.unit
      FROM attendance a
      JOIN nurses n ON n.id = a.nurse_id
      JOIN users un ON un.id = n.user_id
     WHERE n.head_nurse_id = ?`;
  const params = [headId];
  if (date)     { sql += ' AND a.work_date = ?'; params.push(date); }
  if (month)    { sql += ' AND DATE_FORMAT(a.work_date, "%Y-%m") = ?'; params.push(month); }
  if (nurse_id) { sql += ' AND a.nurse_id = ?'; params.push(nurse_id); }
  sql += ' ORDER BY a.work_date DESC, un.full_name ASC LIMIT 500';
  const data = await query(sql, params);
  res.json({ data, recap: recap(data) });
}

function recap(rows) {
  const r = { total: rows.length, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpha: 0 };
  rows.forEach((x) => { if (r[x.status] !== undefined) r[x.status]++; });
  const present = r.hadir + r.terlambat;
  r.percentage = rows.length ? Math.round((present / rows.length) * 100) : 0;
  return r;
}

/** DELETE /api/attendance/:id (KARU) — hapus satu data kehadiran. */
async function remove(req, res) {
  const row = await queryOne('SELECT * FROM attendance WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Data absensi tidak ditemukan.' });
  await query('DELETE FROM attendance WHERE id = ?', [row.id]);
  await logAudit(req, { action: 'delete', entity: 'attendance', entityId: row.id, detail: 'Dihapus oleh KARU' });
  res.json({ message: 'Data absensi dihapus.' });
}

module.exports = { today, checkIn, checkOut, leave, mine, monitor, remove };
