/* Data Akademik (admin): lihat daftar, hapus data akademik, dan lihat/verifikasi KHS. */
(function () {
  "use strict";
  var PER_HALAMAN = 10;
  var tbody = document.getElementById("daftar-mahasiswa");
  var ulPager = document.querySelector("#pagination-akademik .pagination__list");
  var cari = document.getElementById("pencarian-akademik");
  var modalKhs = document.getElementById("modal-khs");
  var modalHapus = document.getElementById("modal-hapus-akademik");
  var halaman = 1, timer = null, data = [];
  var mhsAktif = null;

  var BASE_API = new URL("../../api/index.php", document.currentScript.src).href;

  function ikon(nama, label, atribut) {
    var b = SIPMA.el("button", "icon-btn");
    b.type = "button";
    b.setAttribute("aria-label", label);
    Object.keys(atribut).forEach(function (k) { b.setAttribute(k, atribut[k]); });
    b.innerHTML = '<svg class="icon" aria-hidden="true" focusable="false"><use href="#' + nama + '"/></svg>';
    return b;
  }

  function sel(teks, kelas) { return SIPMA.el("td", kelas || "cell-center", teks === null || teks === undefined ? "–" : teks); }

  function baris(m, nomor) {
    var tr = document.createElement("tr");
    tr.appendChild(sel(nomor));
    tr.appendChild(sel(m.nama, ""));
    tr.appendChild(sel(m.npm, ""));
    tr.appendChild(sel(m.ipk === null ? null : SIPMA.dua(m.ipk)));
    tr.appendChild(sel(m.ips === null ? null : SIPMA.dua(m.ips)));
    tr.appendChild(sel(m.sks));
    tr.appendChild(sel(m.mengulang));
    var td = SIPMA.el("td", "cell-center");
    var w = SIPMA.el("span", "actions");
    w.appendChild(ikon("i-eye", "Lihat KHS " + m.nama, { "data-aksi": "khs", "data-id": m.idMahasiswa }));
    if (m.idAkademik) w.appendChild(ikon("i-trash", "Hapus data akademik " + m.nama, { "data-aksi": "hapus", "data-id": m.idMahasiswa }));
    td.appendChild(w);
    tr.appendChild(td);
    return tr;
  }

  async function muat() {
    try {
      var d = await SIPMA.api("GET", "akademik", { query: { q: cari.value.trim(), page: halaman, per_page: PER_HALAMAN } });
      var totalHalaman = Math.max(1, Math.ceil(d.total / PER_HALAMAN));
      if (halaman > totalHalaman) { halaman = totalHalaman; return muat(); }
      data = d.items;
      tbody.innerHTML = "";
      var mulai = (halaman - 1) * PER_HALAMAN;
      data.forEach(function (m, i) { tbody.appendChild(baris(m, mulai + i + 1)); });
      SIPMA.pager(ulPager, halaman, totalHalaman, function (h) { halaman = h; muat(); });
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
  }

  cari.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { halaman = 1; muat(); }, 300); });
  var formFilter = cari.closest("form");
  if (formFilter) formFilter.addEventListener("submit", function (e) { e.preventDefault(); });

  // ----- klik ikon di baris -----
  tbody.addEventListener("click", function (e) {
    var b = e.target.closest("[data-aksi]");
    if (!b) return;
    mhsAktif = data.filter(function (m) { return String(m.idMahasiswa) === b.dataset.id; })[0];
    if (!mhsAktif) return;
    if (b.dataset.aksi === "khs") bukaKhs(mhsAktif);
    if (b.dataset.aksi === "hapus") modalHapus.showModal();
  });

  // ----- Hapus (Delete) -----
  SIPMA.dialogAksi(modalHapus, async function () {
    await SIPMA.api("DELETE", "akademik", { query: { id: mhsAktif.idAkademik } });
    muat();
  });

  // ----- KHS -----
  var tombolVerif = document.getElementById("btn-verifikasi-khs");

  function isiTeks(kunci, nilai) {
    modalKhs.querySelectorAll('[data-bind="' + kunci + '"]').forEach(function (e) { e.textContent = nilai; });
  }
    // Pratinjau PDF asli menggantikan gambar contoh
  var areaViewer = modalKhs.querySelector(".khs__viewer-body");
  var barViewer = modalKhs.querySelector(".khs__viewer-bar > span");
  var viewerAsli = areaViewer.innerHTML, barAsli = barViewer.innerHTML;

  function tampilkanPdf(k) {
    if (k) {
      areaViewer.innerHTML = "";
      var f = document.createElement("iframe");
      f.src = BASE_API + "?r=khs.unduh&id=" + k.id;
      f.title = "Pratinjau KHS";
      f.style.cssText = "width:100%;height:70vh;min-height:420px;border:0;border-radius:.5rem;background:#fff";
      areaViewer.appendChild(f);
      barViewer.textContent = k.namaFile;
    } else {
      areaViewer.innerHTML = viewerAsli;
      barViewer.innerHTML = barAsli;
    }
  }
  modalKhs.addEventListener("close", function () { areaViewer.innerHTML = ""; });
    // Pratinjau PDF asli: file diambil lewat fetch dan ditampilkan dari memori browser
  var areaViewer = modalKhs.querySelector(".khs__viewer-body");
  var barViewer = modalKhs.querySelector(".khs__viewer-bar > span");
  var viewerAsli = areaViewer.innerHTML, barAsli = barViewer.innerHTML;

  var urlBlob = null;
  function lepasBlob() { if (urlBlob) { URL.revokeObjectURL(urlBlob); urlBlob = null; } }

  async function tampilkanPdf(k) {
    lepasBlob();
    if (!k) {
      areaViewer.innerHTML = viewerAsli;
      barViewer.innerHTML = barAsli;
      return;
    }
    barViewer.textContent = k.namaFile;
    areaViewer.innerHTML = '<p style="padding:1rem;margin:0">Memuat KHS...</p>';
    try {
      var d = await SIPMA.api("GET", "khs.unduh", { query: { id: k.id, format: "json" } });
      var bin = atob(d.base64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      urlBlob = URL.createObjectURL(new Blob([arr], { type: "application/pdf" }));
      areaViewer.innerHTML = "";
      var f = document.createElement("iframe");
      f.src = urlBlob;
      f.title = "Pratinjau KHS";
      f.style.cssText = "width:100%;height:70vh;min-height:420px;border:0;border-radius:.5rem;background:#fff";
      areaViewer.appendChild(f);
      modalKhs.querySelectorAll("a[download]").forEach(function (a) {
        a.href = urlBlob; a.download = k.namaFile; a.removeAttribute("target");
      });
    } catch (e) {
      areaViewer.innerHTML = '<p style="padding:1rem;margin:0">KHS tidak dapat ditampilkan (file tidak tersedia di server).</p>';
    }
  }
  modalKhs.addEventListener("close", function () { areaViewer.innerHTML = ""; lepasBlob(); });

  function bukaKhs(m) {
    var k = m.khs;
    tampilkanPdf(k);        // <-- baris baru
    isiTeks("nama", m.nama);
    isiTeks("nama", m.nama);
    isiTeks("npm", m.npm);
    isiTeks("semester", k ? k.semester : "-");
    isiTeks("file", k ? k.namaFile : "Belum ada KHS yang diunggah");
    isiTeks("ukuran", k ? (k.ukuran >= 1048576 ? (k.ukuran / 1048576).toFixed(2).replace(".", ",") + " MB" : Math.max(1, Math.round(k.ukuran / 1024)) + " KB") : "-");
    isiTeks("tanggal", k ? SIPMA.tanggal(k.tanggal) : "-");
    modalKhs.querySelectorAll("a[download]").forEach(function (a) {
      if (k) { a.href = BASE_API + "?r=khs.unduh&id=" + k.id; a.target = "_blank"; a.style.pointerEvents = ""; a.style.opacity = ""; }
      else { a.removeAttribute("href"); a.style.pointerEvents = "none"; a.style.opacity = "0.4"; }
    });
    tombolVerif.hidden = !(k && k.status === "menunggu");
    modalKhs.showModal();
  }

  tombolVerif.addEventListener("click", async function () {
    try {
      await SIPMA.api("POST", "khs.verify", { body: { id: mhsAktif.khs.id } });
      modalKhs.close();
      SIPMA.toast("KHS berhasil diverifikasi");
      muat();
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
  });

  SIPMA.siap.then(muat);
})();