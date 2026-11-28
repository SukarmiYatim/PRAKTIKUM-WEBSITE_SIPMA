<?php
// Pengiriman email lewat SMTP (misalnya Gmail), ditulis tanpa library tambahan.
// Pengaturan ada di api/config_email.php. Dipakai untuk email konfirmasi reset password.

function pengaturan_email()
{
    $berkas = __DIR__ . '/config_email.php';
    $c = is_file($berkas) ? require $berkas : [];
    return is_array($c) ? $c : [];
}

// Email sungguhan hanya dikirim jika 'aktif' = true dan host, user, dan password sudah diisi.
function email_aktif()
{
    $c = pengaturan_email();
    return !empty($c['aktif']) && !empty($c['host']) && !empty($c['user']) && !empty($c['pass']);
}

// Alamat dasar aplikasi, mis. http://localhost/sipma (dipakai untuk membuat tautan di dalam email).
function url_dasar_aplikasi()
{
    $c = pengaturan_email();
    if (!empty($c['url_dasar'])) {
        return rtrim($c['url_dasar'], '/');
    }
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $folder = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/sipma/api/index.php'))), '/');
    return ($https ? 'https://' : 'http://') . $host . $folder;
}

// Menyusun dan mengirim email konfirmasi reset password. Hasil: [berhasil, pesan_error].
function kirim_email_reset($email, $nama, $token)
{
    $tautan = url_dasar_aplikasi() . '/index.html?konfirmasi=' . $token;
    $nama_aman = htmlspecialchars($nama, ENT_QUOTES, 'UTF-8');
    $url_aman = htmlspecialchars($tautan, ENT_QUOTES, 'UTF-8');

    $teks = "Halo $nama,\r\n\r\n"
        . "Kami menerima permintaan untuk mereset password akun Anda di SIPMA (Sistem Informasi Pemantauan Akademik).\r\n"
        . "Untuk melanjutkan, buka tautan berikut:\r\n\r\n$tautan\r\n\r\n"
        . "Tautan ini hanya berlaku 30 menit dan hanya dapat digunakan satu kali.\r\n"
        . "Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini. Password Anda tidak akan berubah.\r\n\r\n"
        . "Salam,\r\nTim SIPMA\r\n";

    $html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">'
        . '<div style="background:#13294b;color:#fff;padding:18px 24px"><strong style="font-size:18px">SIPMA</strong><br>'
        . '<span style="font-size:13px">Sistem Informasi Pemantauan Akademik</span></div>'
        . '<div style="padding:24px;color:#1e293b;font-size:14px;line-height:1.6">'
        . '<h2 style="margin:0 0 12px;font-size:18px">Konfirmasi Reset Password</h2>'
        . "<p>Halo $nama_aman,</p>"
        . '<p>Kami menerima permintaan untuk mereset password akun Anda di Sistem Pemantauan Akademik. '
        . 'Untuk melanjutkan, klik tombol di bawah ini.</p>'
        . "<p style=\"text-align:center;margin:24px 0\"><a href=\"$url_aman\" style=\"background:#2563eb;color:#fff;text-decoration:none;"
        . 'padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">Ya, Reset Password Saya</a></p>'
        . '<p style="font-size:12px;color:#475569">Tautan hanya berlaku 30 menit dan hanya dapat digunakan satu kali. '
        . "Jika tombol tidak berfungsi, salin alamat ini ke browser:<br>$url_aman</p>"
        . '<p style="font-size:12px;color:#b91c1c">Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini. Password Anda tidak akan berubah.</p>'
        . '<p>Salam,<br><strong>Tim SIPMA</strong></p></div></div>';

    return kirim_email($email, 'Konfirmasi Reset Password SIPMA', $teks, $html);
}

// Menyusun pesan MIME (teks + HTML) lalu mengirimnya lewat SMTP. Hasil: [berhasil, pesan_error].
function kirim_email($ke, $subjek, $teks, $html)
{
    $c = pengaturan_email();
    $bersih = function ($x) { return trim(str_replace(["\r", "\n"], '', (string) $x)); };   // cegah header injection
    $ke = $bersih($ke);
    $dari = $bersih($c['dari_email'] ?? $c['user']);
    $nama_dari = $bersih($c['dari_nama'] ?? 'SIPMA');
    $kode = fn($x) => '=?UTF-8?B?' . base64_encode($x) . '?=';
    $batas = 'sipma_' . bin2hex(random_bytes(8));
    $host_id = preg_replace('/[^a-z0-9.\-]/i', '', explode('@', $dari)[1] ?? 'localhost');

    $pesan = 'Date: ' . date('r') . "\r\n"
        . 'From: ' . $kode($nama_dari) . " <$dari>\r\n"
        . "To: <$ke>\r\n"
        . 'Subject: ' . $kode($subjek) . "\r\n"
        . 'Message-ID: <' . bin2hex(random_bytes(12)) . "@$host_id>\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: multipart/alternative; boundary=\"$batas\"\r\n\r\n"
        . "--$batas\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($teks))
        . "--$batas\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($html))
        . "--$batas--\r\n";

    return smtp_kirim($c, $dari, $ke, $pesan);
}

