(() => {
"use strict";

const API = "/api";
const konten = document.getElementById("konten");
const sidebar = document.getElementById("sidebar");
const loginButton = document.getElementById("login-button");

let villages = [];
let editId = null;
let authenticated = false;

const modules = {
"laporan-warga": {
table: "citizen_reports",
title: "Laporan Warga",
description: "Pencatatan aduan dan kebutuhan warga.",
fields: [
["village_id", "Nama Desa", "village", true],
["report_date", "Tanggal Aduan", "date", true],
["reporter_name", "Inisial Pelapor", "text", false],
["category", "Kategori Aduan", "select", true, [
"Bantuan Sosial", "Kesehatan", "Pendidikan",
"Administrasi Kependudukan", "Permasalahan Sosial", "Lainnya"
]],
["description", "Uraian Aduan", "textarea", true],
["needs", "Kebutuhan Warga", "textarea", false],
["priority", "Prioritas", "select", true, [
"Rendah", "Normal", "Tinggi", "Mendesak"
]],
["status", "Status", "select", true, [
"Baru", "Dalam Proses", "Selesai"
]],
["follow_up", "Tindak Lanjut", "textarea", false],
["notes", "Catatan", "textarea", false]
]
},

"laporan-aktivitas": {
  table: "activities",
  title: "Aktivitas TKSK",
  description: "Pencatatan aktivitas dan kegiatan lapangan.",
  fields: [
    ["village_id", "Nama Desa", "village", false],
    ["activity_date", "Tanggal Kegiatan", "date", true],
    ["activity_type", "Jenis Kegiatan", "select", true, [
      "Kunjungan Lapangan", "Pendataan", "Monitoring",
      "Sosialisasi", "Koordinasi", "Pelaporan", "Lainnya"
    ]],
    ["title", "Nama Kegiatan", "text", true],
    ["description", "Uraian Aktivitas", "textarea", false],
    ["location", "Lokasi", "text", false],
    ["result", "Hasil Kegiatan", "textarea", false],
    ["participants", "Pihak yang Terlibat", "textarea", false]
  ]
},

"laporan-koordinasi": {
  table: "coordination",
  title: "Koordinasi",
  description: "Pencatatan koordinasi dengan pihak terkait.",
  fields: [
    ["village_id", "Nama Desa", "village", false],
    ["coordination_date", "Tanggal Koordinasi", "date", true],
    ["institution", "Instansi / Lembaga", "text", true],
    ["contact_person", "Narasumber / Kontak", "text", false],
    ["subject", "Topik Koordinasi", "text", true],
    ["discussion", "Pokok Pembahasan", "textarea", false],
    ["agreement", "Hasil / Kesepakatan", "textarea", false],
    ["next_action", "Tindak Lanjut", "textarea", false],
    ["status", "Status", "select", true, [
      "Berjalan", "Selesai", "Ditunda"
    ]]
  ]
},

"laporan-pendampingan": {
  table: "assistance",
  title: "Pendampingan",
  description: "Pencatatan kegiatan pendampingan masyarakat.",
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
    ["status", "Status", "select", true, [
      "Proses", "Selesai", "Tertunda"
    ]],
    ["next_action", "Tindak Lanjut", "textarea", false]
  ]
},

"laporan-masalah-sosial": {
  table: "social_issues",
  title: "Permasalahan Sosial",
  description: "Pencatatan temuan permasalahan sosial.",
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
    ["estimated_cases", "Perkiraan Jumlah", "number", false],
    ["response_action", "Tindak Lanjut", "textarea", false],
    ["status", "Status", "select", true, [
      "Teridentifikasi", "Dalam Proses", "Selesai"
    ]],
    ["notes", "Catatan", "textarea", false]
  ]
}

};

const titles = Object.fromEntries(
Object.values(modules).map(m => [m.table, m.title])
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
const d = new Date();
d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
return d.toISOString().slice(0, 10);
}

function currentMonth() {
return today().slice(0, 7);
}

function formatDate(value) {
if (!value) return "-";

return new Date(value + "T00:00:00").toLocaleDateString("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric"
});

}

function page() {
return location.hash.slice(1) || "dashboard";
}

async function api(path, options = {}) {
const response = await fetch("${API}/${path}", {
...options,
credentials: "same-origin",
headers: {
"Content-Type": "application/json",
...(options.headers || {})
}
});

let result;

try {
  result = await response.json();
} catch {
  result = {};
}

if (!response.ok || result.success === false) {
  const error = new Error(result.error || "Permintaan gagal.");
  error.status = response.status;
  throw error;
}

return result;

}

