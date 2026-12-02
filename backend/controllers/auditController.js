/**
 * Controller Audit Log (akses KARU).
 */
const { query } = require('../config/db');

async function list(req, res) {
  const { entity, action, date } = req.query;
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];
  if (entity) { sql += ' AND entity = ?'; params.push(entity); }
  if (action) { sql += ' AND action = ?'; params.push(action); }
  if (date)   { sql += ' AND DATE(created_at) = ?'; params.push(date); }
  sql += ' ORDER BY created_at DESC LIMIT 300';
  res.json({ data: await query(sql, params) });
}

module.exports = { list };
