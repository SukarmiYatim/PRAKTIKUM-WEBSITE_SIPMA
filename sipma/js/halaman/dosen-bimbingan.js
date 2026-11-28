/* Mahasiswa bimbingan (dosen): daftar + cari + filter risiko/semester (route bimbingan). */
(function () {
  "use strict";
  var PER_HALAMAN = 10;
  var tbody = document.getElementById("tabel-body");
  var ulPager = document.getElementById("pager");
  var info = document.getElementById("info-data");
  var cari = document.getElementById("cari");
  var fRisiko = document.getElementById("f-risiko");
  var fSemester = document.getElementById("f-semester");
  var halaman = 1, timer = null;

  function baris(m, nomor) {
    var tr = document.createElement("tr");
    var cell = function (t, k) { tr.appendChild(SIPMA.el("td", k || "", t === null ? "–" : t)); };
    cell(nomor, "cell-center");
    cell(m.npm);
    cell(m.nama);
    cell(m.semester, "cell-center");
    cell(m.ipk === null ? null : SIPMA.dua(m.ipk), "cell-center");
    cell(m.sks, "cell-center");
    cell(m.mengulang, "cell-center");
    var tdR = SIPMA.el("td", "cell-center");
    if (m.risiko) tdR.appendChild(SIPMA.el("span", "badge badge--" + SIPMA.KELAS_RISIKO[m.risiko], SIPMA.LABEL_RISIKO[m.risiko]));
    else tdR.textContent = "Belum diproses";
    tr.appendChild(tdR);
    var tdA = SIPMA.el("td", "cell-center");
    var a = SIPMA.el("a", "link link--tan", "Lihat");
    a.href = "detail-mahasiswa.html?id=" + m.id;
    tdA.appendChild(a);
    tr.appendChild(tdA);
    return tr;
  }

  async function muat() {
    try {
      var d = await SIPMA.api("GET", "bimbingan", {
        query: { q: cari.value.trim(), risiko: fRisiko.value, semester: fSemester.value, page: halaman, per_page: PER_HALAMAN },
      });
      var totalHalaman = Math.max(1, Math.ceil(d.total / PER_HALAMAN));
      if (halaman > totalHalaman) { halaman = totalHalaman; return muat(); }
      tbody.innerHTML = "";
      var mulai = (halaman - 1) * PER_HALAMAN;
      d.items.forEach(function (m, i) { tbody.appendChild(baris(m, mulai + i + 1)); });
      info.textContent = d.total ? "Menampilkan " + (mulai + 1) + "-" + (mulai + d.items.length) + " dari " + d.total + " data" : "Tidak ada data yang ditemukan";
      SIPMA.pager(ulPager, halaman, totalHalaman, function (h) { halaman = h; muat(); });
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
  }

  var dariFilter = function () { halaman = 1; muat(); };
  cari.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(dariFilter, 300); });
  fRisiko.addEventListener("change", dariFilter);
  fSemester.addEventListener("change", dariFilter);
  document.getElementById("form-filter").addEventListener("submit", function (e) { e.preventDefault(); });

  SIPMA.siap.then(muat);
})();
