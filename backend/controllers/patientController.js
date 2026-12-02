/**
 * Controller Pasien.
 */
const { query, queryOne } = require('../config/db');
const { logAudit } = require('../utils/audit');

/** GET /api/patients?search= */
async function list(req, res) {
  const search = (req.query.search || '').trim();
  let sql = `SELECT id, code, name, gender, birth_date, room, bed, medical_diagnosis, unit
               FROM patients`;
  const params = [];
  if (search) {
    sql += ` WHERE name LIKE ? OR code LIKE ?`;
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += ` ORDER BY name ASC LIMIT 200`;
  res.json({ data: await query(sql, params) });
}

/** GET /api/patients/:id */
async function getOne(req, res) {
  const row = await queryOne('SELECT * FROM patients WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Pasien tidak ditemukan.' });
  res.json({ data: row });
}

/** POST /api/patients */
async function create(req, res) {
  const { code, name, gender, birth_date, room, bed, medical_diagnosis, unit } = req.body;
  if (!code || !name || !gender) {
    return res.status(400).json({ error: 'Kode, nama, dan jenis kelamin pasien wajib diisi.' });
  }
  if (!['L', 'P'].includes(gender)) {
    return res.status(400).json({ error: 'Jenis kelamin harus L atau P.' });
  }
  const dup = await queryOne('SELECT id FROM patients WHERE code = ?', [code]);
  if (dup) return res.status(409).json({ error: 'Kode pasien sudah terdaftar.' });

  const r = await query(
    `INSERT INTO patients (code, name, gender, birth_date, room, bed, medical_diagnosis, unit, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [code, name, gender, birth_date || null, room || null, bed || null,
     medical_diagnosis || null, unit || req.session.user.unit || null, req.session.user.id]
  );
  await logAudit(req, { action: 'create', entity: 'patients', entityId: r.insertId, detail: `Pasien ${name}` });
  res.status(201).json({ message: 'Pasien ditambahkan.', id: r.insertId });
}

module.exports = { list, getOne, create };
