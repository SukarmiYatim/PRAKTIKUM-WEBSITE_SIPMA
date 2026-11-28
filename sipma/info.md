# SIPMA Tahap 5 — PHP + MySQL

Frontend (HTML/CSS/JS dari Tahap 1–4) **tidak diubah tampilannya**. Data dummy dihapus; semua data kini datang dari
server PHP dan database MySQL `sipma` lewat `fetch` ke satu pintu masuk: `api/index.php?r=nama.rute`.

## 1. Cara menjalankan (XAMPP)
1. Salin folder ini ke `D:\xampp\htdocs\sipma\` (sehingga ada `D:\xampp\htdocs\sipma\index.html`).
2. XAMPP Control Panel: **Start Apache dan MySQL**.
3. Buka `http://localhost/phpmyadmin` (atau `localhost:8080/phpmyadmin` bila Apache memakai 8080) → tab **Import**
   (jangan pilih database dulu):
   - import `database/database.sql` (membuat database `sipma` + 10 tabel),
   - lalu import `database/data_contoh.sql` (100 mahasiswa, 4 dosen, 1 admin, dsb).
4. Port MySQL: `api/config.php` memakai **3307** (sesuai XAMPP kelompok). Jika MySQL-mu 3306, ubah angkanya.
5. Buka **`http://localhost/sipma/index.html`** (harus lewat `http://localhost/…`, bukan klik dua kali file).

**Akun contoh** — semua password: `Sipma12345`

| Peran | Email | Pilih peran di login |
|---|---|---|
| Admin Prodi | `admin@sipma.ac.id` | Admin |
| Dosen PA | `siti.rahayu@univ.ac.id` (32 mahasiswa bimbingan) | Dosen PA |
| Mahasiswa | `ahmad.rizky@student.univ.ac.id` | Mahasiswa |

Email 100 mahasiswa lain berpola `nama.depan.nama.belakang@student.univ.ac.id` (lihat di Kelola Pengguna).

## 2. Struktur folder
```
index.html, daftar.html, reset_password.html, email_konfirmasi.html   halaman publik
admin/  dosen/  mahasiswa/      halaman per peran (HTML dari Tahap 4)
css/                            gaya (tidak berubah)
js/app.js                       interaksi umum (sidebar, modal, tab, toast)
js/api.js                       fetch ke server + fungsi bantu       <- BARU
js/sesi.js                      cek login/peran, nama di topbar, tombol Keluar  <- BARU
js/halaman/*.js                 skrip tiap halaman (isi tabel, kirim form)      <- BARU
api/                            BACKEND PHP                                      <- BARU
database/                       database.sql + data_contoh.sql                   <- BARU
uploads/khs/                    berkas KHS (PDF) yang diunggah mahasiswa
```

## 3. Alur satu permintaan (untuk dijelaskan ke dosen)
`halaman .html` → `js/halaman/xxx.js` memanggil `SIPMA.api("POST","auth.login",{body})` → `fetch` ke
`api/index.php?r=auth.login` → **tabel rute** di `index.php` memilih fungsi PHP (`auth_login`) → fungsi
memvalidasi input, menjalankan SQL lewat `query()` (PDO prepared statement) → membalas JSON `{ok:true,data:…}`
atau `{ok:false,error:{…}}` → JavaScript menampilkan hasilnya.

