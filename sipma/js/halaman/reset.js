/* Reset password (reset_password.html dan pop-up "Lupa Password?" di index.html).
   Langkah 1: kirim email + password baru (auth.forgot). Server membuat token.
   Langkah 2: email_konfirmasi.html memuat tautan; saat ditekan, password baru diterapkan (auth.reset). */
(function () {
  "use strict";

  // ----- pop-up di halaman login -----
  var overlay = document.getElementById("reset-overlay");
  var buka = document.querySelector("[data-open-reset]");
  var tutup = document.querySelector("[data-close-reset]");
  if (overlay && buka && tutup) {
    buka.addEventListener("click", function (e) { e.preventDefault(); overlay.hidden = false; });
    tutup.addEventListener("click", function () { overlay.hidden = true; });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.hidden = true; });
  }

  // ----- form (sama untuk pop-up dan halaman penuh) -----
  var form = document.getElementById("reset-form");
  if (!form) return;

  // ----- tombol mata (tampilkan/sembunyikan password) pada kolom password -----
  var SVG_NS = "http://www.w3.org/2000/svg";
  function ikonMata(kelas, garis) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "icon " + kelas);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    garis.forEach(function (d) {
      var el = d.c ? document.createElementNS(SVG_NS, "circle") : document.createElementNS(SVG_NS, "path");
      Object.keys(d).forEach(function (k) { el.setAttribute(k === "c" ? "r" : k, d[k]); });
      svg.appendChild(el);
    });
    return svg;
  }
  function tambahMata(input) {
    var bungkus = document.createElement("span");
    bungkus.className = "input-icon input-icon--end";
    input.parentNode.insertBefore(bungkus, input);
    bungkus.appendChild(input);
    var tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "input-icon__btn eye";
    tombol.setAttribute("aria-label", "Tampilkan password");
    tombol.setAttribute("aria-pressed", "false");
    tombol.appendChild(ikonMata("eye__show", [{ d: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" }, { cx: 12, cy: 12, c: 3 }]));
    tombol.appendChild(ikonMata("eye__hide", [{ d: "M3 3l18 18" },
      { d: "M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.7 8.4 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1.1" },
      { d: "M9.9 9.9a3 3 0 0 0 4.2 4.2" }]));
    tombol.addEventListener("click", function () {
      var tampil = input.type === "password";
      input.type = tampil ? "text" : "password";
      tombol.setAttribute("aria-pressed", String(tampil));
      tombol.setAttribute("aria-label", tampil ? "Sembunyikan password" : "Tampilkan password");
    });
    bungkus.appendChild(tombol);
  }
  var kolomSandi = form.querySelectorAll('input[type="password"]');
  kolomSandi.forEach(tambahMata);

  // ----- pesan langsung: konfirmasi password harus sama dengan password baru -----
  var pesanCocok = document.createElement("p");
  pesanCocok.setAttribute("aria-live", "polite");
  pesanCocok.style.cssText = "margin:6px 0 0;font-size:.85rem;min-height:1.2em";
  kolomSandi[1].closest(".field").appendChild(pesanCocok);
  function periksaCocok() {
    if (!kolomSandi[1].value) { pesanCocok.textContent = ""; return; }
    var sama = kolomSandi[0].value === kolomSandi[1].value;
    pesanCocok.textContent = sama ? "Password sesuai." : "Konfirmasi password tidak sama dengan password baru.";
    pesanCocok.style.color = sama ? "#15803d" : "#b91c1c";
  }
  kolomSandi[0].addEventListener("input", periksaCocok);
  kolomSandi[1].addEventListener("input", periksaCocok);

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;

    var email = form.querySelector('input[type="email"]');
    var sandi = kolomSandi;
    if (sandi[0].value !== sandi[1].value) {
      alert("Konfirmasi password tidak sesuai!");
      sandi[1].focus();
      return;
    }

    var tombol = form.querySelector('button[type="submit"]');
    tombol.disabled = true;
    try {
      var hasil = await SIPMA.api("POST", "auth.forgot", {
        body: { email: email.value, password: sandi[0].value, konfirmasi_password: sandi[1].value,
                peran: (document.querySelector('input[name="peran"]:checked') || {}).value || "" },
      });
      try {
        sessionStorage.setItem("resetEmail", email.value);
        sessionStorage.setItem("resetToken", hasil.token || "");
        sessionStorage.setItem("resetTerkirim", hasil.terkirim ? "1" : "");
      } catch (x) { /* penyimpanan browser tidak tersedia: abaikan */ }
      if (hasil.terkirim) {
        // Email sungguhan terkirim: tampilkan pemberitahuan di tempat (tanpa pindah halaman).
        var judul = form.parentNode.querySelector("h1, h2");
        var teks = judul && judul.parentNode.querySelector("p");
        if (judul) judul.textContent = "Cek Email Anda";
        if (teks) teks.textContent = "Tautan konfirmasi reset password telah dikirim ke " + email.value +
          ". Buka kotak masuk (atau folder Spam), lalu klik tombol \"Ya, Reset Password Saya\". " +
          "Tautan berlaku 30 menit dan hanya dapat dipakai satu kali.";
        form.style.display = "none";
        form.reset();
        return;
      }
      location.href = "email_konfirmasi.html";
    } catch (err) {
      alert(SIPMA.pesanGalat(err));
    } finally {
      tombol.disabled = false;
    }
  });
})();