/**
 * Controller Dashboard: agregasi statistik & data grafik.
 */
const { query, queryOne } = require('../config/db');
const { todaySql } = require('../utils/time');

function today() { return todaySql(); }

/** GET /api/dashboard/karu */
async function karu(req, res) {
  const headId = req.session.user.head_nurse_id;
  if (!headId) return res.status(403).json({ error: 'Profil kepala ruang tidak ditemukan.' });
  const d = today();

  const one = async (sql, p = []) => (await queryOne(sql, p)).v;

  const totalNurses = await one(
    'SELECT COUNT(*) v FROM nurses WHERE head_nurse_id = ?', [headId]);

  const onDutyToday = await one(
    `SELECT COUNT(*) v FROM schedules s JOIN nurses n ON n.id = s.nurse_id
      WHERE n.head_nurse_id = ? AND s.work_date = ? AND s.shift <> 'libur'`, [headId, d]);

  const notCheckedIn = await one(
    `SELECT COUNT(*) v FROM schedules s JOIN nurses n ON n.id = s.nurse_id
      LEFT JOIN attendance a ON a.nurse_id = s.nurse_id AND a.work_date = s.work_date
      WHERE n.head_nurse_id = ? AND s.work_date = ? AND s.shift <> 'libur'
        AND (a.check_in IS NULL AND (a.status IS NULL OR a.status NOT IN ('izin','sakit')))`, [headId, d]);

  const totalSbar = await one(
    `SELECT COUNT(*) v FROM sbar_reports s JOIN nurses n ON n.id = s.nurse_id
      WHERE n.head_nurse_id = ? AND s.status <> 'draft'`, [headId]);

  const totalIntervention = await one(
    `SELECT COUNT(*) v FROM nursing_interventions i JOIN nurses n ON n.id = i.nurse_id
      WHERE n.head_nurse_id = ? AND i.status <> 'draft'`, [headId]);

  const pendingVerif = await one(
    `SELECT
       (SELECT COUNT(*) FROM sbar_reports s JOIN nurses n ON n.id = s.nurse_id
         WHERE n.head_nurse_id = ? AND s.status = 'submitted')
     + (SELECT COUNT(*) FROM nursing_interventions i JOIN nurses n ON n.id = i.nurse_id
         WHERE n.head_nurse_id = ? AND i.status = 'submitted') v`, [headId, headId]);

  const openComplaints = await one(
    `SELECT COUNT(*) v FROM complaints c JOIN nurses n ON n.id = c.nurse_id
      WHERE n.head_nurse_id = ? AND c.status <> 'selesai'`, [headId]);

  // Rata-rata kinerja (ambil penilaian terakhir tiap perawat).
  const perf = await queryOne(
    `SELECT ROUND(AVG(latest.final_score),1) v FROM (
        SELECT pa.nurse_id, pa.final_score
          FROM performance_assessments pa
          JOIN nurses n ON n.id = pa.nurse_id
         WHERE n.head_nurse_id = ?
           AND pa.created_at = (SELECT MAX(created_at) FROM performance_assessments WHERE nurse_id = pa.nurse_id)
     ) latest`, [headId]);

  // Grafik 1: jumlah laporan 7 hari terakhir.
  const trend = await query(
    `SELECT d.day,
       (SELECT COUNT(*) FROM sbar_reports s JOIN nurses n ON n.id = s.nurse_id
          WHERE n.head_nurse_id = ? AND DATE(s.created_at)=d.day AND s.status<>'draft') AS sbar,
       (SELECT COUNT(*) FROM nursing_interventions i JOIN nurses n ON n.id = i.nurse_id
          WHERE n.head_nurse_id = ? AND DATE(i.created_at)=d.day AND i.status<>'draft') AS intervensi
     FROM (
       SELECT CURDATE() - INTERVAL seq DAY AS day FROM (
         SELECT 0 seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3
         UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) t
     ) d ORDER BY d.day ASC`, [headId, headId]);

  // Grafik 2: distribusi status kehadiran bulan ini.
  const attRows = await query(
    `SELECT a.status, COUNT(*) total FROM attendance a JOIN nurses n ON n.id = a.nurse_id
      WHERE n.head_nurse_id = ? AND DATE_FORMAT(a.work_date,'%Y-%m')=DATE_FORMAT(CURDATE(),'%Y-%m')
      GROUP BY a.status`, [headId]);
  const attendance = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpha: 0 };
  attRows.forEach((r) => { attendance[r.status] = r.total; });

  // Grafik 3: distribusi predikat kinerja perawat (penilaian terakhir).
  const gradeRows = await query(
    `SELECT grade, COUNT(*) total FROM (
        SELECT pa.grade FROM performance_assessments pa JOIN nurses n ON n.id = pa.nurse_id
         WHERE n.head_nurse_id = ?
           AND pa.created_at = (SELECT MAX(created_at) FROM performance_assessments WHERE nurse_id = pa.nurse_id)
     ) g GROUP BY grade`, [headId]);

  res.json({
    cards: {
      totalNurses, onDutyToday, notCheckedIn, totalSbar,
      totalIntervention, pendingVerif, openComplaints,
      avgPerformance: perf.v || 0,
    },
    charts: { trend, attendance, grades: gradeRows },
  });
}

