(() => {
  "use strict";

  const STORAGE_KEY = "tksk_report_center_v1";

  const konten = document.getElementById("konten");
  const sidebar = document.getElementById("sidebar");

  const jenisLaporan = {
    "laporan-warga": {
      nama: "Laporan Warga",
      deskripsi: "Pencatatan aduan dan kebutuhan warga.",
      fields: [
        ["tanggal", "Tanggal Aduan", "date", true],
        ["desa", "Nama Desa", "text", true],
        ["inisial", "Inisial Warga (opsional)", "text", false],
        ["kategori", "Kategori Aduan", "select", true,
          ["Bantuan Sosial", "Kesehatan", "Pendidikan", "Administrasi Kependudukan", "Permasalahan Sosial", "Lainnya"]],
        ["uraian", "Uraian Aduan", "textarea", true],
        ["tindak", "Tindak Lanjut", "textarea", false],
        ["status", "Status Penanganan", "select", true,
          ["Belum Ditindaklanjuti", "Dalam Proses", "Selesai"]]
      ]
    },

    "laporan-aktivitas": {
      nama: "Laporan Aktivitas TKSK",
      deskripsi: "Pencatatan aktivitas dan kegiatan TKSK.",
      fields: [
        ["tanggal", "Tanggal Kegiatan", "date", true],
        ["desa", "Lokasi / Desa", "text", true],
        ["kegiatan", "Nama Kegiatan", "text", true],
        ["uraian", "Uraian Aktivitas", "textarea", true],
        ["hasil", "Hasil Kegiatan", "textarea", false]
      ]
    },

    "laporan-koordinasi": {
      nama: "Laporan Koordinasi",
      deskripsi: "Pencatatan koordinasi dengan pihak terkait.",
      fields: [
        ["tanggal", "Tanggal Koordinasi", "date", true],
        ["desa", "Desa / Lokasi", "text", true],
        ["pihak", "Pihak yang Dikoordinasikan", "text", true],
        ["topik", "Topik Koordinasi", "text", true],
        ["hasil", "Hasil Koordinasi", "textarea", true],
        ["tindak", "Rencana Tindak Lanjut", "textarea", false]
      ]
    },

    "laporan-pendampingan": {
      nama: "Laporan Pendampingan",
      deskripsi: "Pencatatan kegiatan pendampingan.",
      fields: [
        ["tanggal", "Tanggal Pendampingan", "date", true],
        ["desa", "Nama Desa", "text", true],
        ["inisial", "Inisial Warga (opsional)", "text", false],
        ["jenis", "Jenis Pendampingan", "select", true,
          ["Bantuan Sosial", "Kesehatan", "Pendidikan", "Administrasi", "Permasalahan Sosial", "Lainnya"]],
        ["uraian", "Uraian Pendampingan", "textarea", true],
        ["hasil", "Hasil Pendampingan", "textarea", false],
        ["status", "Status Pendampingan", "select", true,
          ["Belum Selesai", "Dalam Proses", "Selesai"]]
      ]
    },

    "laporan-masalah-sosial": {
      nama: "Laporan Permasalahan Sosial",
      deskripsi: "Pencatatan temuan permasalahan sosial.",
      fields: [
        ["tanggal", "Tanggal Temuan", "date", true],
        ["desa", "Nama Desa", "text", true],
        ["kategori", "Kategori Permasalahan", "select", true,
          ["Kemiskinan", "Keterlantaran", "Disabilitas", "Lansia", "Anak", "Korban Bencana", "Permasalahan Sosial Lainnya"]],
        ["jumlah", "Perkiraan Jumlah Terdampak", "number", false],
        ["uraian", "Uraian Permasalahan", "textarea", true],
        ["tindak", "Penanganan / Tindak Lanjut", "textarea", false],
        ["status", "Status Penanganan", "select", true,
          ["Belum Ditindaklanjuti", "Dalam Proses", "Selesai"]]
      ]
    },

    "laporan-bulanan": {
      nama: "Laporan Bulanan",
      deskripsi: "Penyusunan ringkasan kegiatan bulanan.",
      fields: [
        ["bulan", "Bulan Laporan", "month", true],
        ["kegiatan", "Ringkasan Kegiatan", "textarea", true],
        ["capaian", "Capaian", "textarea", true],
        ["kendala", "Kendala yang Dihadapi", "textarea", false],
        ["rencana", "Rencana Bulan Berikutnya", "textarea", false]
      ]
    }
  };

  let dataLaporan = bacaData();
  let editId = null;

  function bacaData() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function simpanData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataLaporan));
      return true;
    } catch {
      alert("Penyimpanan gagal. Ruang penyimpanan browser mungkin penuh.");
      return false;
    }
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, karakter => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[karakter]);
  }

  function buatID() {
    return Date.now().toString(36) +
      Math.random().toString(36).slice(2, 9);
  }

  function tanggalHariIni() {
    const sekarang = new Date();
    return sekarang.toISOString().slice(0, 10);
  }

  function formatTanggal(tanggal) {
    if (!tanggal) return "-";

    const d = new Date(tanggal + "T00:00:00");

    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric"
    });
  }

  function halaman() {
    return location.hash.replace("#", "") || "dashboard";
  }

  function setJudul(nama, deskripsi) {
    return `
      <div class="page-heading">
        <div>
          <h1>${nama}</h1>
          <p>${deskripsi}</p>
        </div>
      </div>
    `;
  }

  function buatField(field, nilai = "") {
    const [nama, label, tipe, wajib, pilihan] = field;

    const required = wajib ? "required" : "";
    const value = escapeHTML(nilai);

    let input = "";

    if (tipe === "textarea") {
      input = `
        <textarea name="${nama}" ${required}>${value}</textarea>
      `;
    } else if (tipe === "select") {
      input = `
        <select name="${nama}" ${required}>
          <option value="">Pilih ${label}</option>
          ${pilihan.map(p => `
            <option value="${escapeHTML(p)}"
              ${nilai === p ? "selected" : ""}>
              ${escapeHTML(p)}
            </option>
          `).join("")}
        </select>
      `;
    } else {
      input = `
        <input
          type="${tipe}"
          name="${nama}"
          value="${value}"
          ${required}
          ${tipe === "number" ? 'min="0"' : ""}
        >
      `;
    }

    return `
      <label class="field">
        <span>
          ${label}
          ${wajib ? '<b class="required">*</b>' : ""}
        </span>
        ${input}
      </label>
    `;
  }

  function dashboard() {
    const total = dataLaporan.length;

    const bulanIni = new Date().toISOString().slice(0, 7);

    const laporanBulanIni = dataLaporan.filter(item => {
      const tanggal = item.nilai.bulan ||
        item.nilai.tanggal || "";

      return tanggal.startsWith(bulanIni);
    }).length;

    const warga = dataLaporan.filter(
      item => item.jenis === "laporan-warga"
    ).length;

    const aktivitas = dataLaporan.filter(
      item => item.jenis === "laporan-aktivitas"
    ).length;

    const terbaru = [...dataLaporan]
      .sort((a, b) => b.dibuat - a.dibuat)
      .slice(0, 5);

    konten.innerHTML = `
      <section class="hero">
        <h1>Selamat Datang di TKSK Report Center</h1>
        <p>
          Pusat pencatatan, pengelolaan, dan pemantauan
          laporan kegiatan Tenaga Kesejahteraan Sosial Kecamatan.
        </p>
      </section>

      <div class="stats-grid">

        <div class="stat-card">
          <span>Total Seluruh Laporan</span>
          <strong>${total}</strong>
        </div>

        <div class="stat-card">
          <span>Laporan Bulan Ini</span>
          <strong>${laporanBulanIni}</strong>
        </div>

        <div class="stat-card">
          <span>Laporan Warga</span>
          <strong>${warga}</strong>
        </div>

        <div class="stat-card">
          <span>Aktivitas TKSK</span>
          <strong>${aktivitas}</strong>
        </div>

      </div>

      <div class="notice notice-info">
        Data laporan disimpan secara lokal pada browser perangkat ini.
        Lakukan pencadangan secara berkala melalui menu Cadangan Data.
      </div>

      <div class="card">
        <h3>Laporan Terbaru</h3>
        ${buatTabel(terbaru, false)}
      </div>
    `;
  }

  function halamanForm(jenis) {
    const konfigurasi = jenisLaporan[jenis];

    if (!konfigurasi) return;

    const sedangEdit = editId
      ? dataLaporan.find(item => item.id === editId)
      : null;

    const nilai = sedangEdit?.nilai || {};

    konten.innerHTML = `
      ${setJudul(
        konfigurasi.nama,
        konfigurasi.deskripsi
      )}

      <div class="card">

        <form id="form-laporan">

          <div class="form-grid">
            ${konfigurasi.fields.map(field =>
              buatField(field, nilai[field[0]] || "")
            ).join("")}
          </div>

          <div class="form-actions">

            <button type="button"
              class="btn btn-secondary"
              id="batal">
              Batal
            </button>

            <button type="submit"
              class="btn btn-primary">
              ${sedangEdit ? "Simpan Perubahan" : "Simpan Laporan"}
            </button>

          </div>

        </form>
      </div>
    `;

    const form = document.getElementById("form-laporan");

    form.addEventListener("submit", event => {
      event.preventDefault();

      const hasil = new FormData(form);
      const nilaiBaru = {};

      konfigurasi.fields.forEach(field => {
        nilaiBaru[field[0]] = hasil.get(field[0]) || "";
      });

      if (sedangEdit) {
        sedangEdit.nilai = nilaiBaru;
        sedangEdit.diubah = Date.now();
      } else {
        dataLaporan.push({
          id: buatID(),
          jenis,
          nilai: nilaiBaru,
          dibuat: Date.now(),
          diubah: null
        });
      }

      if (!simpanData()) return;

      editId = null;

      alert(sedangEdit
        ? "Perubahan laporan berhasil disimpan."
        : "Laporan berhasil disimpan.");

      location.hash = "semua-laporan";
    });

    document.getElementById("batal").addEventListener("click", () => {
      editId = null;
      location.hash = "semua-laporan";
    });
  }

  function buatTabel(data, tampilkanAksi = true) {
    if (!data.length) {
      return `
        <div class="empty-state">
          <strong>Belum ada laporan</strong>
          Belum terdapat data yang tersimpan.
        </div>
      `;
    }

    return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Jenis Laporan</th>
              <th>Desa / Lokasi</th>
              <th>Informasi</th>
              ${tampilkanAksi ? "<th>Aksi</th>" : ""}
            </tr>
          </thead>

          <tbody>
            ${data.map(item => {
              const konfigurasi = jenisLaporan[item.jenis];
              const nilai = item.nilai;

              const tanggal = nilai.tanggal ||
                (nilai.bulan ? nilai.bulan + "-01" : "");

              const lokasi = nilai.desa || "-";

              const informasi =
                nilai.kategori ||
                nilai.kegiatan ||
                nilai.topik ||
                nilai.jenis ||
                "-";

              return `
                <tr>
                  <td>${formatTanggal(tanggal)}</td>

                  <td>
                    <span class="badge">
                      ${escapeHTML(konfigurasi?.nama || item.jenis)}
                    </span>
                  </td>

                  <td>${escapeHTML(lokasi)}</td>

                  <td>${escapeHTML(informasi)}</td>

                  ${tampilkanAksi ? `
                    <td>
                      <div class="actions">
                        <button class="btn-success"
                          data-action="edit"
                          data-id="${escapeHTML(item.id)}">
                          Edit
                        </button>

                        <button class="btn-danger"
                          data-action="hapus"
                          data-id="${escapeHTML(item.id)}">
                          Hapus
                        </button>
                      </div>
                    </td>
                  ` : ""}
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function semuaLaporan() {
    konten.innerHTML = `
      ${setJudul(
        "Semua Laporan",
        "Kelola seluruh laporan yang telah dicatat."
      )}

      <div class="card">

        <input
          type="search"
          class="search-input"
          id="pencarian"
          placeholder="Cari laporan berdasarkan desa, kategori, atau isi laporan..."
        >

        <div id="tabel-laporan" style="margin-top:20px">
          ${buatTabel(dataLaporan)}
        </div>

      </div>
    `;

    document.getElementById("pencarian")
      .addEventListener("input", event => {

        const kata = event.target.value.toLowerCase();

        const hasil = dataLaporan.filter(item => {
          const teks = JSON.stringify(item).toLowerCase();
          return teks.includes(kata);
        });

        document.getElementById("tabel-laporan").innerHTML =
          buatTabel(hasil);
      });
  }

  function halamanBulanan() {
    const bulanSekarang = new Date().toISOString().slice(0, 7);

    konten.innerHTML = `
      ${setJudul(
        "Laporan Bulanan",
        "Ringkasan laporan berdasarkan bulan."
      )}

      <div class="card">

        <label class="field">
          <span>Pilih Bulan</span>
          <input type="month" id="pilih-bulan"
            value="${bulanSekarang}">
        </label>

        <div id="rekap" style="margin-top:25px"></div>

      </div>
    `;

    document.getElementById("pilih-bulan")
      .addEventListener("change", tampilkanRekap);

    tampilkanRekap();
  }

  function tampilkanRekap() {
    const bulan = document.getElementById("pilih-bulan").value;

    const hasil = dataLaporan.filter(item => {
      const tanggal = item.nilai.bulan ||
        item.nilai.tanggal || "";

      return tanggal.startsWith(bulan);
    });

    const kategori = {};

    hasil.forEach(item => {
      kategori[item.jenis] = (kategori[item.jenis] || 0) + 1;
    });

    document.getElementById("rekap").innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <span>Total Laporan</span>
          <strong>${hasil.length}</strong>
        </div>

        <div class="stat-card">
          <span>Jenis Laporan</span>
          <strong>${Object.keys(kategori).length}</strong>
        </div>
      </div>

      <div class="card">
        <h3>Rincian Per Jenis Laporan</h3>

        ${Object.keys(kategori).length
          ? Object.entries(kategori).map(([jenis, jumlah]) => `
            <div class="preview-row">
              <strong>${escapeHTML(jenisLaporan[jenis]?.nama || jenis)}</strong>
              <p>${jumlah} laporan</p>
            </div>
          `).join("")
          : '<div class="empty-state">Belum ada laporan pada bulan ini.</div>'
        }
      </div>

      <div class="card">
        <h3>Daftar Laporan Bulan Ini</h3>
        ${buatTabel(hasil, false)}
      </div>
    `;
  }

  function halamanCadangan() {
    konten.innerHTML = `
      ${setJudul(
        "Cadangan Data",
        "Simpan dan pulihkan data laporan."
      )}

      <div class="notice notice-warning">
        Cadangan data penting untuk mencegah kehilangan laporan
        apabila browser dibersihkan atau perangkat berganti.
      </div>

      <div class="card">
        <h3>Ekspor Cadangan</h3>

        <p>
          Unduh seluruh data laporan yang tersimpan
          dalam browser ke file JSON.
        </p>

        <button class="btn btn-primary" id="ekspor">
          Unduh Cadangan Data
        </button>
      </div>

      <div class="card">
        <h3>Impor Cadangan</h3>

        <p>
          Pulihkan data dari file cadangan JSON sebelumnya.
          Data yang diimpor akan ditambahkan ke data yang ada.
        </p>

        <label class="field">
          <span>Pilih File JSON</span>
          <input type="file" id="file-impor" accept=".json,application/json">
        </label>

        <div class="form-actions">
          <button class="btn btn-success" id="impor">
            Pulihkan Data
          </button>
        </div>
      </div>

      <div class="card">
        <h3>Informasi Penyimpanan</h3>

        <div class="preview-row">
          <strong>Jumlah Laporan Tersimpan</strong>
          <p>${dataLaporan.length} laporan</p>
        </div>

        <div class="preview-row">
          <strong>Lokasi Penyimpanan</strong>
          <p>Browser / Perangkat Ini</p>
        </div>

        <div class="preview-row">
          <strong>Sinkronisasi Cloud</strong>
          <p>Belum tersedia</p>
        </div>
      </div>
    `;

    document.getElementById("ekspor")
      .addEventListener("click", eksporData);

    document.getElementById("impor")
      .addEventListener("click", imporData);
  }

  function eksporData() {
    const isi = JSON.stringify({
      aplikasi: "TKSK Report Center",
      versi: 1,
      diekspor: new Date().toISOString(),
      laporan: dataLaporan
    }, null, 2);

    const file = new Blob([isi], {
      type: "application/json"
    });

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = "cadangan-tksk-" +
      tanggalHariIni() + ".json";

    link.click();

    URL.revokeObjectURL(url);
  }

  function imporData() {
    const input = document.getElementById("file-impor");
    const file = input.files[0];

    if (!file) {
      alert("Pilih file cadangan terlebih dahulu.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const isi = JSON.parse(reader.result);

        if (!isi || !Array.isArray(isi.laporan)) {
          throw new Error("Format cadangan tidak valid.");
        }

        const valid = isi.laporan.every(item =>
          item &&
          typeof item.id === "string" &&
          jenisLaporan[item.jenis] &&
          item.nilai &&
          typeof item.nilai === "object"
        );

        if (!valid) {
          throw new Error("Isi file cadangan tidak valid.");
        }

        const gabungan = new Map(
          dataLaporan.map(item => [item.id, item])
        );

        isi.laporan.forEach(item => {
          gabungan.set(item.id, item);
        });

        const dataLama = dataLaporan;
        dataLaporan = Array.from(gabungan.values());

        if (!simpanData()) {
          dataLaporan = dataLama;
          return;
        }

        alert("Cadangan berhasil dipulihkan.");
        render();

      } catch (error) {
        alert("Gagal memulihkan data: " + error.message);
      }
    };

    reader.readAsText(file);
  }

  function aksiTabel(event) {
    const tombol = event.target.closest("button[data-action]");
    if (!tombol) return;

    const id = tombol.dataset.id;
    const aksi = tombol.dataset.action;

    const item = dataLaporan.find(data => data.id === id);

    if (!item) return;

    if (aksi === "edit") {
      editId = id;
      location.hash = item.jenis;
    }

    if (aksi === "hapus") {
      if (!confirm("Yakin ingin menghapus laporan ini?")) return;

      dataLaporan = dataLaporan.filter(data => data.id !== id);

      if (simpanData()) {
        render();
      }
    }
  }

  function render() {
    const route = halaman();

    document.querySelectorAll(".nav-link").forEach(link => {
      link.classList.toggle(
        "active",
        link.getAttribute("href") === "#" + route
      );
    });

    if (jenisLaporan[route]) {
      halamanForm(route);
    } else if (route === "dashboard") {
      editId = null;
      dashboard();
    } else if (route === "semua-laporan") {
      editId = null;
      semuaLaporan();
    } else if (route === "laporan-bulanan") {
      editId = null;
      halamanBulanan();
    } else if (route === "cadangan-data") {
      editId = null;
      halamanCadangan();
    } else {
      location.hash = "dashboard";
    }

    sidebar.classList.remove("open");
  }

  document.getElementById("tanggal-hari-ini").textContent =
    new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });

  document.getElementById("menu-toggle")
    .addEventListener("click", () => {
      sidebar.classList.toggle("open");
    });

  konten.addEventListener("click", aksiTabel);

  window.addEventListener("hashchange", render);

  render();

})();