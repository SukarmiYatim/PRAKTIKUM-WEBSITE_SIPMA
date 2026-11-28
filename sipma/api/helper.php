<?php
// ---------- Respons JSON ----------
function kirim($data = null, $status = 200)
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => true, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    exit;
}

function galat($status, $kode, $pesan, $kolom = [])
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    $error = ['code' => $kode, 'message' => $pesan];
    if ($kolom) {
        $error['fields'] = $kolom;
    }
    echo json_encode(['ok' => false, 'error' => $error], JSON_UNESCAPED_UNICODE);
    exit;
}

// ---------- Membaca input ----------
function body()
{
    static $data = null;
    if ($data === null) {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!is_array($data)) {
            $data = [];
        }
    }
    return $data;
}

function masukan($kunci)
{
    $b = body();
    return isset($b[$kunci]) && is_string($b[$kunci]) ? $b[$kunci] : '';
}

function id_query($nama = 'id')
{
    return isset($_GET[$nama]) && is_string($_GET[$nama]) && ctype_digit($_GET[$nama]) ? (int) $_GET[$nama] : 0;
}

function teks_query($nama)
{
    return isset($_GET[$nama]) && is_string($_GET[$nama]) ? trim($_GET[$nama]) : '';
}

// Parameter halaman untuk tabel berpagination: [halaman, per_halaman, offset]
function param_halaman($default = 10)
{
    $h = max(1, id_query('page'));
    $p = id_query('per_page');
    $p = $p >= 1 && $p <= 500 ? $p : $default;
    return [$h, $p, ($h - 1) * $p];
}

// ---------- Session dan hak akses ----------
function pengguna_login()
{
    static $user = false;
    if ($user === false) {
        $user = null;
        if (!empty($_SESSION['user_id'])) {
            $user = ambil_satu(
                "SELECT id, npm_nidn, nama, email, no_telepon, peran FROM pengguna WHERE id = ? AND status = 'aktif'",
                [$_SESSION['user_id']]
            );
        }
    }
    return $user;
}

function wajib_login()
{
    $user = pengguna_login();
    if (!$user) {
        galat(401, 'unauthenticated', 'Silakan masuk terlebih dahulu.');
    }
    return $user;
}

function wajib_peran($peran)
{
    $user = wajib_login();
    if (!in_array($user['peran'], $peran, true)) {
        galat(403, 'forbidden', 'Anda tidak memiliki akses ke fitur ini.');
    }
    return $user;
}

function data_pengguna($u)
{
    return [
        'id' => (int) $u['id'],
        'nama' => $u['nama'],
        'npm_nidn' => $u['npm_nidn'],
        'email' => $u['email'],
        'no_telepon' => $u['no_telepon'],
        'peran' => $u['peran'],
    ];
}

function catat_aktivitas($judul, $id_pengguna = null)
{
    query('INSERT INTO aktivitas_log (judul, id_pengguna, waktu) VALUES (?, ?, ?)', [$judul, $id_pengguna, date('Y-m-d H:i:s')]);
}

// ---------- Validasi sisi server ----------
// Setiap fungsi cek_* mengembalikan [nilai_bersih, pesan_error]. Kalau valid, pesan_error = null.
function cek_teks($nilai, $maks, $label)
{
    $teks = is_string($nilai) ? trim(preg_replace('/\s+/u', ' ', $nilai)) : '';
    if ($teks === '') {
        return [null, $label . ' wajib diisi.'];
    }
    if (mb_strlen($teks) > $maks) {
        return [null, $label . ' maksimal ' . $maks . ' karakter.'];
    }
    return [$teks, null];
}

function cek_email($nilai)
{
    $email = is_string($nilai) ? strtolower(trim($nilai)) : '';
    if (strlen($email) > 150 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return [null, 'Format email tidak valid.'];
    }
    return [$email, null];
}

