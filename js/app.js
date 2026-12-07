"use strict";

const API = "/api";

const MODULES = {
  citizen_reports: {
    title: "Laporan Warga",
    fields: {
      report_date: "Tanggal Laporan",
      village_id: "Desa",
      category: "Kategori",
      description: "Deskripsi Permasalahan",
      needs: "Kebutuhan",
      priority: "Prioritas",
      status: "Status",
      follow_up: "Tindak Lanjut",
      notes: "Catatan"
    }
  },
  activities: {
    title: "Aktivitas TKSK",
    fields: {
      village_id: "Desa",
      activity_date: "Tanggal Kegiatan",
      activity_type: "Jenis Kegiatan",
      title: "Nama Kegiatan",
      description: "Deskripsi",
      location: "Lokasi",
      result: "Hasil Kegiatan",
      participants: "Jumlah Peserta"
    }
  },
  coordination: {
    title: "Koordinasi",
    fields: {
      village_id: "Desa",
      coordination_date: "Tanggal Koordinasi",
      institution: "Instansi",
      contact_person: "Narahubung",
      subject: "Topik",
      discussion: "Pembahasan",
      agreement: "Kesepakatan",
      next_action: "Rencana Berikutnya",
      status: "Status"
    }
  },
  assistance: {
    title: "Pendampingan",
    fields: {
      village_id: "Desa",
      assistance_date: "Tanggal Pendampingan",
      beneficiary_initials: "Inisial Penerima",
      assistance_type: "Jenis Pendampingan",
      description: "Deskripsi",
      institution: "Instansi Terkait",
      result: "Hasil",
      status: "Status",
      next_action: "Tindak Lanjut"
    }
  },
  social_issues: {
    title: "Permasalahan Sosial",
    fields: {
      village_id: "Desa",
      finding_date: "Tanggal Temuan",
      issue_category: "Kategori Masalah",
      description: "Deskripsi",
      affected_group: "Kelompok Terdampak",
      estimated_cases: "Estimasi Kasus",
      response_action: "Respons",
      status: "Status",
      notes: "Catatan"
    }
  },
  follow_ups: {
    title: "Tindak Lanjut",
    fields: {
      report_id: "ID Laporan",
      follow_up_date: "Tanggal Tindak Lanjut",
      action: "Tindakan",
      result: "Hasil",
      next_step: "Langkah Berikutnya",
      status: "Status"
    }
  }
};

const ROUTES = {
  "laporan-warga": "citizen_reports",
  "laporan-aktivitas": "activities",
  "laporan-koordinasi": "coordination",
  "laporan-pendampingan": "assistance",
  "laporan-masalah-sosial": "social_issues"
};

const state = {
  authenticated: false,
  villages: [],
  records: [],
  editingId: null,
  currentPage: "dashboard"
};

const $ = selector => document.querySelector(selector);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function contentArea() {
  return $("#konten") || $("#content") || $("main");
}

/* API */

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(options.body ? { "Content-Type": "application/json" } : {})
    }
  });

  const result = await response.json().catch(() => ({}));

  if (response.status === 401) {
    state.authenticated = false;
    updateAccess();

    if (!["dashboard", "login"].includes(state.currentPage)) {
      navigate("dashboard");
    }

    throw new Error(result.message || "Sesi berakhir. Silakan login kembali.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan.");
  }

  return result;
}

/* AKSES */

function updateAccess() {
  document.querySelectorAll(".navigation a[href^='#']").forEach(link => {
    const route = link.getAttribute("href").slice(1);
    link.hidden = route !== "dashboard" && !state.authenticated;
  });

  const button = $("#login-button");

  if (button) {
    button.textContent = state.authenticated ? "Logout Admin" : "Login Admin";
  }
}

async function checkAuth() {
  try {
    const result = await api("/auth/me");
    state.authenticated = result.authenticated === true;
  } catch {
    state.authenticated = false;
  }

  updateAccess();
}

async function loadVillages() {
  const result = await api("/villages");
  state.villages = result.data || [];
}

/* NAVIGASI */

