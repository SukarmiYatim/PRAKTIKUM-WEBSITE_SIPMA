<?php
// Pengaturan pengiriman email (untuk fitur Lupa Password). Isi sesuai akun email pengirim, lalu set 'aktif' => true.
// JANGAN unggah file ini ke GitHub atau membagikannya: isinya sandi aplikasi email.
//
// Cara untuk Gmail:
//  1. Buka akun Google pengirim > Keamanan > aktifkan "Verifikasi 2 Langkah".
//  2. Buka https://myaccount.google.com/apppasswords > buat "Sandi aplikasi" (nama bebas, mis. SIPMA).
//  3. Salin 16 huruf sandi itu ke 'pass' di bawah (boleh dengan spasi). BUKAN sandi login Gmail biasa.
return [
    'aktif' => false,                      // ubah menjadi true setelah user dan pass diisi
    'host' => 'smtp.gmail.com',
    'port' => 587,                         // 587 + 'tls' (STARTTLS)  ATAU  465 + 'ssl'
    'enkripsi' => 'tls',
    'user' => 'ranihusni26@gmail.com',       // alamat Gmail pengirim
    'pass' => 'umth xuzr urui jfah',       // sandi aplikasi 16 huruf
    'dari_email' => 'ranihusni26@gmail.com', // alamat yang tampil sebagai pengirim (biasanya sama dengan user)
    'dari_nama' => 'SIPMA',
    'url_dasar' => 'http://localhost/sipma',  // kosong = otomatis (mis. http://localhost/sipma). Isi bila perlu.
    'verifikasi_sertifikat' => true,       // jika muncul error sertifikat di XAMPP, ubah menjadi false
    'tampilkan_error' => true,             // true = pesan error SMTP ditampilkan saat email gagal terkirim (untuk uji coba)
];
