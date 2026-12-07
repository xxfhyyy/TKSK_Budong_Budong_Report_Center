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

const COOKIE = "SIPANDU_SESSION";
const SESSION_HOURS = 8;

const json = (data, status = 200, extraHeaders = {}) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);

  return Uint8Array.from(
    atob(padded),
    char => char.charCodeAt(0)
  );
}

async function sign(payload, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );

  return base64url(new Uint8Array(signature));
}

async function verifySession(request, env) {
  const secret = env.SESSION_SECRET;

  if (!secret || secret.length < 32) return false;

  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(
    new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)
  );

  if (!match) return false;

  const parts = match[1].split(".");
  if (parts.length !== 2) return false;

  try {
    const [payload, signature] = parts;
    const expected = await sign(payload, secret);

    if (signature !== expected) return false;

    const data = JSON.parse(
      new TextDecoder().decode(decodeBase64url(payload))
    );

    return data.role === "admin" && data.exp > Date.now();
  } catch {
    return false;
  }
}

function validOrigin(request) {
  const origin = request.headers.get("Origin");

  return !origin || origin === new URL(request.url).origin;
}

async function passwordMatches(input, expected) {
  const encoder = new TextEncoder();

  const a = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(input))
  );

  const b = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(expected))
  );

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a[i] ^ b[i];
  }

  return difference === 0;
}

async function handleAPI(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, "");
  const [module, id] = path.split("/").filter(Boolean);
  const method = request.method;

  if (method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (!module) {
    return json({ success: true, message: "SIPANDU API aktif" });
  }

  // LOGIN ADMIN
  if (module === "auth" && id === "login" && method === "POST") {
    if (!validOrigin(request)) {
      return json({ success: false, error: "Origin tidak valid" }, 403);
    }

    if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET ||
        env.SESSION_SECRET.length < 32) {
      return json({
        success: false,
        error: "Konfigurasi keamanan admin belum lengkap"
      }, 503);
    }

    const body = await request.json();
    const password = String(body.password || "");

    if (password.length > 256 ||
        !(await passwordMatches(password, env.ADMIN_PASSWORD))) {
      return json({
        success: false,
        error: "Password tidak benar"
      }, 401);
    }

    const payload = base64url(
      new TextEncoder().encode(JSON.stringify({
        role: "admin",
        exp: Date.now() + SESSION_HOURS * 60 * 60 * 1000
      }))
    );

    const signature = await sign(payload, env.SESSION_SECRET);
    const token = `${payload}.${signature}`;

    return json({
      success: true,
      authenticated: true
    }, 200, {
      "Set-Cookie":
        `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 60 * 60}`
    });
  }

  // CEK STATUS LOGIN
  if (module === "auth" && id === "me" && method === "GET") {
    const authenticated = await verifySession(request, env);

    return json({
      success: true,
      authenticated
    });
  }

  // LOGOUT
  if (module === "auth" && id === "logout" && method === "POST") {
    if (!validOrigin(request)) {
      return json({ success: false, error: "Origin tidak valid" }, 403);
    }

    return json({
      success: true,
      message: "Berhasil logout"
    }, 200, {
      "Set-Cookie":
        `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`
    });
  }

  // DATA DESA BOLEH DIAKSES PUBLIK
  if (module === "villages" && method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id, name FROM villages WHERE is_active = 1 ORDER BY id"
    ).all();

    return json({
      success: true,
      data: result.results
    });
  }

  // DASHBOARD PUBLIK: HANYA STATISTIK
  if (module === "dashboard" && method === "GET") {
    const totals = {};

    for (const table of [
      "citizen_reports",
      "activities",
      "coordination",
      "assistance",
      "social_issues"
    ]) {
      const result = await env.DB.prepare(
        `SELECT COUNT(*) AS total FROM ${table}`
      ).first();

      totals[table] = result.total;
    }

    const authenticated = await verifySession(request, env);

    // Pengunjung umum tidak mendapatkan detail laporan.
    if (!authenticated) {
      return json({
        success: true,
        totals,
        public: true
      });
    }

    // Admin boleh melihat ringkasan laporan terbaru.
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
      recent: recent.results,
      public: false
    });
  }

  const config = MODULES[module];

  if (!config) {
    return json({
      success: false,
      error: "Modul tidak ditemukan"
    }, 404);
  }

  // SEMUA DATA MODUL HANYA UNTUK ADMIN
  const authenticated = await verifySession(request, env);

  if (!authenticated) {
    return json({
      success: false,
      error: "Silakan login sebagai admin terlebih dahulu"
    }, 401);
  }

  // PROTEKSI PERMINTAAN PERUBAHAN DATA
  if (["POST", "PUT", "DELETE"].includes(method) &&
      !validOrigin(request)) {
    return json({
      success: false,
      error: "Origin tidak valid"
    }, 403);
  }

  if (method === "GET" && !id) {
    const result = await env.DB.prepare(
      `SELECT * FROM ${module} ORDER BY created_at DESC LIMIT 500`
    ).all();

    return json({
      success: true,
      data: result.results
    });
  }

  if (method === "GET" && id) {
    const result = await env.DB.prepare(
      `SELECT * FROM ${module} WHERE id = ?`
    ).bind(id).first();

    if (!result) {
      return json({
        success: false,
        error: "Data tidak ditemukan"
      }, 404);
    }

    return json({
      success: true,
      data: result
    });
  }

  if (method === "POST" && !id) {
    const body = await request.json();

    for (const field of config.required) {
      if (
        body[field] === undefined ||
        body[field] === null ||
        body[field] === ""
      ) {
        return json({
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

    return json({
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
      return json({
        success: false,
        error: "Tidak ada perubahan"
      }, 400);
    }

    const updates = fields.map(field => `${field} = ?`);
    const values = fields.map(field => body[field]);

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

  return json({
    success: false,
    error: "Metode tidak didukung"
  }, 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api" ||
        url.pathname.startsWith("/api/")) {
      try {
        if (!env.DB) {
          return json({
            success: false,
            error: "Binding D1 DB tidak ditemukan"
          }, 500);
        }

        return await handleAPI(request, env);
      } catch (error) {
        console.error(error);

        return json({
          success: false,
          error: "Terjadi kesalahan pada server"
        }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};