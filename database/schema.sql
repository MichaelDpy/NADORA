-- ============================================================
--  NURSINGCARE - Skema Basis Data (MySQL 8.x)
--  Integrated Nursing Supervision and Documentation System
-- ============================================================
--  Jalankan: npm run migrate   (atau)   mysql -u root -p < database/schema.sql
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Hapus tabel lama (urutan aman) bila melakukan reinstalasi -------------
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS assessment_details;
DROP TABLE IF EXISTS performance_assessments;
DROP TABLE IF EXISTS complaints;
DROP TABLE IF EXISTS schedule_swaps;
DROP TABLE IF EXISTS schedules;
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS nursing_interventions;
DROP TABLE IF EXISTS sbar_reports;
DROP TABLE IF EXISTS patients;
DROP TABLE IF EXISTS nurses;
DROP TABLE IF EXISTS head_nurses;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- 1. roles  : daftar peran/hak akses
-- ============================================================
CREATE TABLE roles (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(30)  NOT NULL UNIQUE,      -- 'karu' | 'perawat'
  label       VARCHAR(80)  NOT NULL,
  description VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 2. users  : akun login seluruh pengguna
-- ============================================================
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,     -- ID pengguna untuk login
  password_hash VARCHAR(255) NOT NULL,            -- hasil bcrypt
  role_id       INT          NOT NULL,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(120) NULL,
  phone         VARCHAR(30)  NULL,
  photo_url     VARCHAR(255) NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  last_login    DATETIME     NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
  INDEX idx_users_role (role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 3. head_nurses : profil Kepala Ruang (KARU)
-- ============================================================
CREATE TABLE head_nurses (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  user_id   INT          NOT NULL UNIQUE,
  nip       VARCHAR(30)  NULL,
  unit      VARCHAR(80)  NOT NULL,                -- ruang/unit yang dipimpin
  position  VARCHAR(80)  NULL DEFAULT 'Kepala Ruang',
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_headnurse_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 4. nurses : profil Perawat pelaksana
-- ============================================================
CREATE TABLE nurses (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT          NOT NULL UNIQUE,
  nip           VARCHAR(30)  NULL,
  unit          VARCHAR(80)  NOT NULL,
  position      VARCHAR(80)  NULL DEFAULT 'Perawat Pelaksana',
  head_nurse_id INT          NULL,                -- KARU penanggung jawab
  join_date     DATE         NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_nurse_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_nurse_head FOREIGN KEY (head_nurse_id) REFERENCES head_nurses(id) ON DELETE SET NULL,
  INDEX idx_nurse_head (head_nurse_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 5. patients : data pasien
-- ============================================================
CREATE TABLE patients (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(30)  NOT NULL UNIQUE,     -- kode/no. rekam medis
  name          VARCHAR(120) NOT NULL,
  gender        ENUM('L','P') NOT NULL,
  birth_date    DATE         NULL,
  room          VARCHAR(40)  NULL,
  bed           VARCHAR(20)  NULL,
  medical_diagnosis VARCHAR(255) NULL,
  unit          VARCHAR(80)  NULL,
  created_by    INT          NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_patient_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 6. sbar_reports : laporan komunikasi SBAR
-- ============================================================
CREATE TABLE sbar_reports (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id       INT          NOT NULL,
  patient_id     INT          NOT NULL,
  situation      TEXT         NOT NULL,
  background     TEXT         NOT NULL,
  assessment     TEXT         NOT NULL,
  recommendation TEXT         NOT NULL,
  status         ENUM('draft','submitted','reviewed') NOT NULL DEFAULT 'draft',
  karu_note      TEXT         NULL,
  reviewed_by    INT          NULL,               -- head_nurses.id
  reviewed_at    DATETIME     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sbar_nurse   FOREIGN KEY (nurse_id)    REFERENCES nurses(id)      ON DELETE CASCADE,
  CONSTRAINT fk_sbar_patient FOREIGN KEY (patient_id)  REFERENCES patients(id)    ON DELETE CASCADE,
  CONSTRAINT fk_sbar_review  FOREIGN KEY (reviewed_by) REFERENCES head_nurses(id) ON DELETE SET NULL,
  INDEX idx_sbar_nurse (nurse_id),
  INDEX idx_sbar_status (status),
  INDEX idx_sbar_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 7. nursing_interventions : dokumentasi & rencana intervensi
-- ============================================================
CREATE TABLE nursing_interventions (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id          INT          NOT NULL,
  patient_id        INT          NOT NULL,
  nursing_diagnosis VARCHAR(255) NOT NULL,
  goal              TEXT         NULL,            -- tujuan intervensi
  intervention_type VARCHAR(120) NOT NULL,
  is_plan           TINYINT(1)   NOT NULL DEFAULT 0,  -- 1 = rencana (belum dilakukan)
  executed_at       DATETIME     NULL,            -- tanggal/waktu pelaksanaan
  performer_name    VARCHAR(120) NULL,
  detail_description TEXT        NOT NULL,         -- uraian lengkap tindakan (kolom luas)
  patient_response  TEXT         NULL,
  result            TEXT         NULL,
  evaluation        TEXT         NULL,
  follow_up         TEXT         NULL,
  status            ENUM('draft','submitted','approved','revision') NOT NULL DEFAULT 'draft',
  karu_note         TEXT         NULL,
  verified_by       INT          NULL,
  verified_at       DATETIME     NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_int_nurse   FOREIGN KEY (nurse_id)    REFERENCES nurses(id)      ON DELETE CASCADE,
  CONSTRAINT fk_int_patient FOREIGN KEY (patient_id)  REFERENCES patients(id)    ON DELETE CASCADE,
  CONSTRAINT fk_int_verify  FOREIGN KEY (verified_by) REFERENCES head_nurses(id) ON DELETE SET NULL,
  INDEX idx_int_nurse (nurse_id),
  INDEX idx_int_status (status),
  INDEX idx_int_plan (is_plan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 8. attendance : absensi kehadiran perawat
-- ============================================================
CREATE TABLE attendance (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id   INT          NOT NULL,
  work_date  DATE         NOT NULL,
  check_in   DATETIME     NULL,
  check_out  DATETIME     NULL,
  status     ENUM('hadir','terlambat','izin','sakit','alpha') NOT NULL DEFAULT 'hadir',
  method     VARCHAR(30)  NULL DEFAULT 'manual',  -- manual | qr | geo
  note       VARCHAR(255) NULL,
  latitude   DECIMAL(10,7) NULL,
  longitude  DECIMAL(10,7) NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_att_nurse FOREIGN KEY (nurse_id) REFERENCES nurses(id) ON DELETE CASCADE,
  UNIQUE KEY uq_att_nurse_date (nurse_id, work_date),
  INDEX idx_att_date (work_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 9. schedules : jadwal dinas
-- ============================================================
CREATE TABLE schedules (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id      INT          NOT NULL,
  work_date     DATE         NOT NULL,
  shift         ENUM('pagi','siang','malam','libur') NOT NULL,
  head_nurse_id INT          NULL,
  note          VARCHAR(255) NULL,
  created_by    INT          NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sch_nurse FOREIGN KEY (nurse_id)      REFERENCES nurses(id)      ON DELETE CASCADE,
  CONSTRAINT fk_sch_head  FOREIGN KEY (head_nurse_id) REFERENCES head_nurses(id) ON DELETE SET NULL,
  UNIQUE KEY uq_sch_nurse_date (nurse_id, work_date),
  INDEX idx_sch_date (work_date),
  INDEX idx_sch_shift (shift)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 10. schedule_swaps : pengajuan tukar jadwal oleh perawat
-- ============================================================
CREATE TABLE schedule_swaps (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id    INT          NOT NULL,
  schedule_id INT          NULL,
  reason      TEXT         NOT NULL,
  desired_date DATE        NULL,
  desired_shift ENUM('pagi','siang','malam','libur') NULL,
  status      ENUM('diajukan','disetujui','ditolak') NOT NULL DEFAULT 'diajukan',
  karu_note   TEXT         NULL,
  handled_by  INT          NULL,
  handled_at  DATETIME     NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_swap_nurse FOREIGN KEY (nurse_id)    REFERENCES nurses(id)      ON DELETE CASCADE,
  CONSTRAINT fk_swap_sch   FOREIGN KEY (schedule_id) REFERENCES schedules(id)   ON DELETE SET NULL,
  CONSTRAINT fk_swap_head  FOREIGN KEY (handled_by)  REFERENCES head_nurses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 11. complaints : keluhan & kendala perawat
-- ============================================================
CREATE TABLE complaints (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id    INT          NOT NULL,
  category    VARCHAR(60)  NOT NULL,              -- tenaga|fasilitas|alat|dokumentasi|komunikasi|beban_kerja|pelayanan|lainnya
  title       VARCHAR(150) NOT NULL,
  description TEXT         NOT NULL,
  image_url   VARCHAR(255) NULL,
  priority    ENUM('rendah','sedang','tinggi') NOT NULL DEFAULT 'sedang',
  status      ENUM('baru','diproses','selesai') NOT NULL DEFAULT 'baru',
  karu_response TEXT       NULL,
  handled_by  INT          NULL,
  handled_at  DATETIME     NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_comp_nurse FOREIGN KEY (nurse_id)   REFERENCES nurses(id)      ON DELETE CASCADE,
  CONSTRAINT fk_comp_head  FOREIGN KEY (handled_by) REFERENCES head_nurses(id) ON DELETE SET NULL,
  INDEX idx_comp_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 12. performance_assessments : penilaian kinerja (header)
-- ============================================================
CREATE TABLE performance_assessments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nurse_id      INT          NOT NULL,
  assessor_id   INT          NOT NULL,            -- head_nurses.id
  period_label  VARCHAR(40)  NULL,                -- mis. "November 2026"
  period_start  DATE         NULL,
  period_end    DATE         NULL,
  final_score   DECIMAL(5,2) NOT NULL DEFAULT 0,  -- 0-100
  grade         VARCHAR(30)  NULL,                -- Sangat Baik/Baik/Cukup/Kurang
  evaluation_note TEXT       NULL,
  recommendation  TEXT       NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pa_nurse    FOREIGN KEY (nurse_id)    REFERENCES nurses(id)      ON DELETE CASCADE,
  CONSTRAINT fk_pa_assessor FOREIGN KEY (assessor_id) REFERENCES head_nurses(id) ON DELETE CASCADE,
  INDEX idx_pa_nurse (nurse_id),
  INDEX idx_pa_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 13. assessment_details : rincian aspek penilaian (per aspek)
-- ============================================================
CREATE TABLE assessment_details (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT          NOT NULL,
  aspect_key    VARCHAR(50)  NOT NULL,
  aspect_label  VARCHAR(120) NOT NULL,
  score         TINYINT      NOT NULL,            -- skala 1-5
  weight        DECIMAL(5,2) NOT NULL DEFAULT 0,  -- bobot persen
  note          VARCHAR(255) NULL,
  CONSTRAINT fk_ad_assessment FOREIGN KEY (assessment_id) REFERENCES performance_assessments(id) ON DELETE CASCADE,
  INDEX idx_ad_assessment (assessment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 14. notifications : notifikasi pengguna
-- ============================================================
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,              -- penerima
  type       VARCHAR(40)  NOT NULL,              -- sbar|intervensi|absensi|keluhan|jadwal|penilaian|pesan
  title      VARCHAR(150) NOT NULL,
  message    VARCHAR(255) NULL,
  link       VARCHAR(255) NULL,
  is_read    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 15. messages : Communication Center (KARU <-> Perawat)
-- ============================================================
CREATE TABLE messages (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  sender_id   INT          NOT NULL,
  receiver_id INT          NOT NULL,
  body        TEXT         NOT NULL,
  is_read     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_sender   FOREIGN KEY (sender_id)   REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_receiver FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_msg_pair (sender_id, receiver_id),
  INDEX idx_msg_receiver (receiver_id, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 16. audit_logs : jejak audit aktivitas penting
-- ============================================================
CREATE TABLE audit_logs (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NULL,
  actor_name VARCHAR(120) NULL,
  action     VARCHAR(40)  NOT NULL,              -- create|update|delete|verify|login|logout
  entity     VARCHAR(50)  NOT NULL,              -- nama tabel/objek
  entity_id  INT          NULL,
  detail     VARCHAR(255) NULL,
  ip_address VARCHAR(45)  NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_entity (entity, entity_id),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
