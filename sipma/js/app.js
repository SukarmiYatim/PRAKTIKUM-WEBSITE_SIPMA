/* =========================================================
   app.js
   Interaksi website SIPMA (Sistem Informasi Pemantauan
   Akademik) tanpa library tambahan.

   Isi file ini:
   Tahap 5: fitur yang butuh data (login, daftar, reset password,
   tabel, edit/hapus, verifikasi) sudah dipindah ke api.js, sesi.js
   dan folder js/halaman/, yang memanggil server PHP.
   File ini berisi interaksi umum: sidebar, toast, modal, tab,
   tombol password, validasi form, penghitung karakter.
   ========================================================= */

(() => {
  "use strict";

  /**
   * Singkatan querySelector: ambil SATU elemen pertama yang cocok.
   * @param {string} selector - selector CSS, mis. "#sidebar"
   * @param {ParentNode} root - area pencarian (bawaan: seluruh dokumen)
   * @returns {Element|null}
   */
  const $ = (selector, root = document) =>
    root.querySelector(selector);

  /**
   * Singkatan querySelectorAll: ambil SEMUA elemen yang cocok
   * sebagai array biasa (bisa langsung dipakai forEach/map/find).
   */
  const $$ = (selector, root = document) =>
    [...root.querySelectorAll(selector)];

  /* =========================================================
     1. SIDEBAR
     ========================================================= */

  const app = $("[data-app]");

  if (app) {
    const toggles = $$("[data-sidebar-toggle]");
    const mobile = window.matchMedia("(max-width: 56.25em)");

    const syncAria = () => {
      const toggled = app.classList.contains("app--menu-toggled");
      const visible = mobile.matches ? toggled : !toggled;

      toggles.forEach((btn) => {
        btn.setAttribute("aria-expanded", String(visible));
      });
    };

    toggles.forEach((btn) => {
      btn.addEventListener("click", () => {
        app.classList.toggle("app--menu-toggled");
        syncAria();
      });
    });

    mobile.addEventListener("change", () => {
      app.classList.remove("app--menu-toggled");
      syncAria();
    });

    syncAria();
  }

  /* =========================================================
     2. TOAST NOTIFIKASI
     ========================================================= */

  /**
   * Menampilkan pesan notifikasi singkat di layar selama 2,6 detik,
   * lalu menghapusnya sendiri.
   * @param {string} message - teks pesan yang ditampilkan
   */
  const showToast = (message) => {
    const toast = document.createElement("div");

    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.textContent = message;

    document.body.append(toast);

    setTimeout(() => toast.remove(), 2600);
  };

  /* =========================================================
     3. MODAL
     ========================================================= */

  const fillModal = (dialog, trigger) => {
    $$("[data-bind]", dialog).forEach((el) => {
      const value = trigger.dataset[el.dataset.bind];

      if (value === undefined) return;

      if (el.type === "checkbox") {
        el.checked = value === "true";
      } else if (el.tagName === "SELECT") {
        el.value = value;
      } else if ("value" in el) {
        el.value = value;
      } else {
        el.textContent = value;
      }
    });
  };

  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-open-modal]");

    if (opener) {
      const dialog = document.getElementById(
        opener.dataset.openModal
      );

      if (dialog) {
        fillModal(dialog, opener);

        if (!dialog.open) {
          dialog.showModal();
        }
      }
    }

    // Menutup dialog melalui klik backdrop
    if (event.target instanceof HTMLDialogElement) {
      event.target.close();
    }
  });

  $$("dialog.modal").forEach((dialog) => {
    dialog.addEventListener("close", () => {
      if (
        dialog.returnValue === "ok" &&
        dialog.dataset.toast
      ) {
        showToast(dialog.dataset.toast);
      }

      dialog.returnValue = "";
    });
  });

  /* =========================================================
     4. TAB
     ========================================================= */

  $$("[data-tabs]").forEach((tabs) => {
    const tabList = $$('[role="tab"]', tabs);

    const selectTab = (target) => {
      tabList.forEach((tab) => {
        const active = tab === target;

        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;

        const panel = document.getElementById(
          tab.getAttribute("aria-controls")
        );

        if (panel) {
          panel.hidden = !active;
        }
      });

      target.focus();
    };

    tabList.forEach((tab, index) => {
      tab.addEventListener("click", () => {
        selectTab(tab);
      });

      tab.addEventListener("keydown", (event) => {
        const step = {
          ArrowRight: 1,
          ArrowLeft: -1
        }[event.key];

        if (step) {
          event.preventDefault();

          selectTab(
            tabList[
              (index + step + tabList.length) % tabList.length
            ]
          );
        }
      });
    });
  });

  /* =========================================================
     5. FILTER TABEL (+ PENOMORAN ULANG)
     ========================================================= */

  $$("[data-filter]").forEach((form) => {
    const table = $(form.dataset.filter);

    if (!table) return;

    const rows = $$("tbody tr", table);
    const textInput = $("[data-filter-text]", form);
    const selects = $$("[data-filter-key]", form);

    const applyFilter = () => {
      const query = textInput
        ? textInput.value.trim().toLowerCase()
        : "";

      let no = 0;

      rows.forEach((row) => {
        // Cari hanya di kolom Nama, NPM/NIDN, dan Peran
        const teks = [1, 2, 3]
          .map((i) => row.cells[i].textContent)
          .join(" ")
          .toLowerCase();

        const matchText = !query || teks.includes(query);

        const matchSelects = selects.every((select) => {
          return (
            !select.value ||
            row.dataset[select.dataset.filterKey] ===
              select.value
          );
        });

        const show = matchText && matchSelects;

        row.hidden = !show;

        // Nomori ulang hanya baris yang tampil
        if (show) {
          no += 1;
          row.cells[0].textContent = no;
        }
      });
    };

    form.addEventListener("input", applyFilter);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
    });

    applyFilter();
  });

  /* =========================================================
     8. TOMBOL TAMPIL / SEMBUNYIKAN PASSWORD
     ========================================================= */

  $$("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(
        btn.dataset.togglePassword
      );

      if (!input) return;

      const show = input.type === "password";

      input.type = show ? "text" : "password";

      btn.setAttribute("aria-pressed", String(show));

      btn.setAttribute(
        "aria-label",
        show
          ? "Sembunyikan password"
          : "Tampilkan password"
      );
    });
  });

  /* =========================================================
     9. KONFIRMASI PASSWORD
     ========================================================= */

  $$("[data-match]").forEach((input) => {
    const source = document.getElementById(
      input.dataset.match
    );

    if (!source) return;

    const checkPassword = () => {
      input.setCustomValidity(
        input.value && input.value !== source.value
          ? "Password tidak sama."
          : ""
      );
    };

    input.addEventListener("input", checkPassword);
    source.addEventListener("input", checkPassword);
  });

  /* =========================================================
     10. STATUS DAFTAR DAN RESET PASSWORD
     ========================================================= */

  const messages = {
    daftar: "Akun berhasil dibuat. Silakan login.",
    reset: "Password berhasil direset. Silakan login."
  };

  const status = new URLSearchParams(
    window.location.search
  ).get("status");

  if (messages[status]) {
    showToast(messages[status]);
  }
  const pesanError = {
  nomor: "NPM harus 11 digit atau NIDN 15 digit.",
  nama: "Nama wajib diisi.",
  email: "Format email tidak valid.",
  password: "Password minimal 8 karakter.",
  konfirmasi: "Konfirmasi password tidak sama.",
  terdaftar: "NPM/NIDN atau email sudah terdaftar.",
  gagal: "Pendaftaran gagal. Coba lagi."
};

