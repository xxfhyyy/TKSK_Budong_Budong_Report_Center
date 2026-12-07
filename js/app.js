(() => {
"use strict";

const API = "/api";

const konten = document.getElementById("konten");
const sidebar = document.getElementById("sidebar");

let villages = [];
let editId = null;
let cache = {};

const modules = {
"laporan-warga": {
table: "citizen_reports",
title: "Laporan Warga",
description: "Pencatatan aduan dan kebutuhan masyarakat.",
fields: [
["village_id", "Nama Desa", "village", true],
["report_date", "Tanggal Aduan", "date", true],
["reporter_name", "Inisial Pelapor (opsional)", "text", false],
["category", "Kategori Aduan", "select", true, [
"Bantuan Sosial", "Kesehatan", "Pendidikan",
"Administrasi Kependudukan", "Permasalahan Sosial", "Lainnya"
]],
["description", "Uraian Aduan", "textarea", true],
["needs", "Kebutuhan Warga", "textarea", false],
["priority", "Prioritas", "select", true, [
"Rendah", "Normal", "Tinggi", "Mendesak"
]],
["status", "Status Penanganan", "select", true, [
"Baru", "Dalam Proses", "Selesai"
]],
["follow_up", "Tindak Lanjut", "textarea", false],
["notes", "Catatan Tambahan", "textarea", false]
]
},

"laporan-aktivitas": {
  table: "activities",
  title: "Aktivitas TKSK",
  description: "Pencatatan kegiatan dan aktivitas lapangan.",
  fields: [
    ["village_id", "Nama Desa", "village", false],
    ["activity_date", "Tanggal Kegiatan", "date", true],
    ["activity_type", "Jenis Kegiatan", "select", true, [
      "Kunjungan Lapangan", "Pendataan", "Monitoring",
      "Sosialisasi", "Koordinasi", "Pelaporan", "Lainnya"
    ]],
    ["title", "Nama Kegiatan", "text", true],
    ["description", "Uraian Aktivitas", "textarea", false],
    ["location", "Lokasi Kegiatan", "text", false],
    ["result", "Hasil Kegiatan", "textarea", false],
    ["participants", "Pihak yang Terlibat", "textarea", false]
  ]
},

"laporan-koordinasi": {
  table: "coordination",
  title: "Koordinasi",
  description: "Pencatatan koordinasi dengan instansi dan pihak terkait.",
  fields: [
    ["village_id", "Desa", "village", false],
    ["coordination_date", "Tanggal Koordinasi", "date", true],
    ["institution", "Nama Instansi / Lembaga", "text", true],
    ["contact_person", "Nama Pihak yang Dihubungi", "text", false],
    ["subject", "Topik Koordinasi", "text", true],
    ["discussion", "Pokok Pembahasan", "textarea", false],
    ["agreement", "Hasil / Kesepakatan", "textarea", false],
    ["next_action", "Rencana Tindak Lanjut", "textarea", false],
    ["status", "Status Koordinasi", "select", true, [
      "Berjalan", "Selesai", "Ditunda"
    ]]
  ]
},

"laporan-pendampingan": {
  table: "assistance",
  title: "Pendampingan",
  description: "Pencatatan proses pendampingan masyarakat.",
  fields: [
    ["village_id", "Nama Desa", "village", true],
    ["assistance_date", "Tanggal Pendampingan", "date", true],
    ["beneficiary_initials", "Inisial Penerima Manfaat", "text", false],
    ["assistance_type", "Jenis Pendampingan", "select", true, [
      "Bantuan Sosial", "Kesehatan", "Pendidikan",
      "Administrasi", "Permasalahan Sosial", "Lainnya"
    ]],
    ["description", "Uraian Pendampingan", "textarea", true],
    ["institution", "Instansi Terkait", "text", false],
    ["result", "Hasil Pendampingan", "textarea", false],
    ["status", "Status Pendampingan", "select", true, [
      "Proses", "Selesai", "Tertunda"
    ]],
    ["next_action", "Rencana Tindak Lanjut", "textarea", false]
  ]
},

"laporan-masalah-sosial": {
  table: "social_issues",
  title: "Permasalahan Sosial",
  description: "Pencatatan temuan permasalahan sosial di wilayah kerja.",
  fields: [
    ["village_id", "Nama Desa", "village", true],
    ["finding_date", "Tanggal Temuan", "date", true],
    ["issue_category", "Kategori Permasalahan", "select", true, [
      "Kemiskinan", "Keterlantaran", "Disabilitas",
      "Lansia", "Anak", "Korban Bencana",
      "Permasalahan Sosial Lainnya"
    ]],
    ["description", "Uraian Permasalahan", "textarea", true],
    ["affected_group", "Kelompok Terdampak", "text", false],
    ["estimated_cases", "Perkiraan Jumlah Kasus", "number", false],
    ["response_action", "Respons / Tindak Lanjut", "textarea", false],
    ["status", "Status Penanganan", "select", true, [
      "Teridentifikasi", "Dalam Proses", "Selesai"
    ]],
    ["notes", "Catatan Tambahan", "textarea", false]
  ]
}

};

const titles = Object.fromEntries(
Object.entries(modules).map(([key, value]) => [value.table, value.title])
);

function escapeHTML(value) {
return String(value ?? "").replace(/[&<>"']/g, char => ({
"&": "&",
"<": "<",
">": ">",
'"': """,
"'": "'"
})[char]);
}

function today() {
const date = new Date();
const offset = date.getTimezoneOffset();
return new Date(date.getTime() - offset * 60000)
.toISOString().slice(0, 10);
}

function currentMonth() {
return today().slice(0, 7);
}

function formatDate(value) {
if (!value) return "-";

const date = new Date(value + "T00:00:00");

return date.toLocaleDateString("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric"
});

}

function getPage() {
return location.hash.slice(1) || "dashboard";
}

async function api(path, options = {}) {
const response = await fetch("${API}/${path}", {
...options,
headers: {
"Content-Type": "application/json",
...(options.headers || {})
}
});

const result = await response.json();

if (!response.ok || result.success === false) {
  throw new Error(result.error || "Permintaan gagal.");
}

return result;

}

function heading(title, description, button = "") {
return "<div class="page-heading"> <div> <h1>${escapeHTML(title)}</h1> <p>${escapeHTML(description)}</p> </div> ${button} </div>";
}

function notice(message, type = "info") {
return "<div class="notice notice-${type}"> ${escapeHTML(message)} </div>";
}

function loading() {
konten.innerHTML = "<div class="loading">Memuat data SIPANDU...</div>";
}

function errorPage(error) {
konten.innerHTML = "<div class="card"> ${notice(error.message || "Terjadi kesalahan.", "warning")} <button class="btn btn-primary" onclick="location.reload()"> Muat Ulang </button> </div>";
}

async function loadVillages() {
if (villages.length) return villages;

const result = await api("villages");
villages = result.data || [];

return villages;

}

function villageName(id) {
return villages.find(v => Number(v.id) === Number(id))?.name || "-";
}

function makeField(field, value = "") {
const [name, label, type, required, choices] = field;

const requiredText = required
  ? '<b class="required">*</b>'
  : "";

const requiredAttr = required ? "required" : "";

let input = "";

if (type === "textarea") {
  input = `
    <textarea name="${name}" ${requiredAttr}>${escapeHTML(value)}</textarea>
  `;
} else if (type === "select") {
  input = `
    <select name="${name}" ${requiredAttr}>
      <option value="">Pilih ${escapeHTML(label)}</option>
      ${choices.map(choice => `
        <option value="${escapeHTML(choice)}"
          ${value === choice ? "selected" : ""}>
          ${escapeHTML(choice)}
        </option>
      `).join("")}
    </select>
  `;
} else if (type === "village") {
  input = `
    <select name="${name}" ${requiredAttr}>
      <option value="">Pilih Desa</option>
      ${villages.map(village => `
        <option value="${village.id}"
          ${Number(value) === Number(village.id) ? "selected" : ""}>
          ${escapeHTML(village.name)}
        </option>
      `).join("")}
    </select>
  `;
} else {
  input = `
    <input
      type="${type}"
      name="${name}"
      value="${escapeHTML(value)}"
      ${requiredAttr}
      ${type === "number" ? 'min="0"' : ""}
    >
  `;
}

return `
  <label class="field">
    <span>${escapeHTML(label)} ${requiredText}</span>
    ${input}
  </label>
`;

}

async function getModuleData(table) {
const result = await api(table);
return result.data || [];
}

async function dashboard() {
loading();

const result = await api("dashboard");
const totals = result.totals || {};

const total = Object.values(totals)
  .reduce((sum, number) => sum + Number(number || 0), 0);

const bulan = currentMonth();

const allTables = Object.keys(titles);
const monthlyData = await Promise.all(
  allTables.map(table => getModuleData(table))
);

let monthlyTotal = 0;

monthlyData.forEach(rows => {
  monthlyTotal += rows.filter(row => {
    const date = row.report_date ||
      row.activity_date ||
      row.coordination_date ||
      row.assistance_date ||
      row.finding_date;

    return date && date.startsWith(bulan);
  }).length;
});

const recent = result.recent || [];

konten.innerHTML = `
  ${heading(
    "Dashboard",
    "Ringkasan kegiatan dan pelaporan TKSK Kecamatan Budong-Budong."
  )}

  <section class="hero">
    <h1>Selamat Datang di SIPANDU TKSK</h1>
    <p>
      Sistem Informasi Pelaporan dan Pendampingan TKSK
      Kecamatan Budong-Budong, Kabupaten Mamuju Tengah.
      Pantau dan kelola seluruh kegiatan dalam satu tempat.
    </p>
  </section>

  <div class="stats-grid">
    <div class="stat-card">
      <span>Total Seluruh Data</span>
      <strong>${total}</strong>
    </div>

    <div class="stat-card">
      <span>Laporan Bulan Ini</span>
      <strong>${monthlyTotal}</strong>
    </div>

    <div class="stat-card">
      <span>Laporan Warga</span>
      <strong>${totals.citizen_reports || 0}</strong>
    </div>

    <div class="stat-card">
      <span>Aktivitas TKSK</span>
      <strong>${totals.activities || 0}</strong>
    </div>
  </div>

  <div class="card">
    <h3>Ringkasan Modul</h3>

    ${Object.entries(titles).map(([table, title]) => `
      <div class="preview-row">
        <strong>${escapeHTML(title)}</strong>
        <p>${Number(totals[table] || 0)} data tercatat</p>
      </div>
    `).join("")}
  </div>

  <div class="card">
    <h3>Laporan Warga Terbaru</h3>
    ${reportTable(recent, "citizen_reports", false)}
  </div>
`;

}

async function formPage(route) {
const config = modules[route];

loading();
await loadVillages();

let existing = null;

if (editId) {
  const result = await api(`${config.table}/${editId}`);
  existing = result.data;
}

konten.innerHTML = `
  ${heading(
    existing ? "Edit " + config.title : config.title,
    config.description
  )}

  <div class="card">
    ${notice(
      "Isi informasi seperlunya. Hindari mencatat NIK, nomor KK, alamat lengkap, atau dokumen identitas warga.",
      "info"
    )}

    <form id="data-form">
      <div class="form-grid">
        ${config.fields.map(field =>
          makeField(field, existing?.[field[0]] ?? "")
        ).join("")}
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel">
          Batal
        </button>

        <button type="submit" class="btn btn-primary" id="save">
          ${existing ? "Simpan Perubahan" : "Simpan Laporan"}
        </button>
      </div>
    </form>
  </div>
`;

document.getElementById("cancel").onclick = () => {
  editId = null;
  location.hash = "semua-laporan";
};

document.getElementById("data-form").onsubmit = async event => {
  event.preventDefault();

  const button = document.getElementById("save");
  button.disabled = true;
  button.textContent = "Menyimpan...";

  const formData = new FormData(event.target);
  const body = {};

  config.fields.forEach(field => {
    const key = field[0];
    const value = formData.get(key);

    if (value !== null && value !== "") {
      body[key] = field[2] === "number"
        ? Number(value)
        : field[2] === "village"
          ? Number(value)
          : value;
    }
  });

  try {
    if (existing) {
      await api(`${config.table}/${editId}`, {
        method: "PUT",
        body: JSON.stringify(body)
      });
    } else {
      await api(config.table, {
        method: "POST",
        body: JSON.stringify(body)
      });
    }

    editId = null;
    alert("Data berhasil disimpan ke database SIPANDU.");
    location.hash = "semua-laporan";

  } catch (error) {
    alert("Gagal menyimpan: " + error.message);
    button.disabled = false;
    button.textContent = existing
      ? "Simpan Perubahan"
      : "Simpan Laporan";
  }
};

}

function reportTable(rows, table, actions = true) {
if (!rows.length) {
return "<div class="empty-state"> <strong>Belum ada data</strong> Belum ada laporan yang tercatat. </div>";
}

return `
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>Desa / Lokasi</th>
          <th>Informasi</th>
          <th>Status</th>
          ${actions ? "<th>Aksi</th>" : ""}
        </tr>
      </thead>

      <tbody>
        ${rows.map(row => {
          const date = row.report_date ||
            row.activity_date ||
            row.coordination_date ||
            row.assistance_date ||
            row.finding_date;

          const location = row.village_id
            ? villageName(row.village_id)
            : row.location || "-";

          const info = row.category ||
            row.title ||
            row.subject ||
            row.assistance_type ||
            row.issue_category ||
            "-";

          return `
            <tr>
              <td>${formatDate(date)}</td>
              <td>${escapeHTML(location)}</td>
              <td>${escapeHTML(info)}</td>
              <td><span class="badge">${escapeHTML(row.status || "Tercatat")}</span></td>

              ${actions ? `
                <td>
                  <div class="actions">
                    <button class="btn-success"
                      data-action="edit"
                      data-table="${table}"
                      data-id="${escapeHTML(row.id)}">
                      Edit
                    </button>

                    <button class="btn-danger"
                      data-action="delete"
                      data-table="${table}"
                      data-id="${escapeHTML(row.id)}">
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

async function allReports() {
loading();

await loadVillages();

const tables = Object.keys(titles);

const datasets = await Promise.all(
  tables.map(async table => ({
    table,
    rows: await getModuleData(table)
  }))
);

const combined = datasets.flatMap(item =>
  item.rows.map(row => ({
    ...row,
    _table: item.table
  }))
).sort((a, b) => {
  const dateA = a.created_at || "";
  const dateB = b.created_at || "";
  return dateB.localeCompare(dateA);
});

cache.all = combined;

konten.innerHTML = `
  ${heading(
    "Semua Laporan",
    "Pencarian dan pengelolaan seluruh data SIPANDU."
  )}

  <div class="card">
    <input
      type="search"
      id="search"
      class="search-input"
      placeholder="Cari desa, kategori, uraian, atau status..."
    >

    <div style="margin-top:18px" id="all-table">
      ${combined.length
        ? combined.map(row => `
          <div class="preview-row">
            <strong>${escapeHTML(titles[row._table])}</strong>
            <p>${escapeHTML(
              row.report_number ||
              row.title ||
              row.subject ||
              row.category ||
              row.issue_category ||
              row.assistance_type ||
              "-"
            )}</p>
            <p style="margin-top:5px;color:#8491a5">
              ${escapeHTML(villageName(row.village_id))}
              · ${escapeHTML(row.status || "Tercatat")}
            </p>
            <div class="actions" style="margin-top:10px">
              <button class="btn-success"
                data-action="edit"
                data-table="${row._table}"
                data-id="${escapeHTML(row.id)}">
                Edit
              </button>
              <button class="btn-danger"
                data-action="delete"
                data-table="${row._table}"
                data-id="${escapeHTML(row.id)}">
                Hapus
              </button>
            </div>
          </div>
        `).join("")
        : '<div class="empty-state"><strong>Belum ada laporan</strong>Data akan muncul setelah laporan pertama disimpan.</div>'
      }
    </div>
  </div>
`;

document.getElementById("search").oninput = event => {
  const keyword = event.target.value.toLowerCase();

  const filtered = combined.filter(row =>
    JSON.stringify(row).toLowerCase().includes(keyword)
  );

  document.getElementById("all-table").innerHTML =
    filtered.length
      ? filtered.map(row => `
        <div class="preview-row">
          <strong>${escapeHTML(titles[row._table])}</strong>
          <p>${escapeHTML(
            row.report_number ||
            row.title ||
            row.subject ||
            row.category ||
            row.issue_category ||
            row.assistance_type ||
            "-"
          )}</p>
          <p style="margin-top:5px;color:#8491a5">
            ${escapeHTML(villageName(row.village_id))}
            · ${escapeHTML(row.status || "Tercatat")}
          </p>
          <div class="actions" style="margin-top:10px">
            <button class="btn-success"
              data-action="edit"
              data-table="${row._table}"
              data-id="${escapeHTML(row.id)}">Edit</button>
            <button class="btn-danger"
              data-action="delete"
              data-table="${row._table}"
              data-id="${escapeHTML(row.id)}">Hapus</button>
          </div>
        </div>
      `).join("")
      : '<div class="empty-state">Tidak ditemukan.</div>';
};

}

async function monthlyReports() {
loading();

await loadVillages();

const tables = Object.keys(titles);

const datasets = await Promise.all(
  tables.map(async table => ({
    table,
    rows: await getModuleData(table)
  }))
);

konten.innerHTML = `
  ${heading(
    "Laporan Bulanan",
    "Rekapitulasi kegiatan dan pelaporan berdasarkan bulan."
  )}

  <div class="card">
    <label class="field">
      <span>Pilih Bulan Laporan</span>
      <input type="month" id="month" value="${currentMonth()}">
    </label>

    <div id="monthly-result" style="margin-top:25px"></div>
  </div>
`;

const renderMonth = () => {
  const month = document.getElementById("month").value;

  let total = 0;

  const summary = datasets.map(item => {
    const rows = item.rows.filter(row => {
      const date = row.report_date ||
        row.activity_date ||
        row.coordination_date ||
        row.assistance_date ||
        row.finding_date;

      return date && date.startsWith(month);
    });

    total += rows.length;

    return {
      title: titles[item.table],
      rows
    };
  });

  document.getElementById("monthly-result").innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <span>Total Laporan Bulan Ini</span>
        <strong>${total}</strong>
      </div>

      <div class="stat-card">
        <span>Jenis Pelaporan</span>
        <strong>${summary.filter(item => item.rows.length).length}</strong>
      </div>
    </div>

    ${summary.map(item => `
      <div class="card">
        <h3>${escapeHTML(item.title)} (${item.rows.length})</h3>
        ${reportTable(item.rows, "", false)}
      </div>
    `).join("")}

    <button class="btn btn-primary" id="print-month">
      Cetak Rekap Bulanan
    </button>
  `;

  document.getElementById("print-month").onclick = () => window.print();
};

document.getElementById("month").onchange = renderMonth;
renderMonth();

}

async function backupPage() {
loading();

konten.innerHTML = `
  ${heading(
    "Cadangan Data",
    "Unduh salinan data SIPANDU dari Cloudflare D1."
  )}

  <div class="card">
    ${notice(
      "Cadangan berisi seluruh data pelaporan. Simpan file di tempat aman dan jangan membagikannya kepada pihak yang tidak berwenang.",
      "warning"
    )}

    <h3>Ekspor Cadangan</h3>
    <p>Unduh seluruh data aplikasi dalam format JSON.</p>

    <button class="btn btn-primary" id="backup">
      Unduh Cadangan Data
    </button>
  </div>

  <div class="card">
    <h3>Status Database</h3>
    <p>Database: Cloudflare D1</p>
    <p>Nama database: sipandu-tksk-db</p>
    <p>Jumlah desa: ${villages.length}</p>
    <p>Impor pemulihan data belum diaktifkan.</p>
  </div>
`;

document.getElementById("backup").onclick = async () => {
  try {
    const tables = Object.keys(titles);
    const data = {};

    for (const table of tables) {
      data[table] = await getModuleData(table);
    }

    const result = {
      application: "SIPANDU TKSK Kecamatan Budong-Budong",
      exported_at: new Date().toISOString(),
      data
    };

    const blob = new Blob(
      [JSON.stringify(result, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `sipandu-backup-${today()}.json`;
    link.click();

    URL.revokeObjectURL(url);

  } catch (error) {
    alert("Gagal membuat cadangan: " + error.message);
  }
};

}

async function settingsPage() {
await loadVillages();

konten.innerHTML = `
  ${heading(
    "Pengaturan",
    "Informasi aplikasi dan wilayah kerja."
  )}

  <div class="card">
    <h3>Identitas Aplikasi</h3>

    <div class="preview-row">
      <strong>Nama Aplikasi</strong>
      <p>SIPANDU TKSK Kecamatan Budong-Budong</p>
    </div>

    <div class="preview-row">
      <strong>Kepanjangan</strong>
      <p>Sistem Informasi Pelaporan dan Pendampingan TKSK</p>
    </div>

    <div class="preview-row">
      <strong>Kabupaten</strong>
      <p>Mamuju Tengah</p>
    </div>

    <div class="preview-row">
      <strong>Provinsi</strong>
      <p>Sulawesi Barat</p>
    </div>
  </div>

  <div class="card">
    <h3>Wilayah Kerja</h3>

    ${villages.map(v => `
      <div class="preview-row">
        <p>${v.id}. ${escapeHTML(v.name)}</p>
      </div>
    `).join("")}
  </div>

  ${notice(
    "Pengaturan akun dan perlindungan akses akan dikonfigurasi melalui Cloudflare Access.",
    "info"
  )}
`;

}

async function handleTableAction(event) {
const button = event.target.closest("button[data-action]");
if (!button) return;

const action = button.dataset.action;
const table = button.dataset.table;
const id = button.dataset.id;

const route = Object.keys(modules).find(
  key => modules[key].table === table
);

if (!route) return;

if (action === "edit") {
  editId = id;
  location.hash = route;
  return;
}

if (action === "delete") {
  if (!confirm("Yakin ingin menghapus laporan ini secara permanen?")) {
    return;
  }

  try {
    await api(`${table}/${id}`, { method: "DELETE" });

    alert("Data berhasil dihapus dari database.");
    await render();

  } catch (error) {
    alert("Gagal menghapus: " + error.message);
  }
}

}

async function render() {
const route = getPage();

document.querySelectorAll(".nav-link").forEach(link => {
  link.classList.toggle(
    "active",
    link.getAttribute("href") === "#" + route
  );
});

sidebar.classList.remove("open");

try {
  if (modules[route]) {
    await formPage(route);
  } else if (route === "dashboard") {
    editId = null;
    await dashboard();
  } else if (route === "semua-laporan") {
    editId = null;
    await allReports();
  } else if (route === "laporan-bulanan") {
    editId = null;
    await monthlyReports();
  } else if (route === "cadangan-data") {
    editId = null;
    await backupPage();
  } else if (route === "pengaturan") {
    editId = null;
    await settingsPage();
  } else {
    location.hash = "dashboard";
  }
} catch (error) {
  console.error(error);
  errorPage(error);
}

}

document.getElementById("tanggal-hari-ini").textContent =
new Date().toLocaleDateString("id-ID", {
weekday: "long",
day: "numeric",
month: "long",
year: "numeric"
});

document.getElementById("menu-toggle").addEventListener("click", () => {
sidebar.classList.toggle("open");
});

konten.addEventListener("click", handleTableAction);

window.addEventListener("hashchange", render);

render();

})();