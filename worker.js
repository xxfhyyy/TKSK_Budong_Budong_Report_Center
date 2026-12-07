const MODULES = {
  citizen_reports: [
    "report_date", "reporter_name", "village_id", "category",
    "description", "needs", "priority", "status", "follow_up", "notes"
  ],
  activities: [
    "village_id", "activity_date", "activity_type", "title",
    "description", "location", "result", "participants"
  ],
  coordination: [
    "village_id", "coordination_date", "institution", "contact_person",
    "subject", "discussion", "agreement", "next_action", "status"
  ],
  assistance: [
    "village_id", "assistance_date", "beneficiary_initials",
    "assistance_type", "description", "institution", "result",
    "status", "next_action"
  ],
  social_issues: [
    "village_id", "finding_date", "issue_category", "description",
    "affected_group", "estimated_cases", "response_action", "status", "notes"
  ],
  follow_ups: [
    "report_id", "follow_up_date", "action", "result", "next_step", "status"
  ]
};

const COOKIE_NAME = "SIPANDU_SESSION";
const SESSION_DURATION = 8 * 60 * 60;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function getCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";

  for (const item of cookies.split(";")) {
    const index = item.indexOf("=");
    if (index === -1) continue;

    const key = item.slice(0, index).trim();
    const value = item.slice(index + 1).trim();

    if (key === name) return value;
  }

  return null;
}

function base64url(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);

  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

async function createSignature(value, secret) {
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
    new TextEncoder().encode(value)
  );

  return base64url(new Uint8Array(signature));
}

async function createSession(secret) {
  const now = Math.floor(Date.now() / 1000);

  const payload = {
    authenticated: true,
    issued: now,
    expires: now + SESSION_DURATION
  };

  const encoded = base64url(
    new TextEncoder().encode(JSON.stringify(payload))
  );

  const signature = await createSignature(encoded, secret);

  return `${encoded}.${signature}`;
}

async function verifySession(request, secret) {
  const token = getCookie(request, COOKIE_NAME);

  if (!token || !secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [encoded, receivedSignature] = parts;

  try {
    const expectedSignature = await createSignature(encoded, secret);

    if (receivedSignature !== expectedSignature) return false;

    const payload = JSON.parse(
      new TextDecoder().decode(decodeBase64url(encoded))
    );

    const now = Math.floor(Date.now() / 1000);

    return (
      payload.authenticated === true &&
      Number.isFinite(payload.expires) &&
      payload.expires > now
    );
  } catch {
    return false;
  }
}

function sessionCookie(value, maxAge = SESSION_DURATION) {
  return [
    `${COOKIE_NAME}=${value}`,
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    "Path=/",
    `Max-Age=${maxAge}`
  ].join("; ");
}

function clearSessionCookie() {
  return [
    `${COOKIE_NAME}=`,
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    "Path=/",
    "Max-Age=0"
  ].join("; ");
}

async function passwordMatches(input, expected) {
  if (typeof input !== "string" || typeof expected !== "string") {
    return false;
  }

  const encoder = new TextEncoder();

  const inputHash = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(input)
  );

  const expectedHash = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(expected)
  );

  const a = new Uint8Array(inputHash);
  const b = new Uint8Array(expectedHash);

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a[i] ^ b[i];
  }

  return difference === 0;
}

function validOrigin(request) {
  const origin = request.headers.get("Origin");

  if (!origin) return true;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function cleanValue(value) {
  if (value === undefined) return null;

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value === null
  ) {
    return value;
  }

  return null;
}

