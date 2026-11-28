<?php
// CRUD data akademik (admin) + pengelolaan berkas KHS.

function validasi_akademik($in)
{
    $d = [];
    $error = [];
    [$d['ipk'], $e] = cek_angka($in['ipk'] ?? null, 0, 4, 'IPK');
    if ($e) {
        $error['ipk'] = $e;
    }
    [$d['ips'], $e] = cek_angka($in['ips'] ?? null, 0, 4, 'IPS');
    if ($e) {
        $error['ips'] = $e;
    }
    [$d['sks_lulus'], $e] = cek_angka($in['sks_lulus'] ?? null, 0, 200, 'SKS lulus', true);
    if ($e) {
        $error['sks_lulus'] = $e;
    }
    [$d['mengulang'], $e] = cek_angka($in['mengulang'] ?? null, 0, 50, 'Mata kuliah mengulang', true);
    if ($e) {
        $error['mengulang'] = $e;
    }
    return [$d, $error];
}

// Menyamakan kolom mahasiswa.semester dengan semester terbesar yang punya data akademik.
function sinkron_semester($id_mahasiswa)
{
    $maks = ambil_nilai('SELECT MAX(semester) FROM data_akademik WHERE id_mahasiswa = ?', [$id_mahasiswa]);
    if ($maks !== null) {
        query('UPDATE mahasiswa SET semester = ? WHERE id_pengguna = ?', [(int) $maks, $id_mahasiswa]);
    }
}

