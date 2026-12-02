/**
 * Controller Monitoring Dokumentasi Pasien (TERPUSAT, LINTAS RUANGAN).
 * Seluruh perawat dan kepala ruang dapat melihat dokumentasi SBAR & intervensi
 * semua pasien di semua ruangan. Draft tidak ditampilkan pada tampilan bersama.
 */
const { query, queryOne } = require('../config/db');

/** GET /api/documentation/patients — daftar pasien + ringkasan dokumentasi. */
async function patients(req, res) {
  const { search, nurse_id, date } = req.query;
  const params = [];
  let where = '1=1';
  if (search) { where += ' AND (p.name LIKE ? OR p.code LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (nurse_id) {
    where += ` AND (EXISTS(SELECT 1 FROM sbar_reports s WHERE s.patient_id=p.id AND s.nurse_id=? AND s.status<>'draft')
                 OR EXISTS(SELECT 1 FROM nursing_interventions i WHERE i.patient_id=p.id AND i.nurse_id=? AND i.status<>'draft'))`;
    params.push(nurse_id, nurse_id);
  }
  if (date) {
    where += ` AND (EXISTS(SELECT 1 FROM sbar_reports s WHERE s.patient_id=p.id AND DATE(s.created_at)=? AND s.status<>'draft')
                 OR EXISTS(SELECT 1 FROM nursing_interventions i WHERE i.patient_id=p.id AND DATE(i.created_at)=? AND i.status<>'draft'))`;
    params.push(date, date);
  }

  const sql = `
    SELECT p.id, p.code, p.name, p.room, p.unit, p.medical_diagnosis,
      (SELECT COUNT(*) FROM sbar_reports s WHERE s.patient_id=p.id AND s.status<>'draft') AS sbar_count,
      (SELECT COUNT(*) FROM nursing_interventions i WHERE i.patient_id=p.id AND i.status<>'draft') AS int_count,
      last.last_at,
      (SELECT un.full_name FROM (
          SELECT patient_id, nurse_id, created_at FROM sbar_reports WHERE status<>'draft'
          UNION ALL
          SELECT patient_id, nurse_id, created_at FROM nursing_interventions WHERE status<>'draft'
        ) z JOIN nurses n ON n.id=z.nurse_id JOIN users un ON un.id=n.user_id
        WHERE z.patient_id=p.id ORDER BY z.created_at DESC LIMIT 1) AS last_nurse
    FROM patients p
    LEFT JOIN (
      SELECT patient_id, MAX(created_at) AS last_at FROM (
        SELECT patient_id, created_at FROM sbar_reports WHERE status<>'draft'
        UNION ALL
        SELECT patient_id, created_at FROM nursing_interventions WHERE status<>'draft'
      ) t GROUP BY patient_id
    ) last ON last.patient_id = p.id
    WHERE ${where}
    ORDER BY (last.last_at IS NULL), last.last_at DESC, p.name ASC
    LIMIT 300`;
  res.json({ data: await query(sql, params) });
}

/** GET /api/documentation/patients/:id — informasi pasien + ringkasan. */
async function patientInfo(req, res) {
  const p = await queryOne(
    `SELECT p.*,
       (SELECT COUNT(*) FROM sbar_reports s WHERE s.patient_id=p.id AND s.status<>'draft') AS sbar_count,
       (SELECT COUNT(*) FROM nursing_interventions i WHERE i.patient_id=p.id AND i.status<>'draft') AS int_count,
       uc.full_name AS created_by_name
     FROM patients p LEFT JOIN users uc ON uc.id = p.created_by
     WHERE p.id = ?`, [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Pasien tidak ditemukan.' });
  const diagnoses = await query(
    `SELECT DISTINCT nursing_diagnosis FROM nursing_interventions
      WHERE patient_id = ? AND status<>'draft' AND nursing_diagnosis IS NOT NULL`, [req.params.id]);
  res.json({ data: { ...p, diagnoses: diagnoses.map((d) => d.nursing_diagnosis) } });
}

/** GET /api/documentation/patients/:id/sbar — seluruh SBAR pasien (semua perawat). */
async function patientSbar(req, res) {
  const data = await query(
    `SELECT s.*, un.full_name AS nurse_name, n.unit AS nurse_unit,
            hn_u.full_name AS reviewer_name
       FROM sbar_reports s
       JOIN nurses n ON n.id = s.nurse_id
       JOIN users un ON un.id = n.user_id
       LEFT JOIN head_nurses hn ON hn.id = s.reviewed_by
       LEFT JOIN users hn_u ON hn_u.id = hn.user_id
      WHERE s.patient_id = ? AND s.status <> 'draft'
      ORDER BY s.created_at DESC`, [req.params.id]);
  res.json({ data });
}

/** GET /api/documentation/patients/:id/interventions — seluruh intervensi pasien. */
async function patientInterventions(req, res) {
  const data = await query(
    `SELECT i.*, un.full_name AS nurse_name, n.unit AS nurse_unit
       FROM nursing_interventions i
       JOIN nurses n ON n.id = i.nurse_id
       JOIN users un ON un.id = n.user_id
      WHERE i.patient_id = ? AND i.status <> 'draft'
      ORDER BY i.created_at DESC`, [req.params.id]);
  res.json({ data });
}

/** GET /api/documentation/patients/:id/timeline — kronologi gabungan SBAR + intervensi. */
async function patientTimeline(req, res) {
  const data = await query(
    `SELECT kind, id, ts, nurse_name, title, detail, status FROM (
        SELECT 'sbar' AS kind, s.id, s.created_at AS ts, un.full_name AS nurse_name,
               'Laporan SBAR' AS title, s.situation AS detail, s.status
          FROM sbar_reports s JOIN nurses n ON n.id=s.nurse_id JOIN users un ON un.id=n.user_id
         WHERE s.patient_id = ? AND s.status <> 'draft'
        UNION ALL
        SELECT 'intervensi' AS kind, i.id, COALESCE(i.executed_at, i.created_at) AS ts, un.full_name AS nurse_name,
               CONCAT('Intervensi: ', i.intervention_type) AS title, i.nursing_diagnosis AS detail, i.status
          FROM nursing_interventions i JOIN nurses n ON n.id=i.nurse_id JOIN users un ON un.id=n.user_id
         WHERE i.patient_id = ? AND i.status <> 'draft'
      ) ev
      ORDER BY ts ASC`, [req.params.id, req.params.id]);
  res.json({ data });
}

module.exports = { patients, patientInfo, patientSbar, patientInterventions, patientTimeline };
