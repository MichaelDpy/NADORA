/**
 * Koneksi pool MySQL (mysql2/promise).
 * Mendukung dua mode konfigurasi:
 *   1) DATABASE_URL / MYSQL_URL  → connection string (dipakai di Railway/host cloud).
 *   2) DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME → variabel terpisah (lokal).
 * Semua query memakai prepared statement (parameter `?`) untuk mencegah SQL Injection.
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

const COMMON = {
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  charset: 'utf8mb4_general_ci',
};

/** Susun konfigurasi koneksi dari env (URL diprioritaskan). */
function buildConfig(extra = {}) {
  const url = process.env.DATABASE_URL || process.env.MYSQL_URL;
  const ssl = process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {};
  if (url) {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: Number(u.port) || 3306,
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: decodeURIComponent(u.pathname.replace(/^\//, '')),
      ...COMMON, ...ssl, ...extra,
    };
  }
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nursingcare',
    ...COMMON, ...ssl, ...extra,
  };
}

const pool = mysql.createPool(buildConfig());

// Setel zona waktu sesi ke WIB (+07:00) untuk setiap koneksi baru,
// agar NOW() dan DEFAULT CURRENT_TIMESTAMP menyimpan waktu WIB.
pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+07:00'");
});

/** Helper query: mengembalikan baris hasil. */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Helper query satu baris (atau null). */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

module.exports = { pool, query, queryOne, buildConfig };