function closeSidebar() {
  const sidebar = $("#sidebar");
  const toggle = $("#menu-toggle");

  if (sidebar) sidebar.classList.remove("sidebar-open");
  if (toggle) toggle.setAttribute("aria-expanded", "false");
}

function toggleSidebar() {
  const sidebar = $("#sidebar");
  const toggle = $("#menu-toggle");

  if (!sidebar) return;

  const opened = sidebar.classList.toggle("sidebar-open");

  if (toggle) {
    toggle.setAttribute("aria-expanded", String(opened));
  }
}

function navigate(route) {
  if (!state.authenticated && !["dashboard", "login"].includes(route)) {
    route = "login";
  }

  closeSidebar();
  history.replaceState(null, "", "#" + route);
  showPage(route);
}

function showPage(route) {
  state.currentPage = route;

  if (!state.authenticated && !["dashboard", "login"].includes(route)) {
    route = "dashboard";
    state.currentPage = route;
  }

  document.querySelectorAll(".navigation a[href^='#']").forEach(link => {
    link.classList.toggle(
      "active",
      link.getAttribute("href") === "#" + route
    );
  });

  if (route === "dashboard") return renderDashboard();
  if (route === "login") return renderLogin();
  if (route === "laporan-bulanan") return renderMonthly();
  if (route === "semua-laporan") return renderAllReports();
  if (route === "cadangan-data") return renderBackup();
  if (route === "pengaturan") return renderSettings();

  const moduleName = ROUTES[route];

  if (moduleName) return renderModule(moduleName);

  renderDashboard();
}

/* DASHBOARD */

function renderDashboard() {
  const content = contentArea();
  if (!content) return;

  content.innerHTML = `
    <section class="page">
      <div class="page-heading">
        <div>
          <h1>Dashboard SIPANDU</h1>
          <p>Informasi Pelaporan dan Pendampingan TKSK Kecamatan Budong-Budong</p>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <span>Total Laporan Warga</span>
          <strong id="total-reports">-</strong>
        </div>
        <div class="stat-card">
          <span>Total Kegiatan</span>
          <strong id="total-activities">-</strong>
        </div>
        <div class="stat-card">
          <span>Total Koordinasi</span>
          <strong id="total-coordination">-</strong>
        </div>
        <div class="stat-card">
          <span>Total Pendampingan</span>
          <strong id="total-assistance">-</strong>
        </div>
        <div class="stat-card">
          <span>Masalah Sosial Terdata</span>
          <strong id="total-issues">-</strong>
        </div>
      </div>

      <div class="card">
        <h3>Informasi Sistem</h3>
        <p>SIPANDU merupakan sistem pencatatan kegiatan, pelaporan, koordinasi, dan pendampingan TKSK Kecamatan Budong-Budong.</p>
        <p id="access-info"></p>
      </div>

      <div id="recent-section"></div>
    </section>
  `;

  loadDashboard();
}

async function loadDashboard() {
  try {
    const result = await api("/dashboard");
    const data = result.data || {};

    const values = {
      "total-reports": data.total_reports,
      "total-activities": data.total_activities,
      "total-coordination": data.total_coordination,
      "total-assistance": data.total_assistance,
      "total-issues": data.total_social_issues
    };

    Object.entries(values).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value ?? 0;
    });

    const info = $("#access-info");

    if (info) {
      info.textContent = state.authenticated
        ? "Anda masuk sebagai Administrator."
        : "Anda sedang melihat informasi publik.";
    }

    if (state.authenticated && result.recent) {
      renderRecent(result.recent);
    }

  } catch (error) {
    console.error("Dashboard:", error);
    const info = $("#access-info");
    if (info) info.textContent = "Gagal memuat data dashboard: " + error.message;
  }
}