// Percakapan SMTP: EHLO, (STARTTLS), AUTH LOGIN, MAIL FROM, RCPT TO, DATA, QUIT.
function smtp_kirim($c, $dari, $ke, $pesan)
{
    $host = $c['host'];
    $port = (int) ($c['port'] ?? 587);
    $enkripsi = $c['enkripsi'] ?? 'tls';            // 'tls' = STARTTLS (587), 'ssl' = langsung SSL (465), '' = tanpa enkripsi
    $verifikasi = $c['verifikasi_sertifikat'] ?? true;
    $sandi = str_replace(' ', '', (string) $c['pass']);   // sandi aplikasi Gmail sering ditulis dengan spasi

    $ssl = ['verify_peer' => $verifikasi, 'verify_peer_name' => $verifikasi, 'allow_self_signed' => !$verifikasi, 'peer_name' => $host];
    if ($verifikasi) {
        // XAMPP di Windows sering belum punya daftar sertifikat CA bawaan: cari berkas bawaan XAMPP.
        $php = dirname(PHP_BINARY);
        foreach ([$php . '/extras/ssl/cacert.pem', dirname($php) . '/apache/bin/curl-ca-bundle.crt'] as $ca) {
            if (is_file($ca)) {
                $ssl['cafile'] = $ca;
                break;
            }
        }
    }
    $alamat = ($enkripsi === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $fp = @stream_socket_client($alamat, $no, $teks_error, 15, STREAM_CLIENT_CONNECT, stream_context_create(['ssl' => $ssl]));
    if (!$fp) {
        $detail = $teks_error !== '' ? $teks_error : (error_get_last()['message'] ?? 'tidak diketahui');
        $petunjuk = $enkripsi === 'ssl' ? ' Jika pesannya soal sertifikat/SSL, ubah verifikasi_sertifikat menjadi false di config_email.php.' : '';
        return [false, "Tidak dapat terhubung ke $host:$port ($detail)." . $petunjuk];
    }
    stream_set_timeout($fp, 15);

    $baca = function () use ($fp) {
        $semua = '';
        while (($baris = fgets($fp, 1024)) !== false) {
            $semua .= $baris;
            if (strlen($baris) < 4 || $baris[3] === ' ') {
                break;                                   // baris terakhir balasan berformat "250 teks"
            }
        }
        if ($semua === '') {
            throw new Exception('Server SMTP tidak memberi balasan.');
        }
        return $semua;
    };
    $perintah = function ($kirim, $harap) use ($fp, $baca) {
        if ($kirim !== null) {
            fwrite($fp, $kirim . "\r\n");
        }
        $balasan = $baca();
        if (!in_array((int) substr($balasan, 0, 3), (array) $harap, true)) {
            throw new Exception('SMTP: ' . trim($balasan));
        }
        return $balasan;
    };

    try {
        $perintah(null, 220);
        $perintah('EHLO localhost', 250);
        if ($enkripsi === 'tls') {
            $perintah('STARTTLS', 220);
            if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new Exception('Koneksi aman (TLS) gagal. Jika pesannya soal sertifikat, set verifikasi_sertifikat = false di config_email.php.');
            }
            $perintah('EHLO localhost', 250);
        }
        $perintah('AUTH LOGIN', 334);
        $perintah(base64_encode($c['user']), 334);
        $perintah(base64_encode($sandi), 235);
        $perintah("MAIL FROM:<$dari>", 250);
        $perintah("RCPT TO:<$ke>", [250, 251]);
        $perintah('DATA', 354);
        $isi = preg_replace('/\r\n\./', "\r\n..", "\r\n" . $pesan);   // dot-stuffing
        fwrite($fp, substr($isi, 2) . "\r\n.\r\n");
        $perintah(null, 250);
        @fwrite($fp, "QUIT\r\n");
        fclose($fp);
        return [true, ''];
    } catch (Exception $e) {
        @fclose($fp);
        return [false, $e->getMessage()];
    }
}
