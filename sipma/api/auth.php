<?php
// Registrasi, login, logout, reset password, dan profil.

function auth_me()
{
    $user = pengguna_login();
    kirim(['user' => $user ? data_pengguna($user) : null]);
}

function auth_register()
{
    $in = body();
    $error = [];

    [$nomor, $e, $peran] = cek_npm_nidn($in['npm_nidn'] ?? null);
    if ($e) {
        $error['npm_nidn'] = $e;
    }
    [$nama, $e] = cek_teks($in['nama'] ?? null, 100, 'Nama lengkap');
    if ($e) {
        $error['nama'] = $e;
    }
    [$email, $e] = cek_email($in['email'] ?? null);
    if ($e) {
        $error['email'] = $e;
    }
    [$sandi, $e] = cek_sandi($in['password'] ?? null);
    if ($e) {
        $error['password'] = $e;
    } elseif (masukan('konfirmasi_password') !== $sandi) {
        $error['konfirmasi_password'] = 'Konfirmasi password tidak sama.';
    }
    if (!isset($error['npm_nidn']) && ambil_nilai('SELECT COUNT(*) FROM pengguna WHERE npm_nidn = ?', [$nomor]) > 0) {
        $error['npm_nidn'] = 'NPM/NIDN sudah terdaftar.';
    }
    if (!isset($error['email']) && ambil_nilai('SELECT COUNT(*) FROM pengguna WHERE email = ?', [$email]) > 0) {
        $error['email'] = 'Email sudah terdaftar.';
    }
    if ($error) {
        galat(422, 'validation', 'Periksa kembali data pendaftaran.', $error);
    }

    db()->beginTransaction();
    query(
        'INSERT INTO pengguna (npm_nidn, nama, email, password, peran) VALUES (?, ?, ?, ?, ?)',
        [$nomor, $nama, $email, password_hash($sandi, PASSWORD_DEFAULT), $peran]
    );
    $id = (int) db()->lastInsertId();

    if ($peran === 'mahasiswa') {
        // Angkatan diambil dari 2 digit NPM ke-5 dan ke-6 (contoh 07352411073 -> 2024).
        $angkatan = 2000 + (int) substr($nomor, 4, 2);
        if ($angkatan < 2010 || $angkatan > (int) date('Y')) {
            $angkatan = (int) date('Y');
        }
        // Dosen PA dipilih otomatis: dosen dengan mahasiswa bimbingan paling sedikit.
        $dosen = ambil_nilai(
            "SELECT p.id FROM pengguna p LEFT JOIN mahasiswa m ON m.id_dosen_pa = p.id
             WHERE p.peran = 'dosen' AND p.status = 'aktif'
             GROUP BY p.id ORDER BY COUNT(m.id_pengguna), p.id LIMIT 1"
        );
        query(
            'INSERT INTO mahasiswa (id_pengguna, angkatan, semester, id_dosen_pa) VALUES (?, ?, ?, ?)',
            [$id, $angkatan, perkiraan_semester($angkatan), $dosen === null ? null : (int) $dosen]
        );
    }
    catat_aktivitas('Pengguna Baru Ditambahkan', $id);
    db()->commit();

    kirim(['id' => $id, 'peran' => $peran], 201);
}

function auth_login()
{
    $email = strtolower(trim(masukan('email')));
    $sandi = masukan('password');
    $peran = masukan('peran');

    // Pembatasan percobaan: 5 kali salah -> tunggu 60 detik.
    if (!empty($_SESSION['terkunci_hingga']) && $_SESSION['terkunci_hingga'] > time()) {
        galat(429, 'too_many', 'Terlalu banyak percobaan. Coba lagi dalam ' . ($_SESSION['terkunci_hingga'] - time()) . ' detik.');
    }

    $error = [];
    if ($email === '') {
        $error['email'] = 'Email wajib diisi.';
    }
    if ($sandi === '') {
        $error['password'] = 'Password wajib diisi.';
    }
    if ($error) {
        galat(422, 'validation', 'Lengkapi email dan password.', $error);
    }

    $user = ambil_satu('SELECT id, nama, password, peran, status FROM pengguna WHERE email = ?', [$email]);
    $cocok = $user && password_verify($sandi, $user['password']);

    if (!$cocok) {
        $_SESSION['gagal_login'] = ($_SESSION['gagal_login'] ?? 0) + 1;
        if ($_SESSION['gagal_login'] >= 5) {
            $_SESSION['terkunci_hingga'] = time() + 60;
            $_SESSION['gagal_login'] = 0;
        }
        galat(401, 'invalid_credentials', 'Email atau password tidak sesuai.');
    }
    if ($user['status'] !== 'aktif') {
        galat(403, 'inactive', 'Akun Anda nonaktif. Hubungi admin program studi.');
    }
    if (in_array($peran, ['admin', 'dosen', 'mahasiswa'], true) && $peran !== $user['peran']) {
        galat(403, 'wrong_role', 'Peran yang dipilih tidak sesuai dengan akun Anda.');
    }

    session_regenerate_id(true);          // cegah session fixation
    $_SESSION = ['user_id' => (int) $user['id']];
    kirim(['peran' => $user['peran'], 'nama' => $user['nama']]);
}

function auth_logout()
{
    $_SESSION = [];
    session_destroy();
    kirim();
}