## 4. Peta penilaian: "di mana kodenya?"
### 1) Logika & pemrosesan backend
| Hal | Lokasi |
|---|---|
| Tabel rute (semua endpoint) | `api/index.php` (variabel `$rute`) |
| Membaca input JSON/GET | `api/helper.php` → `body()`, `masukan()`, `id_query()` |
| Validasi sisi server | `api/helper.php` → `cek_teks`, `cek_email`, `cek_sandi`, `cek_npm_nidn`, `cek_telepon`, `cek_angka`, `cek_tanggal` |
| Validasi pendaftaran (NPM 11 / NIDN 15 digit, email unik, konfirmasi sandi) | `api/auth.php` → `auth_register` |
| Logika bisnis: dosen PA otomatis dipilih (bimbingan paling sedikit) | `auth_register` (query `COUNT … ORDER BY`) |
| Logika bisnis: **klasifikasi Naive Bayes** | `api/naive_bayes.php` (`nb_latih`, `nb_prediksi`, `nb_proses_semua`) |
| Logika bisnis: status risiko baru terlihat mahasiswa setelah **diverifikasi admin** | `api/saya.php` → `saya_ringkasan`, `saya_risiko` |
| Logika bisnis: `mahasiswa.semester` disamakan dengan semester data terbaru | `api/akademik.php` → `sinkron_semester` |
| Validasi upload KHS (angka KHS 0–4/0–200, PDF ≤ 2 MB, cek tanda `%PDF-`, nama acak) | `api/akademik.php` → `khs_unggah` |

### 2) Integrasi database
| Hal | Lokasi |
|---|---|
| Koneksi (PDO, port 3307) | `api/config.php`, `api/db.php` → `db()` |
| Fungsi query (prepared statement) | `api/db.php` → `query`, `ambil_satu`, `ambil_semua`, `ambil_nilai` |
| 10 tabel, PK/FK, UNIQUE, ON DELETE | `database/database.sql` |
| Relasi | `pengguna` 1–1 `mahasiswa`; `mahasiswa` 1–N `data_akademik`, `khs_upload`, `tindak_lanjut`; `mahasiswa` 1–1 `klasifikasi_risiko`; `pengguna`(dosen) 1–N `mahasiswa` (dosen PA) dan 1–N `jadwal_bimbingan`; `pengguna` 1–N `reset_token`, `aktivitas_log`; `data_latih` berdiri sendiri (data latih Naive Bayes) |
| Contoh JOIN | `bimbingan_daftar` (mahasiswa ⨝ pengguna ⨝ klasifikasi ⨝ akademik), `akademik_daftar` |
| Contoh agregasi | `rekap_get` (`COUNT … GROUP BY angkatan, risiko`), `admin_ringkasan` |
| Subquery "semester terakhir" dipakai ulang | `helper.php` → `SQL_AKADEMIK_TERAKHIR` |
| Transaksi | `auth_register`, `users_ubah`, `nb_proses_semua`, `jadwal_ubah` (`beginTransaction/commit`) |

### 3) CRUD
| Data | Create | Read | Update | Delete | Lokasi |
|---|---|---|---|---|---|
| Pengguna | halaman `daftar.html` | Kelola Pengguna (cari + filter + paging) | modal Edit | modal Hapus | `auth_register`, `api/pengguna.php` |
| Data akademik | tombol *Tambah Data* | Data Akademik admin | ikon pensil | ikon tempat sampah | `api/akademik.php` |
| Tindak lanjut | form Catat Tindak Lanjut (dosen) | riwayat per mahasiswa | tombol *Ubah* | tombol *Hapus* | `api/bimbingan.php` → `tindak_*` |
| Jadwal bimbingan | — | kartu Waktu Bimbingan | modal Ubah (replace per hari) | — | `jadwal_get`, `jadwal_ubah` |
| KHS | mahasiswa upload | riwayat KHS | admin verifikasi | — | `khs_unggah`, `khs_saya`, `khs_verifikasi` |
| Klasifikasi | tombol *Mulai proses klasifikasi* | tabel hasil | tombol *Verifikasi* | — | `api/klasifikasi.php` |
| Profil | — | halaman Profil | modal Edit Profil | — | `profil_get`, `profil_ubah` |

