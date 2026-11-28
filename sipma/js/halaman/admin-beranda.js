/* Beranda admin: ringkasan angka, distribusi risiko, aktivitas terbaru (route admin.ringkasan). */
(function () {
  "use strict";

  var pct = function (n, total) { return total ? Math.round((n / total) * 100) + "%" : "0%"; };

  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "admin.ringkasan");
    var r = d.risiko;

    // Kartu angka: Total, Menunggu Verifikasi, Rendah, Sedang, Tinggi
    var kartu = document.querySelectorAll(".stats .stat");
    var isi = function (k, nilai, sub) {
      k.querySelector(".stat__value").textContent = nilai;
      var s = k.querySelector(".stat__sub");
      if (s) s.textContent = sub;
    };
    isi(kartu[0], d.totalMahasiswa);
    isi(kartu[1], d.menunggu, pct(d.menunggu, d.totalMahasiswa));
    isi(kartu[2], r.rendah, pct(r.rendah, r.total));
    isi(kartu[3], r.sedang, pct(r.sedang, r.total));
    isi(kartu[4], r.tinggi, pct(r.tinggi, r.total));

    // Diagram donat: --s1 = batas Rendah, --s2 = batas Sedang
    var donat = document.querySelector(".donut");
    var p1 = r.total ? (r.rendah / r.total) * 100 : 0;
    var p2 = r.total ? ((r.rendah + r.sedang) / r.total) * 100 : 0;
    donat.style.setProperty("--s1", p1 + "%");
    donat.style.setProperty("--s2", p2 + "%");
    donat.querySelector(".donut__total").textContent = r.total;
    donat.setAttribute("aria-label", "Diagram donat: Rendah " + r.rendah + ", Sedang " + r.sedang + ", Tinggi " + r.tinggi + " dari " + r.total + " Mahasiswa");

    document.querySelectorAll(".legend__item").forEach(function (li) {
      var kelas = li.querySelector(".dot--low") ? "rendah" : li.querySelector(".dot--mid") ? "sedang" : "tinggi";
      Array.prototype.slice.call(li.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
      li.append(" " + SIPMA.LABEL_RISIKO[kelas] + " " + r[kelas] + " (" + pct(r[kelas], r.total) + ")");
    });

    // Aktivitas terbaru: gandakan item pertama sebagai contoh bentuknya
    var feed = document.querySelector(".feed");
    var contoh = feed.querySelector(".feed__item").cloneNode(true);
    feed.innerHTML = "";
    d.aktivitas.forEach(function (a) {
      var li = contoh.cloneNode(true);
      li.querySelector(".feed__title").textContent = a.judul;
      var t = li.querySelector(".feed__time");
      t.textContent = SIPMA.waktu(a.waktu);
      t.setAttribute("datetime", String(a.waktu).replace(" ", "T").slice(0, 16));
      feed.appendChild(li);
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
