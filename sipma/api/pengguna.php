<?php
// CRUD pengguna (khusus admin): daftar + cari/filter (Read), ubah (Update), hapus (Delete).
// Create dilakukan lewat halaman daftar (auth_register).

function bentuk_pengguna($r)
{
    return [
        'id' => (int) $r['id'],
        'nama' => $r['nama'],
        'nomor' => $r['npm_nidn'],
        'email' => $r['email'],
        'peran' => peran_ke_ui($r['peran']),
        'status' => $r['status'],
    ];
}

function users_daftar()
{
    wajib_peran(['admin']);
    [$halaman, $per, $offset] = param_halaman(10);

    $where = ["peran <> 'admin'"];
    $param = [];
    $q = teks_query('q');
    if ($q !== '') {
        $where[] = '(nama LIKE ? OR npm_nidn LIKE ?)';
        $param[] = '%' . $q . '%';
        $param[] = '%' . $q . '%';
    }
    $peran = peran_dari_ui(teks_query('peran'));
    if ($peran) {
        $where[] = 'peran = ?';
        $param[] = $peran;
    }
    $status = teks_query('status');
    if (in_array($status, ['aktif', 'nonaktif'], true)) {
        $where[] = 'status = ?';
        $param[] = $status;
    }
    $sql_where = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    $total = (int) ambil_nilai('SELECT COUNT(*) FROM pengguna' . $sql_where, $param);
    $rows = ambil_semua(
        'SELECT id, npm_nidn, nama, email, peran, status FROM pengguna' . $sql_where .
        ' ORDER BY id LIMIT ' . $per . ' OFFSET ' . $offset,
        $param
    );
    kirim(['items' => array_map('bentuk_pengguna', $rows), 'total' => $total, 'page' => $halaman, 'per_page' => $per]);
}

function users_ubah()
{
    $admin = wajib_peran(['admin']);
    $id = id_query();
    $lama = ambil_satu('SELECT id, npm_nidn, peran, status FROM pengguna WHERE id = ?', [$id]);
    if (!$lama) {
        galat(404, 'not_found', 'Pengguna tidak ditemukan.');
    }

    $in = body();
    $error = [];
    [$nama, $e] = cek_teks($in['nama'] ?? null, 100, 'Nama lengkap');
    if ($e) {
        $error['nama'] = $e;
    }
    $peran = peran_dari_ui($in['peran'] ?? '');
    if (!$peran) {
        $error['peran'] = 'Peran tidak valid.';
    }
    $status = $in['status'] ?? '';
    if (!in_array($status, ['aktif', 'nonaktif'], true)) {
        $error['status'] = 'Status tidak valid.';
    }
    if (!$error && $peran !== $lama['peran']) {
        $panjang = strlen($lama['npm_nidn']);
        if (($peran === 'mahasiswa' && $panjang !== 11) || ($peran === 'dosen' && $panjang !== 15)) {
            $error['peran'] = 'Peran tidak cocok dengan panjang NPM/NIDN akun ini.';
        }
    }
    if (!$error && $id === (int) $admin['id'] && ($peran !== 'admin' || $status !== 'aktif')) {
        $error['status'] = 'Anda tidak dapat menonaktifkan atau mengubah peran akun Anda sendiri.';
    }
    if ($error) {
        galat(422, 'validation', 'Periksa kembali data pengguna.', $error);
    }

    db()->beginTransaction();
    query('UPDATE pengguna SET nama = ?, peran = ?, status = ? WHERE id = ?', [$nama, $peran, $status, $id]);
    if ($peran !== $lama['peran']) {
        if ($lama['peran'] === 'mahasiswa') {
            query('DELETE FROM mahasiswa WHERE id_pengguna = ?', [$id]);
        }
        if ($peran === 'mahasiswa') {
            $angkatan = 2000 + (int) substr($lama['npm_nidn'], 4, 2);
            if ($angkatan < 2010 || $angkatan > (int) date('Y')) {
                $angkatan = (int) date('Y');
            }
            query('INSERT INTO mahasiswa (id_pengguna, angkatan, semester) VALUES (?, ?, ?)', [$id, $angkatan, perkiraan_semester($angkatan)]);
        }
    }
    catat_aktivitas('Data Pengguna Diperbarui', $admin['id']);
    db()->commit();
    kirim(['id' => $id]);
}

function users_hapus()
{
    $admin = wajib_peran(['admin']);
    $id = id_query();
    if ($id === (int) $admin['id']) {
        galat(422, 'validation', 'Anda tidak dapat menghapus akun Anda sendiri.');
    }

    if (ambil_nilai('SELECT peran FROM pengguna WHERE id = ?', [$id]) === 'admin') {
        galat(403, 'forbidden', 'Akun Admin tidak dapat dihapus.');
    }
    if (query('DELETE FROM pengguna WHERE id = ?', [$id])->rowCount() === 0) {
        galat(404, 'not_found', 'Pengguna tidak ditemukan.');
    }
    catat_aktivitas('Pengguna Dihapus', $admin['id']);
    kirim(['id' => $id]);
}
