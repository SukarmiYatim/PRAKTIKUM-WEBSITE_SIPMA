<?php
// Pintu masuk semua permintaan dari browser: index.php?r=nama.rute
// Daftar rute di bawah menghubungkan "METODE rute" ke fungsi PHP yang memprosesnya.
require __DIR__ . '/db.php';
require __DIR__ . '/helper.php';
require __DIR__ . '/naive_bayes.php';
require __DIR__ . '/auth.php';
require __DIR__ . '/pengguna.php';
require __DIR__ . '/akademik.php';
require __DIR__ . '/klasifikasi.php';
require __DIR__ . '/bimbingan.php';
require __DIR__ . '/saya.php';

ini_set('display_errors', '0');
set_exception_handler(function ($e) {
    error_log($e->getMessage());
    galat(500, 'server_error', 'Terjadi kesalahan pada server. Pastikan MySQL aktif, database sudah diimport, dan config.php benar.');
});

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);   // cookie session tidak bisa dibaca JavaScript
session_start();

$rute = [
    // Autentikasi dan profil
    'GET auth.me' => 'auth_me',
    'POST auth.register' => 'auth_register',
    'POST auth.login' => 'auth_login',
    'POST auth.logout' => 'auth_logout',
    'POST auth.forgot' => 'auth_forgot',
    'POST auth.reset' => 'auth_reset',
    'GET profile' => 'profil_get',
    'PUT profile' => 'profil_ubah',

    // Admin: pengguna
    'GET users' => 'users_daftar',
    'PUT user' => 'users_ubah',
    'DELETE user' => 'users_hapus',

    // Admin: data akademik dan KHS
    'GET akademik' => 'akademik_daftar',
    'POST akademik' => 'akademik_tambah',
    'PUT akademik' => 'akademik_ubah',
    'DELETE akademik' => 'akademik_hapus',
    'POST khs.verify' => 'khs_verifikasi',

    // Admin: klasifikasi Naive Bayes
    'POST klasifikasi.proses' => 'klasifikasi_proses',
    'GET klasifikasi' => 'klasifikasi_daftar',
    'POST klasifikasi.verify' => 'klasifikasi_verifikasi',
    'GET admin.ringkasan' => 'admin_ringkasan',
    'GET rekap' => 'rekap_get',

    // Dosen PA
    'GET dosen.ringkasan' => 'dosen_ringkasan',
    'GET bimbingan' => 'bimbingan_daftar',
    'GET bimbingan.opsi' => 'bimbingan_opsi',
    'GET bimbingan.detail' => 'bimbingan_detail',
    'GET jadwal' => 'jadwal_get',
    'PUT jadwal' => 'jadwal_ubah',
    'GET tindak' => 'tindak_daftar',
    'POST tindak' => 'tindak_tambah',
    'PUT tindak' => 'tindak_ubah',
    'DELETE tindak' => 'tindak_hapus',

    // Mahasiswa
    'GET saya.ringkasan' => 'saya_ringkasan',
    'GET saya.akademik' => 'saya_akademik',
    'GET saya.risiko' => 'saya_risiko',
    'GET saya.tindak' => 'saya_tindak',
    'GET khs.saya' => 'khs_saya',
    'POST khs.upload' => 'khs_unggah',

    // Bersama (hak akses dicek di dalam fungsi)
    'GET khs.unduh' => 'khs_unduh',
];

$kunci = $_SERVER['REQUEST_METHOD'] . ' ' . ($_GET['r'] ?? '');
if (!isset($rute[$kunci])) {
    galat(404, 'not_found', 'Rute tidak ditemukan.');
}
$rute[$kunci]();