function renderRecent(records) {
  const section = $("#recent-section");
  if (!section) return;

  section.innerHTML = `
    <div class="card">
      <h3>Laporan Terbaru</h3>

      ${records.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Tanggal</th>
                <th>Desa</th>
                <th>Kategori</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${records.map(row => `
                <tr>
                  <td>${escapeHTML(row.report_number)}</td>
                  <td>${escapeHTML(row.report_date)}</td>
                  <td>${escapeHTML(row.village_name)}</td>
                  <td>${escapeHTML(row.category)}</td>
                  <td>${escapeHTML(row.status)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : "<p>Belum ada laporan.</p>"}
    </div>
  `;
}

/* LOGIN */

function renderLogin() {
  const content = contentArea();
  if (!content) return;

  content.innerHTML = `
    <section class="page">
      <div class="card login-card">
        <h2>Login Administrator</h2>
        <p>Masuk untuk mengelola data SIPANDU TKSK.</p>

        <form id="login-form">
          <div class="field">
            <label for="admin-password">Password Admin</label>
            <input
              type="password"
              id="admin-password"
              required
              autocomplete="current-password"
              placeholder="Masukkan password"
            >
          </div>

          <div id="login-error" role="alert"></div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Masuk</button>
            <button type="button" class="btn btn-secondary" id="back-dashboard">Kembali</button>
          </div>
        </form>
      </div>
    </section>
  `;

  $("#back-dashboard").addEventListener("click", () => navigate("dashboard"));

  $("#login-form").addEventListener("submit", async event => {
    event.preventDefault();

    const password = $("#admin-password").value;
    const button = event.submitter;
    const errorBox = $("#login-error");

    button.disabled = true;
    button.textContent = "Memeriksa...";

    try {
      await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ password })
      });

      state.authenticated = true;
      updateAccess();
      navigate("dashboard");
      alert("Login berhasil.");

    } catch (error) {
      errorBox.textContent = error.message || "Login gagal.";
    } finally {
      button.disabled = false;
      button.textContent = "Masuk";
    }
  });
}

/* FORM DATA */

function villageOptions(selected = "") {
  return `
    <option value="">Pilih desa</option>
    ${state.villages.map(village => `
      <option
        value="${escapeHTML(village.id)}"
        ${String(village.id) === String(selected) ? "selected" : ""}
      >
        ${escapeHTML(village.name)}
      </option>
    `).join("")}
  `;
}

function fieldInput(key, label, value = "") {
  const safeValue = escapeHTML(value);

  if (key === "village_id") {
    return `
      <div class="field">
        <label>${escapeHTML(label)}</label>
        <select name="${key}" required>
          ${villageOptions(value)}
        </select>
      </div>
    `;
  }

  if ([
    "description", "needs", "follow_up", "notes",
    "discussion", "agreement", "next_action",
    "result", "response_action", "action", "next_step"
  ].includes(key)) {
    return `
      <div class="field">
        <label>${escapeHTML(label)}</label>
        <textarea name="${key}" rows="3">${safeValue}</textarea>
      </div>
    `;
  }

  if (key.includes("date")) {
    return `
      <div class="field">
        <label>${escapeHTML(label)}</label>
        <input type="date" name="${key}" value="${safeValue}" required>
      </div>
    `;
  }

  if (key === "estimated_cases" || key === "participants") {
    return `
      <div class="field">
        <label>${escapeHTML(label)}</label>
        <input type="number" min="0" name="${key}" value="${safeValue}">
      </div>
    `;
  }

  return `
    <div class="field">
      <label>${escapeHTML(label)}</label>
      <input type="text" name="${key}" value="${safeValue}">
    </div>
  `;
}

/* MODUL */

async function renderModule(moduleName) {
  if (!state.authenticated) return navigate("login");

  const content = contentArea();
  if (!content) return;

  const module = MODULES[moduleName];

  content.innerHTML = `
    <section class="page">
      <div class="page-heading">
        <div>
          <h1>${escapeHTML(module.title)}</h1>
        </div>
        <button class="btn btn-primary" id="add-record">+ Tambah Data</button>
      </div>

      <div id="module-form-area"></div>
      <div class="card" id="module-table-area">Memuat data...</div>
    </section>
  `;

  $("#add-record").addEventListener("click", () => renderForm(moduleName));

  await loadModule(moduleName);
}

async function loadModule(moduleName) {
  const area = $("#module-table-area");
  if (!area) return;

  try {
    const result = await api("/" + moduleName);
    state.records = result.data || [];
    renderTable(moduleName);
  } catch (error) {
    area.textContent = error.message;
  }
}

function renderTable(moduleName) {
  const module = MODULES[moduleName];
  const area = $("#module-table-area");
  if (!area) return;

  if (!state.records.length) {
    area.innerHTML = '<div class="empty-state">Belum ada data.</div>';
    return;
  }

  const fields = Object.keys(module.fields);

  area.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            ${fields.map(field => `
              <th>${escapeHTML(module.fields[field])}</th>
            `).join("")}
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${state.records.map(record => `
            <tr>
              ${fields.map(field => {
                let value = record[field] ?? "";

                if (field === "village_id") {
                  const village = state.villages.find(
                    item => String(item.id) === String(value)
                  );
                  value = village ? village.name : value;
                }

                return `<td>${escapeHTML(value)}</td>`;
              }).join("")}
              <td>
                <div class="actions">
                  <button class="btn edit-record" data-id="${escapeHTML(record.id)}">Edit</button>
                  <button class="btn delete-record" data-id="${escapeHTML(record.id)}">Hapus</button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  area.querySelectorAll(".edit-record").forEach(button => {
    button.addEventListener("click", () => {
      const record = state.records.find(item => item.id === button.dataset.id);
      if (record) renderForm(moduleName, record);
    });
  });

  area.querySelectorAll(".delete-record").forEach(button => {
    button.addEventListener("click", async () => {
      if (!confirm("Yakin ingin menghapus data ini?")) return;

      try {
        await api(`/${moduleName}/${button.dataset.id}`, {
          method: "DELETE"
        });

        await loadModule(moduleName);
        alert("Data berhasil dihapus.");

      } catch (error) {
        alert(error.message);
      }
    });
  });
}

