/* =========================================================
   api.js
   Penghubung browser -> server PHP (api/index.php).
   Semua halaman memanggil server lewat SIPMA.api(...).
   Juga berisi fungsi bantu kecil (membuat elemen, tanggal, pager).
   ========================================================= */
(function () {
  "use strict";

  // Alamat api/index.php dihitung dari lokasi file ini (js/api.js), jadi benar
  // untuk halaman di folder utama maupun di admin/, dosen/, mahasiswa/.
  var ALAMAT_API = new URL("../api/index.php", document.currentScript.src).href;

  function GalatApi(status, kode, pesan, kolom) {
    this.status = status;
    this.kode = kode;
    this.message = pesan;
    this.kolom = kolom || {};
  }

  /**
   * Memanggil satu rute API.
   * @param {string} metode  GET | POST | PUT | DELETE
   * @param {string} rute    nama rute, mis. "auth.login" (lihat api/index.php)
   * @param {object} opsi    { query: {...}, body: {...}, form: FormData }
   * @returns {Promise<any>} data dari server, atau menolak dengan GalatApi
   */
  async function api(metode, rute, opsi) {
    opsi = opsi || {};
    var url = new URL(ALAMAT_API);
    url.searchParams.set("r", rute);
    Object.keys(opsi.query || {}).forEach(function (k) {
      var v = opsi.query[k];
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    });

    var permintaan = { method: metode, credentials: "same-origin", headers: { Accept: "application/json" } };
    if (opsi.form) {
      permintaan.body = opsi.form;                       // upload file (multipart)
    } else if (opsi.body !== undefined) {
      permintaan.headers["Content-Type"] = "application/json";
      permintaan.body = JSON.stringify(opsi.body);
    }

    var respons;
    try {
      respons = await fetch(url.href, permintaan);
    } catch (e) {
      throw new GalatApi(0, "network", "Tidak dapat terhubung ke server. Pastikan Apache dan MySQL di XAMPP aktif dan halaman dibuka lewat http://localhost/.");
    }
    var isi = null;
    try { isi = await respons.json(); } catch (e) { isi = null; }
    if (!isi || typeof isi.ok !== "boolean") {
      throw new GalatApi(respons.status, "bad_response", "Server tidak memberikan respons yang valid. Pastikan halaman dibuka lewat Apache (http://localhost/...) dan database sudah diimport.");
    }
    if (isi.ok) return isi.data;
    var g = isi.error || {};
    throw new GalatApi(respons.status, g.code || "error", g.message || "Permintaan gagal diproses.", g.fields);
  }

  /** Pesan galat pertama dari kolom form (jika ada), kalau tidak pesan umum. */
  function pesanGalat(e) {
    var kolom = e && e.kolom ? Object.keys(e.kolom) : [];
    return kolom.length ? e.kolom[kolom[0]] : (e && e.message) || "Terjadi kesalahan.";
  }

  function toast(pesan) {
    var el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.textContent = pesan;
    document.body.append(el);
    setTimeout(function () { el.remove(); }, 2600);
  }

  /** Membuat elemen: el("td", "cell-center", "teks"). Teks dipasang lewat textContent (aman dari XSS). */
  function el(tag, kelas, teks) {
    var e = document.createElement(tag);
    if (kelas) e.className = kelas;
    if (teks !== undefined && teks !== null) e.textContent = teks;
    return e;
  }

  var BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  /** "2026-05-12" atau "2026-05-12 10:24:00" -> "12 Mei 2026" */
  function tanggal(iso) {
    var p = String(iso).slice(0, 10).split("-");
    return parseInt(p[2], 10) + " " + BULAN[parseInt(p[1], 10) - 1] + " " + p[0];
  }

  function waktu(iso) {
    var s = String(iso);
    return tanggal(s) + ", " + s.slice(11, 16);
  }

  function dua(x) { return Number(x).toFixed(2); }
  function persen(x) { return (Math.round(x * 10) / 10).toFixed(1) + "%"; }

  var HARI = ["senin", "selasa", "rabu", "kamis", "jumat"];
  var NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];

  /** ["senin","selasa","rabu"] -> "Senin - Rabu"; hari tidak berurutan -> "Senin, Rabu" */
  function labelHari(daftar) {
    var idx = daftar.map(function (h) { return HARI.indexOf(h); }).sort(function (a, b) { return a - b; });
    if (!idx.length) return "-";
    if (idx.length === 1) return NAMA_HARI[idx[0]];
    var berurutan = idx.every(function (v, i) { return i === 0 || v === idx[i - 1] + 1; });
    if (berurutan && idx.length >= 3) return NAMA_HARI[idx[0]] + " - " + NAMA_HARI[idx[idx.length - 1]];
    return idx.map(function (i) { return NAMA_HARI[i]; }).join(", ");
  }

  /** "13:00","16:00" -> "13.00 - 16.00 WIB" */
  function labelJam(mulai, selesai) {
    return mulai.replace(":", ".") + " - " + selesai.replace(":", ".") + " WIB";
  }

  var LABEL_RISIKO = { rendah: "Rendah", sedang: "Sedang", tinggi: "Tinggi" };
  var KELAS_RISIKO = { rendah: "low", sedang: "mid", tinggi: "high" };

  /** Menggambar tombol pagination (markup sama dengan desain awal). */
  function pager(ul, aktif, totalHalaman, pindah) {
    ul.innerHTML = "";

    function tombol(isi, tujuan, ikon, sedangAktif) {
      var li = document.createElement("li");
      var a = el("a", "pagination__link");
      a.href = "#";
      if (sedangAktif) {
        a.classList.add("pagination__link--active");
        a.setAttribute("aria-current", "page");
      }
      if (ikon) {
        a.innerHTML = '<svg class="icon" aria-hidden="true" focusable="false"><use href="#' + ikon + '"/></svg>';
        a.setAttribute("aria-label", ikon === "i-chevron-left" ? "Halaman sebelumnya" : "Halaman berikutnya");
      } else {
        a.textContent = isi;
      }
      if (tujuan < 1 || tujuan > totalHalaman) {
        a.style.opacity = "0.4";
        a.style.pointerEvents = "none";
      }
      a.addEventListener("click", function (e) { e.preventDefault(); pindah(tujuan); });
      li.appendChild(a);
      return li;
    }

    var daftar;
    if (totalHalaman <= 7) {
      daftar = [];
      for (var i = 1; i <= totalHalaman; i++) daftar.push(i);
    } else if (aktif <= 3) {
      daftar = [1, 2, 3, 4, "…", totalHalaman];
    } else if (aktif >= totalHalaman - 2) {
      daftar = [1, "…", totalHalaman - 3, totalHalaman - 2, totalHalaman - 1, totalHalaman];
    } else {
      daftar = [1, "…", aktif - 1, aktif, aktif + 1, "…", totalHalaman];
    }

    ul.appendChild(tombol("", aktif - 1, "i-chevron-left"));
    daftar.forEach(function (n) {
      if (n === "…") {
        var li = document.createElement("li");
        li.appendChild(el("span", "pagination__gap", "…"));
        ul.appendChild(li);
      } else {
        ul.appendChild(tombol(n, n, null, n === aktif));
      }
    });
    ul.appendChild(tombol("", aktif + 1, "i-chevron-right"));
  }

  /** Memasang penanganan "Simpan"/"Hapus" pada <dialog> berisi form method="dialog".
   *  aksi() dijalankan saat tombol value="ok" ditekan; dialog baru menutup jika aksi berhasil. */
  function dialogAksi(dialog, aksi) {
    var form = dialog.querySelector("form");
    form.addEventListener("submit", async function (e) {
      if (!e.submitter || e.submitter.value !== "ok") return;
      e.preventDefault();
      if (!form.reportValidity()) return;
      e.submitter.disabled = true;
      try {
        await aksi();
        dialog.close("ok");            // app.js menampilkan toast dari data-toast saat returnValue = "ok"
      } catch (err) {
        alert(pesanGalat(err));
      } finally {
        e.submitter.disabled = false;
      }
    });
  }

  window.SIPMA = {
    api: api, pesanGalat: pesanGalat, toast: toast, el: el, tanggal: tanggal, waktu: waktu,
    dua: dua, persen: persen, labelHari: labelHari, labelJam: labelJam, pager: pager, dialogAksi: dialogAksi,
    LABEL_RISIKO: LABEL_RISIKO, KELAS_RISIKO: KELAS_RISIKO,
  };
})();
