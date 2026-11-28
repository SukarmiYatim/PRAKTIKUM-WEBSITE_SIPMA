<?php
// Koneksi database memakai PDO (satu koneksi dipakai bersama lewat variabel static).
function db()
{
    static $pdo = null;
    if ($pdo === null) {
        $c = require __DIR__ . '/config.php';
        $pdo = new PDO(
            'mysql:host=' . $c['host'] . ';port=' . $c['port'] . ';dbname=' . $c['dbname'] . ';charset=utf8mb4',
            $c['user'],
            $c['pass'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,        // galat SQL menjadi exception
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,   // hasil berupa array asosiatif
                PDO::ATTR_EMULATE_PREPARES => false,                // prepared statement asli (anti SQL injection)
            ]
        );
    }
    return $pdo;
}

// Semua query lewat fungsi ini: SQL memakai tanda ? dan nilainya dikirim terpisah di array.
function query($sql, $params = [])
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

function ambil_satu($sql, $params = [])
{
    $row = query($sql, $params)->fetch();
    return $row === false ? null : $row;
}

function ambil_semua($sql, $params = [])
{
    return query($sql, $params)->fetchAll();
}

function ambil_nilai($sql, $params = [])
{
    $row = query($sql, $params)->fetch(PDO::FETCH_NUM);
    return $row === false ? null : $row[0];
}
