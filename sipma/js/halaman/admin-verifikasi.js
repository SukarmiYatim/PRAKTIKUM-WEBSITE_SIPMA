/* Proses dan Verifikasi Klasifikasi (admin):
   - Tombol "Mulai proses klasifikasi" menjalankan Naive Bayes di server (klasifikasi.proses).
   - Tabel hasil dari klasifikasi (GET), tombol Tinjau -> modal -> Verifikasi (klasifikasi.verify).
   - Menampilkan algoritma Naive Bayes di konfigurasi dan peluang tiap kategori pada jendela Tinjau. */
(function () {
  "use strict";
  var PER_HALAMAN = 10;
  var tbody = document.querySelector("table.table tbody");
  var ulPager = document.querySelector(".pagination__list");
  var modal = document.getElementById("modal-verifikasi");
  var summary = document.querySelector("dl.summary");
  var formKonfig = document.querySelector('form[aria-label="Konfigurasi proses klasifikasi"]');
  var tombolProses = formKonfig.querySelector("button");
  var halaman = 1, aktif = null, data = [];

  var pct = function (n, t) { return t ? Math.round((n / t) * 100) : 0; };

  function isiRingkasan(r) {
    var baris = summary.querySelectorAll(".summary__row");
    baris[0].querySelector("dd").textContent = r.total + " Mahasiswa";
    ["rendah", "sedang", "tinggi"].forEach(function (k, i) {
      baris[i + 1].querySelector("dd").textContent = r[k] + " (" + pct(r[k], r.total) + "%)";
    });
  }

  function baris(m, nomor) {
    var tr = document.createElement("tr");
    tr.appendChild(SIPMA.el("td", "cell-center", nomor));
    tr.appendChild(SIPMA.el("td", "", m.nama));
    tr.appendChild(SIPMA.el("td", "", m.npm));
    var t1 = SIPMA.el("td", "cell-center");
    t1.appendChild(SIPMA.el("span", "badge badge--" + SIPMA.KELAS_RISIKO[m.risiko], SIPMA.LABEL_RISIKO[m.risiko]));
    tr.appendChild(t1);
    var t2 = SIPMA.el("td", "cell-center");
    var final = m.status === "terverifikasi";
    t2.appendChild(SIPMA.el("span", "badge " + (final ? "badge--final" : "badge--pending"), final ? "Terverifikasi" : "Perlu Verifikasi"));
    tr.appendChild(t2);
    var t3 = SIPMA.el("td", "cell-center");
    var b = SIPMA.el("button", "link");
    b.type = "button";
    b.dataset.openModal = "modal-verifikasi";
    b.dataset.nama = m.nama;
    b.dataset.npm = "NPM " + m.npm;
    b.dataset.risiko = "Risiko " + SIPMA.LABEL_RISIKO[m.risiko];
    b.dataset.id = m.id;
    b.innerHTML = '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-file-text"/></svg> Tinjau ';
    b.appendChild(SIPMA.el("span", "sr-only", m.nama));
    t3.appendChild(b);
    tr.appendChild(t3);
    return tr;
  }

  // ----- Konfigurasi: tampilkan algoritma yang dipakai (Naive Bayes) -----
  var infoAlgo = SIPMA.el("p", "card__desc", "");
  (function () {
    var fs = document.createElement("fieldset");
    fs.className = "check-grid";
    var lg = SIPMA.el("legend", "check-grid__legend", "Algoritma klasifikasi");
    var lb = SIPMA.el("label", "check");
    var rd = document.createElement("input");
    rd.className = "check__input"; rd.type = "radio"; rd.checked = true; rd.disabled = true; rd.name = "algoritma";
    lb.appendChild(rd);
    lb.appendChild(document.createTextNode(" Naive Bayes (Gaussian)"));
    fs.appendChild(lg); fs.appendChild(lb);
    formKonfig.insertBefore(fs, formKonfig.firstChild);
    formKonfig.insertBefore(infoAlgo, fs.nextSibling);
  })();

  function isiPenjelasan(model) {
    infoAlgo.textContent = "Dilatih dari " + model.totalLatih + " data latih berlabel (tabel data_latih).";
  }

  // ----- Jendela Tinjau: peluang tiap kategori hasil Naive Bayes -----
  var infoPeluang = SIPMA.el("p", "text-muted", "");
  var infoUlang = SIPMA.el("p", "text-muted", "");
  var mini = modal.querySelector(".mini-stats");
  mini.parentNode.insertBefore(infoUlang, mini.nextSibling);
  mini.parentNode.insertBefore(infoPeluang, infoUlang.nextSibling);

  async function muat() {
    try {
      var d = await SIPMA.api("GET", "klasifikasi", { query: { page: halaman, per_page: PER_HALAMAN } });
      data = d.items;
      isiRingkasan(d.ringkasan);
      isiPenjelasan(d.model);
      var totalHalaman = Math.max(1, Math.ceil(d.total / PER_HALAMAN));
      tbody.innerHTML = "";
      var mulai = (halaman - 1) * PER_HALAMAN;
      if (!d.items.length) {
        var tr = document.createElement("tr");
        var td = SIPMA.el("td", "", "Belum ada hasil klasifikasi. Jalankan proses klasifikasi terlebih dahulu.");
        td.colSpan = 6;
        tr.appendChild(td);
        tbody.appendChild(tr);
      }
      d.items.forEach(function (m, i) { tbody.appendChild(baris(m, mulai + i + 1)); });
      window.terapkanBadge(tbody);
      SIPMA.pager(ulPager, halaman, totalHalaman, function (h) { halaman = h; muat(); });
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
  }
    // ----- Ingat centang parameter (tersimpan di browser) -----
  var KUNCI_PARAM = "sipma_parameter_klasifikasi";
  var cekParam = formKonfig.querySelectorAll('input[name="parameter"]');
  try {
    var simpan = JSON.parse(localStorage.getItem(KUNCI_PARAM) || "null");
    if (Array.isArray(simpan) && simpan.length) {
      Array.prototype.forEach.call(cekParam, function (c) { c.checked = simpan.indexOf(c.value) !== -1; });
    }
  } catch (e) { /* abaikan jika browser menolak penyimpanan */ }
  Array.prototype.forEach.call(cekParam, function (c) {
    c.addEventListener("change", function () {
      var pilih = Array.prototype.map.call(formKonfig.querySelectorAll('input[name="parameter"]:checked'), function (x) { return x.value; });
      try { localStorage.setItem(KUNCI_PARAM, JSON.stringify(pilih)); } catch (e) {}
    });
  });

  // ----- Langkah 1: proses Naive Bayes -----
  tombolProses.addEventListener("click", async function () {
    var parameter = Array.prototype.map.call(formKonfig.querySelectorAll('input[name="parameter"]:checked'), function (c) { return c.value; });
    if (!parameter.length) { alert("Pilih minimal satu parameter klasifikasi."); return; }
    tombolProses.disabled = true;
    try {
      var h = await SIPMA.api("POST", "klasifikasi.proses", { body: { parameter: parameter } });
      SIPMA.toast("Proses klasifikasi selesai (" + h.diproses + " mahasiswa)");
      halaman = 1;
      await muat();
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
    finally { tombolProses.disabled = false; }
  });

  // ----- Tinjau / Verifikasi -----
  tbody.addEventListener("click", function (e) {
    var b = e.target.closest('[data-open-modal="modal-verifikasi"]');
    if (!b) return;
    aktif = data.filter(function (m) { return String(m.id) === b.dataset.id; })[0];
    var nilai = modal.querySelectorAll(".mini-stat__value");
    nilai[0].textContent = SIPMA.dua(aktif.ipk);
    nilai[1].textContent = SIPMA.dua(aktif.ips);
    nilai[2].textContent = aktif.sks;
    infoUlang.textContent = "Mata kuliah mengulang: " + aktif.mengulang;
    infoPeluang.textContent = "Peluang Naive Bayes: Rendah " + SIPMA.persen(aktif.peluang.rendah) +
      " | Sedang " + SIPMA.persen(aktif.peluang.sedang) + " | Tinggi " + SIPMA.persen(aktif.peluang.tinggi);
    var badge = modal.querySelector('[data-bind="risiko"]');
    badge.className = "badge badge--" + SIPMA.KELAS_RISIKO[aktif.risiko] + " person__aside";
    var selesai = aktif.status === "terverifikasi";
    var notice = modal.querySelector(".notice");
    notice.querySelector("strong").textContent = selesai ? "Terverifikasi" : "Perlu Verifikasi";
    notice.querySelectorAll("p")[2].textContent = selesai ? "Hasil klasifikasi sudah diverifikasi oleh Admin" : "Hasil klasifikasi menunggu pemeriksaan Admin";
    modal.querySelector('button[value="ok"]').disabled = selesai;
  });

  SIPMA.dialogAksi(modal, async function () {
    await SIPMA.api("POST", "klasifikasi.verify", { body: { id: aktif.id } });
    muat();
  });

  SIPMA.siap.then(muat);
})();