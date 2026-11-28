<?php
// Klasifikasi risiko (admin): proses Naive Bayes, daftar hasil, verifikasi, ringkasan, rekapitulasi.

function hitung_risiko($sql_tambahan = '', $param = [])
{
    $hasil = ['rendah' => 0, 'sedang' => 0, 'tinggi' => 0];
    $rows = ambil_semua(
        "SELECT k.risiko, COUNT(*) AS n FROM klasifikasi_risiko k
         JOIN mahasiswa m ON m.id_pengguna = k.id_mahasiswa
         JOIN pengguna p ON p.id = m.id_pengguna AND p.status = 'aktif' $sql_tambahan GROUP BY k.risiko",
        $param
    );
    foreach ($rows as $r) {
        $hasil[$r['risiko']] = (int) $r['n'];
    }
    return $hasil;
}

function ringkasan_risiko($sql_tambahan = '', $param = [])
{
    $h = hitung_risiko($sql_tambahan, $param);
    $total = array_sum($h);
    return ['total' => $total, 'rendah' => $h['rendah'], 'sedang' => $h['sedang'], 'tinggi' => $h['tinggi']];
}

function klasifikasi_proses()
{
    $admin = wajib_peran(['admin']);
    $param = body()['parameter'] ?? [];
    if (!is_array($param)) {
        $param = [];
    }
    $fitur = array_values(array_intersect(FITUR_NB, $param));
    if (!$fitur) {
        galat(422, 'validation', 'Pilih minimal satu parameter klasifikasi.');
    }
    $jumlah = nb_proses_semua($fitur, $admin['id']);
    kirim(['diproses' => $jumlah, 'ringkasan' => ringkasan_risiko()]);
}

function klasifikasi_daftar()
{
    wajib_peran(['admin']);
    [$halaman, $per, $offset] = param_halaman(5);

    $where = "p.status = 'aktif'";
    $param = [];
    $q = teks_query('q');
    if ($q !== '') {
        $where .= ' AND (p.nama LIKE ? OR p.npm_nidn LIKE ?)';
        $param = ['%' . $q . '%', '%' . $q . '%'];
    }
    $dasar = ' FROM klasifikasi_risiko k JOIN pengguna p ON p.id = k.id_mahasiswa
               LEFT JOIN (' . SQL_AKADEMIK_TERAKHIR . ') t ON t.id_mahasiswa = k.id_mahasiswa WHERE ' . $where;
    $total = (int) ambil_nilai('SELECT COUNT(*)' . $dasar, $param);
    $rows = ambil_semua(
        'SELECT p.id, p.nama, p.npm_nidn, k.risiko, k.status, k.p_rendah, k.p_sedang, k.p_tinggi, t.ipk, t.ips, t.sks_lulus, t.mengulang' . $dasar .
        ' ORDER BY p.nama LIMIT ' . $per . ' OFFSET ' . $offset,
        $param
    );
    $items = [];
    foreach ($rows as $r) {
        $items[] = [
            'id' => (int) $r['id'], 'nama' => $r['nama'], 'npm' => $r['npm_nidn'], 'risiko' => $r['risiko'],
            'status' => $r['status'], 'ipk' => (float) $r['ipk'], 'ips' => (float) $r['ips'], 'sks' => (int) $r['sks_lulus'],
            'mengulang' => (int) $r['mengulang'],
            'peluang' => ['rendah' => (float) $r['p_rendah'], 'sedang' => (float) $r['p_sedang'], 'tinggi' => (float) $r['p_tinggi']],
        ];
    }
    kirim([
        'items' => $items, 'total' => $total, 'page' => $halaman, 'per_page' => $per,
        'ringkasan' => ringkasan_risiko(), 'model' => info_model(),
    ]);
}

