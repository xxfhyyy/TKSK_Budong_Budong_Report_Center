const MODULES = {
  citizen_reports: [
    "village_id", "report_date", "reporter_name",
    "category", "description", "needs",
    "priority", "status", "follow_up", "notes"
  ],
  activities: [
    "village_id", "activity_date", "activity_type",
    "title", "description", "location",
    "result", "participants"
  ],
  coordination: [
    "village_id", "coordination_date", "institution",
    "contact_person", "subject", "discussion",
    "agreement", "next_action", "status"
  ],
  assistance: [
    "village_id", "assistance_date", "beneficiary_initials",
    "assistance_type", "description", "institution",
    "result", "status", "next_action"
  ],
  social_issues: [
    "village_id", "finding_date", "issue_category",
    "description", "affected_group", "estimated_cases",
    "response_action", "status", "notes"
  ],
  follow_ups: [
    "report_id", "follow_up_date", "action",
    "result", "next_step", "status"
  ]
};

const json = (data, status = 200) =>
  Response.json(data, { status });

export async function onRequest({ request, env }) {
  try {
    if (!env.DB) {
      return json({ success: false, error: "Database tidak tersedia" }, 500);
    }

    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const module = parts[1];
    const id = parts[2];
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    // DAFTAR DESA
    if (module === "villages" && method === "GET") {
      const result = await env.DB.prepare(
        "SELECT id, name FROM villages WHERE is_active = 1 ORDER BY id"
      ).all();

      return json({ success: true, data: result.results });
    }

    // DASHBOARD
    if (module === "dashboard" && method === "GET") {
      const tables = [
        "citizen_reports",
        "activities",
        "coordination",
        "assistance",
        "social_issues"
      ];

      const totals = {};

      for (const table of tables) {
        const result = await env.DB.prepare(
          `SELECT COUNT(*) AS total FROM ${table}`
        ).first();

        totals[table] = result.total;
      }

      const statuses = await env.DB.prepare(`
        SELECT status, COUNT(*) AS total
        FROM citizen_reports
        GROUP BY status
      `).all();

      const recent = await env.DB.prepare(`
        SELECT r.*, v.name AS village_name
        FROM citizen_reports r
        LEFT JOIN villages v ON v.id = r.village_id
        ORDER BY r.created_at DESC
        LIMIT 5
      `).all();

      return json({
        success: true,
        totals,
        statuses: statuses.results,
        recent: recent.results
      });
    }

    // VALIDASI MODUL
    if (!MODULES[module]) {
      return json({ success: false, error: "Modul tidak ditemukan" }, 404);
    }

    const columns = MODULES[module];

    // MEMBACA DATA
    if (method === "GET" && !id) {
      let sql = `SELECT * FROM ${module} ORDER BY created_at DESC LIMIT 500`;
      const result = await env.DB.prepare(sql).all();

      return json({ success: true, data: result.results });
    }

    // MEMBACA SATU DATA
    if (method === "GET" && id) {
      const result = await env.DB.prepare(
        `SELECT * FROM ${module} WHERE id = ?`
      ).bind(id).first();

      if (!result) return json({ success: false, error: "Data tidak ditemukan" }, 404);

      return json({ success: true, data: result });
    }

    // MENAMBAHKAN DATA
    if (method === "POST" && !id) {
      const body = await request.json();

      const fields = columns.filter(
        key => body[key] !== undefined
      );

      for (const required of {
        citizen_reports: ["village_id", "report_date", "category", "description"],
        activities: ["activity_date", "activity_type", "title"],
        coordination: ["coordination_date", "institution", "subject"],
        assistance: ["village_id", "assistance_date", "assistance_type", "description"],
        social_issues: ["village_id", "finding_date", "issue_category", "description"],
        follow_ups: ["report_id", "follow_up_date", "action"]
      }[module]) {
        if (!body[required]) {
          return json({ success: false, error: `${required} wajib diisi` }, 400);
        }
      }

      if (fields.length === 0) {
        return json({ success: false, error: "Tidak ada data untuk disimpan" }, 400);
      }

      const values = fields.map(key => body[key]);

      if (module === "citizen_reports") {
        body.report_number = "LAP-" + Date.now();
        fields.push("report_number");
        values.push(body.report_number);
      }

      const placeholders = fields.map(() => "?").join(", ");

      const result = await env.DB.prepare(
        `INSERT INTO ${module} (${fields.join(", ")}) VALUES (${placeholders})`
      ).bind(...values).run();

      return json({
        success: true,
        message: "Data berhasil disimpan",
        id: result.meta.last_row_id
      }, 201);
    }

    // MENGUBAH DATA
    if (method === "PUT" && id) {
      const body = await request.json();

      const fields = columns.filter(
        key => body[key] !== undefined
      );

      if (fields.length === 0) {
        return json({ success: false, error: "Tidak ada perubahan data" }, 400);
      }

      const values = fields.map(key => body[key]);
      const updates = fields.map(key => `${key} = ?`);

      if (module !== "follow_ups") {
        updates.push("updated_at = CURRENT_TIMESTAMP");
      }

      const result = await env.DB.prepare(
        `UPDATE ${module} SET ${updates.join(", ")} WHERE id = ?`
      ).bind(...values, id).run();

      return json({
        success: true,
        message: "Data berhasil diperbarui",
        changes: result.meta.changes
      });
    }

    // MENGHAPUS DATA
    if (method === "DELETE" && id) {
      const result = await env.DB.prepare(
        `DELETE FROM ${module} WHERE id = ?`
      ).bind(id).run();

      return json({
        success: true,
        message: "Data berhasil dihapus",
        changes: result.meta.changes
      });
    }

    return json({ success: false, error: "Metode tidak didukung" }, 405);

  } catch (error) {
    return json({
      success: false,
      error: error.message
    }, 500);
  }
}