function renderForm(moduleName, record = null) {
  const module = MODULES[moduleName];
  const area = $("#module-form-area");
  if (!area) return;

  state.editingId = record?.id || null;

  area.innerHTML = `
    <div class="card">
      <h3>${record ? "Edit Data" : "Tambah Data Baru"}</h3>

      <form id="data-form">
        <div class="form-grid">
          ${Object.entries(module.fields).map(([key, label]) =>
            fieldInput(key, label, record?.[key] ?? "")
          ).join("")}
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary">Simpan</button>
          <button type="button" class="btn btn-secondary" id="cancel-form">Batal</button>
        </div>
      </form>
    </div>
  `;

  $("#cancel-form").addEventListener("click", () => {
    area.innerHTML = "";
    state.editingId = null;
  });

  $("#data-form").addEventListener("submit", async event => {
    event.preventDefault();

    const data = {};

    new FormData(event.target).forEach((value, key) => {
      data[key] = value.trim();
    });

    const button = event.submitter;
    button.disabled = true;

    try {
      const editing = Boolean(state.editingId);

      await api(
        editing ? `/${moduleName}/${state.editingId}` : `/${moduleName}`,
        {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify(data)
        }
      );

      area.innerHTML = "";
      state.editingId = null;

      await loadModule(moduleName);
      alert("Data berhasil disimpan.");

    } catch (error) {
      alert(error.message);
    } finally {
      button.disabled = false;
    }
  });
}

/* LAPORAN BULANAN */