function akademik_daftar()
{
    wajib_peran(['admin']);
    [$halaman, $per, $offset] = param_halaman(10);

    $where = "p.peran = 'mahasiswa'";
    $param = [];
    $q = teks_query('q');
    if ($q !== '') {
        $where .= ' AND (p.nama LIKE ? OR p.npm_nidn LIKE ?)';
        $param = ['%' . $q . '%', '%' . $q . '%'];
    }
    $dasar = ' FROM pengguna p JOIN mahasiswa m ON m.id_pengguna = p.id
               LEFT JOIN (' . SQL_AKADEMIK_TERAKHIR . ') t ON t.id_mahasiswa = p.id WHERE ' . $where;

    $total = (int) ambil_nilai('SELECT COUNT(*)' . $dasar, $param);
    $rows = ambil_semua(
        'SELECT p.id AS id_mahasiswa, p.nama, p.npm_nidn, t.id AS id_akademik, t.semester, t.ipk, t.ips, t.sks_lulus, t.mengulang,
                (SELECT k.id FROM khs_upload k WHERE k.id_mahasiswa = p.id
                  ORDER BY (k.status = \'menunggu\') DESC, k.diunggah_pada DESC, k.id DESC LIMIT 1) AS khs_id,
                (SELECT COUNT(*) FROM khs_upload k WHERE k.id_mahasiswa = p.id AND k.status = \'menunggu\') AS khs_menunggu'
        . $dasar . ' ORDER BY khs_menunggu DESC, p.nama LIMIT ' . $per . ' OFFSET ' . $offset,
        $param
    );

    $items = [];
    foreach ($rows as $r) {
        $khs = null;
        if ($r['khs_id']) {
            $k = ambil_satu('SELECT id, semester_label, nama_file, ukuran_byte, status, diunggah_pada FROM khs_upload WHERE id = ?', [$r['khs_id']]);
            $khs = bentuk_khs($k);
        }
        $items[] = [
            'idMahasiswa' => (int) $r['id_mahasiswa'],
            'idAkademik' => $r['id_akademik'] === null ? null : (int) $r['id_akademik'],
            'nama' => $r['nama'],
            'npm' => $r['npm_nidn'],
            'semester' => $r['semester'] === null ? null : (int) $r['semester'],
            'ipk' => $r['ipk'] === null ? null : (float) $r['ipk'],
            'ips' => $r['ips'] === null ? null : (float) $r['ips'],
            'sks' => $r['sks_lulus'] === null ? null : (int) $r['sks_lulus'],
            'mengulang' => $r['mengulang'] === null ? null : (int) $r['mengulang'],
            'khs' => $khs,
        ];
    }
    kirim(['items' => $items, 'total' => $total, 'page' => $halaman, 'per_page' => $per]);
}

function akademik_tambah()
{
    $admin = wajib_peran(['admin']);
    $in = body();
    [$d, $error] = validasi_akademik($in);

    $npm = is_string($in['npm'] ?? null) ? trim($in['npm']) : '';
    $mhs = ambil_satu("SELECT p.id, p.nama FROM pengguna p JOIN mahasiswa m ON m.id_pengguna = p.id WHERE p.npm_nidn = ?", [$npm]);
    if (!$mhs) {
        $error['npm'] = 'NPM tidak ditemukan.';
    }
    [$semester, $e] = cek_angka($in['semester'] ?? null, 1, 14, 'Semester', true);
    if ($e) {
        $error['semester'] = $e;
    }
    if (!$error && ambil_nilai('SELECT COUNT(*) FROM data_akademik WHERE id_mahasiswa = ? AND semester = ?', [$mhs['id'], $semester]) > 0) {
        $error['semester'] = 'Data semester ini sudah ada. Gunakan menu edit.';
    }
    if ($error) {
        galat(422, 'validation', 'Periksa kembali data akademik.', $error);
    }

    query(
        'INSERT INTO data_akademik (id_mahasiswa, semester, ipk, ips, sks_lulus, mengulang) VALUES (?, ?, ?, ?, ?, ?)',
        [$mhs['id'], $semester, $d['ipk'], $d['ips'], $d['sks_lulus'], $d['mengulang']]
    );
    $id = (int) db()->lastInsertId();
    sinkron_semester($mhs['id']);
    catat_aktivitas('Data Akademik Mahasiswa Diperbarui', $admin['id']);
    kirim(['id' => $id], 201);
}

function akademik_ubah()
{
    $admin = wajib_peran(['admin']);
    $id = id_query();
    $baris = ambil_satu('SELECT id, id_mahasiswa FROM data_akademik WHERE id = ?', [$id]);
    if (!$baris) {
        galat(404, 'not_found', 'Data akademik tidak ditemukan.');
    }
    [$d, $error] = validasi_akademik(body());
    if ($error) {
        galat(422, 'validation', 'Periksa kembali data akademik.', $error);
    }
    query(
        'UPDATE data_akademik SET ipk = ?, ips = ?, sks_lulus = ?, mengulang = ? WHERE id = ?',
        [$d['ipk'], $d['ips'], $d['sks_lulus'], $d['mengulang'], $id]
    );
    catat_aktivitas('Data Akademik Mahasiswa Diperbarui', $admin['id']);
    kirim(['id' => $id]);
}

function akademik_hapus()
{
    $admin = wajib_peran(['admin']);
    $id = id_query();
    $baris = ambil_satu('SELECT id_mahasiswa FROM data_akademik WHERE id = ?', [$id]);
    if (!$baris) {
        galat(404, 'not_found', 'Data akademik tidak ditemukan.');
    }
    query('DELETE FROM data_akademik WHERE id = ?', [$id]);
    sinkron_semester($baris['id_mahasiswa']);
    catat_aktivitas('Data Akademik Mahasiswa Dihapus', $admin['id']);
    kirim(['id' => $id]);
}

// ---------- KHS ----------
function khs_verifikasi()
{
    $admin = wajib_peran(['admin']);
    $id = (int) (body()['id'] ?? 0);
    if (query("UPDATE khs_upload SET status = 'terverifikasi' WHERE id = ?", [$id])->rowCount() === 0
        && !ambil_nilai('SELECT COUNT(*) FROM khs_upload WHERE id = ?', [$id])) {
        galat(404, 'not_found', 'Berkas KHS tidak ditemukan.');
    }
    catat_aktivitas('KHS Mahasiswa Diverifikasi', $admin['id']);
    kirim(['id' => $id]);
}

function label_semester_khs($nama_file)
{
    // "KHS - Genap 2026.pdf" -> "Genap 2025/2026"; jika tidak terbaca, pakai semester berjalan.
    if (preg_match('/(ganjil|genap)\D*(\d{4})/i', $nama_file, $m)) {
        $tahun = (int) $m[2];
        return strtolower($m[1]) === 'ganjil' ? 'Ganjil ' . $tahun . '/' . ($tahun + 1) : 'Genap ' . ($tahun - 1) . '/' . $tahun;
    }
    $th = (int) date('Y');
    return (int) date('n') >= 7 ? 'Ganjil ' . $th . '/' . ($th + 1) : 'Genap ' . ($th - 1) . '/' . $th;
}

function bentuk_khs($k)
{
    return [
        'id' => (int) $k['id'], 'semester' => $k['semester_label'], 'namaFile' => $k['nama_file'],
        'ukuran' => (int) $k['ukuran_byte'], 'status' => $k['status'], 'tanggal' => $k['diunggah_pada'],
    ];
}

function khs_saya()
{
    $user = wajib_peran(['mahasiswa']);
    $rows = ambil_semua(
        'SELECT id, semester_label, nama_file, ukuran_byte, status, diunggah_pada FROM khs_upload
         WHERE id_mahasiswa = ? ORDER BY diunggah_pada DESC, id DESC',
        [$user['id']]
    );
    kirim(['items' => array_map('bentuk_khs', $rows)]);
}

function khs_unggah()
{
    $user = wajib_peran(['mahasiswa']);

    $f = $_FILES['berkas'] ?? null;
    if (!$f || $f['error'] === UPLOAD_ERR_NO_FILE) {
        galat(422, 'validation', 'Pilih file KHS terlebih dahulu.');
    }
    if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE || $f['size'] > 2 * 1024 * 1024) {
        galat(422, 'validation', 'Ukuran file maksimal 2 MB.');
    }
    if ($f['error'] !== UPLOAD_ERR_OK) {
        galat(422, 'validation', 'File gagal diunggah. Coba lagi.');
    }
    $nama_asli = mb_substr(basename((string) $f['name']), 0, 150);
    if (!preg_match('/\.pdf$/i', $nama_asli) || file_get_contents($f['tmp_name'], false, null, 0, 5) !== '%PDF-') {
        galat(422, 'validation', 'Format file harus PDF.');
    }

    $nama_simpan = bin2hex(random_bytes(16)) . '.pdf';
    $folder = __DIR__ . '/../uploads/khs/';
    if (!is_dir($folder)) {
        mkdir($folder, 0755, true);
    }
    if (!move_uploaded_file($f['tmp_name'], $folder . $nama_simpan)) {
        galat(500, 'server_error', 'Berkas tidak dapat disimpan di server.');
    }
    query(
        'INSERT INTO khs_upload (id_mahasiswa, semester_label, nama_file, nama_tersimpan, ukuran_byte, diunggah_pada) VALUES (?, ?, ?, ?, ?, ?)',
        [$user['id'], label_semester_khs($nama_asli), $nama_asli, $nama_simpan, (int) $f['size'], date('Y-m-d H:i:s')]
    );
    $id_khs = (int) db()->lastInsertId(); // dibaca SEBELUM insert log, supaya bukan id log yang terambil
    catat_aktivitas('Mahasiswa Mengunggah KHS', $user['id']);
    kirim(['id' => $id_khs], 201);
}

// Mengunduh KHS. Hanya admin, mahasiswa pemilik, atau dosen PA mahasiswa tersebut.
function khs_unduh()
{
    $user = wajib_login();
    $k = ambil_satu(
        'SELECT k.nama_file, k.nama_tersimpan, m.id_dosen_pa, k.id_mahasiswa
         FROM khs_upload k JOIN mahasiswa m ON m.id_pengguna = k.id_mahasiswa WHERE k.id = ?',
        [id_query()]
    );
    if (!$k) {
        galat(404, 'not_found', 'Berkas KHS tidak ditemukan.');
    }
    $boleh = $user['peran'] === 'admin'
        || ($user['peran'] === 'mahasiswa' && (int) $k['id_mahasiswa'] === (int) $user['id'])
        || ($user['peran'] === 'dosen' && (int) $k['id_dosen_pa'] === (int) $user['id']);
    if (!$boleh) {
        galat(403, 'forbidden', 'Anda tidak memiliki akses ke berkas ini.');
    }
    $path = __DIR__ . '/../uploads/khs/' . $k['nama_tersimpan'];
    if (!preg_match('/^([a-f0-9]{32}|contoh)\.pdf$/', $k['nama_tersimpan']) || !is_file($path)) {
        galat(404, 'not_found', 'File tidak tersedia di server.');
    }
        // Mode JSON (untuk pratinjau di halaman): PDF dikirim sebagai teks base64 supaya tidak dicegat IDM.
    if (($_GET['format'] ?? '') === 'json') {
        kirim(['nama' => $k['nama_file'], 'base64' => base64_encode((string) file_get_contents($path))]);
    }
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . str_replace('"', '', $k['nama_file']) . '"');
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}
