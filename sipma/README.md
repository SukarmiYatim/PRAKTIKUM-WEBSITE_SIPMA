# SIPMA — Sistem Informasi Pemantauan Akademik (Tahap 5: PHP + MySQL)

Klasifikasi risiko keterlambatan studi dengan peran **Admin Prodi**, **Dosen PA**, dan **Mahasiswa**.

- Tahap 1–4: sketsa, desain Figma, HTML + CSS + JavaScript.
- **Tahap 5: backend PHP (PDO) + database MySQL.** Panduan menjalankan, akun contoh, dan peta
  "di mana kodenya" untuk penilaian ada di **[info.md](info.md)**.

Ringkas: salin folder ke `htdocs`, import `database/database.sql` lalu `database/data_contoh.sql`, buka
`http://localhost/sipma/index.html`. Login contoh: `admin@sipma.ac.id` / `Sipma12345`.

## Alur upload KHS mahasiswa → otomatis muncul di admin

1. **Mahasiswa** (Data Akademik → tab *Upload KHS*) memilih file PDF; file langsung terkirim. Server (`khs_unggah`) memvalidasi PDF (≤ 2 MB, tanda `%PDF-`, nama acak) dan menyimpan baris `khs_upload` berstatus `menunggu`.
2. **Admin** membuka Data Akademik: mahasiswa yang punya KHS `menunggu` otomatis **naik ke baris teratas** dengan lencana *KHS baru* (`akademik_daftar` mengurutkan KHS menunggu lebih dulu).
3. Admin klik ikon mata untuk melihat PDF, membaca angkanya, lalu klik ikon pensil untuk mengisi/ubah data akademik (IPK, IPS, SKS, mengulang), dan **Verifikasi KHS** (`khs_verifikasi`).
4. Data akademik tampil di halaman mahasiswa; admin menjalankan Proses Klasifikasi dan Verifikasi, lalu hasilnya terlihat mahasiswa dan dosen.
