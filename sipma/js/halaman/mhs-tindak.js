/* Tindak lanjut (mahasiswa): info dosen PA, jadwal bimbingan, riwayat catatan (saya.tindak). */
(function () {
  "use strict";
  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "saya.tindak");

    var kartuDosen = document.getElementById("judul-dosen").closest("section");
    var nama = kartuDosen.querySelector(".person__name");
    var baris = kartuDosen.querySelectorAll(".text-muted");
    if (d.dosen) {
      nama.textContent = d.dosen.nama;
      baris[0].textContent = "NIDN : " + d.dosen.nidn;
    } else {
      nama.textContent = "Belum ada dosen PA";
      baris[0].textContent = "";
    }

    var judulJadwal = document.querySelector(".schedule__title");
    var jam = judulJadwal.querySelector("time");
    var teks = Array.prototype.filter.call(judulJadwal.childNodes, function (n) { return n.nodeType === 3; })[0];
    if (d.jadwal) {
      teks.nodeValue = " " + SIPMA.labelHari(d.jadwal.hari) + " ";
      jam.textContent = SIPMA.labelJam(d.jadwal.mulai, d.jadwal.selesai);
    } else {
      teks.nodeValue = " Jadwal belum diatur ";
      jam.textContent = "";
    }

    var ol = document.querySelector("ol.timeline");
    var contoh = ol.querySelector(".timeline__item").cloneNode(true);
    ol.innerHTML = "";
    if (!d.items.length) {
      var kosong = SIPMA.el("li", "timeline__item");
      kosong.appendChild(SIPMA.el("p", "text-muted", "Belum ada catatan pembinaan dari dosen PA."));
      ol.appendChild(kosong);
    }
    d.items.forEach(function (t) {
      var li = contoh.cloneNode(true);
      var w = li.querySelector(".timeline__date");
      w.textContent = SIPMA.tanggal(t.tanggal);
      w.setAttribute("datetime", t.tanggal);
      li.querySelector("p").textContent = t.catatan;
      ol.appendChild(li);
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
