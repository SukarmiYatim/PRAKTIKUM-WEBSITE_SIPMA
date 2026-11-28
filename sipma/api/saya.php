<?php
// Fitur mahasiswa: ringkasan, riwayat akademik, status risiko, tindak lanjut.

function saya_akademik_terakhir($id)
{
    return ambil_satu(
        'SELECT semester, ipk, ips, sks_lulus, mengulang FROM data_akademik WHERE id_mahasiswa = ? ORDER BY semester DESC LIMIT 1',
        [$id]
    );
}

function saya_ringkasan()
{
    $user = wajib_peran(['mahasiswa']);
    $a = saya_akademik_terakhir($user['id']);
    $k = ambil_satu('SELECT risiko, status FROM klasifikasi_risiko WHERE id_mahasiswa = ?', [$user['id']]);
    $terbaru = ambil_semua(
        'SELECT tanggal, catatan FROM tindak_lanjut WHERE id_mahasiswa = ? ORDER BY tanggal DESC, id DESC LIMIT 3',
        [$user['id']]
    );
    kirim([
        'nama' => $user['nama'], 'npm' => $user['npm_nidn'],
        'akademik' => $a ? ['ipk' => (float) $a['ipk'], 'ips' => (float) $a['ips'], 'sks' => (int) $a['sks_lulus'], 'mengulang' => (int) $a['mengulang']] : null,
        // Risiko hanya ditampilkan ke mahasiswa setelah diverifikasi admin (final).
        'risiko' => $k && $k['status'] === 'terverifikasi' ? $k['risiko'] : null,
        'terbaru' => $terbaru,
    ]);
}

function saya_akademik()
{
    $user = wajib_peran(['mahasiswa']);
    $rows = ambil_semua(
        'SELECT semester, ipk, ips, sks_lulus, mengulang FROM data_akademik WHERE id_mahasiswa = ? ORDER BY semester',
        [$user['id']]
    );
    $items = [];
    foreach ($rows as $r) {
        $items[] = ['semester' => (int) $r['semester'], 'ipk' => (float) $r['ipk'], 'ips' => (float) $r['ips'], 'sks' => (int) $r['sks_lulus'], 'mengulang' => (int) $r['mengulang']];
    }
    kirim(['items' => $items]);
}

function saya_risiko()
{
    $user = wajib_peran(['mahasiswa']);
    $k = ambil_satu(
        'SELECT risiko, p_rendah, p_sedang, p_tinggi, status, diverifikasi_pada FROM klasifikasi_risiko WHERE id_mahasiswa = ?',
        [$user['id']]
    );
    if (!$k || $k['status'] !== 'terverifikasi') {
        kirim(['tersedia' => false, 'menunggu' => (bool) $k]);
    }
    $a = saya_akademik_terakhir($user['id']);
    kirim([
        'tersedia' => true, 'risiko' => $k['risiko'], 'tanggalVerifikasi' => $k['diverifikasi_pada'],
        'p' => ['rendah' => (float) $k['p_rendah'], 'sedang' => (float) $k['p_sedang'], 'tinggi' => (float) $k['p_tinggi']],
        'faktor' => $a ? nb_faktor($k['risiko'], ['ipk' => (float) $a['ipk'], 'ips' => (float) $a['ips'], 'sks_lulus' => (int) $a['sks_lulus'], 'semester' => (int) $a['semester'], 'mengulang' => (int) $a['mengulang']]) : [],
    ]);
}

function saya_tindak()
{
    $user = wajib_peran(['mahasiswa']);
    $dosen = ambil_satu(
        'SELECT d.id, d.nama, d.npm_nidn FROM mahasiswa m JOIN pengguna d ON d.id = m.id_dosen_pa WHERE m.id_pengguna = ?',
        [$user['id']]
    );
    $catatan = ambil_semua(
        'SELECT tanggal, catatan FROM tindak_lanjut WHERE id_mahasiswa = ? ORDER BY tanggal DESC, id DESC',
        [$user['id']]
    );
    kirim([
        'dosen' => $dosen ? ['nama' => $dosen['nama'], 'nidn' => $dosen['npm_nidn']] : null,
        'jadwal' => $dosen ? jadwal_ambil($dosen['id']) : null,
        'items' => $catatan,
    ]);
}
