/**
 * Utilitas waktu WIB (Waktu Indonesia Barat, UTC+7).
 * Menghasilkan string tanggal/datetime dalam WIB tanpa bergantung pada
 * zona waktu OS server (Railway berjalan di UTC).
 */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');

/** Objek Date yang digeser ke WIB (dibaca via getUTC* → menghasilkan jam WIB). */
function wibDate(base = new Date()) {
  return new Date(base.getTime() + WIB_OFFSET_MS);
}

/** 'YYYY-MM-DD HH:MM:SS' dalam WIB (untuk kolom DATETIME). */
function nowSql(base = new Date()) {
  const w = wibDate(base);
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())} `
    + `${pad(w.getUTCHours())}:${pad(w.getUTCMinutes())}:${pad(w.getUTCSeconds())}`;
}

/** 'YYYY-MM-DD' dalam WIB (tanggal hari ini menurut WIB). */
function todaySql(base = new Date()) {
  const w = wibDate(base);
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`;
}

/** Jam & menit saat ini menurut WIB. */
function wibHM(base = new Date()) {
  const w = wibDate(base);
  return { h: w.getUTCHours(), m: w.getUTCMinutes() };
}

module.exports = { wibDate, nowSql, todaySql, wibHM, WIB_OFFSET_MS };
