/**
 * Seed data demo NURSINGCARE.
 * Jalankan setelah migrate: npm run seed
 *
 * Akun demo:
 *   KARU     → ID: karu       Password: karu123
 *   Perawat  → ID: perawat1..5  Password: perawat123
 */
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { wibDate } = require('../backend/utils/time');

const UNIT = 'Ruang Melati';
const pad = (n) => String(n).padStart(2, '0');

// Tanggal "N hari dari sekarang" menurut WIB → 'YYYY-MM-DD'.
function dateOffset(days) {
  const w = wibDate();
  w.setUTCDate(w.getUTCDate() + days);
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`;
}
// Datetime "N hari dari sekarang" pada jam WIB tertentu → 'YYYY-MM-DD HH:MM:SS'.
function dtOffset(days, hour = 9, min = 0) {
  const w = wibDate();
  w.setUTCDate(w.getUTCDate() + days);
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())} ${pad(hour)}:${pad(min)}:00`;
}

const { buildConfig } = require('../backend/config/db');

/**
 * Mengisi data demo. Menerima koneksi (mysql2) yang sudah terbuka.
 * Dipakai oleh CLI (`npm run seed`) maupun inisialisasi otomatis saat deploy.
 */
async function runSeed(conn) {
  console.log('→ Membersihkan data lama...');
  await conn.query(`
    SET FOREIGN_KEY_CHECKS=0;
    TRUNCATE audit_logs; TRUNCATE notifications; TRUNCATE messages;
    TRUNCATE assessment_details; TRUNCATE performance_assessments;
    TRUNCATE complaints; TRUNCATE schedule_swaps; TRUNCATE schedules;
    TRUNCATE attendance; TRUNCATE nursing_interventions; TRUNCATE sbar_reports;
    TRUNCATE patients; TRUNCATE nurses; TRUNCATE head_nurses; TRUNCATE users; TRUNCATE roles;
    SET FOREIGN_KEY_CHECKS=1;`);

  // --- Roles ---
  await conn.query(
    `INSERT INTO roles (id, name, label, description) VALUES
      (1,'karu','Kepala Ruang','Supervisi & evaluasi kinerja perawat'),
      (2,'perawat','Perawat Pelaksana','Dokumentasi asuhan keperawatan')`
  );

  const karuHash = await bcrypt.hash('karu123', 10);
  const perawatHash = await bcrypt.hash('perawat123', 10);

  // --- User KARU ---
  const [kuser] = await conn.execute(
    `INSERT INTO users (username, password_hash, role_id, full_name, email, phone)
     VALUES (?, ?, 1, ?, ?, ?)`,
    ['karu', karuHash, 'Ns. Sri Rahayu, S.Kep', 'sri.rahayu@rs.demo', '081200000001']
  );
  const [khead] = await conn.execute(
    `INSERT INTO head_nurses (user_id, nip, unit) VALUES (?, ?, ?)`,
    [kuser.insertId, '19780512 200501 2 001', UNIT]
  );
  const headNurseId = khead.insertId;

  // --- 5 Perawat ---
  const nurseData = [
    ['perawat1', 'Ns. Budi Santoso, S.Kep', 'budi@rs.demo', '081200000011'],
    ['perawat2', 'Ns. Dewi Lestari, S.Kep', 'dewi@rs.demo', '081200000012'],
    ['perawat3', 'Ns. Andi Pratama, S.Kep', 'andi@rs.demo', '081200000013'],
    ['perawat4', 'Ns. Siti Nurhaliza, A.Md.Kep', 'siti@rs.demo', '081200000014'],
    ['perawat5', 'Ns. Rian Hidayat, A.Md.Kep', 'rian@rs.demo', '081200000015'],
  ];
  const nurseIds = [];
  const nurseUserIds = [];
  for (let i = 0; i < nurseData.length; i++) {
    const [u] = await conn.execute(
      `INSERT INTO users (username, password_hash, role_id, full_name, email, phone)
       VALUES (?, ?, 2, ?, ?, ?)`,
      [nurseData[i][0], perawatHash, nurseData[i][1], nurseData[i][2], nurseData[i][3]]
    );
    const [n] = await conn.execute(
      `INSERT INTO nurses (user_id, nip, unit, head_nurse_id, join_date)
       VALUES (?, ?, ?, ?, ?)`,
      [u.insertId, `NIP-2024-${100 + i}`, UNIT, headNurseId, '2022-03-01']
    );
    nurseIds.push(n.insertId);
    nurseUserIds.push(u.insertId);
  }

  // --- Pasien ---
  const patients = [
    ['RM-0001', 'Tn. Hartono', 'L', '1962-04-10', 'Melati-01', 'A1', 'Diabetes Mellitus Tipe 2 + Ulkus'],
    ['RM-0002', 'Ny. Marlina', 'P', '1975-11-22', 'Melati-02', 'A2', 'Hipertensi + CHF'],
    ['RM-0003', 'Tn. Supardi', 'L', '1958-02-15', 'Melati-03', 'B1', 'Post Op Apendektomi'],
    ['RM-0004', 'An. Keisha', 'P', '2016-07-30', 'Melati-04', 'B2', 'Demam Berdarah Dengue'],
    ['RM-0005', 'Ny. Wulandari', 'P', '1983-09-05', 'Melati-05', 'C1', 'Pneumonia'],
    ['RM-0006', 'Tn. Joko', 'L', '1969-12-01', 'Melati-06', 'C2', 'Stroke Iskemik'],
  ];
  const patientIds = [];
  for (const p of patients) {
    const [r] = await conn.execute(
      `INSERT INTO patients (code, name, gender, birth_date, room, bed, medical_diagnosis, unit, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...p, UNIT, kuser.insertId]
    );
    patientIds.push(r.insertId);
  }

  // --- SBAR (beberapa status) ---
  const sbarSamples = [
    [nurseIds[0], patientIds[0], 'submitted',
      'Pasien Tn. Hartono mengeluh nyeri pada luka ulkus kaki kanan, skala nyeri 6/10, luka tampak kemerahan.',
      'Riwayat DM Tipe 2 sejak 8 tahun, GDS terakhir 240 mg/dL. Dirawat hari ke-3 dengan ulkus diabetikum grade 2.',
      'TD 140/90 mmHg, Nadi 92x/menit, Suhu 37.8°C, luka berbau, terdapat pus minimal. Risiko infeksi meningkat.',
      'Usulkan konsul dokter untuk evaluasi antibiotik, perawatan luka 2x/hari, dan monitoring gula darah ketat.'],
    [nurseIds[1], patientIds[1], 'reviewed',
      'Ny. Marlina sesak napas bertambah saat beraktivitas ringan, ortopnea (+).',
      'Riwayat hipertensi tidak terkontrol dan gagal jantung kongestif. Terapi furosemide dan ramipril.',
      'TD 160/100 mmHg, RR 28x/menit, SpO2 93% udara ruang, edema tungkai +2, ronki basah basal paru.',
      'Posisi semi fowler, O2 nasal 3 lpm, pantau balance cairan, lapor dokter untuk evaluasi diuretik.'],
    [nurseIds[2], patientIds[3], 'submitted',
      'An. Keisha demam tinggi hari ke-4, muncul bintik merah di lengan, lemas.',
      'DBD fase kritis, trombosit turun dari 95.000 menjadi 62.000. Belum ada perdarahan spontan.',
      'Suhu 38.9°C, Nadi 110x/menit, akral hangat, uji torniket positif, trombosit 62.000.',
      'Tingkatkan monitoring tanda syok, cek DPL ulang 6 jam, edukasi keluarga tanda bahaya.'],
    [nurseIds[0], patientIds[0], 'draft',
      'Kontrol harian luka ulkus Tn. Hartono.', 'Lanjutan perawatan hari ke-4.',
      'Luka mulai membaik, pus berkurang.', 'Lanjutkan rawat luka sesuai advis.'],
  ];
  for (const s of sbarSamples) {
    const [r] = await conn.execute(
      `INSERT INTO sbar_reports (nurse_id, patient_id, status, situation, background, assessment, recommendation, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [s[0], s[1], s[2], s[3], s[4], s[5], s[6], dtOffset(-1, 8, 30)]
    );
    if (s[2] === 'reviewed') {
      await conn.execute(
        `UPDATE sbar_reports SET karu_note=?, reviewed_by=?, reviewed_at=NOW() WHERE id=?`,
        ['Laporan lengkap dan jelas. Tingkatkan pemantauan SpO2 tiap jam.', headNurseId, r.insertId]
      );
    }
  }

  // --- Intervensi ---
  const intervSamples = [
    [nurseIds[0], patientIds[0], 'approved', 0, 'Kerusakan integritas jaringan b.d. ulkus diabetikum',
      'Luka bersih, granulasi membaik dalam 5 hari', 'Perawatan Luka (Wound Care)',
      'Melakukan perawatan luka ulkus kaki kanan dengan teknik aseptik. Luka dibersihkan menggunakan NaCl 0.9%, '
      + 'jaringan nekrotik didebridement secara konservatif, kemudian diberi topikal sesuai advis dan ditutup kasa steril. '
      + 'Pasien diedukasi untuk menjaga kaki tetap kering dan tidak menapak pada area luka.',
      'Pasien kooperatif, nyeri saat perawatan skala 4/10, tidak ada perdarahan aktif.',
      'Luka tampak lebih bersih, pus berkurang, tepi luka mulai granulasi.',
      'Masalah teratasi sebagian. Risiko infeksi menurun.',
      'Lanjutkan perawatan luka 2x/hari dan monitoring gula darah.'],
    [nurseIds[1], patientIds[1], 'submitted', 0, 'Pola napas tidak efektif b.d. kelebihan cairan',
      'Sesak berkurang, SpO2 >95% dalam 24 jam', 'Manajemen Jalan Napas & Oksigenasi',
      'Memberikan posisi semi fowler 45 derajat, memasang oksigen nasal kanul 3 lpm, dan memantau saturasi oksigen '
      + 'tiap jam. Mengajarkan teknik napas dalam dan batuk efektif. Membatasi asupan cairan sesuai program dan '
      + 'mencatat balance cairan.',
      'Pasien merasa lebih nyaman, sesak berkurang setelah pemberian oksigen.',
      'SpO2 naik dari 93% menjadi 96%, RR turun menjadi 24x/menit.',
      'Masalah teratasi sebagian, pola napas membaik.',
      'Pertahankan oksigenasi, evaluasi balance cairan tiap shift.'],
    [nurseIds[2], patientIds[3], 'revision', 0, 'Hipertermia b.d. proses infeksi virus dengue',
      'Suhu dalam rentang normal', 'Manajemen Demam',
      'Melakukan kompres hangat, memberikan antipiretik sesuai advis, menganjurkan banyak minum, '
      + 'dan memantau suhu tiap 4 jam.',
      'Anak rewel, mau minum sedikit demi sedikit.',
      'Suhu turun dari 38.9°C menjadi 37.9°C.',
      'Masalah teratasi sebagian.',
      'Lanjutkan monitoring suhu dan tanda perdarahan.'],
    [nurseIds[3], patientIds[4], 'submitted', 1, 'Bersihan jalan napas tidak efektif b.d. sekret berlebih',
      'Jalan napas bersih, sekret dapat dikeluarkan', 'Fisioterapi Dada (rencana)',
      'RENCANA: akan dilakukan fisioterapi dada dan nebulisasi sesuai jadwal pukul 14.00, dilanjutkan latihan '
      + 'batuk efektif. Rencana ini belum dilaksanakan, menunggu jam tindakan.',
      null, null, null, 'Akan dievaluasi setelah tindakan dilakukan.'],
  ];
  for (const it of intervSamples) {
    const [r] = await conn.execute(
      `INSERT INTO nursing_interventions
        (nurse_id, patient_id, status, is_plan, nursing_diagnosis, goal, intervention_type,
         detail_description, patient_response, result, evaluation, follow_up, executed_at, performer_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [it[0], it[1], it[2], it[3], it[4], it[5], it[6], it[7], it[8], it[9], it[10], it[11],
       it[3] ? null : dtOffset(-1, 10, 0), null, dtOffset(-1, 10, 15)]
    );
    if (it[2] === 'approved') {
      await conn.execute(`UPDATE nursing_interventions SET karu_note=?, verified_by=?, verified_at=NOW() WHERE id=?`,
        ['Dokumentasi sangat baik dan detail. Pertahankan.', headNurseId, r.insertId]);
    }
    if (it[2] === 'revision') {
      await conn.execute(`UPDATE nursing_interventions SET karu_note=?, verified_by=?, verified_at=NOW() WHERE id=?`,
        ['Mohon lengkapi data suhu akhir dan respons keluarga terhadap edukasi.', headNurseId, r.insertId]);
    }
  }

  // --- Absensi (7 hari terakhir untuk semua perawat) ---
  const statuses = ['hadir', 'hadir', 'hadir', 'terlambat', 'hadir', 'izin', 'hadir'];
  for (let i = 0; i < nurseIds.length; i++) {
    for (let day = 6; day >= 1; day--) {
      const st = statuses[(i + day) % statuses.length];
      const checkIn = (st === 'izin' || st === 'sakit') ? null : dtOffset(-day, 7, (i * 3) % 20);
      const checkOut = checkIn ? dtOffset(-day, 14, 0) : null;
      await conn.execute(
        `INSERT INTO attendance (nurse_id, work_date, check_in, check_out, status, method)
         VALUES (?, ?, ?, ?, ?, 'manual')`,
        [nurseIds[i], dateOffset(-day), checkIn, checkOut, st]
      );
    }
    // Hari ini: perawat 1-3 sudah check-in, 4-5 belum.
    if (i < 3) {
      await conn.execute(
        `INSERT INTO attendance (nurse_id, work_date, check_in, status, method)
         VALUES (?, CURDATE(), ?, 'hadir', 'manual')`,
        [nurseIds[i], dtOffset(0, 7, i)]
      );
    }
  }

  // --- Jadwal dinas (hari ini + 6 hari ke depan) ---
  const shifts = ['pagi', 'siang', 'malam', 'pagi', 'libur'];
  for (let day = 0; day <= 6; day++) {
    for (let i = 0; i < nurseIds.length; i++) {
      const shift = shifts[(i + day) % shifts.length];
      await conn.execute(
        `INSERT INTO schedules (nurse_id, work_date, shift, head_nurse_id, created_by)
         VALUES (?, ?, ?, ?, ?)`,
        [nurseIds[i], dateOffset(day), shift, headNurseId, kuser.insertId]
      );
    }
  }

  // --- Penilaian kinerja (1 per perawat) ---
  const { ASSESSMENT_ASPECTS, scoreToGrade } = require('../backend/config/constants');
  const scoreSets = [
    [5, 5, 4, 5, 4, 4, 5, 4, 5],
    [4, 4, 4, 3, 4, 4, 4, 5, 4],
    [3, 4, 3, 3, 3, 3, 4, 4, 3],
    [5, 4, 5, 4, 5, 4, 4, 4, 5],
    [4, 3, 4, 4, 4, 3, 3, 4, 4],
  ];
  for (let i = 0; i < nurseIds.length; i++) {
    const scores = scoreSets[i];
    let total = 0, wsum = 0;
    const details = ASSESSMENT_ASPECTS.map((a, idx) => {
      total += (scores[idx] / 5) * a.weight; wsum += a.weight;
      return { ...a, score: scores[idx] };
    });
    const final = Math.round(((total / wsum) * 100) * 100) / 100;
    const grade = scoreToGrade(final);
    const [pa] = await conn.execute(
      `INSERT INTO performance_assessments
        (nurse_id, assessor_id, period_label, period_start, period_end, final_score, grade, evaluation_note, recommendation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [nurseIds[i], headNurseId, 'Periode Bulan Ini', dateOffset(-30), dateOffset(0), final, grade,
       'Kinerja secara umum sesuai standar. Dokumentasi dan kedisiplinan menjadi perhatian utama.',
       final >= 85 ? 'Pertahankan kualitas dokumentasi dan ketepatan waktu.' :
         'Tingkatkan kelengkapan dokumentasi ASKEP dan ketepatan waktu pelaporan.']
    );
    for (const d of details) {
      await conn.execute(
        `INSERT INTO assessment_details (assessment_id, aspect_key, aspect_label, score, weight)
         VALUES (?, ?, ?, ?, ?)`,
        [pa.insertId, d.key, d.label, d.score, d.weight]
      );
    }
  }

  // --- Keluhan ---
  const complaints = [
    [nurseIds[0], 'alat', 'Tensimeter rusak', 'Tensimeter digital di nurse station error, menghambat pemeriksaan TTV rutin.', 'tinggi', 'baru'],
    [nurseIds[1], 'beban_kerja', 'Rasio perawat-pasien tinggi', 'Shift malam hanya 2 perawat untuk 15 pasien, beban kerja berat.', 'sedang', 'diproses'],
    [nurseIds[3], 'fasilitas', 'AC ruang perawatan bocor', 'AC ruang B meneteskan air mendekati stop kontak, berisiko.', 'tinggi', 'selesai'],
  ];
  for (const c of complaints) {
    const [r] = await conn.execute(
      `INSERT INTO complaints (nurse_id, category, title, description, priority, status)
       VALUES (?, ?, ?, ?, ?, ?)`, c);
    if (c[5] !== 'baru') {
      await conn.execute(`UPDATE complaints SET karu_response=?, handled_by=?, handled_at=NOW() WHERE id=?`,
        [c[5] === 'selesai' ? 'Teknisi sudah memperbaiki, terima kasih laporannya.' : 'Sedang dikoordinasikan dengan bagian SDM.',
         headNurseId, r.insertId]);
    }
  }

  // --- Notifikasi awal untuk KARU ---
  await conn.execute(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES
      (?, 'sbar', 'Laporan SBAR baru', 'Terdapat laporan SBAR menunggu review.', '/karu/sbar.html'),
      (?, 'keluhan', 'Keluhan baru', 'Tensimeter rusak dilaporkan perawat.', '/karu/keluhan.html')`,
    [kuser.insertId, kuser.insertId]
  );
  // Notifikasi untuk perawat1
  await conn.execute(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES
      (?, 'intervensi', 'Intervensi disetujui', 'Dokumentasi intervensi Anda disetujui KARU.', '/perawat/intervensi.html')`,
    [nurseUserIds[0]]
  );

  console.log('✓ Seed selesai.');
  console.log('────────────────────────────────────────');
  console.log('  AKUN DEMO');
  console.log('  KARU    → ID: karu       | Password: karu123');
  console.log('  Perawat → ID: perawat1   | Password: perawat123');
  console.log('            (hingga perawat5, password sama)');
  console.log('────────────────────────────────────────');
}

module.exports = { runSeed };

// Jalankan sebagai skrip CLI: `npm run seed`
if (require.main === module) {
  (async () => {
    const conn = await mysql.createConnection({ ...buildConfig(), multipleStatements: true });
    try {
      await conn.query("SET time_zone = '+07:00'");
      await runSeed(conn);
    } catch (err) {
      console.error('✗ Seed gagal:', err.message);
      process.exitCode = 1;
    } finally {
      await conn.end();
    }
    process.exit(process.exitCode || 0);
  })();
}
