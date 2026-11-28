/* =========================================================
   sesi.js
   Dipasang di semua halaman setelah login (admin/, dosen/, mahasiswa/).
   - Menanyakan ke server siapa yang sedang login (auth.me).
   - Belum login          -> kembali ke halaman login.
   - Peran tidak sesuai   -> diarahkan ke beranda perannya sendiri.
   - Mengisi nama di topbar dan memasang tombol Keluar (logout).
   CATATAN: ini hanya pengaturan tampilan. Perlindungan data yang sebenarnya
   ada di server (wajib_login / wajib_peran di api/helper.php).
   ========================================================= */
(function () {
  "use strict";

  var BERANDA = { admin: "../admin/beranda.html", dosen: "../dosen/beranda.html", mahasiswa: "../mahasiswa/beranda.html" };
  var path = location.pathname;
  var folder = path.indexOf("/admin/") > -1 ? "admin" : path.indexOf("/dosen/") > -1 ? "dosen" : path.indexOf("/mahasiswa/") > -1 ? "mahasiswa" : null;

  // Sembunyikan halaman sampai sesi terverifikasi (mencegah kilasan konten).
  document.documentElement.style.visibility = "hidden";

  SIPMA.siap = SIPMA.api("GET", "auth.me").then(function (d) {
    var u = d.user;
    if (!u) {
      location.replace("../index.html");
      return new Promise(function () {});          // berhenti di sini
    }
    if (folder && u.peran !== folder) {
      location.replace(BERANDA[u.peran]);
      return new Promise(function () {});
    }
    SIPMA.pengguna = u;
    document.documentElement.style.visibility = "";
    var nama = document.querySelector(".topbar__name");
    if (nama) nama.textContent = u.nama;
    var peran = document.querySelector(".topbar__role");
    if (peran && u.peran === "mahasiswa") peran.textContent = "NPM " + u.npm_nidn;
    return u;
  }).catch(function (e) {
    document.documentElement.style.visibility = "";
    alert(SIPMA.pesanGalat(e));
    return new Promise(function () {});
  });

  document.addEventListener("click", function (ev) {
    var a = ev.target.closest(".sidebar__logout");
    if (!a) return;
    ev.preventDefault();
    SIPMA.api("POST", "auth.logout").finally(function () { location.href = "../index.html"; });
  });
})();
