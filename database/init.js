/**
 * Inisialisasi database saat runtime (untuk deployment, mis. Railway).
 * Bersifat IDEMPOTEN & aman dijalankan tiap kali server start:
 *   - Tabel hanya dibuat bila belum ada (schema.sql dijalankan sekali).
 *   - Data demo hanya diisi bila tabel roles masih kosong.
 * Tidak membuat database baru (database diasumsikan sudah disediakan host).
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { buildConfig } = require('../backend/config/db');
const { runSeed } = require('./seed');

async function ensureInit() {
  const conn = await mysql.createConnection({ ...buildConfig(), multipleStatements: true });
  try {
    const dbName = conn.config.database;

    // 1. Apakah skema sudah ada? (cek tabel 'users')
    const [tbl] = await conn.query(
      `SELECT COUNT(*) AS n FROM information_schema.tables
        WHERE table_schema = ? AND table_name = 'users'`,
      [dbName]
    );
    if (tbl[0].n === 0) {
      console.log('→ Skema belum ada, membuat tabel...');
      const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      await conn.query(schema);
      console.log('✓ Skema tabel dibuat.');
    }

    // 2. Apakah data sudah ada? (cek tabel roles)
    const [roles] = await conn.query('SELECT COUNT(*) AS n FROM roles');
    if (roles[0].n === 0) {
      console.log('→ Database kosong, mengisi data demo...');
      await runSeed(conn);
    } else {
      console.log('✓ Data sudah ada, seed dilewati.');
    }
  } finally {
    await conn.end();
  }
}

module.exports = { ensureInit };

// Bisa dijalankan manual: node database/init.js
if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  ensureInit()
    .then(() => { console.log('✓ Inisialisasi selesai.'); process.exit(0); })
    .catch((err) => { console.error('✗ Inisialisasi gagal:', err.message); process.exit(1); });
}
