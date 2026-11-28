/* Kelola Pengguna (admin): Read (daftar + cari + filter), Update (modal edit), Delete (modal hapus). */
(function () {
  "use strict";
  var PER_HALAMAN = 10;
  var tbody = document.getElementById("tbody-pengguna");
  var ulPager = document.getElementById("pagination-pengguna");
  var info = document.getElementById("info-pengguna");
  var cari = document.getElementById("cari-pengguna");
  var fPeran = document.getElementById("filter-peran");
  var fStatus = document.getElementById("filter-status");
  var modalEdit = document.getElementById("modal-edit-pengguna");
  var modalHapus = document.getElementById("modal-hapus-pengguna");
  var halaman = 1, idAktif = null, timer = null;

  var LABEL_PERAN = { mahasiswa: "Mahasiswa", "dosen-pa": "Dosen PA", "admin-prodi": "Admin Prodi" };

  function tombolIkon(ikon, label, modal, data) {
    var b = SIPMA.el("button", ikon === "i-pencil" ? "icon-btn icon-btn--edit" : "icon-btn");
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.dataset.openModal = modal;
    Object.keys(data).forEach(function (k) { b.dataset[k] = data[k]; });
    b.innerHTML = '<svg class="icon"><use href="#' + ikon + '"/></svg>';
    return b;
  }

  function baris(u, nomor) {
    var tr = document.createElement("tr");
    tr.appendChild(SIPMA.el("td", "cell-center", nomor));
    tr.appendChild(SIPMA.el("td", "", u.nama));
    tr.appendChild(SIPMA.el("td", "", u.nomor));
    tr.appendChild(SIPMA.el("td", "", LABEL_PERAN[u.peran]));
    var tdS = SIPMA.el("td", "cell-center");
    tdS.appendChild(SIPMA.el("span", "badge " + (u.status === "aktif" ? "badge--ok" : "badge--off"), u.status === "aktif" ? "Aktif" : "Nonaktif"));
    tr.appendChild(tdS);
    var tdA = SIPMA.el("td", "cell-center");
    var w = SIPMA.el("span", "actions");
    var data = { id: u.id, nama: u.nama, nomor: u.nomor, peran: u.peran, status: u.status };
    w.appendChild(tombolIkon("i-pencil", "Edit " + u.nama, "modal-edit-pengguna", data));
    w.appendChild(tombolIkon("i-trash", "Hapus " + u.nama, "modal-hapus-pengguna", data));
    tdA.appendChild(w);
    tr.appendChild(tdA);
    return tr;
  }

  async function muat() {
    try {
      var d = await SIPMA.api("GET", "users", {
        query: { q: cari.value.trim(), peran: fPeran.value, status: fStatus.value, page: halaman, per_page: PER_HALAMAN },
      });
      var totalHalaman = Math.max(1, Math.ceil(d.total / PER_HALAMAN));
      if (halaman > totalHalaman) { halaman = totalHalaman; return muat(); }
      tbody.innerHTML = "";
      var mulai = (halaman - 1) * PER_HALAMAN;
      d.items.forEach(function (u, i) { tbody.appendChild(baris(u, mulai + i + 1)); });
      info.textContent = d.total ? "Menampilkan " + (mulai + 1) + "-" + (mulai + d.items.length) + " dari " + d.total + " data" : "Tidak ada data yang ditemukan";
      SIPMA.pager(ulPager, halaman, totalHalaman, function (h) { halaman = h; muat(); });
    } catch (e) { alert(SIPMA.pesanGalat(e)); }
  }

  function dariFilter() { halaman = 1; muat(); }
  cari.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(dariFilter, 300); });
  fPeran.addEventListener("change", dariFilter);
  fStatus.addEventListener("change", dariFilter);
  document.getElementById("filter-pengguna").addEventListener("submit", function (e) { e.preventDefault(); });

  // Ingat pengguna yang diklik (data tombol diisi ke modal oleh app.js lewat data-bind)
  tbody.addEventListener("click", function (e) {
    var b = e.target.closest("[data-open-modal]");
    if (b) idAktif = b.dataset.id;
  });

  SIPMA.dialogAksi(modalEdit, async function () {
    await SIPMA.api("PUT", "user", {
      query: { id: idAktif },
      body: {
        nama: document.getElementById("edit-nama").value,
        peran: document.getElementById("edit-peran").value,
        status: document.getElementById("edit-status").value,
      },
    });
    muat();
  });

  SIPMA.dialogAksi(modalHapus, async function () {
    await SIPMA.api("DELETE", "user", { query: { id: idAktif } });
    muat();
  });

  SIPMA.siap.then(muat);
})();
