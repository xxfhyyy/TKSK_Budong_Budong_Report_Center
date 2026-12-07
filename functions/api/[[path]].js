const MODULES = {
  citizen_reports: {
    fields: [
      "village_id", "report_date", "reporter_name",
      "category", "description", "needs",
      "priority", "status", "follow_up", "notes"
    ],
    required: ["village_id", "report_date", "category", "description"]
  },
  activities: {
    fields: [
      "village_id", "activity_date", "activity_type",
      "title", "description", "location", "result", "participants"
    ],
    required: ["activity_date", "activity_type", "title"]
  },
  coordination: {
    fields: [
      "village_id", "coordination_date", "institution",
      "contact_person", "subject", "discussion",
      "agreement", "next_action", "status"
    ],
    required: ["coordination_date", "institution", "subject"]
  },
  assistance: {
    fields: [
      "village_id", "assistance_date", "beneficiary_initials",
      "assistance_type", "description", "institution",
      "result", "status", "next_action"
    ],
    required: ["village_id", "assistance_date", "assistance_type", "description"]
  },
  social_issues: {
    fields: [
      "village_id", "finding_date", "issue_category",
      "description", "affected_group", "estimated_cases",
      "response_action", "status", "notes"
    ],
    required: ["village_id", "finding_date", "issue_category", "description"]
  },
  follow_ups: {
    fields: [
      "report_id", "follow_up_date", "action",
      "result", "next_step", "status"
    ],
    required: ["report_id", "follow_up_date", "action"]
  }
};

const response = (data, status = 200) =>
  Response.json(data, { status });

export async function onRequest({ request, env }) {
  try {
    if (!env.DB) {
      return response({ success: false, error: "Database tidak terhubung" }, 500);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/?/, "");
    const parts = path.split("/").filter(Boolean);
    const module = parts[0];
    const id = parts[1];
    const method = request.method;

    if (method === "GET" && !module) {
      return response({ success: true, message: "SIPANDU API aktif" });
    }

    if (method === "GET" && module === "villages") {
      const result = await env.DB.prepare(
        "SELECT id, name FROM villages WHERE is_active = 1 ORDER BY id"
      ).all();

      return response({ success: true, data: result.results });
    }

    if (method === "GET" && module === "dashboard") {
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

      const statuses = await env.DB.prepare(
        "SELECT status, COUNT(*) AS total FROM citizen_reports GROUP BY status"
      ).all();

      const recent = await env.DB.prepare(`
        SELECT r.*, v.name AS village_name
        FROM citizen_reports r
        LEFT JOIN villages v ON v.id = r.village_id
        ORDER BY r.created_at DESC
        LIMIT 5
      `).all();

      return response({
        success: true,
        totals,
        statuses: statuses.results,
        recent: recent.results
      });
    }

    const config = MODULES[module];

    if (!config) {
      return response({ success: false, error: "Modul tidak ditemukan" }, 404);
    }

    if (method === "GET" && !id) {
      const result = await env.DB.prepare(
        `SELECT * FROM ${module} ORDER BY created_at DESC LIMIT 500`
      ).all();

      return response({ success: true, data: result.results });
    }

    if (method === "GET" && id) {
      const result = await env.DB.prepare(
        `SELECT * FROM ${module} WHERE id = ?`
      ).bind(id).first();

      if (!result) {
        return response({ success: false, error: "Data tidak ditemukan" }, 404);
      }

      return response({ success: true, data: result });
    }

    if (method === "POST" && !id) {
      const body = await request.json();

      for (const field of config.required) {
        if (body[field] === undefined || body[field] === null || body[field] === "") {
          return response({
            success: false,
            error: `Kolom ${field} wajib diisi`
          }, 400);
        }
      }

      const fields = config.fields.filter(
        field => body[field] !== undefined
      );

      if (module === "citizen_reports") {
        fields.push("report_number");
        body.report_number = "LAP-" + Date.now();
      }

      const values = fields.map(field => body[field]);
      const placeholders = fields.map(() => "?").join(", ");

      const result = await env.DB.prepare(
        `INSERT INTO ${module} (${fields.join(", ")})
         VALUES (${placeholders}) RETURNING id`
      ).bind(...values).first();

      return response({
        success: true,
        message: "Data berhasil disimpan",
        id: result.id
      }, 201);
    }

    if (method === "PUT" && id) {
      const body = await request.json();

      const fields = config.fields.filter(
        field => body[field] !== undefined
      );

      if (!fields.length) {
        return response({ success: false, error: "Tidak ada perubahan" }, 400);
      }

      const updates = fields.map(field => `${field} = ?`);
      const values = fields.map(field => body[field]);

      updates.push("updated_at = CURRENT_TIMESTAMP");

      const result = await env.DB.prepare(
        `UPDATE ${module} SET ${updates.join(", ")} WHERE id = ?`
      ).bind(...values, id).run();

      return response({
        success: true,
        message: "Data berhasil diperbarui",
        changes: result.meta.changes
      });
    }

    if (method === "DELETE" && id) {
      const result = await env.DB.prepare(
        `DELETE FROM ${module} WHERE id = ?`
      ).bind(id).run();

      return response({
        success: true,
        message: "Data berhasil dihapus",
        changes: result.meta.changes
      });
    }

    return response({ success: false, error: "Metode tidak didukung" }, 405);

  } catch (error) {
    return response({
      success: false,
      error: error.message
    }, 500);
  }
}