// Langkah 1 reset: pengguna mengisi email + password baru. Password baru BELUM dipakai.
// Server membuat token acak; hanya hash token yang disimpan. Tautan konfirmasi dikirim lewat email (SMTP,
// diatur di config_email.php). Jika email belum diatur, tautan ditampilkan di layar (config.php 'tampil_tautan_reset').
function auth_forgot()
{
    [$email, $e] = cek_email(masukan('email'));
    $error = [];
    if ($e) {
        $error['email'] = $e;
    }
    [$baru, $e] = cek_sandi(masukan('password'));
    if ($e) {
        $error['password'] = $e;
    } elseif (masukan('konfirmasi_password') !== $baru) {
        $error['konfirmasi_password'] = 'Konfirmasi password tidak sama.';
    }
    if ($error) {
        galat(422, 'validation', 'Periksa kembali isian reset password.', $error);
    }

    require_once __DIR__ . '/email.php';
    $hasil = ['pesan' => 'Jika email terdaftar, tautan konfirmasi telah dikirim.'];
    if (email_aktif()) {
        $hasil['terkirim'] = true;      // balasan sama untuk email terdaftar maupun tidak (tidak membocorkan akun)
    }
    $user = ambil_satu("SELECT id, nama, peran FROM pengguna WHERE email = ? AND status = 'aktif'", [$email]);
    // Reset hanya boleh lewat peran yang sesuai dengan akun (admin / dosen / mahasiswa tidak boleh saling reset).
    $peran = masukan('peran');
    if ($user && $peran !== '' && $peran !== $user['peran']) {
        galat(403, 'wrong_role', 'Peran yang dipilih tidak sesuai dengan akun Anda.');
    }
    if ($user) {
        $token = bin2hex(random_bytes(32));
        query('DELETE FROM reset_token WHERE id_pengguna = ?', [$user['id']]);
        query(
            'INSERT INTO reset_token (id_pengguna, token_hash, password_baru, kedaluwarsa_pada) VALUES (?, ?, ?, ?)',
            [$user['id'], hash('sha256', $token), password_hash($baru, PASSWORD_DEFAULT), date('Y-m-d H:i:s', time() + 1800)]
        );

        if (email_aktif()) {
            // Email sungguhan: tautan konfirmasi hanya dikirim ke kotak masuk pemilik email (token tidak dikirim ke browser).
            [$berhasil, $pesan_error] = kirim_email_reset($email, $user['nama'], $token);
            if (!$berhasil) {
                query('DELETE FROM reset_token WHERE id_pengguna = ?', [$user['id']]);
                error_log('SIPMA: email reset gagal dikirim: ' . $pesan_error);
                if (!empty(pengaturan_email()['tampilkan_error'])) {
                    galat(502, 'email_failed', 'Email gagal dikirim. ' . $pesan_error);
                }
            }
        } else {
            // Email belum diatur: mode uji, tautan ditampilkan di layar (lihat tampil_tautan_reset di config.php).
            $c = require __DIR__ . '/config.php';
            if ($c['tampil_tautan_reset']) {
                $hasil['token'] = $token;
            }
        }
    }
    kirim($hasil);
}

// Langkah 2 reset: pengguna menekan tautan di email -> token dicek, password baru diterapkan.
function auth_reset()
{
    $token = masukan('token');
    if (!preg_match('/^[0-9a-f]{64}$/', $token)) {
        galat(422, 'validation', 'Tautan reset tidak valid.');
    }
    $row = ambil_satu(
        'SELECT id, id_pengguna, password_baru, kedaluwarsa_pada, sudah_dipakai FROM reset_token WHERE token_hash = ?',
        [hash('sha256', $token)]
    );
    if (!$row || $row['sudah_dipakai'] || $row['kedaluwarsa_pada'] < date('Y-m-d H:i:s')) {
        galat(422, 'validation', 'Tautan reset tidak valid atau sudah kedaluwarsa.');
    }

    db()->beginTransaction();
    query('UPDATE pengguna SET password = ? WHERE id = ?', [$row['password_baru'], $row['id_pengguna']]);
    query('UPDATE reset_token SET sudah_dipakai = 1 WHERE id = ?', [$row['id']]);
    db()->commit();
    kirim();
}

function profil_get()
{
    $user = wajib_login();
    $data = data_pengguna($user);
    if ($user['peran'] === 'mahasiswa') {
        $m = ambil_satu(
            'SELECT m.angkatan, m.semester, d.nama AS dosen_nama, d.npm_nidn AS dosen_nidn
             FROM mahasiswa m LEFT JOIN pengguna d ON d.id = m.id_dosen_pa WHERE m.id_pengguna = ?',
            [$user['id']]
        );
        $data['angkatan'] = (int) $m['angkatan'];
        $data['semester'] = (int) $m['semester'];
        $data['dosen_pa'] = $m['dosen_nama'] ? ['nama' => $m['dosen_nama'], 'nidn' => $m['dosen_nidn']] : null;
    }
    kirim($data);
}

function profil_ubah()
{
    $user = wajib_login();
    $in = body();
    $error = [];

    [$nama, $e] = cek_teks($in['nama'] ?? null, 100, 'Nama lengkap');
    if ($e) {
        $error['nama'] = $e;
    }
    [$telepon, $e] = cek_telepon($in['no_telepon'] ?? null);
    if ($e) {
        $error['no_telepon'] = $e;
    }
    if ($error) {
        galat(422, 'validation', 'Periksa kembali informasi profil.', $error);
    }

    query('UPDATE pengguna SET nama = ?, no_telepon = ? WHERE id = ?', [$nama, $telepon, $user['id']]);
    kirim(['nama' => $nama, 'no_telepon' => $telepon]);
}