async function renderMonthly() {
  if (!state.authenticated) return navigate("login");

  const content = contentArea();

  content.innerHTML = `
    <section class="page">
      <h1>Laporan Bulanan</h1>
      <div class="card" id="monthly-area">Memuat laporan...</div>
    </section>
  `;

  try {
    const result = await api("/citizen_reports");
    const groups = {};

    (result.data || []).forEach(record => {
      const month = String(record.report_date || "").slice(0, 7);
      if (month) groups[month] = (groups[month] || 0) + 1;
    });

    const months = Object.keys(groups).sort().reverse();

    $("#monthly-area").innerHTML = months.length
      ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Bulan</th><th>Jumlah Laporan</th></tr>
            </thead>
            <tbody>
              ${months.map(month => `
                <tr>
                  <td>${escapeHTML(month)}</td>
                  <td>${groups[month]}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `
      : '<div class="empty-state">Belum ada laporan.</div>';

  } catch (error) {
    $("#monthly-area").textContent = error.message;
  }
}

/* SEMUA LAPORAN */

async function renderAllReports() {
  if (!state.authenticated) return navigate("login");

  const content = contentArea();

  content.innerHTML = `
    <section class="page">
      <h1>Semua Laporan</h1>
      <div id="all-reports-area"></div>
    </section>
  `;

  const area = $("#all-reports-area");

  for (const [name, module] of Object.entries(MODULES)) {
    try {
      const result = await api("/" + name);
      const card = document.createElement("div");

      card.className = "card";
      card.innerHTML = `
        <h3>${escapeHTML(module.title)}</h3>
        <p>Total data: ${(result.data || []).length}</p>
      `;

      area.appendChild(card);

    } catch (error) {
      const card = document.createElement("div");
      card.className = "card";
      card.textContent = `${module.title}: ${error.message}`;
      area.appendChild(card);
    }
  }
}

/* PENGATURAN */

function renderSettings() {
  if (!state.authenticated) return navigate("login");

  contentArea().innerHTML = `
    <section class="page">
      <div class="card">
        <h2>Pengaturan</h2>
        <p>SIPANDU TKSK Kecamatan Budong-Budong.</p>
        <p>Database terhubung dengan Cloudflare D1.</p>
      </div>
    </section>
  `;
}

/* BACKUP */

function renderBackup() {
  if (!state.authenticated) return navigate("login");

  contentArea().innerHTML = `
    <section class="page">
      <div class="card">
        <h2>Cadangan Data</h2>
        <p>Unduh salinan data modul dalam format JSON.</p>
        <button class="btn btn-primary" id="download-backup">
          Unduh Backup
        </button>
      </div>
    </section>
  `;

  $("#download-backup").addEventListener("click", downloadBackup);
}

async function downloadBackup() {
  const backup = {};

  try {
    for (const name of Object.keys(MODULES)) {
      const result = await api("/" + name);
      backup[name] = result.data || [];
    }

    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `sipandu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();

    URL.revokeObjectURL(url);

  } catch (error) {
    alert("Backup gagal: " + error.message);
  }
}

/* EVENT NAVIGASI DAN MENU MOBILE */

function bindNavigation() {
  document.querySelectorAll(".navigation a[href^='#']").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      navigate(link.getAttribute("href").slice(1));
    });
  });

  const menuToggle = $("#menu-toggle");

  if (menuToggle) {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Buka atau tutup menu");

    menuToggle.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      toggleSidebar();
    });
  }

  document.addEventListener("click", event => {
    const sidebar = $("#sidebar");
    const toggle = $("#menu-toggle");

    if (!sidebar || !sidebar.classList.contains("sidebar-open")) return;

    if (!sidebar.contains(event.target) && !toggle?.contains(event.target)) {
      closeSidebar();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeSidebar();
  });

  const loginButton = $("#login-button");

  if (loginButton) {
    loginButton.addEventListener("click", async () => {
      if (!state.authenticated) {
        navigate("login");
        return;
      }

      if (!confirm("Yakin ingin logout?")) return;

      try {
        await api("/auth/logout", { method: "POST" });
      } catch (error) {
        console.error(error);
      }

      state.authenticated = false;
      updateAccess();
      navigate("dashboard");
    });
  }
}

/* MULAI APLIKASI */

async function init() {
  const content = contentArea();

  try {
    bindNavigation();

    if (content) {
      content.innerHTML = '<div class="loading">Memuat aplikasi SIPANDU...</div>';
    }

    await checkAuth();
    await loadVillages();

    const initialPage = location.hash.replace("#", "") || "dashboard";

    if (!state.authenticated && !["dashboard", "login"].includes(initialPage)) {
      navigate("dashboard");
    } else {
      showPage(initialPage);
    }

    const dateElement = $("#tanggal-hari-ini");

    if (dateElement) {
      dateElement.textContent = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());
    }

  } catch (error) {
    console.error("SIPANDU initialization error:", error);

    if (content) {
      content.innerHTML = `
        <div class="card">
          <h3>Aplikasi gagal dimuat</h3>
          <p>${escapeHTML(error.message)}</p>
          <button class="btn btn-primary" onclick="location.reload()">
            Coba Lagi
          </button>
        </div>
      `;
    }
  }
}

document.addEventListener("DOMContentLoaded", init);