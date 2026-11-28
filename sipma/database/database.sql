-- =====================================================================
-- SIPMA - Sistem Informasi Pemantauan Akademik (Tahap 5: PHP + MySQL)
-- Struktur database. Import lewat phpMyAdmin > tab Import
-- (jangan pilih database dulu).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS sipma CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sipma;

-- 1. PENGGUNA: semua akun (admin, dosen PA, mahasiswa) ada di sini.
CREATE TABLE IF NOT EXISTS pengguna (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    npm_nidn    VARCHAR(20)  NOT NULL,
    nama        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL,
    no_telepon  VARCHAR(20)  NULL,
    password    VARCHAR(255) NOT NULL,              -- hasil password_hash()
    peran       ENUM('admin','dosen','mahasiswa') NOT NULL DEFAULT 'mahasiswa',
    status      ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',
    dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_pengguna_npm_nidn (npm_nidn),
    UNIQUE KEY uq_pengguna_email (email)
) ENGINE=InnoDB;

-- 2. MAHASISWA: data tambahan khusus akun berperan mahasiswa (relasi 1-1 ke pengguna)
--    dan penunjuk dosen PA-nya (relasi ke pengguna lain).
CREATE TABLE IF NOT EXISTS mahasiswa (
    id_pengguna INT UNSIGNED NOT NULL,
    angkatan    SMALLINT UNSIGNED NOT NULL,
    semester    TINYINT UNSIGNED NOT NULL DEFAULT 1,  -- semester terakhir yang tercatat
    id_dosen_pa INT UNSIGNED NULL,
    PRIMARY KEY (id_pengguna),
    KEY idx_mahasiswa_dosen (id_dosen_pa),
    CONSTRAINT fk_mahasiswa_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna (id) ON DELETE CASCADE,
    CONSTRAINT fk_mahasiswa_dosen    FOREIGN KEY (id_dosen_pa) REFERENCES pengguna (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 3. DATA_AKADEMIK: satu baris per mahasiswa per semester (relasi 1-N).
CREATE TABLE IF NOT EXISTS data_akademik (
    id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_mahasiswa INT UNSIGNED NOT NULL,
    semester     TINYINT UNSIGNED NOT NULL,
    ipk          DECIMAL(3,2) NOT NULL,
    ips          DECIMAL(3,2) NOT NULL,
    sks_lulus    SMALLINT UNSIGNED NOT NULL,           -- kumulatif
    mengulang    TINYINT UNSIGNED NOT NULL DEFAULT 0,  -- jumlah mata kuliah mengulang (kumulatif)
    diubah_pada  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_akademik_semester (id_mahasiswa, semester),
    CONSTRAINT fk_akademik_mahasiswa FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa (id_pengguna) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. KHS_UPLOAD: berkas KHS (PDF) yang diunggah mahasiswa untuk divalidasi admin.
CREATE TABLE IF NOT EXISTS khs_upload (
    id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_mahasiswa   INT UNSIGNED NOT NULL,
    semester_label VARCHAR(30)  NOT NULL,              -- contoh: Genap 2025/2026
    nama_file      VARCHAR(150) NOT NULL,              -- nama asli dari pengguna
    nama_tersimpan VARCHAR(80)  NOT NULL,              -- nama acak di folder uploads/khs
    ukuran_byte    INT UNSIGNED NOT NULL DEFAULT 0,
    status         ENUM('menunggu','terverifikasi') NOT NULL DEFAULT 'menunggu',
    diunggah_pada  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_khs_mahasiswa (id_mahasiswa),
    CONSTRAINT fk_khs_mahasiswa FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa (id_pengguna) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. DATA_LATIH: data historis berlabel untuk melatih Naive Bayes.
CREATE TABLE IF NOT EXISTS data_latih (
    id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    semester  TINYINT UNSIGNED NOT NULL,
    ipk       DECIMAL(3,2) NOT NULL,
    ips       DECIMAL(3,2) NOT NULL,
    sks_lulus SMALLINT UNSIGNED NOT NULL,
    mengulang TINYINT UNSIGNED NOT NULL,
    kelas     ENUM('rendah','sedang','tinggi') NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

-- 6. KLASIFIKASI_RISIKO: hasil Naive Bayes terbaru tiap mahasiswa + status verifikasi admin.
CREATE TABLE IF NOT EXISTS klasifikasi_risiko (
    id_mahasiswa        INT UNSIGNED NOT NULL,
    risiko              ENUM('rendah','sedang','tinggi') NOT NULL,
    p_rendah            DECIMAL(5,2) NOT NULL,
    p_sedang            DECIMAL(5,2) NOT NULL,
    p_tinggi            DECIMAL(5,2) NOT NULL,
    status              ENUM('perlu_verifikasi','terverifikasi') NOT NULL DEFAULT 'perlu_verifikasi',
    diproses_pada       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    diverifikasi_oleh   INT UNSIGNED NULL,
    diverifikasi_pada   DATETIME NULL,
    PRIMARY KEY (id_mahasiswa),
    CONSTRAINT fk_klasifikasi_mahasiswa FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa (id_pengguna) ON DELETE CASCADE,
    CONSTRAINT fk_klasifikasi_admin     FOREIGN KEY (diverifikasi_oleh) REFERENCES pengguna (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. TINDAK_LANJUT: catatan pembinaan dosen PA untuk mahasiswa.
CREATE TABLE IF NOT EXISTS tindak_lanjut (
    id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_mahasiswa INT UNSIGNED NOT NULL,
    id_dosen     INT UNSIGNED NOT NULL,
    tanggal      DATE NOT NULL,
    catatan      VARCHAR(500) NOT NULL,
    dibuat_pada  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_tindak_mahasiswa (id_mahasiswa, tanggal),
    CONSTRAINT fk_tindak_mahasiswa FOREIGN KEY (id_mahasiswa) REFERENCES mahasiswa (id_pengguna) ON DELETE CASCADE,
    CONSTRAINT fk_tindak_dosen     FOREIGN KEY (id_dosen)     REFERENCES pengguna (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. JADWAL_BIMBINGAN: hari dan jam bimbingan dosen PA (satu baris per hari).
CREATE TABLE IF NOT EXISTS jadwal_bimbingan (
    id_dosen    INT UNSIGNED NOT NULL,
    hari        ENUM('senin','selasa','rabu','kamis','jumat') NOT NULL,
    jam_mulai   TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    PRIMARY KEY (id_dosen, hari),
    CONSTRAINT fk_jadwal_dosen FOREIGN KEY (id_dosen) REFERENCES pengguna (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. RESET_TOKEN: permintaan reset password (token disimpan dalam bentuk hash).
CREATE TABLE IF NOT EXISTS reset_token (
    id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_pengguna       INT UNSIGNED NOT NULL,
    token_hash        CHAR(64)     NOT NULL,           -- sha256 dari token
    password_baru     VARCHAR(255) NOT NULL,           -- hash password baru, baru dipakai setelah dikonfirmasi
    kedaluwarsa_pada  DATETIME NOT NULL,
    sudah_dipakai     TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reset_token (token_hash),
    CONSTRAINT fk_reset_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. AKTIVITAS_LOG: jejak aktivitas untuk kartu "Aktivitas Terbaru" di beranda admin.
CREATE TABLE IF NOT EXISTS aktivitas_log (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    judul       VARCHAR(120) NOT NULL,
    id_pengguna INT UNSIGNED NULL,
    waktu       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_aktivitas_waktu (waktu),
    CONSTRAINT fk_aktivitas_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna (id) ON DELETE SET NULL
) ENGINE=InnoDB;