function updateAccess() {
loginButton.textContent = authenticated ? "Logout" : "Login Admin";

document.querySelectorAll(".navigation .nav-link").forEach(link => {
  const route = link.getAttribute("href").slice(1);
  link.hidden = !authenticated && route !== "dashboard";
});

document.querySelectorAll(".navigation .nav-label").forEach(label => {
  label.hidden = !authenticated;
});

}

function heading(title, description) {
return "<div class="page-heading"> <div> <h1>${escapeHTML(title)}</h1> <p>${escapeHTML(description)}</p> </div> </div>";
}

function notice(message, type = "info") {
return "<div class="notice notice-${type}"> ${escapeHTML(message)} </div>";
}

function loading() {
konten.innerHTML = "<div class="loading">Memuat data SIPANDU...</div>";
}

function showError(error) {
konten.innerHTML = "<div class="card"> ${notice(error.message || "Terjadi kesalahan.", "warning")} <button class="btn btn-primary" onclick="location.reload()"> Muat Ulang </button> </div>";
}

async function loadVillages() {
if (villages.length) return villages;

const result = await api("villages");
villages = result.data || [];

return villages;

}

function villageName(id) {
const village = villages.find(v => Number(v.id) === Number(id));
return village ? village.name : "-";
}

function makeField(field, value = "") {
const [name, label, type, required, choices] = field;

const req = required ? "required" : "";
const mark = required ? '<b class="required">*</b>' : "";

let input = "";

if (type === "textarea") {
  input = `
    <textarea name="${name}" ${req}>${escapeHTML(value)}</textarea>
  `;
} else if (type === "select") {
  input = `
    <select name="${name}" ${req}>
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
    <select name="${name}" ${req}>
      <option value="">Pilih Desa</option>
      ${villages.map(v => `
        <option value="${v.id}"
          ${Number(value) === Number(v.id) ? "selected" : ""}>
          ${escapeHTML(v.name)}
        </option>
      `).join("")}
    </select>
  `;
} else {
  input = `
    <input type="${type}" name="${name}"
      value="${escapeHTML(value)}" ${req}
      ${type === "number" ? 'min="0"' : ""}>
  `;
}

return `
  <label class="field">
    <span>${escapeHTML(label)} ${mark}</span>
    ${input}
  </label>
`;

}

