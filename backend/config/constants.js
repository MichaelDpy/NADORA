/**
 * Konstanta domain & konfigurasi penilaian kinerja.
 * Bobot aspek penilaian DAPAT DIKONFIGURASI di sini (total = 100).
 */

// Aspek penilaian kinerja perawat + bobot default (persen). Total = 100.
const ASSESSMENT_ASPECTS = [
  { key: 'kedisiplinan',   label: 'Kedisiplinan & Ketepatan Waktu',      weight: 12 },
  { key: 'kehadiran',      label: 'Kehadiran',                           weight: 12 },
  { key: 'kelengkapan_askep', label: 'Kelengkapan Dokumentasi ASKEP',    weight: 14 },
  { key: 'ketepatan_sbar', label: 'Ketepatan & Kelengkapan Laporan SBAR', weight: 12 },
  { key: 'intervensi',     label: 'Pelaksanaan Intervensi Keperawatan',  weight: 14 },
  { key: 'ketepatan_lapor', label: 'Ketepatan Waktu Pelaporan',          weight: 10 },
  { key: 'kepatuhan_sop',  label: 'Kepatuhan terhadap Prosedur/SOP',     weight: 10 },
  { key: 'komunikasi',     label: 'Komunikasi & Kerja Sama Tim',         weight: 8 },
  { key: 'tanggung_jawab', label: 'Tanggung Jawab dalam Tugas',          weight: 8 },
];

// Kategori keluhan/kendala.
const COMPLAINT_CATEGORIES = [
  { key: 'tenaga',       label: 'Kekurangan Tenaga Perawat' },
  { key: 'fasilitas',    label: 'Kendala Fasilitas' },
  { key: 'alat',         label: 'Kekurangan Alat Kesehatan' },
  { key: 'dokumentasi',  label: 'Kendala Dokumentasi' },
  { key: 'komunikasi',   label: 'Masalah Komunikasi' },
  { key: 'beban_kerja',  label: 'Beban Kerja' },
  { key: 'pelayanan',    label: 'Kendala Pelayanan Pasien' },
  { key: 'lainnya',      label: 'Keluhan Lainnya' },
];

// Konversi skor akhir (0-100) menjadi predikat.
function scoreToGrade(score) {
  if (score >= 90) return 'Sangat Baik';
  if (score >= 80) return 'Baik';
  if (score >= 70) return 'Cukup';
  if (score >= 60) return 'Kurang';
  return 'Perlu Pembinaan';
}

const ROLES = { KARU: 'karu', PERAWAT: 'perawat' };

module.exports = {
  ASSESSMENT_ASPECTS,
  COMPLAINT_CATEGORIES,
  scoreToGrade,
  ROLES,
};
