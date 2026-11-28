<?php
// Gaussian Naive Bayes untuk klasifikasi risiko keterlambatan studi.
// Fitur  : ipk, ips (IPS terakhir), sks (rata-rata SKS lulus per semester), mengulang.
// Kelas  : rendah, sedang, tinggi.
// Latih  : dari tabel data_latih. Prediksi: dari data akademik semester terakhir tiap mahasiswa.

const KELAS_RISIKO = ['rendah', 'sedang', 'tinggi'];
const FITUR_NB = ['ipk', 'ips', 'sks', 'mengulang'];
const VAR_SMOOTHING = 0.6;

// Nilai fitur dari satu baris data (SKS dibagi semester agar adil untuk semua angkatan).
function nb_fitur($r)
{
    return [
        'ipk' => (float) $r['ipk'],
        'ips' => (float) $r['ips'],
        'sks' => (float) $r['sks_lulus'] / max(1, (int) $r['semester']),
        'mengulang' => (float) $r['mengulang'],
    ];
}

// Langkah latih: hitung prior, rata-rata, dan varians tiap fitur untuk tiap kelas.
function nb_latih($fitur_dipakai)
{
    $rows = ambil_semua('SELECT semester, ipk, ips, sks_lulus, mengulang, kelas FROM data_latih');
    $kelompok = ['rendah' => [], 'sedang' => [], 'tinggi' => []];
    foreach ($rows as $r) {
        $kelompok[$r['kelas']][] = nb_fitur($r);
    }
    foreach ($kelompok as $k => $isi) {
        if (count($isi) < 2) {
            galat(422, 'validation', 'Data latih kelas ' . $k . ' belum cukup (minimal 2 data).');
        }
    }

    $model = ['fitur' => $fitur_dipakai, 'kelas' => []];
    $total = count($rows);

    // Penghalusan varians (var smoothing): varians seluruh data dikali VAR_SMOOTHING ditambahkan ke
    // varians tiap kelas, supaya peluang tidak ekstrem (100%/0%) akibat fitur yang saling berkaitan.
    $semua = array_merge(...array_values($kelompok));
    $halus = [];
    foreach ($fitur_dipakai as $f) {
        $nilai = array_column($semua, $f);
        $m = array_sum($nilai) / count($nilai);
        $v = 0.0;
        foreach ($nilai as $x) {
            $v += ($x - $m) ** 2;
        }
        $halus[$f] = VAR_SMOOTHING * $v / count($nilai);
    }
    foreach ($kelompok as $k => $isi) {
        $n = count($isi);
        $model['kelas'][$k] = ['prior' => $n / $total, 'mean' => [], 'var' => []];
        foreach ($fitur_dipakai as $f) {
            $nilai = array_column($isi, $f);
            $mean = array_sum($nilai) / $n;
            $var = 0.0;
            foreach ($nilai as $v) {
                $var += ($v - $mean) ** 2;
            }
            $var = $var / $n;
            $model['kelas'][$k]['mean'][$f] = $mean;
            $model['kelas'][$k]['var'][$f] = $var + $halus[$f] + 1e-9;
        }
    }
    return $model;
}

// Langkah prediksi: log(prior) + jumlah log densitas Gauss tiap fitur, lalu diubah menjadi peluang (softmax).
function nb_prediksi($model, $x)
{
    $skor = [];
    foreach (KELAS_RISIKO as $k) {
        $c = $model['kelas'][$k];
        $s = log($c['prior']);
        foreach ($model['fitur'] as $f) {
            $var = $c['var'][$f];
            $s += -0.5 * log(2 * M_PI * $var) - (($x[$f] - $c['mean'][$f]) ** 2) / (2 * $var);
        }
        $skor[$k] = $s;
    }
    $maks = max($skor);
    $jumlah = 0.0;
    $peluang = [];
    foreach ($skor as $k => $s) {
        $peluang[$k] = exp($s - $maks);
        $jumlah += $peluang[$k];
    }
    $terbaik = 'rendah';
    foreach ($peluang as $k => $v) {
        $peluang[$k] = $v / $jumlah * 100;
        if ($peluang[$k] > $peluang[$terbaik]) {
            $terbaik = $k;
        }
    }
    return ['risiko' => $terbaik, 'p' => $peluang];
}

// Menjalankan klasifikasi untuk semua mahasiswa aktif yang punya data akademik.
function nb_proses_semua($fitur_dipakai, $admin_id)
{
    $model = nb_latih($fitur_dipakai);
    $rows = ambil_semua(
        "SELECT t.id_mahasiswa, t.semester, t.ipk, t.ips, t.sks_lulus, t.mengulang
         FROM (" . SQL_AKADEMIK_TERAKHIR . ") t
         JOIN pengguna p ON p.id = t.id_mahasiswa AND p.status = 'aktif'"
    );

    $sekarang = date('Y-m-d H:i:s');
    db()->beginTransaction();
    foreach ($rows as $r) {
        $h = nb_prediksi($model, nb_fitur($r));
        $nilai = [$h['risiko'], round($h['p']['rendah'], 2), round($h['p']['sedang'], 2), round($h['p']['tinggi'], 2), $sekarang];
        if (ambil_nilai('SELECT COUNT(*) FROM klasifikasi_risiko WHERE id_mahasiswa = ?', [$r['id_mahasiswa']]) > 0) {
            query(
                "UPDATE klasifikasi_risiko SET risiko = ?, p_rendah = ?, p_sedang = ?, p_tinggi = ?, diproses_pada = ?,
                 status = 'perlu_verifikasi', diverifikasi_oleh = NULL, diverifikasi_pada = NULL WHERE id_mahasiswa = ?",
                array_merge($nilai, [$r['id_mahasiswa']])
            );
        } else {
            query(
                'INSERT INTO klasifikasi_risiko (risiko, p_rendah, p_sedang, p_tinggi, diproses_pada, id_mahasiswa) VALUES (?, ?, ?, ?, ?, ?)',
                array_merge($nilai, [$r['id_mahasiswa']])
            );
        }
    }
    catat_aktivitas('Proses Klasifikasi Selesai', $admin_id);
    db()->commit();
    return count($rows);
}

// Kalimat penjelasan "Faktor yang Mempengaruhi" untuk halaman status risiko mahasiswa.
function nb_faktor($risiko, $a)
{
    $sks = $a['sks_lulus'] / max(1, $a['semester']);
    $kal = [];
    $kal[] = $a['ipk'] >= 3.0 ? 'IPK ' . number_format($a['ipk'], 2) . ' tergolong baik.' : 'IPK ' . number_format($a['ipk'], 2) . ' masih di bawah 3,00.';
    $kal[] = $a['ips'] >= 3.0 ? 'IPS terakhir ' . number_format($a['ips'], 2) . ' tergolong baik.' : 'IPS terakhir ' . number_format($a['ips'], 2) . ' masih di bawah 3,00.';
    $kal[] = $sks >= 18 ? 'Capaian SKS lulus sesuai target (rata-rata ' . number_format($sks, 1) . ' SKS per semester).'
                        : 'Capaian SKS lulus rendah (rata-rata ' . number_format($sks, 1) . ' SKS per semester, target 18-20).';
    $kal[] = $a['mengulang'] <= 1 ? 'Mata kuliah mengulang: ' . $a['mengulang'] . ' (masih wajar).'
                                  : 'Mata kuliah mengulang: ' . $a['mengulang'] . ' (perlu diperhatikan).';
    return $kal;
}
