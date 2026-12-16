-- SIGERAK: skema MySQL / MariaDB. Dijalankan otomatis oleh server saat pertama jalan,
-- atau manual:  mysql -u root -p < server/schema.sql
CREATE DATABASE IF NOT EXISTS sigerak CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sigerak;

CREATE TABLE IF NOT EXISTS users (
  username   VARCHAR(24)  NOT NULL PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  role       ENUM('siswa','guru') NOT NULL,
  pass_hash  VARCHAR(200) NOT NULL,
  kls        VARCHAR(20)  NOT NULL DEFAULT '-',
  totp_secret   VARCHAR(200) NULL,            -- rahasia 2FA guru (terenkripsi AES-256-GCM)
  totp_on       TINYINT      NOT NULL DEFAULT 0,
  totp_last     BIGINT       NOT NULL DEFAULT 0, -- langkah waktu terakhir yang dipakai (cegah kode dipakai ulang)
  backup_codes  TEXT         NULL,            -- hash kode cadangan sekali pakai
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- satu kode siswa per tahun ajaran
CREATE TABLE IF NOT EXISTS ta_codes (
  ta   VARCHAR(9)  NOT NULL PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- siswa terdaftar per tahun ajaran + kelasnya
CREATE TABLE IF NOT EXISTS enrollments (
  username VARCHAR(24) NOT NULL,
  ta       VARCHAR(9)  NOT NULL,
  kelas    VARCHAR(20) NOT NULL,
  PRIMARY KEY (username, ta),
  FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
) ENGINE=InnoDB;

-- riwayat sesi latihan
CREATE TABLE IF NOT EXISTS session_logs (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(24) NOT NULL,
  t        BIGINT      NOT NULL,
  plan     VARCHAR(30) NOT NULL,
  avg_sim  SMALLINT    NOT NULL,
  stars    TINYINT     NOT NULL,
  n        SMALLINT    NOT NULL,
  dur      INT         NOT NULL,
  results  TEXT        NOT NULL,
  rec_id   VARCHAR(24) NULL,
  INDEX (username), INDEX (t),
  FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
) ENGINE=InnoDB;

-- rekaman kerangka 13 sendi (JSON terkompresi gzip)
CREATE TABLE IF NOT EXISTS recordings (
  id       VARCHAR(24) NOT NULL PRIMARY KEY,
  username VARCHAR(24) NOT NULL,
  t        BIGINT      NOT NULL,
  n        INT         NOT NULL,
  data     MEDIUMBLOB  NOT NULL,
  INDEX (username),
  FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
) ENGINE=InnoDB;

-- pengaturan global: kode guru, gerakan yang tampil untuk siswa, model AI
CREATE TABLE IF NOT EXISTS settings (
  k VARCHAR(30) NOT NULL PRIMARY KEY,
  v TEXT NOT NULL
) ENGINE=InnoDB;

-- catatan keamanan: login guru, 2FA, dan setiap pembukaan rekaman
CREATE TABLE IF NOT EXISTS audit_log (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  t        BIGINT       NOT NULL,
  username VARCHAR(24)  NOT NULL,
  action   VARCHAR(30)  NOT NULL,
  ip       VARCHAR(64)  NOT NULL DEFAULT '',
  detail   VARCHAR(200) NOT NULL DEFAULT '',
  INDEX (t), INDEX (username)
) ENGINE=InnoDB;

-- video kamera siswa (hanya guru dengan 2FA yang bisa menonton). Dipotong 256 KB per baris.
CREATE TABLE IF NOT EXISTS videos (
  id       VARCHAR(24) NOT NULL PRIMARY KEY,
  username VARCHAR(24) NOT NULL,
  t        BIGINT      NOT NULL,
  mime     VARCHAR(20) NOT NULL,
  size     INT         NOT NULL,
  INDEX (username)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS video_parts (
  id   VARCHAR(24) NOT NULL,
  seq  INT         NOT NULL,
  data MEDIUMBLOB  NOT NULL,
  PRIMARY KEY (id, seq)
) ENGINE=InnoDB;
