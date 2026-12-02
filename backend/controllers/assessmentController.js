/**
 * Controller Penilaian Kinerja Perawat.
 * KARU menilai 9 aspek (skala 1-5, bobot dapat dikonfigurasi).
 * Skor akhir dihitung OTOMATIS: Σ (skor/5 × bobot) → skala 0-100.
 */
const { pool, query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');
const { notifyUser } = require('../utils/notify');
const { ASSESSMENT_ASPECTS, scoreToGrade } = require('../config/constants');

/** GET /api/assessments/config — aspek & bobot default */
async function config(req, res) {
  res.json({ aspects: ASSESSMENT_ASPECTS });
}

/** Hitung skor akhir berbobot dari array detail {score, weight}. */
function computeFinal(details) {
  let total = 0;
  let weightSum = 0;
  details.forEach((d) => {
    total += (Number(d.score) / 5) * Number(d.weight);
    weightSum += Number(d.weight);
  });
  // Normalisasi bila total bobot != 100.
  const score = weightSum ? (total / weightSum) * 100 : 0;
  return Math.round(score * 100) / 100;
}

/** POST /api/assessments (KARU) */
async function create(req, res) {
  const headId = req.session.user.head_nurse_id;
  const { nurse_id, period_label, period_start, period_end, evaluation_note, recommendation, details } = req.body;

  if (!nurse_id) return res.status(400).json({ error: 'Perawat wajib dipilih.' });
  if (!Array.isArray(details) || details.length === 0) return res.status(400).json({ error: 'Rincian penilaian wajib diisi.' });
  for (const d of details) {
    if (!d.aspect_key || d.score == null || Number(d.score) < 1 || Number(d.score) > 5) {
      return res.status(400).json({ error: `Skor aspek "${d.aspect_label || d.aspect_key}" harus 1-5.` });
    }
  }
  const n = await queryOne('SELECT id, user_id FROM nurses WHERE id = ? AND head_nurse_id = ?', [nurse_id, headId]);
  if (!n) return res.status(403).json({ error: 'Perawat bukan anggota unit Anda.' });

  const final = computeFinal(details);
  const grade = scoreToGrade(final);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.execute(
      `INSERT INTO performance_assessments
        (nurse_id, assessor_id, period_label, period_start, period_end, final_score, grade, evaluation_note, recommendation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [nurse_id, headId, period_label || null, period_start || null, period_end || null,
       final, grade, evaluation_note || null, recommendation || null]
    );
    const assessmentId = r.insertId;
    for (const d of details) {
      await conn.execute(
        `INSERT INTO assessment_details (assessment_id, aspect_key, aspect_label, score, weight, note)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [assessmentId, d.aspect_key, d.aspect_label || d.aspect_key, d.score, d.weight || 0, d.note || null]
      );
    }
    await conn.commit();
    await logAudit(req, { action: 'create', entity: 'performance_assessments', entityId: assessmentId, detail: `Skor ${final} (${grade})` });
    await notifyUser(n.user_id, {
      type: 'penilaian', title: 'Penilaian kinerja baru',
      message: `KARU memberikan penilaian kinerja: ${final} (${grade}).`, link: '/perawat/penilaian.html',
    });
    res.status(201).json({ message: 'Penilaian tersimpan.', id: assessmentId, final_score: final, grade });
  } catch (err) {
    await conn.rollback();
    console.error('Assessment create error:', err.message);
    res.status(500).json({ error: 'Gagal menyimpan penilaian.' });
  } finally {
    conn.release();
  }
}

/** GET /api/assessments/nurse/:nurseId (KARU) riwayat + grafik */
async function byNurse(req, res) {
  const headId = req.session.user.head_nurse_id;
  const n = await queryOne('SELECT id FROM nurses WHERE id = ? AND head_nurse_id = ?', [req.params.nurseId, headId]);
  if (!n) return res.status(403).json({ error: 'Perawat bukan anggota unit Anda.' });
  const data = await query(
    `SELECT pa.*, hn_u.full_name AS assessor_name
       FROM performance_assessments pa
       LEFT JOIN head_nurses hn ON hn.id = pa.assessor_id
       LEFT JOIN users hn_u ON hn_u.id = hn.user_id
      WHERE pa.nurse_id = ? ORDER BY pa.created_at DESC`, [req.params.nurseId]);
  res.json({ data });
}

/** GET /api/assessments/mine (perawat) */
async function mine(req, res) {
  const nurseId = req.session.user.nurse_id;
  const data = await query(
    `SELECT pa.*, hn_u.full_name AS assessor_name
       FROM performance_assessments pa
       LEFT JOIN head_nurses hn ON hn.id = pa.assessor_id
       LEFT JOIN users hn_u ON hn_u.id = hn.user_id
      WHERE pa.nurse_id = ? ORDER BY pa.created_at DESC`, [nurseId]);
  res.json({ data });
}

/** GET /api/assessments/:id — detail per aspek */
async function getOne(req, res) {
  const u = req.session.user;
  const head = await queryOne(
    `SELECT pa.*, un.full_name AS nurse_name, n.head_nurse_id, n.id AS nurse_id
       FROM performance_assessments pa JOIN nurses n ON n.id = pa.nurse_id JOIN users un ON un.id = n.user_id
      WHERE pa.id = ?`, [req.params.id]);
  if (!head) return res.status(404).json({ error: 'Penilaian tidak ditemukan.' });
  const allowed = (u.role === 'perawat' && head.nurse_id === u.nurse_id)
    || (u.role === 'karu' && head.head_nurse_id === u.head_nurse_id);
  if (!allowed) return res.status(403).json({ error: 'Akses ditolak.' });
  const details = await query('SELECT * FROM assessment_details WHERE assessment_id = ? ORDER BY id', [req.params.id]);
  res.json({ data: { ...head, details } });
}

module.exports = { config, create, byNurse, mine, getOne };