async function getData(table) {
const result = await api(table);
return result.data || [];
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
            row.issue_category || "-";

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
                      data-id="${escapeHTML(row.id)}">Edit</button>
                    <button class="btn-danger"
                      data-action="delete"
                      data-table="${table}"
                      data-id="${escapeHTML(row.id)}">Hapus</button>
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

async function dashboard() {
loading();

await loadVillages();

const result = await api("dashboard");
const totals = result.totals || {};

let monthlyTotal = 0;

if (authenticated) {
  const tables = Object.keys(titles);
  const datasets = await Promise.all(tables.map(getData));

  datasets.forEach(rows => {
    monthlyTotal += rows.filter(row => {
      const date = row.report_date ||
        row.activity_date ||
        row.coordination_date ||
        row.assistance_date ||
        row.finding_date;

      return date && date.startsWith(currentMonth());
    }).length;
  });
}

const total = Object.values(totals)
  .reduce((sum, value) => sum + Number(value || 0), 0);

konten.innerHTML = `
  ${heading(
    "Dashboard",
    "Ringkasan pelaporan TKSK Kecamatan Budong-Budong."
  )}

  <section class="hero">
    <h1>Selamat Datang di SIPANDU TKSK</h1>
    <p>
      Sistem Informasi Pelaporan dan Pendampingan TKSK
      Kecamatan Budong-Budong, Kabupaten Mamuju Tengah.
    </p>
  </section>

  <div class="stats-grid">
    <div class="stat-card">
      <span>Total Seluruh Data</span>
      <strong>${total}</strong>
    </div>

    ${authenticated ? `
      <div class="stat-card">
        <span>Laporan Bulan Ini</span>
        <strong>${monthlyTotal}</strong>
      </div>
    ` : ""}

    <div class="stat-card">
      <span>Laporan Warga</span>
      <strong>${totals.citizen_reports || 0}</strong>
    </div>

    <div class="stat-card">
      <span>Aktivitas TKSK</span>
      <strong>${totals.activities || 0}</strong>
    </div>
  </div>

  ${authenticated ? `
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
      ${reportTable(result.recent || [], "citizen_reports", false)}
    </div>
  ` : `
    <div class="card">
      <h3>Informasi SIPANDU</h3>
      <p>
        SIPANDU merupakan sistem informasi pelaporan dan
        pendampingan TKSK Kecamatan Budong-Budong.
      </p>
      <p>
        Data rinci pelaporan dan kegiatan hanya dapat diakses
        oleh administrator yang memiliki izin.
      </p>
    </div>
  `}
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
      "Gunakan inisial saja. Hindari mencatat NIK, nomor KK, alamat lengkap, dan dokumen identitas warga."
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
      body[key] = field[2] === "number" ? Number(value) :
        field[2] === "village" ? Number(value) : value;
    }
  });

  try {
    await api(
      existing ? `${config.table}/${editId}` : config.table,
      {
        method: existing ? "PUT" : "POST",
        body: JSON.stringify(body)
      }
    );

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

async function allReports() {
loading();
await loadVillages();

const tables = Object.keys(titles);

const datasets = await Promise.all(
  tables.map(async table => ({
    table,
    rows: await getData(table)
  }))
);

const rows = datasets.flatMap(item =>
  item.rows.map(row => ({ ...row, _table: item.table }))
);

rows.sort((a, b) =>
  String(b.created_at || "").localeCompare(String(a.created_at || ""))
);

function draw(list) {
  if (!list.length) {
    return '<div class="empty-state">Belum ada laporan.</div>';
  }

  return list.map(row => {
    const info = row.report_number || row.title ||
      row.subject || row.category ||
      row.issue_category || row.assistance_type || "-";

    return `
      <div class="preview-row">
        <strong>${escapeHTML(titles[row._table])}</strong>
        <p>${escapeHTML(info)}</p>
        <p>${escapeHTML(villageName(row.village_id))} · ${escapeHTML(row.status || "Tercatat")}</p>
        <div class="actions">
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
    `;
  }).join("");
}

konten.innerHTML = `
  ${heading("Semua Laporan", "Kelola seluruh data pelaporan SIPANDU.")}
  <div class="card">
    <input type="search" class="search-input"
      id="search" placeholder="Cari laporan...">
    <div id="all-table" style="margin-top:20px">
      ${draw(rows)}
    </div>
  </div>
`;

document.getElementById("search").oninput = event => {
  const keyword = event.target.value.toLowerCase();

  const filtered = rows.filter(row =>
    JSON.stringify(row).toLowerCase().includes(keyword) ||
    villageName(row.village_id).toLowerCase().includes(keyword)
  );

  document.getElementById("all-table").innerHTML = draw(filtered);
};

}

async function monthlyReports() {
loading();
await loadVillages();

const tables = Object.keys(titles);

const datasets = await Promise.all(
  tables.map(async table => ({
    table,
    rows: await getData(table)
  }))
);

konten.innerHTML = `
  ${heading("Laporan Bulanan", "Rekapitulasi laporan berdasarkan bulan.")}
  <div class="card">
    <label class="field">
      <span>Pilih Bulan</span>
      <input type="month" id="month" value="${currentMonth()}">
    </label>
    <div id="monthly-result" style="margin-top:25px"></div>
  </div>
`;

function renderMonth() {
  const month = document.getElementById("month").value;
  let total = 0;

  const summary = datasets.map(item => {
    const filtered = item.rows.filter(row => {
      const date = row.report_date ||
        row.activity_date ||
        row.coordination_date ||
        row.assistance_date ||
        row.finding_date;

      return date && date.startsWith(month);
    });

    total += filtered.length;

    return {
      title: titles[item.table],
      rows: filtered
    };
  });

  document.getElementById("monthly-result").innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <span>Total Laporan</span>
        <strong>${total}</strong>
      </div>
      <div class="stat-card">
        <span>Jenis Pelaporan</span>
        <strong>${summary.filter(x => x.rows.length).length}</strong>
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
}

document.getElementById("month").onchange = renderMonth;
renderMonth();

}

async function backupPage() {
loading();
await loadVillages();

konten.innerHTML = `
  ${heading("Cadangan Data", "Unduh salinan data SIPANDU dari Cloudflare D1.")}

  <div class="card">
    ${notice(
      "Simpan file cadangan di tempat aman. File ini berisi data pelaporan.",
      "warning"
    )}
    <h3>Ekspor Cadangan</h3>
    <p>Unduh seluruh data aplikasi dalam format JSON.</p>
    <button class="btn btn-primary" id="backup">
      Unduh Cadangan Data
    </button>
  </div>

  <div class="card">
    <h3>Informasi Database</h3>
    <p>Cloudflare D1</p>
    <p>sipandu-tksk-db</p>
    <p>${villages.length} desa terdaftar</p>
  </div>
`;

document.getElementById("backup").onclick = async () => {
  try {
    const data = {};

    for (const table of Object.keys(titles)) {
      data[table] = await getData(table);
    }

    const backup = {
      application: "SIPANDU TKSK Kecamatan Budong-Budong",
      exported_at: new Date().toISOString(),
      data
    };

    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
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
loading();
await loadVillages();

konten.innerHTML = `
  ${heading("Pengaturan", "Identitas aplikasi dan wilayah kerja.")}

  <div class="card">
    <h3>Identitas Aplikasi</h3>
    <div class="preview-row">
      <strong>SIPANDU TKSK Kecamatan Budong-Budong</strong>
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

  ${notice("Pengelolaan data hanya tersedia untuk admin yang telah login.")}
`;

}

function loginPage() {
konten.innerHTML = `
${heading("Login Admin", "Masuk untuk mengelola data SIPANDU.")}

  <div class="card">
    <form id="login-form">
      <label class="field">
        <span>Password Admin</span>
        <input
          type="password"
          id="admin-password"
          name="password"
          autocomplete="current-password"
          required
          maxlength="256"
          placeholder="Masukkan password admin">
      </label>

      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-login">
          Kembali
        </button>
        <button type="submit" class="btn btn-primary" id="submit-login">
          Login
        </button>
      </div>

      <div id="login-message"></div>
    </form>
  </div>
`;

document.getElementById("cancel-login").onclick = () => {
  location.hash = "dashboard";
};

document.getElementById("login-form").onsubmit = async event => {
  event.preventDefault();

  const button = document.getElementById("submit-login");
  const message = document.getElementById("login-message");
  const password = document.getElementById("admin-password").value;

  button.disabled = true;
  button.textContent = "Memeriksa...";

  try {
    await api("auth/login", {
      method: "POST",
      body: JSON.stringify({ password })
    });

    const session = await api("auth/me");

    if (!session.authenticated) {
      throw new Error("Sesi login tidak berhasil dibuat.");
    }

    authenticated = true;
    editId = null;
    updateAccess();

    alert("Login admin berhasil.");
    location.hash = "dashboard";
  } catch (error) {
    message.innerHTML = notice(error.message, "warning");
    button.disabled = false;
    button.textContent = "Login";
  }
};

}

async function tableAction(event) {
const button = event.target.closest("button[data-action]");
if (!button) return;

const { action, table, id } = button.dataset;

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
    alert("Data berhasil dihapus.");
    await render();
  } catch (error) {
    alert("Gagal menghapus: " + error.message);
  }
}

}

async function render() {
const route = page();

document.querySelectorAll(".nav-link").forEach(link => {
  link.classList.toggle(
    "active",
    link.getAttribute("href") === "#" + route
  );
});

sidebar.classList.remove("open");

if (!authenticated && route !== "dashboard" && route !== "login") {
  location.hash = "dashboard";
  return;
}

try {
  if (route === "login") {
    if (authenticated) {
      location.hash = "dashboard";
      return;
    }

    loginPage();
  } else if (modules[route]) {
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

  if (error.status === 401) {
    authenticated = false;
    editId = null;
    updateAccess();
    alert("Sesi admin berakhir. Silakan login kembali.");
    location.hash = "dashboard";
    return;
  }

  showError(error);
}

}

async function initialize() {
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

loginButton.addEventListener("click", async () => {
  if (authenticated) {
    try {
      await api("auth/logout", { method: "POST" });
    } catch (error) {
      console.error("Logout:", error);
    }

    authenticated = false;
    editId = null;
    updateAccess();
    location.hash = "dashboard";
    return;
  }

  location.hash = "login";
});

konten.addEventListener("click", tableAction);
window.addEventListener("hashchange", render);

try {
  const session = await api("auth/me");
  authenticated = Boolean(session.authenticated);
} catch {
  authenticated = false;
}

updateAccess();

if (!authenticated &&
    page() !== "dashboard" &&
    page() !== "login") {
  location.hash = "dashboard";
} else {
  await render();
}

}

initialize();

})();