function cek_sandi($nilai)
{
    if (!is_string($nilai) || strlen($nilai) < 8) {
        return [null, 'Password minimal 8 karakter.'];
    }
    if (strlen($nilai) > 72) {
        return [null, 'Password maksimal 72 karakter.'];
    }
    if (!preg_match('/[A-Z]/', $nilai)) {
        return [null, 'Password harus mengandung huruf besar.'];
    }
    if (!preg_match('/[0-9]/', $nilai)) {
        return [null, 'Password harus mengandung angka.'];
    }
    if (!preg_match('/[^A-Za-z0-9]/', $nilai)) {
        return [null, 'Password harus mengandung simbol (contoh: ! @ # $ %).'];
    }
    return [$nilai, null];
}

// NPM = 11 digit (mahasiswa), NIDN = 15 digit (dosen PA). Hasil: [nomor, pesan, peran]
function cek_npm_nidn($nilai)
{
    $nomor = is_string($nilai) ? trim($nilai) : '';
    if (!preg_match('/^[0-9]+$/', $nomor)) {
        return [null, 'NPM/NIDN hanya boleh berisi angka.', null];
    }
    if (strlen($nomor) === 11) {
        return [$nomor, null, 'mahasiswa'];
    }
    if (strlen($nomor) === 15) {
        return [$nomor, null, 'dosen'];
    }
    return [null, 'NPM harus 11 digit atau NIDN 15 digit.', null];
}

function cek_telepon($nilai)
{
    $nomor = is_string($nilai) ? preg_replace('/[\s-]/', '', $nilai) : '';
    if ($nomor === '') {
        return [null, null];   // boleh kosong
    }
    if (!preg_match('/^08[0-9]{8,11}$/', $nomor)) {
        return [null, 'Nomor telepon harus diawali 08 dan berisi 10-13 digit.'];
    }
    return [$nomor, null];
}

function cek_angka($nilai, $min, $maks, $label, $bulat = false)
{
    if (is_int($nilai) || is_float($nilai)) {
        $angka = (float) $nilai;
    } elseif (is_string($nilai) && preg_match('/^-?\d+([.,]\d+)?$/', trim($nilai))) {
        $angka = (float) str_replace(',', '.', trim($nilai));
    } else {
        return [null, $label . ' harus berupa angka.'];
    }
    if ($bulat && floor($angka) != $angka) {
        return [null, $label . ' harus berupa bilangan bulat.'];
    }
    if ($angka < $min || $angka > $maks) {
        return [null, $label . ' harus antara ' . $min . ' sampai ' . $maks . '.'];
    }
    return [$bulat ? (int) $angka : $angka, null];
}

function cek_tanggal($nilai)
{
    if (!is_string($nilai) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $nilai, $m)) {
        return [null, 'Tanggal harus berformat TTTT-BB-HH.'];
    }
    if (!checkdate((int) $m[2], (int) $m[3], (int) $m[1]) || $m[1] < 2000 || $m[1] > 2100) {
        return [null, 'Tanggal tidak valid.'];
    }
    return [$nilai, null];
}

// ---------- Pemetaan nilai database <-> tampilan ----------
// Tampilan lama (HTML) memakai 'dosen-pa' dan 'admin-prodi'; database memakai 'dosen' dan 'admin'.
function peran_ke_ui($peran)
{
    return ['mahasiswa' => 'mahasiswa', 'dosen' => 'dosen-pa', 'admin' => 'admin-prodi'][$peran] ?? $peran;
}

function peran_dari_ui($ui)
{
    return ['mahasiswa' => 'mahasiswa', 'dosen-pa' => 'dosen', 'admin-prodi' => 'admin'][$ui] ?? null;
}

// Perkiraan semester terakhir yang sudah selesai dari angkatan (untuk akun yang baru mendaftar).
function perkiraan_semester($angkatan)
{
    $selesai = ((int) date('Y') - $angkatan) * 2 + ((int) date('n') >= 8 ? 0 : -1);
    return max(1, min(14, $selesai));
}

// Potongan SQL: baris data akademik semester terakhir milik tiap mahasiswa.
const SQL_AKADEMIK_TERAKHIR =
    'SELECT da.* FROM data_akademik da
     JOIN (SELECT id_mahasiswa, MAX(semester) AS smax FROM data_akademik GROUP BY id_mahasiswa) x
       ON x.id_mahasiswa = da.id_mahasiswa AND x.smax = da.semester';
