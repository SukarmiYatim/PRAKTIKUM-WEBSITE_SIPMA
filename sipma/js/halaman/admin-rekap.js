/* Rekapitulasi Risiko (admin): angka ringkasan, grafik tren, tabel per angkatan (route rekap). */
(function () {
  "use strict";
  var pct = function (n, t) { return t ? Math.round((n / t) * 100) + "%" : "0%"; };
  var NS = "http://www.w3.org/2000/svg";

  function node(tag, atribut, teks) {
    var e = document.createElementNS(NS, tag);
    Object.keys(atribut).forEach(function (k) { e.setAttribute(k, atribut[k]); });
    if (teks !== undefined) e.textContent = teks;
    return e;
  }

  function gambarTren(tren) {
    var svg = document.querySelector("svg.chart");
    svg.innerHTML = "";
    var X0 = 40, X1 = 404, Y0 = 204, Y1 = 12;
    var JUMLAH_SEM = 8;                                  // sumbu selalu Sem 1 sampai Sem 8
    var maks = 10;
    tren.forEach(function (t) { maks = Math.max(maks, t.rendah, t.sedang, t.tinggi); });
    maks = Math.ceil(maks / 4 / 5) * 5 * 4;
    var x = function (sem) { return X0 + ((sem - 1) * (X1 - X0)) / (JUMLAH_SEM - 1); };
    var y = function (v) { return Y0 - (v / maks) * (Y0 - Y1); };

    for (var g = 0; g <= 4; g++) {
      var yy = Y0 - (g * (Y0 - Y1)) / 4;
      svg.appendChild(node("line", { "class": "chart__grid", x1: X0, x2: X1, y1: yy, y2: yy }));
      svg.appendChild(node("text", { "class": "chart__axis-text", x: 32, y: yy + 4, "text-anchor": "end" }, (maks * g) / 4));
    }
    for (var s = 1; s <= JUMLAH_SEM; s++) {
      svg.appendChild(node("text", { "class": "chart__axis-text", x: x(s).toFixed(1), y: 228, "text-anchor": "middle" }, "Sem " + s));
    }
    var ada = tren.filter(function (t) { return t.semester >= 1 && t.semester <= JUMLAH_SEM; });
    [["rendah", "low"], ["sedang", "mid"], ["tinggi", "high"]].forEach(function (k) {
      var titik = ada.map(function (t) { return x(t.semester).toFixed(1) + "," + y(t[k[0]]).toFixed(1); }).join(" ");
      svg.appendChild(node("polyline", { "class": "chart__line chart__line--" + k[1], points: titik }));
      ada.forEach(function (t) {
        svg.appendChild(node("circle", { "class": "chart__point--" + k[1], cx: x(t.semester).toFixed(1), cy: y(t[k[0]]).toFixed(1), r: 4 }));
      });
    });
    svg.setAttribute("aria-label", "Grafik garis jumlah mahasiswa per kelas risiko tiap semester. " + ["rendah", "sedang", "tinggi"].map(function (k) {
      return SIPMA.LABEL_RISIKO[k] + ": " + tren.map(function (t) { return t[k]; }).join(", ");
    }).join("; "));
  }

  SIPMA.siap.then(async function () {
    var d = await SIPMA.api("GET", "rekap");
    var r = d.risiko;

    var kartu = document.querySelectorAll(".stats .stat");
    var isi = function (k, nilai, sub) {
      k.querySelector(".stat__value").textContent = nilai;
      var s = k.querySelector(".stat__sub");
      if (s) s.textContent = sub;
    };
    isi(kartu[0], d.totalMahasiswa);
    isi(kartu[1], r.rendah, pct(r.rendah, r.total));
    isi(kartu[2], r.sedang, pct(r.sedang, r.total));
    isi(kartu[3], r.tinggi, pct(r.tinggi, r.total));

    gambarTren(d.tren);

    var tbody = document.querySelector("#judul-rekap").closest("section").querySelector("tbody");
    tbody.innerHTML = "";
    var jumlah = { total: 0, rendah: 0, sedang: 0, tinggi: 0 };
    d.angkatan.forEach(function (a) {
      var tr = document.createElement("tr");
      tr.appendChild(SIPMA.el("td", "", a.angkatan));
      ["total", "rendah", "sedang", "tinggi"].forEach(function (k) {
        tr.appendChild(SIPMA.el("td", "cell-center", a[k]));
        jumlah[k] += a[k];
      });
      tbody.appendChild(tr);
    });
    var tot = document.createElement("tr");
    var td0 = SIPMA.el("td");
    td0.appendChild(SIPMA.el("strong", "", "Total"));
    tot.appendChild(td0);
    ["total", "rendah", "sedang", "tinggi"].forEach(function (k) {
      var td = SIPMA.el("td", "cell-center");
      td.appendChild(SIPMA.el("strong", "", jumlah[k]));
      tot.appendChild(td);
    });
    tbody.appendChild(tot);
  }).catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();