<?php
// Fitur dosen PA: mahasiswa bimbingan, jadwal bimbingan, CRUD tindak lanjut.

const HARI_BIMBINGAN = ['senin', 'selasa', 'rabu', 'kamis', 'jumat'];

// Memastikan mahasiswa memang bimbingan dosen yang sedang login (validasi akses data).
function wajib_bimbingan($dosen, $id_mahasiswa)
{
    $m = ambil_satu(
        'SELECT p.id, p.nama, p.npm_nidn, m.semester FROM mahasiswa m JOIN pengguna p ON p.id = m.id_pengguna
         WHERE m.id_pengguna = ? AND m.id_dosen_pa = ?',
        [$id_mahasiswa, $dosen['id']]
    );
    if (!$m) {
        galat(403, 'forbidden', 'Mahasiswa tersebut bukan mahasiswa bimbingan Anda.');
    }
    return $m;
}

function dosen_ringkasan()
{
    $dosen = wajib_peran(['dosen']);
    $total = (int) ambil_nilai('SELECT COUNT(*) FROM mahasiswa WHERE id_dosen_pa = ?', [$dosen['id']]);
    $risiko = ['rendah' => 0, 'sedang' => 0, 'tinggi' => 0];
    $rows = ambil_semua(
        'SELECT k.risiko, COUNT(*) AS n FROM klasifikasi_risiko k JOIN mahasiswa m ON m.id_pengguna = k.id_mahasiswa
         WHERE m.id_dosen_pa = ? GROUP BY k.risiko',
        [$dosen['id']]
    );
    foreach ($rows as $r) {
        $risiko[$r['risiko']] = (int) $r['n'];
    }
    $terbaru = ambil_semua(
        'SELECT p.nama, t.tanggal, t.catatan FROM tindak_lanjut t JOIN pengguna p ON p.id = t.id_mahasiswa
         WHERE t.id_dosen = ? ORDER BY t.tanggal DESC, t.id DESC LIMIT 3',
        [$dosen['id']]
    );
    kirim(['nama' => $dosen['nama'], 'total' => $total, 'risiko' => $risiko, 'terbaru' => $terbaru]);
}

function bimbingan_daftar()
{
    $dosen = wajib_peran(['dosen']);
    [$halaman, $per, $offset] = param_halaman(10);

    $where = 'm.id_dosen_pa = ?';
    $param = [$dosen['id']];
    $q = teks_query('q');
    if ($q !== '') {
        $where .= ' AND (p.nama LIKE ? OR p.npm_nidn LIKE ?)';
        $param[] = '%' . $q . '%';
        $param[] = '%' . $q . '%';
    }
    $risiko = teks_query('risiko');
    if (in_array($risiko, KELAS_RISIKO, true)) {
        $where .= ' AND k.risiko = ?';
        $param[] = $risiko;
    }
    $semester = id_query('semester');
    if ($semester > 0) {
        $where .= ' AND m.semester = ?';
        $param[] = $semester;
    }

    $dasar = ' FROM mahasiswa m JOIN pengguna p ON p.id = m.id_pengguna
               LEFT JOIN klasifikasi_risiko k ON k.id_mahasiswa = m.id_pengguna
               LEFT JOIN (' . SQL_AKADEMIK_TERAKHIR . ') t ON t.id_mahasiswa = m.id_pengguna WHERE ' . $where;
    $total = (int) ambil_nilai('SELECT COUNT(*)' . $dasar, $param);
    $rows = ambil_semua(
        'SELECT p.id, p.nama, p.npm_nidn, m.semester, t.ipk, t.sks_lulus, t.mengulang, k.risiko' . $dasar .
        ' ORDER BY p.nama LIMIT ' . $per . ' OFFSET ' . $offset,
        $param
    );
    $items = [];
    foreach ($rows as $r) {
        $items[] = [
            'id' => (int) $r['id'], 'npm' => $r['npm_nidn'], 'nama' => $r['nama'], 'semester' => (int) $r['semester'],
            'ipk' => $r['ipk'] === null ? null : (float) $r['ipk'],
            'sks' => $r['sks_lulus'] === null ? null : (int) $r['sks_lulus'],
            'mengulang' => $r['mengulang'] === null ? null : (int) $r['mengulang'],
            'risiko' => $r['risiko'],
        ];
    }
    kirim(['items' => $items, 'total' => $total, 'page' => $halaman, 'per_page' => $per]);
}

