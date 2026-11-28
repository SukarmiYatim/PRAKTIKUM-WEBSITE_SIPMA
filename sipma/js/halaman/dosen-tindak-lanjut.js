/* Tindak lanjut pembinaan (dosen): CRUD catatan + pengaturan jadwal bimbingan.
   Route: bimbingan.opsi, tindak (GET/POST/PUT/DELETE), jadwal (GET/PUT). */
(function () {
  "use strict";

  var form = document.getElementById("form-tindak-lanjut");
  var tgl = document.getElementById("tgl-pembinaan");
  var catatan = document.getElementById("catatan");
  var body = document.getElementById("riwayat-body");
  var cari = document.getElementById("cari-mahasiswa");
  var daftarPilihan = document.getElementById("daftar-mahasiswa");
  var infoNama = document.getElementById("info-nama");
  var infoNpm = document.getElementById("info-npm");
  var infoSemester = document.getElementById("info-semester");
  var infoRisiko = document.getElementById("info-risiko");
  var tombolSimpan = form.querySelector('button[type="submit"]');

  var mahasiswa = [], terpilih = null, idUbah = null;
  var nomorPermintaanRiwayat = 0;

  var hariIni = function () {
    var d = new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  };

  function modeTambah() {
    idUbah = null;
    tombolSimpan.textContent = "Simpan";
    form.reset();
    tgl.value = hariIni();
    setTimeout(function () {
      catatan.dispatchEvent(new Event("input"));
    }, 0);
  }

  function tampilkanInfo() {
    if (!terpilih) {
      infoNama.textContent = "-";
      infoNpm.textContent = "Pilih mahasiswa terlebih dahulu";
      infoSemester.textContent = "-";
      infoRisiko.textContent = "-";
      infoRisiko.className = "badge";
      return;
    }

    infoNama.textContent = terpilih.nama;
    infoNpm.textContent = "NPM " + terpilih.npm;
    infoSemester.textContent = terpilih.semester;
    infoRisiko.textContent = terpilih.risiko
      ? SIPMA.LABEL_RISIKO[terpilih.risiko]
      : "Belum diproses";

    infoRisiko.className = "badge " +
      (terpilih.risiko
        ? "badge--" + SIPMA.KELAS_RISIKO[terpilih.risiko]
        : "badge--pending");
  }

  // ----- Read: riwayat catatan mahasiswa terpilih -----
  async function muatRiwayat() {
    var permintaan = ++nomorPermintaanRiwayat;

    body.innerHTML = "";

    if (!terpilih) return;

    var idMahasiswa = terpilih.id;

    try {
      var d = await SIPMA.api("GET", "tindak", {
        query: { id_mahasiswa: idMahasiswa }
      });

      // Mengabaikan hasil permintaan lama
      if (
        permintaan !== nomorPermintaanRiwayat ||
        !terpilih ||
        terpilih.id !== idMahasiswa
      ) {
        return;
      }

      var fragment = document.createDocumentFragment();

      if (!d.items.length) {
        var tr = document.createElement("tr");
        var td = SIPMA.el(
          "td",
          "",
          "Belum ada riwayat tindak lanjut untuk mahasiswa ini."
        );

        td.colSpan = 3;
        tr.appendChild(td);
        fragment.appendChild(tr);
      } else {
        d.items.forEach(function (t, i) {
          var tr = document.createElement("tr");

          tr.appendChild(SIPMA.el("td", "", i + 1));
          tr.appendChild(SIPMA.el("td", "", SIPMA.tanggal(t.tanggal)));
          tr.appendChild(SIPMA.el("td", "", t.catatan));

          // Tidak ada tombol Ubah dan Hapus
          tr.dataset.id = t.id;

          fragment.appendChild(tr);
        });
      }

      body.replaceChildren(fragment);

    } catch (e) {
      if (permintaan !== nomorPermintaanRiwayat) return;
      throw e;
    }
  }

  // ----- Pencarian dan pemilihan mahasiswa -----
  async function pilih(kata, longgar) {
    var kunci = kata.trim().toLowerCase();

    if (!kunci) return false;

    var ketemu = mahasiswa.filter(function (m) {
      return m.nama.toLowerCase() === kunci || m.npm === kunci;
    })[0];

    if (!ketemu && longgar) {
      ketemu = mahasiswa.filter(function (m) {
        return m.nama.toLowerCase().indexOf(kunci) > -1 ||
          m.npm.indexOf(kunci) > -1;
      })[0];
    }

    if (!ketemu) return false;

    terpilih = ketemu;
    cari.value = ketemu.nama;

    tampilkanInfo();
    modeTambah();

    await muatRiwayat();

    return true;
  }

  cari.addEventListener("input", function () {
    pilih(cari.value, false).catch(function (e) {
      alert(SIPMA.pesanGalat(e));
    });
  });

  cari.addEventListener("change", async function () {
    if (!cari.value.trim()) return;

    if (!(await pilih(cari.value, true))) {
      alert("Mahasiswa tidak ditemukan. Cek kembali nama atau NPM.");
      cari.value = "";
    }
  });

  // ----- Create: menyimpan catatan pembinaan -----
  form.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (!terpilih) {
      alert("Pilih mahasiswa terlebih dahulu.");
      cari.focus();
      return;
    }

    if (!form.reportValidity()) return;

    var isi = {
      tanggal: tgl.value,
      catatan: catatan.value.trim()
    };

    tombolSimpan.disabled = true;

    try {
      isi.id_mahasiswa = terpilih.id;
      await SIPMA.api("POST", "tindak", {  // mengirim request ke server.
        body: isi
      });

      SIPMA.toast(
        "Catatan pembinaan " + terpilih.nama + " berhasil disimpan"
      );

      modeTambah();
      await muatRiwayat();

    } catch (err) {
      alert(SIPMA.pesanGalat(err));
    } finally {
      tombolSimpan.disabled = false;
    }
  });

  form.addEventListener("reset", function () {
    idUbah = null;
    tombolSimpan.textContent = "Simpan";

    setTimeout(function () {
      catatan.dispatchEvent(new Event("input"));
      tgl.value = hariIni();
    }, 0);
  });

  // ----- Jadwal bimbingan -----
  var modal = document.getElementById("modal-waktu");
  var checks = Array.prototype.slice.call(
    modal.querySelectorAll('input[name="hari"]')
  );

  var inMulai = document.getElementById("jam-mulai");
  var inSelesai = document.getElementById("jam-selesai");
  var outHari = document.querySelector('[data-jadwal="hari"]');
  var outJam = document.querySelector('[data-jadwal="jam"]');
  var jadwal = null;

  function tampilkanJadwal() {
    if (!jadwal) {
      outHari.textContent = "Belum diatur";
      outJam.textContent = "";
      return;
    }

    outHari.textContent = SIPMA.labelHari(jadwal.hari);
    outJam.textContent = SIPMA.labelJam(
      jadwal.mulai,
      jadwal.selesai
    );
  }

  function isiModalJadwal() {
    checks.forEach(function (c) {
      c.checked = jadwal
        ? jadwal.hari.indexOf(c.value) > -1
        : false;
    });

    inMulai.value = jadwal ? jadwal.mulai : "13:00";
    inSelesai.value = jadwal ? jadwal.selesai : "16:00";
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest('[data-open-modal="modal-waktu"]')) {
      isiModalJadwal();
    }
  });

  SIPMA.dialogAksi(modal, async function () {
    var hari = checks
      .filter(function (c) {
        return c.checked;
      })
      .map(function (c) {
        return c.value;
      });

    if (!hari.length) {
      throw {
        kolom: {},
        message: "Pilih minimal satu hari bimbingan."
      };
    }

    if (inMulai.value >= inSelesai.value) {
      throw {
        kolom: {},
        message: "Jam selesai harus lebih besar dari jam mulai."
      };
    }

    var h = await SIPMA.api("PUT", "jadwal", {
      body: {
        hari: hari,
        mulai: inMulai.value,
        selesai: inSelesai.value
      }
    });

    jadwal = h.jadwal;
    tampilkanJadwal();
  });

  modal.addEventListener("close", function () {
    if (modal.returnValue !== "ok") {
      isiModalJadwal();
    }
  });

  // ----- Awal halaman -----
  SIPMA.siap.then(async function () {
    try {
      var d = await SIPMA.api("GET", "bimbingan.opsi");

      mahasiswa = d.items;

      mahasiswa.forEach(function (m) {
        var o = document.createElement("option");
        o.value = m.nama;
        o.label = "NPM " + m.npm;
        daftarPilihan.appendChild(o);
      });

      jadwal = (await SIPMA.api("GET", "jadwal")).jadwal;
      tampilkanJadwal();

      terpilih = mahasiswa[0] || null;

      tampilkanInfo();
      modeTambah();

      await muatRiwayat();

    } catch (e) {
      alert(SIPMA.pesanGalat(e));
    }
  });

})();