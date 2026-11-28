/* Status risiko mahasiswa: hasil klasifikasi final + probabilitas + faktor (saya.risiko). */
(function () {
  "use strict";
  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "saya.risiko");
    var judul = document.querySelector(".result__title");
    var badge = judul.querySelector(".badge");
    var teks = Array.prototype.filter.call(judul.childNodes, function (n) { return n.nodeType === 3; })[0];
    var keterangan = document.querySelector(".result__body p:last-child");
    var kartuProb = document.querySelector("ul.prob").closest("section");
    var kartuFaktor = document.getElementById("judul-faktor").closest("section");

    if (!d.tersedia) {
      teks.nodeValue = " Belum tersedia ";
      badge.className = "badge badge--pending";
      badge.textContent = d.menunggu ? "Menunggu Verifikasi" : "Belum Diproses";
      keterangan.textContent = d.menunggu
        ? "Hasil klasifikasi Anda sedang menunggu verifikasi admin program studi."
        : "Data akademik Anda belum diklasifikasikan.";
      kartuProb.hidden = true;
      kartuFaktor.hidden = true;
      return;
    }

    teks.nodeValue = " Risiko " + SIPMA.LABEL_RISIKO[d.risiko] + " ";
    badge.className = "badge badge--final";
    badge.textContent = "Final";
    keterangan.innerHTML = "";
    keterangan.append("Tanggal Verifikasi : ");
    var t = SIPMA.el("time", "", SIPMA.tanggal(d.tanggalVerifikasi));
    t.setAttribute("datetime", String(d.tanggalVerifikasi).slice(0, 10));
    keterangan.appendChild(t);

    var baris = document.querySelectorAll("ul.prob .prob__row");
    ["rendah", "sedang", "tinggi"].forEach(function (k, i) {
      baris[i].querySelector(".prob__bar").style.setProperty("--value", d.p[k] + "%");
      baris[i].querySelector(".prob__value").textContent = SIPMA.persen(d.p[k]);
    });

    var wadah = kartuFaktor;
    var contoh = wadah.querySelector(".feed__item");
    var daftar = contoh.cloneNode(true);
    wadah.querySelectorAll(".feed__item").forEach(function (e) { e.remove(); });
    d.faktor.forEach(function (kalimat) {
      var item = daftar.cloneNode(true);
      item.querySelector("p").textContent = kalimat;
      wadah.appendChild(item);
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
