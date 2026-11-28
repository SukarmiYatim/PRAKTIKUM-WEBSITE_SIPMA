/* Detail mahasiswa bimbingan (dosen): route bimbingan.detail?id=... */
(function () {
  "use strict";
  var id = new URLSearchParams(location.search).get("id");
  var isi = function (kunci, nilai) {
    document.querySelectorAll('[data-d="' + kunci + '"]').forEach(function (e) { e.textContent = nilai; });
  };

  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "bimbingan.detail", { query: { id: id } });
    isi("nama", d.nama);
    isi("npm", d.npm);
    isi("semester", d.semester);

    var a = d.akademik;
    isi("ipk", a ? SIPMA.dua(a.ipk) : "-");
    isi("ips", a ? SIPMA.dua(a.ips) : "-");
    isi("sks", a ? a.sks : "-");
    isi("mengulang", a ? a.mengulang : "-");

    var k = d.klasifikasi;
    var badgeRisiko = document.querySelector('[data-d="badge-risiko"]');
    var badgeStatus = document.querySelector(".person__aside .badge--ok, .person__aside .badge--pending");
    var badgeFinal = document.querySelector(".result__title .badge");
    if (!k) {
      badgeRisiko.className = "badge badge--pending";
      badgeRisiko.textContent = "Belum diproses";
      isi("judul-risiko", "Belum diklasifikasi");
      badgeStatus.hidden = true;
      badgeFinal.hidden = true;
      return;
    }
    badgeRisiko.className = "badge badge--" + SIPMA.KELAS_RISIKO[k.risiko];
    badgeRisiko.textContent = "Risiko " + SIPMA.LABEL_RISIKO[k.risiko];
    isi("judul-risiko", "Risiko " + SIPMA.LABEL_RISIKO[k.risiko]);
    var final = k.status === "terverifikasi";
    badgeStatus.className = "badge " + (final ? "badge--ok" : "badge--pending");
    badgeStatus.textContent = final ? "Terverifikasi" : "Perlu Verifikasi";
    badgeFinal.className = "badge " + (final ? "badge--final" : "badge--pending");
    badgeFinal.textContent = final ? "Final" : "Belum Final";

    ["rendah", "sedang", "tinggi"].forEach(function (kelas) {
      document.getElementById("bar-" + kelas).style.setProperty("--value", k.p[kelas] + "%");
      document.getElementById("val-" + kelas).textContent = SIPMA.persen(k.p[kelas]);
    });
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
