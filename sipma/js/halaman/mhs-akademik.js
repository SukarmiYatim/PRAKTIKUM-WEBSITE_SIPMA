/* Data akademik mahasiswa: riwayat per semester (saya.akademik) dan upload/riwayat KHS (khs.upload, khs.saya). */
(function () {
  "use strict";
  var BASE_API = new URL("../../api/index.php", document.currentScript.src).href;
  var tbodyRiwayat = document.querySelector("#panel-riwayat tbody");
  var input = document.getElementById("input-khs");
  var namaFile = document.getElementById("nama-file");
  var tbodyUpload = document.getElementById("riwayat-upload-body");
  var MAKS_BYTE = 2 * 1024 * 1024;

  async function muatRiwayat() {
    var d = await SIPMA.api("GET", "saya.akademik");
    tbodyRiwayat.innerHTML = "";
    if (!d.items.length) {
      var tr = document.createElement("tr");
      var td = SIPMA.el("td", "", "Belum ada data akademik.");
      td.colSpan = 5;
      tr.appendChild(td);
      tbodyRiwayat.appendChild(tr);
    }
    d.items.forEach(function (r) {
      var tr = document.createElement("tr");
      [r.semester, SIPMA.dua(r.ipk), SIPMA.dua(r.ips), r.sks, r.mengulang].forEach(function (v) {
        tr.appendChild(SIPMA.el("td", "cell-center", v));
      });
      tbodyRiwayat.appendChild(tr);
    });
  }
    // Membuka PDF di tab baru dari memori browser (tidak dicegat IDM)
  async function bukaPdf(k) {
    var tab = window.open("", "_blank");
    try {
      var d = await SIPMA.api("GET", "khs.unduh", { query: { id: k.id, format: "json" } });
      var bin = atob(d.base64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: "application/pdf" }));
      if (tab) tab.location.href = url; else window.location.href = url;
    } catch (e) {
      if (tab) tab.close();
      alert(SIPMA.pesanGalat(e));
    }
  }

  async function muatKhs() {
    var d = await SIPMA.api("GET", "khs.saya");
    tbodyUpload.innerHTML = "";
    if (!d.items.length) {
      var tr = document.createElement("tr");
      var td = SIPMA.el("td", "", "Belum ada KHS yang diunggah.");
      td.colSpan = 5;
      tr.appendChild(td);
      tbodyUpload.appendChild(tr);
    }
    d.items.forEach(function (k, i) {
      var tr = document.createElement("tr");
      tr.appendChild(SIPMA.el("td", "cell-center", i + 1));
      tr.appendChild(SIPMA.el("td", "", k.semester));
      var tdF = SIPMA.el("td");
      var a = SIPMA.el("a", "link", k.namaFile);
      a.href = BASE_API + "?r=khs.unduh&id=" + k.id;
      a.addEventListener("click", function (e) { e.preventDefault(); bukaPdf(k); });
      tdF.appendChild(a);
      tr.appendChild(tdF);
      tr.appendChild(SIPMA.el("td", "", SIPMA.tanggal(k.tanggal)));
      var tdS = SIPMA.el("td", "cell-center");
      var ok = k.status === "terverifikasi";
      tdS.appendChild(SIPMA.el("span", "badge " + (ok ? "badge--ok" : "badge--pending"), ok ? "Terverifikasi" : "Menunggu Verifikasi"));
      tr.appendChild(tdS);
      tbodyUpload.appendChild(tr);
    });
  }

  function kosongkan() { input.value = ""; namaFile.textContent = ""; }

  // Validasi awal di browser (validasi yang mengikat tetap dilakukan server di khs_unggah)
  input.addEventListener("change", async function () {
    var file = input.files[0];
    if (!file) return;
    if (!/\.pdf$/i.test(file.name)) { alert("Format file harus PDF."); kosongkan(); return; }
    if (file.size > MAKS_BYTE) { alert("Ukuran file maksimal 2 MB."); kosongkan(); return; }

    var form = new FormData();
    form.append("berkas", file);
    try {
      await SIPMA.api("POST", "khs.upload", { form: form });
      SIPMA.toast("File KHS berhasil diunggah");
      await muatKhs();
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
    kosongkan();
  });

  SIPMA.siap.then(function () { return Promise.all([muatRiwayat(), muatKhs()]); })
    .catch(function (e) { alert(SIPMA.pesanGalat(e)); });
})();
