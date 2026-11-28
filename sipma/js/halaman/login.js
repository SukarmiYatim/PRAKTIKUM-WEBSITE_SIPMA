/* Halaman login (index.html): kirim email, password, dan peran ke server (auth.login). */
(function () {
  "use strict";
  var form = document.querySelector("[data-login]");
  if (!form) return;

  var HOME = { admin: "admin/beranda.html", dosen: "dosen/beranda.html", mahasiswa: "mahasiswa/beranda.html" };

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;

    var peran = form.querySelector('input[name="peran"]:checked');
    var tombol = form.querySelector('button[type="submit"]');
    tombol.disabled = true;
    try {
      var hasil = await SIPMA.api("POST", "auth.login", {
        body: {
          email: form.email.value,
          password: form.password.value,
          peran: peran ? peran.value : "",
        },
      });
      location.href = HOME[hasil.peran];
    } catch (err) {
      alert(SIPMA.pesanGalat(err));
      form.password.value = "";
      form.password.focus();
    } finally {
      tombol.disabled = false;
    }
  });

  // Tautan konfirmasi reset password dari email: index.html?konfirmasi=TOKEN
  var token = new URLSearchParams(location.search).get("konfirmasi");
  if (token) {
    SIPMA.api("POST", "auth.reset", { body: { token: token } })
      .then(function () { SIPMA.toast("Password berhasil direset. Silakan login."); })
      .catch(function (err) { alert(SIPMA.pesanGalat(err)); })
      .finally(function () { history.replaceState(null, "", location.pathname); });
  }
})();
