/**
 * Audit trail: mencatat aktivitas penting (siapa, apa, kapan).
 */
const { query } = require('../config/db');

async function logAudit(req, { action, entity, entityId = null, detail = null }) {
  try {
    const user = (req.session && req.session.user) || {};
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString();
    await query(
      `INSERT INTO audit_logs (user_id, actor_name, action, entity, entity_id, detail, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user.id || null, user.full_name || null, action, entity, entityId, detail, ip]
    );
  } catch (err) {
    // Audit tidak boleh menggagalkan operasi utama.
    console.error('Audit log gagal:', err.message);
  }
}

module.exports = { logAudit };
