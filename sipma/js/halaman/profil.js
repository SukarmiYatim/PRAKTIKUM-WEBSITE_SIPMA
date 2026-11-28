/* Profil (dosen dan mahasiswa): route profile (GET) dan profile (PUT). Hanya nama dan no. telepon yang boleh diubah. */
(function () {
  "use strict";
  var modal = document.getElementById("modal-profil");
  var baris = {};
  document.querySelectorAll(".info-list__row").forEach(function (r) { baris[r.querySelector("dt").textContent.trim()] = r.querySelector("dd"); });

  function isi(label, nilai) { if (baris[label]) baris[label].textContent = nilai === null || nilai === "" ? "-" : nilai; }

  function tampilkan(p) {
    isi("Nama Lengkap", p.nama);
    isi("NIDN", p.npm_nidn);
    isi("NPM", p.npm_nidn);
    isi("Email", p.email);
    isi("No Telpon", p.no_telepon);
    if (p.angkatan) isi("Angkatan", p.angkatan);
    if (p.semester) isi("Semester", p.semester);
  }

  function isiModal(p) {
    document.getElementById("p-nama").value = p.nama;
    var nomor = document.getElementById("p-nidn") || document.getElementById("p-npm");
    if (nomor) nomor.value = p.npm_nidn;
    document.getElementById("p-email").value = p.email;
    document.getElementById("p-telp").value = p.no_telepon || "";
  }

  SIPMA.siap.then(async function () {
    var profil = await SIPMA.api("GET", "profile");
    tampilkan(profil);
    isiModal(profil);

    document.addEventListener("click", function (e) {
      if (e.target.closest('[data-open-modal="modal-profil"]')) isiModal(profil);
    });

    SIPMA.dialogAksi(modal, async function () {
      var h = await SIPMA.api("PUT", "profile", {
        body: { nama: document.getElementById("p-nama").value, no_telepon: document.getElementById("p-telp").value },
      });
      profil.nama = h.nama;
      profil.no_telepon = h.no_telepon;
      tampilkan(profil);
      var nama = document.querySelector(".topbar__name");
      if (nama) nama.textContent = profil.nama;
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