// Daftar ringkas seluruh mahasiswa bimbingan (untuk pilihan di halaman tindak lanjut).
function bimbingan_opsi()
{
    $dosen = wajib_peran(['dosen']);
    $rows = ambil_semua(
        'SELECT p.id, p.nama, p.npm_nidn, m.semester, k.risiko FROM mahasiswa m JOIN pengguna p ON p.id = m.id_pengguna
         LEFT JOIN klasifikasi_risiko k ON k.id_mahasiswa = m.id_pengguna WHERE m.id_dosen_pa = ? ORDER BY p.nama',
        [$dosen['id']]
    );
    $items = [];
    foreach ($rows as $r) {
        $items[] = ['id' => (int) $r['id'], 'npm' => $r['npm_nidn'], 'nama' => $r['nama'], 'semester' => (int) $r['semester'], 'risiko' => $r['risiko']];
    }
    kirim(['items' => $items]);
}

function bimbingan_detail()
{
    $dosen = wajib_peran(['dosen']);
    $m = wajib_bimbingan($dosen, id_query());
    $a = ambil_satu(
        'SELECT semester, ipk, ips, sks_lulus, mengulang FROM data_akademik WHERE id_mahasiswa = ? ORDER BY semester DESC LIMIT 1',
        [$m['id']]
    );
    $k = ambil_satu('SELECT risiko, p_rendah, p_sedang, p_tinggi, status FROM klasifikasi_risiko WHERE id_mahasiswa = ?', [$m['id']]);
    kirim([
        'nama' => $m['nama'], 'npm' => $m['npm_nidn'], 'semester' => (int) $m['semester'],
        'akademik' => $a ? ['ipk' => (float) $a['ipk'], 'ips' => (float) $a['ips'], 'sks' => (int) $a['sks_lulus'], 'mengulang' => (int) $a['mengulang']] : null,
        'klasifikasi' => $k ? [
            'risiko' => $k['risiko'], 'status' => $k['status'],
            'p' => ['rendah' => (float) $k['p_rendah'], 'sedang' => (float) $k['p_sedang'], 'tinggi' => (float) $k['p_tinggi']],
        ] : null,
    ]);
}

// ---------- Jadwal bimbingan ----------
function jadwal_ambil($id_dosen)
{
    $rows = ambil_semua('SELECT hari, jam_mulai, jam_selesai FROM jadwal_bimbingan WHERE id_dosen = ?', [$id_dosen]);
    if (!$rows) {
        return null;
    }
    $hari = array_column($rows, 'hari');
    usort($hari, fn($a, $b) => array_search($a, HARI_BIMBINGAN) <=> array_search($b, HARI_BIMBINGAN));
    return ['hari' => $hari, 'mulai' => substr($rows[0]['jam_mulai'], 0, 5), 'selesai' => substr($rows[0]['jam_selesai'], 0, 5)];
}

function jadwal_get()
{
    $dosen = wajib_peran(['dosen']);
    kirim(['jadwal' => jadwal_ambil($dosen['id'])]);
}