/** GET /api/dashboard/perawat */
async function perawat(req, res) {
  const nurseId = req.session.user.nurse_id;
  const userId = req.session.user.id;
  if (!nurseId) return res.status(403).json({ error: 'Profil perawat tidak ditemukan.' });
  const d = today();
  const one = async (sql, p = []) => (await queryOne(sql, p)).v;

  const scheduleToday = await queryOne('SELECT shift, note FROM schedules WHERE nurse_id = ? AND work_date = ?', [nurseId, d]);
  const attToday = await queryOne('SELECT status, check_in, check_out FROM attendance WHERE nurse_id = ? AND work_date = ?', [nurseId, d]);

  const totalSbar = await one("SELECT COUNT(*) v FROM sbar_reports WHERE nurse_id = ? AND status<>'draft'", [nurseId]);
  const totalIntervention = await one("SELECT COUNT(*) v FROM nursing_interventions WHERE nurse_id = ? AND status<>'draft'", [nurseId]);
  const pendingVerif = await one(
    `SELECT (SELECT COUNT(*) FROM sbar_reports WHERE nurse_id=? AND status='submitted')
          + (SELECT COUNT(*) FROM nursing_interventions WHERE nurse_id=? AND status='submitted') v`, [nurseId, nurseId]);
  const needRevision = await one("SELECT COUNT(*) v FROM nursing_interventions WHERE nurse_id=? AND status='revision'", [nurseId]);
  const unreadNotif = await one('SELECT COUNT(*) v FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);

  const lastAssessment = await queryOne(
    'SELECT final_score, grade, created_at FROM performance_assessments WHERE nurse_id = ? ORDER BY created_at DESC LIMIT 1', [nurseId]);

  // Grafik: perkembangan nilai kinerja (maks 6 terakhir).
  const perfTrend = await query(
    'SELECT period_label, final_score, created_at FROM performance_assessments WHERE nurse_id = ? ORDER BY created_at ASC LIMIT 12', [nurseId]);

  // Grafik: aktivitas dokumentasi 7 hari terakhir.
  const actTrend = await query(
    `SELECT d.day,
       (SELECT COUNT(*) FROM sbar_reports WHERE nurse_id=? AND DATE(created_at)=d.day AND status<>'draft') sbar,
       (SELECT COUNT(*) FROM nursing_interventions WHERE nurse_id=? AND DATE(created_at)=d.day AND status<>'draft') intervensi
     FROM (SELECT CURDATE() - INTERVAL seq DAY AS day FROM (
        SELECT 0 seq UNION SELECT 1 UNION SELECT 2 UNION SELECT 3
        UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) t) d ORDER BY d.day ASC`, [nurseId, nurseId]);

  res.json({
    profile: {
      full_name: req.session.user.full_name, photo_url: req.session.user.photo_url,
      username: req.session.user.username, unit: req.session.user.unit,
    },
    cards: {
      scheduleToday: scheduleToday ? scheduleToday.shift : null,
      attendanceStatus: attToday ? attToday.status : 'belum',
      checkIn: attToday ? attToday.check_in : null,
      checkOut: attToday ? attToday.check_out : null,
      totalSbar, totalIntervention, pendingVerif, needRevision, unreadNotif,
      lastScore: lastAssessment ? lastAssessment.final_score : null,
      lastGrade: lastAssessment ? lastAssessment.grade : null,
    },
    charts: { perfTrend, actTrend },
  });
}

module.exports = { karu, perawat };
