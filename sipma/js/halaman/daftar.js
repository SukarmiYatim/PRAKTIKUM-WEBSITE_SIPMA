/* Halaman daftar (daftar.html): kirim data pendaftaran ke server (auth.register). */
(function () {
  "use strict";
  var form = document.getElementById("register-form");
  if (!form) return;

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;

    var npm = form.npm_nidn.value.trim();
    if (npm.length !== 11 && npm.length !== 15) {
      alert("NPM harus 11 karakter atau NIDN harus 15 karakter.");
      form.npm_nidn.focus();
      return;
    }

    var tombol = form.querySelector('button[type="submit"]');
    tombol.disabled = true;
    try {
      await SIPMA.api("POST", "auth.register", {
        body: {
          npm_nidn: npm,
          nama: form.nama.value,
          email: form.email.value,
          password: form.password.value,
          konfirmasi_password: form.konfirmasi_password.value,
        },
      });
      location.href = "index.html?status=daftar";
    } catch (err) {
      alert(SIPMA.pesanGalat(err));
    } finally {
      tombol.disabled = false;
    }
  });
})();