async function handleAPI(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (!path.startsWith("/api/")) return null;

  if (method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  const authenticated = await verifySession(
    request,
    env.SESSION_SECRET
  );

  // LOGIN ADMIN
  if (path === "/api/auth/login" && method === "POST") {
    if (!validOrigin(request)) {
      return json({
        success: false,
        message: "Permintaan tidak diizinkan."
      }, 403);
    }

    const body = await readBody(request);

    if (!body || typeof body.password !== "string") {
      return json({
        success: false,
        message: "Password wajib diisi."
      }, 400);
    }

    if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
      return json({
        success: false,
        message: "Konfigurasi keamanan belum lengkap."
      }, 500);
    }

    const valid = await passwordMatches(
      body.password,
      env.ADMIN_PASSWORD
    );

    if (!valid) {
      return json({
        success: false,
        message: "Password salah."
      }, 401);
    }

    const token = await createSession(env.SESSION_SECRET);

    return json({
      success: true,
      authenticated: true,
      message: "Login berhasil."
    }, 200, {
      "Set-Cookie": sessionCookie(token)
    });
  }

  // CEK STATUS LOGIN
  if (path === "/api/auth/me" && method === "GET") {
    return json({
      success: true,
      authenticated
    });
  }

  // LOGOUT
  if (path === "/api/auth/logout" && method === "POST") {
    if (!validOrigin(request)) {
      return json({
        success: false,
        message: "Permintaan tidak diizinkan."
      }, 403);
    }

    return json({
      success: true,
      authenticated: false,
      message: "Logout berhasil."
    }, 200, {
      "Set-Cookie": clearSessionCookie()
    });
  }

  // DATA DESA PUBLIK
  if (path === "/api/villages" && method === "GET") {
    if (!env.DB) {
      return json({
        success: false,
        message: "Database belum terhubung."
      }, 500);
    }

    try {
      const result = await env.DB.prepare(
        "SELECT * FROM villages ORDER BY name ASC"
      ).all();

      return json({
        success: true,
        data: result.results || []
      });
    } catch {
      return json({
        success: false,
        message: "Gagal mengambil data desa."
      }, 500);
    }
  }

  // DASHBOARD PUBLIK
  if (path === "/api/dashboard" && method === "GET") {
    if (!env.DB) {
      return json({
        success: false,
        message: "Database belum terhubung."
      }, 500);
    }

    try {
      const [
        reports,
        activities,
        coordination,
        assistance,
        issues
      ] = await Promise.all([
        env.DB.prepare(
          "SELECT COUNT(*) AS total FROM citizen_reports"
        ).first(),

        env.DB.prepare(
          "SELECT COUNT(*) AS total FROM activities"
        ).first(),

        env.DB.prepare(
          "SELECT COUNT(*) AS total FROM coordination"
        ).first(),

        env.DB.prepare(
          "SELECT COUNT(*) AS total FROM assistance"
        ).first(),

        env.DB.prepare(
          "SELECT COUNT(*) AS total FROM social_issues"
        ).first()
      ]);

      const data = {
        total_reports: reports?.total || 0,
        total_activities: activities?.total || 0,
        total_coordination: coordination?.total || 0,
        total_assistance: assistance?.total || 0,
        total_social_issues: issues?.total || 0
      };

      if (!authenticated) {
        return json({
          success: true,
          data
        });
      }

      const recent = await env.DB.prepare(`
        SELECT
          citizen_reports.id,
          citizen_reports.report_number,
          citizen_reports.report_date,
          citizen_reports.category,
          citizen_reports.priority,
          citizen_reports.status,
          villages.name AS village_name
        FROM citizen_reports
        LEFT JOIN villages
          ON villages.id = citizen_reports.village_id
        ORDER BY citizen_reports.created_at DESC
        LIMIT 10
      `).all();

      return json({
        success: true,
        data,
        recent: recent.results || []
      });
    } catch {
      return json({
        success: false,
        message: "Gagal memuat dashboard."
      }, 500);
    }
  }

  // MODUL LAIN WAJIB LOGIN
  if (!authenticated) {
    return json({
      success: false,
      authenticated: false,
      message: "Silakan login sebagai admin."
    }, 401);
  }

  if (!env.DB) {
    return json({
      success: false,
      message: "Database belum terhubung."
    }, 500);
  }

  const parts = path.split("/").filter(Boolean);
  const moduleName = parts[1];
  const recordId = parts[2];

  if (
    !moduleName ||
    !Object.prototype.hasOwnProperty.call(MODULES, moduleName)
  ) {
    return json({
      success: false,
      message: "Modul tidak ditemukan."
    }, 404);
  }

  const allowedFields = MODULES[moduleName];

  // AMBIL DATA
  if (method === "GET" && !recordId) {
    try {
      const result = await env.DB.prepare(
        `SELECT * FROM ${moduleName} ORDER BY created_at DESC LIMIT 500`
      ).all();

      return json({
        success: true,
        data: result.results || []
      });
    } catch {
      return json({
        success: false,
        message: "Gagal mengambil data."
      }, 500);
    }
  }

  // TAMBAH DATA
  if (method === "POST" && !recordId) {
    if (!validOrigin(request)) {
      return json({
        success: false,
        message: "Permintaan tidak diizinkan."
      }, 403);
    }

    const body = await readBody(request);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({
        success: false,
        message: "Data tidak valid."
      }, 400);
    }

    const id = crypto.randomUUID();
    const fields = [...allowedFields];
    const values = fields.map(field => cleanValue(body[field]));

    if (moduleName === "citizen_reports") {
      fields.push("report_number");

      const reportDate = body.report_date ||
        new Date().toISOString().slice(0, 10);

      const datePart = String(reportDate).replace(/-/g, "");

      const countResult = await env.DB.prepare(
        "SELECT COUNT(*) AS total FROM citizen_reports WHERE report_date = ?"
      ).bind(reportDate).first();

      const number = String(
        (countResult?.total || 0) + 1
      ).padStart(3, "0");

      values.push(`TKSK-${datePart}-${number}`);
    }

    const columns = ["id", ...fields, "created_at", "updated_at"];
    const placeholders = columns.map(() => "?").join(", ");

    const sql = `
      INSERT INTO ${moduleName}
      (${columns.join(", ")})
      VALUES (${placeholders})
    `;

    try {
      const now = new Date().toISOString();

      await env.DB.prepare(sql).bind(
        id,
        ...values,
        now,
        now
      ).run();

      return json({
        success: true,
        message: "Data berhasil ditambahkan.",
        id
      }, 201);
    } catch {
      return json({
        success: false,
        message: "Gagal menyimpan data."
      }, 500);
    }
  }

  // EDIT DATA
  if (method === "PUT" && recordId) {
    if (!validOrigin(request)) {
      return json({
        success: false,
        message: "Permintaan tidak diizinkan."
      }, 403);
    }

    const body = await readBody(request);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({
        success: false,
        message: "Data tidak valid."
      }, 400);
    }

    const fields = allowedFields.filter(field =>
      Object.prototype.hasOwnProperty.call(body, field)
    );

    if (fields.length === 0) {
      return json({
        success: false,
        message: "Tidak ada perubahan data."
      }, 400);
    }

    const assignments = fields.map(
      field => `${field} = ?`
    ).join(", ");

    const sql = `
      UPDATE ${moduleName}
      SET ${assignments}, updated_at = ?
      WHERE id = ?
    `;

    try {
      const result = await env.DB.prepare(sql).bind(
        ...fields.map(field => cleanValue(body[field])),
        new Date().toISOString(),
        recordId
      ).run();

      if (!result.meta?.changes) {
        return json({
          success: false,
          message: "Data tidak ditemukan."
        }, 404);
      }

      return json({
        success: true,
        message: "Data berhasil diperbarui."
      });
    } catch {
      return json({
        success: false,
        message: "Gagal memperbarui data."
      }, 500);
    }
  }

  // HAPUS DATA
  if (method === "DELETE" && recordId) {
    if (!validOrigin(request)) {
      return json({
        success: false,
        message: "Permintaan tidak diizinkan."
      }, 403);
    }

    try {
      const result = await env.DB.prepare(
        `DELETE FROM ${moduleName} WHERE id = ?`
      ).bind(recordId).run();

      if (!result.meta?.changes) {
        return json({
          success: false,
          message: "Data tidak ditemukan."
        }, 404);
      }

      return json({
        success: true,
        message: "Data berhasil dihapus."
      });
    } catch {
      return json({
        success: false,
        message: "Gagal menghapus data."
      }, 500);
    }
  }

  return json({
    success: false,
    message: "Metode tidak didukung."
  }, 405);
}

export default {
  async fetch(request, env) {
    try {
      const apiResponse = await handleAPI(request, env);

      if (apiResponse) {
        return apiResponse;
      }

      return env.ASSETS.fetch(request);
    } catch (error) {
      return json({
        success: false,
        message: "Terjadi kesalahan pada server."
      }, 500);
    }
  }
};