const kodeError = new URLSearchParams(window.location.search).get("error");

if (pesanError[kodeError]) {
  showToast(pesanError[kodeError]);
}

  /* =========================================================
     11. VALIDASI NPM DAN NIDN
     ========================================================= */

  const registerForm = $("#register-form");

  if (registerForm) {
    const npmNidn = $(
      '[name="npm_nidn"], [name="nomor_identitas"]',
      registerForm
    );

    const infoPeran = $("#role-info");

    if (npmNidn) {
      // Petunjuk saat mengetik: NPM 11 digit, NIDN 15 digit.
      npmNidn.addEventListener("input", () => {
        const jumlah = npmNidn.value.trim().length;

        if (!infoPeran) return;

        if (jumlah === 0) {
          infoPeran.textContent = "";
        } else if (jumlah === 11) {
          infoPeran.textContent = "Terdeteksi: NPM (Mahasiswa)";
        } else if (jumlah === 15) {
          infoPeran.textContent = "Terdeteksi: NIDN (Dosen PA)";
        } else {
          infoPeran.textContent =
            "NPM harus 11 digit atau NIDN harus 15 digit (sekarang " +
            jumlah + " digit).";
        }
      });

      // Saat tombol "Daftar Sekarang" ditekan.
      registerForm.addEventListener("submit", (event) => {
        const jumlahKarakter = npmNidn.value.trim().length;

        if (jumlahKarakter !== 11 && jumlahKarakter !== 15) {
          event.preventDefault();
          alert("NPM harus 11 karakter atau NIDN harus 15 karakter.");
          npmNidn.focus();
          return;
        }
      });
    }
  }

  /* =========================================================
     16. PENGHITUNG KARAKTER
     ========================================================= */

  $$("[data-counter]").forEach((area) => {
    const output = document.getElementById(
      area.dataset.counter
    );

    if (!output) return;

    const updateCounter = () => {
      output.textContent =
        `${area.value.length}/${area.maxLength}`;
    };

    area.addEventListener("input", updateCounter);

    updateCounter();
  });

  /* =========================================================
     17. NAMA FILE UPLOAD
     ========================================================= */

  $$("[data-file-name]").forEach((input) => {
    input.addEventListener("change", () => {
      const output = document.getElementById(
        input.dataset.fileName
      );

      if (!output) return;

      output.textContent = input.files[0]
        ? input.files[0].name
        : "";
    });
  });

  /* =========================================================
     19. TAUTAN PLACEHOLDER
     ========================================================= */

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href="#"]');

    if (link) {
      event.preventDefault();
    }
  });

})();

/* =========================================================
   20. BADGE KLASIFIKASI (Rendah / Sedang / Tinggi)
   ========================================================= */

/**
 * Memberi warna dan ikon pada teks "Rendah", "Sedang", "Tinggi"
 * di sel tabel, dan menandai status "Perlu Verifikasi".
 * Dijalankan sekali setelah halaman selesai dimuat.
 */
window.terapkanBadge = (root = document) => {
  const IKON_PERINGATAN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>' +
    '<line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

  const halamanDosen = location.pathname.includes("/dosen/");

  root.querySelectorAll("td span").forEach((el) => {
    // Lewati badge yang sudah punya class sendiri
    // (mis. kolom Risiko di Mahasiswa Bimbingan).
    if (halamanDosen && el.classList.contains("badge")) return;

    const teks = el.textContent.trim();
    const kunci = teks.toLowerCase();

    if (["rendah", "sedang", "tinggi"].includes(kunci)) {
      el.className = `badge-klasifikasi ${kunci}`;
      el.innerHTML = IKON_PERINGATAN + teks;
    } else if (teks === "Perlu Verifikasi") {
      el.className = "status-verifikasi";
    }
  });
};

document.addEventListener("DOMContentLoaded", () => window.terapkanBadge());