### 4) Autentikasi & keamanan
| Hal | Lokasi |
|---|---|
| Hash password `password_hash` / `password_verify` | `auth_register`, `auth_login`, `auth_forgot` |
| Login + pembatasan percobaan (5 salah → kunci 60 detik) | `api/auth.php` → `auth_login` |
| Session (`session_start`, cookie `httponly`, `session_regenerate_id` saat login) | `api/index.php`, `auth_login` |
| Logout (`session_destroy`) | `auth_logout` |
| Validasi akses per peran di server | `helper.php` → `wajib_login()`, `wajib_peran([...])` dipanggil di setiap fungsi; dosen hanya boleh data **bimbingannya** (`wajib_bimbingan`); berkas KHS hanya untuk pemilik/admin/dosen PA-nya (`khs_unduh`) |
| Anti SQL Injection | semua query memakai `?` + array parameter (`db.php`), `ATTR_EMULATE_PREPARES=false`; nilai `LIMIT` di-cast integer |
| Anti XSS | JavaScript mengisi tabel lewat `textContent` (`SIPMA.el`), bukan `innerHTML` dari data pengguna |
| Reset password aman | `auth_forgot` (token acak 64 hex, hanya hash SHA-256 disimpan, berlaku 30 menit) + `auth_reset` (sekali pakai) |
| Folder upload ditutup | `uploads/.htaccess` + unduhan hanya lewat `khs.unduh` |
| Guard halaman (tampilan) | `js/sesi.js` — hanya kenyamanan; yang mengikat tetap server |

## 5. Naive Bayes (ringkas)
Gaussian Naive Bayes, fitur: **IPK, IPS terakhir, rata-rata SKS lulus per semester (SKS lulus ÷ semester), jumlah mata kuliah mengulang**.
1. *Latih* (`nb_latih`): dari tabel `data_latih` (180 data historis berlabel) dihitung per kelas (rendah/sedang/tinggi): prior,
   rata-rata, varians tiap fitur.
2. *Prediksi* (`nb_prediksi`): untuk tiap mahasiswa dihitung `log(prior) + Σ log N(x | rata-rata, varians)` per kelas, lalu diubah
   menjadi persentase (softmax); kelas dengan skor tertinggi = hasil.
3. Hasil disimpan di `klasifikasi_risiko` dengan status *Perlu Verifikasi*; admin memverifikasi → baru *final* dan terlihat mahasiswa.
Varians dihaluskan (`VAR_SMOOTHING`) agar peluang tidak ekstrem 100%/0%. Parameter yang dicentang admin menentukan fitur yang dipakai.

## 6. Catatan
- Pendaftaran hanya untuk **Mahasiswa (NPM 11 digit)** dan **Dosen PA (NIDN 15 digit)**; akun **Admin** dibuat lewat database.
- Karena belum ada pengiriman email, tautan konfirmasi reset ditampilkan di halaman `email_konfirmasi.html`
  (`tampil_tautan_reset` di `api/config.php`). Setelah menekan tombol konfirmasi, password baru berlaku.
- `reset_passwordbaru.html` (Tahap 4) tidak dipakai lagi: password baru diisi di `reset_password.html` dan baru berlaku setelah tautan dikonfirmasi.
- Data akademik 100 mahasiswa adalah **data dummy** (nama, NPM, semester 1–8, SKS lulus, IPK, IPS, mata kuliah mengulang) beserta riwayat tiap semester.

## Alur upload KHS mahasiswa → otomatis muncul di admin

1. **Mahasiswa** (Data Akademik → tab *Upload KHS*) memilih file PDF; file langsung terkirim. Server (`khs_unggah`) memvalidasi PDF (≤ 2 MB, tanda `%PDF-`, nama acak) dan menyimpan baris `khs_upload` berstatus `menunggu`.
2. **Admin** membuka Data Akademik: mahasiswa yang punya KHS `menunggu` otomatis **naik ke baris teratas** dengan lencana *KHS baru* (`akademik_daftar` mengurutkan KHS menunggu lebih dulu).
3. Admin klik ikon mata untuk melihat PDF, membaca angkanya, lalu klik ikon pensil untuk mengisi/ubah data akademik (IPK, IPS, SKS, mengulang), dan **Verifikasi KHS** (`khs_verifikasi`).
4. Data akademik tampil di halaman mahasiswa; admin menjalankan Proses Klasifikasi dan Verifikasi, lalu hasilnya terlihat mahasiswa dan dosen.
