/* Beranda mahasiswa: IPK/IPS/SKS/mengulang terakhir, status risiko final, tindak lanjut terbaru (saya.ringkasan). */
(function () {
  "use strict";
  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "saya.ringkasan");
    document.querySelector(".page-header__title").textContent = "Selamat Datang, " + d.nama;

    var nilai = document.querySelectorAll(".stats .stat__value");
    var a = d.akademik;
    nilai[0].textContent = a ? SIPMA.dua(a.ipk) : "-";
    nilai[1].textContent = a ? SIPMA.dua(a.ips) : "-";
    nilai[2].textContent = a ? a.sks : "-";
    nilai[3].textContent = a ? a.mengulang : "-";

    // Status risiko: hanya tampil jika sudah diverifikasi admin (final)
    var judul = document.querySelector(".result__title");
    var badge = judul.querySelector(".badge");
    var teks = Array.prototype.filter.call(judul.childNodes, function (n) { return n.nodeType === 3; })[0];
    if (d.risiko) {
      teks.nodeValue = " Risiko " + SIPMA.LABEL_RISIKO[d.risiko] + " ";
      badge.className = "badge badge--final";
      badge.textContent = "Final";
    } else {
      teks.nodeValue = " Belum tersedia ";
      badge.className = "badge badge--pending";
      badge.textContent = "Menunggu Verifikasi";
    }

    var feed = document.querySelector(".feed");
    var contoh = feed.querySelector(".feed__item").cloneNode(true);
    feed.innerHTML = "";
    if (!d.terbaru.length) {
      var kosong = SIPMA.el("li", "feed__item");
      kosong.appendChild(SIPMA.el("p", "text-muted", "Belum ada catatan tindak lanjut."));
      feed.appendChild(kosong);
    }
    d.terbaru.forEach(function (t) {
      var li = contoh.cloneNode(true);
      li.querySelector(".feed__title").textContent = SIPMA.tanggal(t.tanggal);
      li.querySelector(".feed__text").textContent = t.catatan;
      feed.appendChild(li);
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