// Profil tiap kategori risiko = rata-rata fitur dari data latih berlabel (dasar Naive Bayes menentukan kategori).
function info_model()
{
    $kelas = [];
    foreach (KELAS_RISIKO as $k) {
        $kelas[$k] = ['n' => 0, 'ipk' => 0.0, 'ips' => 0.0, 'sks' => 0.0, 'mengulang' => 0.0];
    }
    $rows = ambil_semua('SELECT semester, ipk, ips, sks_lulus, mengulang, kelas FROM data_latih');
    foreach ($rows as $r) {
        $f = nb_fitur($r);
        $kelas[$r['kelas']]['n']++;
        foreach (FITUR_NB as $x) {
            $kelas[$r['kelas']][$x] += $f[$x];
        }
    }
    foreach ($kelas as $k => $c) {
        foreach (FITUR_NB as $x) {
            $kelas[$k][$x] = $c['n'] ? round($c[$x] / $c['n'], 2) : 0;
        }
    }
    return ['algoritma' => 'Naive Bayes (Gaussian)', 'totalLatih' => count($rows), 'kelas' => $kelas];
}

function klasifikasi_verifikasi()
{
    $admin = wajib_peran(['admin']);
    $id = (int) (body()['id'] ?? 0);
    if (!ambil_nilai('SELECT COUNT(*) FROM klasifikasi_risiko WHERE id_mahasiswa = ?', [$id])) {
        galat(404, 'not_found', 'Hasil klasifikasi tidak ditemukan.');
    }
    query(
        "UPDATE klasifikasi_risiko SET status = 'terverifikasi', diverifikasi_oleh = ?, diverifikasi_pada = ? WHERE id_mahasiswa = ?",
        [$admin['id'], date('Y-m-d H:i:s'), $id]
    );
    catat_aktivitas('Verifikasi Hasil Klasifikasi', $admin['id']);
    kirim(['id' => $id]);
}

function admin_ringkasan()
{
    wajib_peran(['admin']);
    $total = (int) ambil_nilai("SELECT COUNT(*) FROM mahasiswa m JOIN pengguna p ON p.id = m.id_pengguna AND p.status = 'aktif'");
    $menunggu = (int) ambil_nilai("SELECT COUNT(*) FROM klasifikasi_risiko WHERE status = 'perlu_verifikasi'");
    $risiko = ringkasan_risiko();
    $aktivitas = ambil_semua('SELECT judul, waktu FROM aktivitas_log ORDER BY waktu DESC, id DESC LIMIT 4');
    kirim(['totalMahasiswa' => $total, 'menunggu' => $menunggu, 'risiko' => $risiko, 'aktivitas' => $aktivitas]);
}


function rekap_get()
{
    wajib_peran(['admin']);
    $total = (int) ambil_nilai("SELECT COUNT(*) FROM mahasiswa m JOIN pengguna p ON p.id = m.id_pengguna AND p.status = 'aktif'");

    // Rekap per angkatan: GROUP BY pada hasil klasifikasi.
    $rows = ambil_semua(
        "SELECT m.angkatan, k.risiko, COUNT(*) AS n FROM klasifikasi_risiko k
         JOIN mahasiswa m ON m.id_pengguna = k.id_mahasiswa
         JOIN pengguna p ON p.id = m.id_pengguna AND p.status = 'aktif'
         GROUP BY m.angkatan, k.risiko ORDER BY m.angkatan"
    );
    $angkatan = [];
    foreach ($rows as $r) {
        $a = (int) $r['angkatan'];
        $angkatan[$a] = $angkatan[$a] ?? ['angkatan' => $a, 'total' => 0, 'rendah' => 0, 'sedang' => 0, 'tinggi' => 0];
        $angkatan[$a][$r['risiko']] = (int) $r['n'];
        $angkatan[$a]['total'] += (int) $r['n'];
    }

    // Tren per semester: model dilatih, lalu tiap baris data akademik diklasifikasikan.
    $model = nb_latih(FITUR_NB);
    $tren = [];
    $data = ambil_semua(
        "SELECT d.semester, d.ipk, d.ips, d.sks_lulus, d.mengulang FROM data_akademik d
         JOIN pengguna p ON p.id = d.id_mahasiswa AND p.status = 'aktif'"
    );
    foreach ($data as $r) {
        $s = (int) $r['semester'];
        $tren[$s] = $tren[$s] ?? ['semester' => $s, 'rendah' => 0, 'sedang' => 0, 'tinggi' => 0];
        $tren[$s][nb_prediksi($model, nb_fitur($r))['risiko']]++;
    }
    ksort($tren);

    kirim(['totalMahasiswa' => $total, 'risiko' => ringkasan_risiko(), 'angkatan' => array_values($angkatan), 'tren' => array_values($tren)]);
}