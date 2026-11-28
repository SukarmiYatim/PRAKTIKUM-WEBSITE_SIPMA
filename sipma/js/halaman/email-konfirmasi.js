/* Halaman email_konfirmasi.html (tampilan email): tombol "Ya, Reset Password Saya" memuat token dari server. */
(function () {
  "use strict";
  var isi = document.querySelector(".email-content");
  var tombol = document.querySelector(".email-confirm-btn");
  if (!isi || !tombol) return;

  var email = "", token = "", terkirim = false;
  try {
    email = sessionStorage.getItem("resetEmail") || "";
    token = sessionStorage.getItem("resetToken") || "";
    terkirim = sessionStorage.getItem("resetTerkirim") === "1";
  } catch (x) { /* abaikan */ }

  // Email sungguhan sudah dikirim ke kotak masuk: halaman ini hanya memberi tahu, bukan menampilkan isi email.
  if (terkirim) {
    isi.innerHTML = "";
    var judul = document.createElement("h2");
    judul.textContent = "Cek Email Anda";
    var p1 = document.createElement("p");
    p1.textContent = "Kami telah mengirim tautan konfirmasi reset password ke " + email + ".";
    var p2 = document.createElement("p");
    p2.textContent = "Buka kotak masuk (atau folder Spam), lalu klik tombol \"Ya, Reset Password Saya\" di email tersebut. " +
      "Tautan berlaku 30 menit dan hanya dapat dipakai satu kali.";
    var kembali = document.createElement("a");
    kembali.href = "index.html";
    kembali.className = "btn btn--block";
    kembali.textContent = "Kembali ke halaman login";
    [judul, p1, p2, kembali].forEach(function (e) { isi.appendChild(e); });
    return;
  }

  if (email) {
    var info = document.createElement("p");
    info.className = "email-recipient";
    info.textContent = "Email tujuan: " + email;
    isi.insertBefore(info, tombol);
  }

  if (token) {
    tombol.href = "index.html?konfirmasi=" + encodeURIComponent(token);
  } else {
    // Email tidak terdaftar (atau tautan tidak ditampilkan): server tidak membuat token.
    tombol.removeAttribute("href");
    tombol.setAttribute("aria-disabled", "true");
    tombol.style.opacity = "0.5";
    tombol.style.pointerEvents = "none";
    var catatan = document.createElement("p");
    catatan.className = "email-recipient";
    catatan.textContent = "Jika email terdaftar, tautan konfirmasi akan dikirim ke kotak masuk Anda.";
    isi.insertBefore(catatan, tombol);
  }
})();
