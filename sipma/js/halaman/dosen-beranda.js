/* Beranda dosen PA: ringkasan mahasiswa bimbingan + tindak lanjut terbaru (route dosen.ringkasan). */
(function () {
  "use strict";
  var pct = function (n, t) { return t ? SIPMA.persen((n / t) * 100) : "0.0%"; };

  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "dosen.ringkasan");
    var r = d.risiko;
    var total = r.rendah + r.sedang + r.tinggi;

    document.querySelector(".page-header__title").textContent = "Selamat Datang, " + d.nama;

    var kartu = document.querySelectorAll(".stats .stat");
    var isi = function (k, nilai, sub) {
      k.querySelector(".stat__value").textContent = nilai;
      var s = k.querySelector(".stat__sub");
      if (s) s.textContent = sub;
    };
    isi(kartu[0], d.total, "Mahasiswa");
    isi(kartu[1], r.rendah, pct(r.rendah, total));
    isi(kartu[2], r.sedang, pct(r.sedang, total));
    isi(kartu[3], r.tinggi, pct(r.tinggi, total));

    var donat = document.querySelector(".donut");
    donat.style.setProperty("--s1", (total ? (r.rendah / total) * 100 : 0) + "%");
    donat.style.setProperty("--s2", (total ? ((r.rendah + r.sedang) / total) * 100 : 0) + "%");
    donat.querySelector(".donut__total").textContent = d.total;
    donat.setAttribute("aria-label", "Diagram donat: Rendah " + r.rendah + ", Sedang " + r.sedang + ", Tinggi " + r.tinggi + " dari " + d.total + " Mahasiswa");

    document.querySelectorAll(".legend__item").forEach(function (li) {
      var k = li.querySelector(".dot--low") ? "rendah" : li.querySelector(".dot--mid") ? "sedang" : "tinggi";
      Array.prototype.slice.call(li.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
      li.append(" " + SIPMA.LABEL_RISIKO[k] + " " + r[k] + " (" + pct(r[k], total) + ")");
    });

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
      li.querySelector(".feed__title").textContent = t.nama;
      var w = li.querySelector(".feed__time");
      w.textContent = SIPMA.tanggal(t.tanggal);
      w.setAttribute("datetime", t.tanggal);
      li.querySelector(".feed__text").textContent = t.catatan;
      feed.appendChild(li);
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