function jadwal_ubah()
{
    $dosen = wajib_peran(['dosen']);
    $in = body();
    $hari = is_array($in['hari'] ?? null) ? array_values(array_unique(array_intersect(HARI_BIMBINGAN, $in['hari']))) : [];
    $mulai = is_string($in['mulai'] ?? null) ? $in['mulai'] : '';
    $selesai = is_string($in['selesai'] ?? null) ? $in['selesai'] : '';
    if (!$hari) {
        galat(422, 'validation', 'Pilih minimal satu hari bimbingan.');
    }
    if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $mulai) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $selesai)) {
        galat(422, 'validation', 'Jam mulai dan jam selesai harus diisi dengan benar.');
    }
    if ($mulai >= $selesai) {
        galat(422, 'validation', 'Jam selesai harus lebih besar dari jam mulai.');
    }
    db()->beginTransaction();
    query('DELETE FROM jadwal_bimbingan WHERE id_dosen = ?', [$dosen['id']]);
    foreach ($hari as $h) {
        query('INSERT INTO jadwal_bimbingan (id_dosen, hari, jam_mulai, jam_selesai) VALUES (?, ?, ?, ?)', [$dosen['id'], $h, $mulai . ':00', $selesai . ':00']);
    }
    db()->commit();
    kirim(['jadwal' => jadwal_ambil($dosen['id'])]);
}

// ---------- CRUD tindak lanjut ----------
function validasi_tindak($in)
{
    $error = [];
    [$tanggal, $e] = cek_tanggal($in['tanggal'] ?? null);
    if ($e) {
        $error['tanggal'] = $e;
    }
    $catatan = is_string($in['catatan'] ?? null) ? trim($in['catatan']) : '';
    if ($catatan === '') {
        $error['catatan'] = 'Catatan pembinaan tidak boleh kosong.';
    } elseif (mb_strlen($catatan) > 500) {
        $error['catatan'] = 'Catatan pembinaan maksimal 500 karakter.';
    }
    return [[$tanggal, $catatan], $error];
}

function tindak_daftar()
{
    $dosen = wajib_peran(['dosen']);
    $m = wajib_bimbingan($dosen, id_query('id_mahasiswa'));
    $rows = ambil_semua(
        'SELECT id, tanggal, catatan FROM tindak_lanjut WHERE id_mahasiswa = ? ORDER BY tanggal DESC, id DESC',
        [$m['id']]
    );
    kirim(['items' => $rows]);
}

function tindak_tambah()
{
    $dosen = wajib_peran(['dosen']);
    $in = body();
    $m = wajib_bimbingan($dosen, (int) ($in['id_mahasiswa'] ?? 0));
    [[$tanggal, $catatan], $error] = validasi_tindak($in);
    if ($error) {
        galat(422, 'validation', 'Periksa kembali isian tindak lanjut.', $error);
    }
    query(
        'INSERT INTO tindak_lanjut (id_mahasiswa, id_dosen, tanggal, catatan) VALUES (?, ?, ?, ?)',
        [$m['id'], $dosen['id'], $tanggal, $catatan]
    );
    kirim(['id' => (int) db()->lastInsertId(), 'nama' => $m['nama']], 201);
}

function tindak_ubah()
{
    $dosen = wajib_peran(['dosen']);
    $id = id_query();
    if (!ambil_nilai('SELECT COUNT(*) FROM tindak_lanjut WHERE id = ? AND id_dosen = ?', [$id, $dosen['id']])) {
        galat(404, 'not_found', 'Catatan tidak ditemukan.');
    }
    [[$tanggal, $catatan], $error] = validasi_tindak(body());
    if ($error) {
        galat(422, 'validation', 'Periksa kembali isian tindak lanjut.', $error);
    }
    query('UPDATE tindak_lanjut SET tanggal = ?, catatan = ? WHERE id = ?', [$tanggal, $catatan, $id]);
    kirim(['id' => $id]);
}

function tindak_hapus()
{
    $dosen = wajib_peran(['dosen']);
    $id = id_query();
    if (query('DELETE FROM tindak_lanjut WHERE id = ? AND id_dosen = ?', [$id, $dosen['id']])->rowCount() === 0) {
        galat(404, 'not_found', 'Catatan tidak ditemukan.');
    }
    kirim(['id' => $id]);
}
