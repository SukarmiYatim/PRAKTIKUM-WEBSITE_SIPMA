<?php
// Pengaturan database. Cocok untuk XAMPP milik kelompok (MySQL di port 3307).
return [
    'host' => '127.0.0.1',
    'port' => 3307,
    'dbname' => 'sipma',
    'user' => 'root',
    'pass' => '',
    // true  = tautan konfirmasi reset password ditampilkan di layar (karena server belum bisa kirim email)
    // false = tautan tidak ditampilkan (untuk sistem sungguhan)
    'tampil_tautan_reset' => true,
];
