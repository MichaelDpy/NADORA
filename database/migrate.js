/**
 * Migrasi: membuat database (bila belum ada) lalu menjalankan schema.sql.
 * Jalankan: npm run migrate
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function main() {
  const dbName = process.env.DB_NAME || 'nursingcare';
  const base = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  };

  // 1. Pastikan database ada.
  const root = await mysql.createConnection(base);
  await root.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;`
  );
  await root.end();
  console.log(`✓ Database "${dbName}" siap.`);

  // 2. Jalankan schema.sql.
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const conn = await mysql.createConnection({ ...base, database: dbName });
  await conn.query(schema);
  await conn.end();
  console.log('✓ Skema tabel berhasil dibuat (16 tabel).');
  console.log('→ Lanjutkan dengan: npm run seed');
}

main().catch((err) => {
  console.error('✗ Migrasi gagal:', err.message);
  process.exit(1);
});
