import { Router } from "express";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { getConnection, query } from "../db.js";
import { authMiddleware } from "../auth.js";
import { getDeleteRefund } from "./profiles.js";
import { parseVisibility, normalizeVisibility } from "../visibility.js";
import { normalizeHex } from "../hex.js";
import { signSerialNumber } from "../licenseSign.js";
import { errorJson } from "../errorResponse.js";

const router = Router();
router.use(authMiddleware);
const SERVER_URL_RAW = (process.env.SERVER_URL || process.env.SERVERURL || "").trim();
/** Ensure base URL has a scheme so fetch() can parse it (Railway etc. may set SERVER_URL without https://). */
const SERVER_URL = SERVER_URL_RAW && !/^https?:\/\//i.test(SERVER_URL_RAW) ? `https://${SERVER_URL_RAW}` : SERVER_URL_RAW;
/** Path for upload_source (default /api/upload_source). Set e.g. UPLOAD_SOURCE_PATH=/upload_source if FastAPI has no /api prefix. */
const UPLOAD_SOURCE_PATH = (process.env.UPLOAD_SOURCE_PATH || "/api/upload_source").replace(/^\s+|\s+$/g, "") || "/api/upload_source";

function keepModelAsIs(value) {
  if (value == null) return null;
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value) || typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function toRawBase64(value) {
  if (!value || typeof value !== "string") return null;
  const s = value.trim();
  const dataUrlMatch = /^data:image\/[^;]+;base64,(.+)$/i.exec(s);
  if (dataUrlMatch) return dataUrlMatch[1].trim();
  return s;
}

function toDataUrl(value) {
  if (!value || typeof value !== "string") return null;
  const s = value.trim();
  if (!s) return null;
  return s.includes(",") ? s : `data:image/png;base64,${s}`;
}

async function uploadSourceAndGetRefactored(photoBase64) {
  const baseUrl = SERVER_URL.replace(/\/$/, "");
  const path = UPLOAD_SOURCE_PATH.startsWith("/") ? UPLOAD_SOURCE_PATH : `/${UPLOAD_SOURCE_PATH}`;
  const url = `${baseUrl}${path}`;
  const body = JSON.stringify({ image_base64: photoBase64, kwargs: {} });
  console.log("[upload_source] Request URL:", url, "body length:", body.length);
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(Number(process.env.UPLOAD_SOURCE_TIMEOUT_MS) || 60000),
    });
  } catch (fetchErr) {
    const msg = fetchErr?.message ?? String(fetchErr);
    const code = fetchErr?.code ?? "";
    console.error("[upload_source] Fetch failed (request never reached server?):", { message: msg, code, url });
    throw new Error(`Upload source failed: ${msg}${code ? ` (${code})` : ""}. Check SERVER_URL and that FastAPI is reachable from this host.`);
  }
  if (!response.ok) {
    const text = await response.text();
    console.error("[upload_source] Upstream error:", response.status, "URL:", url, "body preview:", text.slice(0, 300));
    throw new Error(`Upload source failed (${response.status}): ${text.slice(0, 200)}`);
  }
  const data = await response.json();
  const refactoredPhoto =
    data?.refactoredPhoto ??
    data?.refactored_photo ??
    data?.cropped_face_base64 ??
    data?.imageUrl ??
    data?.image_url ??
    data?.image ??
    null;
  const model =
    data?.model ??
    data?.model_base64 ??
    data?.modelBase64 ??
    data?.feature ??
    data?.features ??
    null;
  const embedding = Array.isArray(data?.embedding)
    ? data.embedding
    : (Array.isArray(data?.embeddings) ? data.embeddings : null);
  if (!refactoredPhoto) throw new Error("Upload source did not return refactored photo.");
  if (model == null && !embedding?.length) throw new Error("Upload source did not return model.");
  return { refactoredPhoto: refactoredPhoto || null, model: model ?? null, embedding: embedding ?? null };
}

function modelToApi(rowModel) {
  if (rowModel == null) return null;
  const raw = Buffer.isBuffer(rowModel) ? rowModel.toString("utf8") : String(rowModel);
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length >= 512) {
        const vec = parsed.slice(0, 512).map((n) => Number(n));
        if (vec.every(Number.isFinite)) return vec;
      }
      const candidate = Array.isArray(parsed?.embedding)
        ? parsed.embedding
        : (Array.isArray(parsed?.embeddings) ? parsed.embeddings : null);
      if (Array.isArray(candidate) && candidate.length >= 512) {
        const vec = candidate.slice(0, 512).map((n) => Number(n));
        if (vec.every(Number.isFinite)) return vec;
      }
    } catch {
      // ignore
    }
  }
  return Buffer.isBuffer(rowModel) ? rowModel.toString("base64") : trimmed;
}

function adminOnly(req, res, next) {
  const ut = req.user?.user_type;
  if (ut !== "admin" && ut !== "superadmin") {
    return res.status(403).json({ message: "Admin access required." });
  }
  next();
}

function superadminOnly(req, res, next) {
  if (req.user?.user_type !== "superadmin") {
    return res.status(403).json({ message: "Superadmin access required." });
  }
  next();
}

router.use(adminOnly);

/** License is stored as base64 signature; return as-is (do not normalizeHex). */
function formatLicense(val) {
  if (val == null || String(val).trim() === "") return null;
  return String(val).trim();
}

/** GET /admin/dashboard - aggregate stats for admin dashboard */
router.get("/dashboard", async (req, res) => {
  try {
    const [totalClientsRow] = await query("SELECT COUNT(*) AS n FROM users WHERE COALESCE(user_type, 'customer') IN ('admin', 'customer')");
    const [totalTeamsRow] = await query("SELECT COUNT(*) AS n FROM companies");
    const [totalAppsRow] = await query("SELECT COUNT(*) AS n FROM apps");
    const [totalServersRow] = await query("SELECT COUNT(*) AS n FROM servers");
    const [totalProfilesRow] = await query("SELECT COUNT(*) AS n FROM profiles");
    const [activeProfilesRow] = await query(
      "SELECT COUNT(*) AS n FROM profiles WHERE active = 1 AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP())"
    );
    const [inactiveProfilesRow] = await query(
      "SELECT COUNT(*) AS n FROM profiles WHERE active = 0 OR (expires_at IS NOT NULL AND expires_at <= UTC_TIMESTAMP())"
    );
    const [liveServersRow] = await query("SELECT COUNT(*) AS n FROM servers WHERE licensed = 1");
    const [newServersRow] = await query(
      "SELECT COUNT(*) AS n FROM servers WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)"
    );
    const [newProfilesRow] = await query(
      "SELECT COUNT(*) AS n FROM profiles WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)"
    );

    res.json({
      totalClients: Number(totalClientsRow?.n ?? 0),
      totalTeams: Number(totalTeamsRow?.n ?? 0),
      totalApps: Number(totalAppsRow?.n ?? 0),
      totalServices: Number(totalServersRow?.n ?? 0),
      totalProfiles: Number(totalProfilesRow?.n ?? 0),
      activeProfiles: Number(activeProfilesRow?.n ?? 0),
      inactiveProfiles: Number(inactiveProfilesRow?.n ?? 0),
      liveServersCount: Number(liveServersRow?.n ?? 0),
      newServers: Number(newServersRow?.n ?? 0),
      newProfiles: Number(newProfilesRow?.n ?? 0),
    });
  } catch (err) {
    console.error("Admin dashboard error:", err);
    res.status(500).json({ message: "Failed to load dashboard stats." });
  }
});

/** GET /admin/dashboard/series - time-series for charts (last 12 months, last 12 weeks) */
router.get("/dashboard/series", async (req, res) => {
  try {
    const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const clientsByMonth = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period, COUNT(*) AS count
       FROM users WHERE COALESCE(user_type, 'customer') = 'customer'
       AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 12 MONTH)
       GROUP BY period ORDER BY period`
    );
    const serversByMonth = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period, COUNT(*) AS count
       FROM servers WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 12 MONTH)
       GROUP BY period ORDER BY period`
    );
    const appsByMonth = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period, COUNT(*) AS count
       FROM apps WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 12 MONTH)
       GROUP BY period ORDER BY period`
    );
    const weekDayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const clientsByWeekday = await query(
      `SELECT WEEKDAY(created_at) AS dow, COUNT(*) AS count
       FROM users WHERE COALESCE(user_type, 'customer') = 'customer'
       AND created_at >= DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY)
       AND created_at < DATE_ADD(DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY), INTERVAL 7 DAY)
       GROUP BY dow ORDER BY dow`
    );
    const serversByWeekday = await query(
      `SELECT WEEKDAY(created_at) AS dow, COUNT(*) AS count
       FROM servers
       WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY)
       AND created_at < DATE_ADD(DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY), INTERVAL 7 DAY)
       GROUP BY dow ORDER BY dow`
    );
    const appsByWeekday = await query(
      `SELECT WEEKDAY(created_at) AS dow, COUNT(*) AS count
       FROM apps
       WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY)
       AND created_at < DATE_ADD(DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY), INTERVAL 7 DAY)
       GROUP BY dow ORDER BY dow`
    );
    const profilesByMonth = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period, COUNT(*) AS count
       FROM profiles WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 12 MONTH)
       GROUP BY period ORDER BY period`
    );
    const profilesByWeekday = await query(
      `SELECT WEEKDAY(created_at) AS dow, COUNT(*) AS count
       FROM profiles
       WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY)
       AND created_at < DATE_ADD(DATE_SUB(UTC_DATE(), INTERVAL WEEKDAY(UTC_DATE()) DAY), INTERVAL 7 DAY)
       GROUP BY dow ORDER BY dow`
    );

    function fillMonthSeries(rows) {
      const map = new Map(rows.map((r) => [r.period, Number(r.count ?? 0)]));
      const now = new Date();
      const result = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        result.push({ period, label: monthLabels[d.getMonth()], count: map.get(period) ?? 0 });
      }
      return result;
    }

    function fillWeekdaySeries(rows) {
      const map = new Map(rows.map((r) => [String(r.dow), Number(r.count ?? 0)]));
      return weekDayLabels.map((label, i) => ({
        period: String(i),
        label,
        count: map.get(String(i)) ?? 0,
      }));
    }

    const clientsMonth = fillMonthSeries(clientsByMonth);
    const serversMonth = fillMonthSeries(serversByMonth);
    const appsMonth = fillMonthSeries(appsByMonth);
    const clientsWeek = fillWeekdaySeries(clientsByWeekday);
    const serversWeek = fillWeekdaySeries(serversByWeekday);
    const appsWeek = fillWeekdaySeries(appsByWeekday);
    const profilesMonth = fillMonthSeries(profilesByMonth);
    const profilesWeek = fillWeekdaySeries(profilesByWeekday);

    res.json({
      clients: { month: clientsMonth, week: clientsWeek },
      servers: { month: serversMonth, week: serversWeek },
      apps: { month: appsMonth, week: appsWeek },
      profiles: { month: profilesMonth, week: profilesWeek },
    });
  } catch (err) {
    console.error("Admin dashboard series error:", err);
    res.status(500).json({ message: "Failed to load chart data." });
  }
});

/** GET /admin/clients - list admin and customer users only (exclude superadmin) */
router.get("/clients", async (req, res) => {
  try {
    const rows = await query(
      `SELECT u.id, u.email, u.username, u.credits, u.created_at, COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.status, 'active') AS status,
        u.company_id, t.name AS company_name,
        (SELECT COUNT(*) FROM servers s WHERE s.user_id = u.id) AS server_count,
        (SELECT COUNT(*) FROM profiles p WHERE p.user_id = u.id) AS profile_count
       FROM users u
       LEFT JOIN companies t ON t.id = u.company_id
       WHERE COALESCE(u.user_type, 'customer') IN ('admin', 'customer')
       ORDER BY u.created_at DESC`
    );
    res.json({
      clients: rows.map((r) => ({
        id: r.id,
        email: r.email,
        username: r.username,
        credits: Number(r.credits ?? 0),
        createdAt: r.created_at,
        userType: r.user_type === "admin" ? "admin" : "customer",
        status: r.status === "pending" ? "pending" : "active",
        companyId: r.company_id ?? null,
        companyName: r.company_name ?? null,
        serverCount: Number(r.server_count ?? 0),
        profileCount: Number(r.profile_count ?? 0),
      })),
    });
  } catch (err) {
    console.error("Admin clients error:", err);
    res.status(500).json({ message: "Failed to load clients." });
  }
});

/** PATCH /admin/clients/:id - update client (credits, username, email, userType, status, companyId) */
router.patch("/clients/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { credits, username, email, userType, status, companyId: companyIdRaw } = req.body || {};
    const updates = [];
    const values = [];
    if (typeof credits === "number" && credits >= 0) {
      updates.push("credits = ?");
      values.push(credits);
    }
    if (typeof username === "string" && username.trim()) {
      updates.push("username = ?");
      values.push(username.trim());
    }
    if (typeof email === "string" && email.trim()) {
      updates.push("email = ?");
      values.push(email.trim().toLowerCase());
    }
    if (userType === "admin" || userType === "customer") {
      updates.push("user_type = ?");
      values.push(userType);
    }
    if (status === "active" || status === "pending") {
      updates.push("status = ?");
      values.push(status);
    }
    if (companyIdRaw !== undefined) {
      const companyIdVal = companyIdRaw === null || companyIdRaw === "" ? null : String(companyIdRaw).trim();
      if (companyIdVal === null) {
        updates.push("company_id = ?");
        values.push(null);
      } else {
        const [companyExists] = await query("SELECT id FROM companies WHERE id = ?", [companyIdVal]);
        if (companyExists) {
          updates.push("company_id = ?");
          values.push(companyIdVal);
        }
      }
    }
    if (updates.length === 0) {
      return res.status(400).json({ message: "No valid fields to update." });
    }
    if (typeof email === "string" && email.trim()) {
      const emailVal = email.trim().toLowerCase();
      const [existingEmail] = await query("SELECT id FROM users WHERE email = ? AND id != ?", [emailVal, id]);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already in use by another account." });
      }
    }
    values.push(id);
    await query(
      `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
      values
    );
    const [row] = await query(
      `SELECT u.id, u.email, u.username, u.credits, u.created_at, COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.status, 'active') AS status,
        u.company_id, t.name AS company_name,
        (SELECT COUNT(*) FROM servers s WHERE s.user_id = u.id) AS server_count,
        (SELECT COUNT(*) FROM profiles p WHERE p.user_id = u.id) AS profile_count
       FROM users u
       LEFT JOIN companies t ON t.id = u.company_id
       WHERE u.id = ?`,
      [id]
    );
    if (!row) {
      return res.status(404).json({ message: "Client not found." });
    }
    res.json({
      client: {
        id: row.id,
        email: row.email,
        username: row.username,
        credits: Number(row.credits ?? 0),
        createdAt: row.created_at,
        userType: row.user_type === "superadmin" ? "admin" : (row.user_type === "admin" ? "admin" : "customer"),
        status: row.status === "pending" ? "pending" : "active",
        companyId: row.company_id ?? null,
        companyName: row.company_name ?? null,
        serverCount: Number(row.server_count ?? 0),
        profileCount: Number(row.profile_count ?? 0),
      },
    });
  } catch (err) {
    console.error("Admin update client error:", err);
    res.status(500).json({ message: "Failed to update client." });
  }
});

/** DELETE /admin/clients/:id - delete a user (cannot delete self) */
router.delete("/clients/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user?.id === id) {
      return res.status(403).json({ message: "You cannot delete your own account." });
    }
    const [existing] = await query("SELECT id FROM users WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "User not found." });
    }
    await query("DELETE FROM users WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin delete client error:", err);
    res.status(500).json({ message: "Failed to delete user." });
  }
});

/** GET /admin/apps - list all apps (for Server -> App -> Profile hierarchy) */
router.get("/apps", async (req, res) => {
  try {
    const rows = await query(
      `SELECT a.id, a.user_id, u.company_id AS company_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
        (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
        u.email AS user_email, u.username AS user_username,
        (SELECT s2.name FROM servers s2 JOIN server_apps sa2 ON sa2.server_id = s2.id WHERE sa2.app_id = a.id LIMIT 1) AS server_name,
        (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count
       FROM apps a
       JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC`
    );
    res.json({
      apps: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        companyId: r.company_id ?? null,
        serverId: r.server_id ?? null,
        name: r.name,
        serialNumber: normalizeHex(r.serial_number ?? ""),
        licenseNumber: formatLicense(r.license_number),
        licensed: Boolean(r.licensed),
        createdAt: r.created_at,
        userEmail: r.user_email,
        username: r.user_username,
        serverName: r.server_name ?? null,
        profileCount: Number(r.profile_count ?? 0),
      })),
    });
  } catch (err) {
    console.error("Admin apps error:", err);
    res.status(500).json({ message: "Failed to load apps." });
  }
});

/** POST /admin/apps - create app for a client (admin); body: { userId, name?, serialNumber?, serverId? } — license is generated from SN. */
router.post("/apps", async (req, res) => {
  try {
    const { userId, name, serialNumber, serverId } = req.body || {};
    const userIdVal = (userId ?? "").toString().trim();
    if (!userIdVal) {
      return res.status(400).json({ message: "userId is required." });
    }
    const [user] = await query("SELECT id FROM users WHERE id = ?", [userIdVal]);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    const nameTrim = (name || "").trim() || "App";
    const serialTrim = normalizeHex(String(serialNumber ?? "").trim());
    if (!serialTrim) {
      return res.status(400).json({ message: "Serial number is required." });
    }
    const licenseSignature = signSerialNumber(serialTrim);
    const licenseTrim = licenseSignature != null ? licenseSignature : null;
    const licensedVal = licenseTrim ? 1 : 0;
    const serverIdVal = (serverId ?? "").toString().trim() || null;
    if (serverIdVal) {
      const [server] = await query("SELECT id FROM servers WHERE id = ? AND user_id = ?", [serverIdVal, userIdVal]);
      if (!server) {
        return res.status(400).json({ message: "Server not found or does not belong to this user." });
      }
    }
    const id = randomUUID();
    await query(
      "INSERT INTO apps (id, user_id, name, serial_number, license_number, licensed) VALUES (?, ?, ?, ?, ?, ?)",
      [id, userIdVal, nameTrim, serialTrim, licenseTrim, licensedVal]
    );
    if (serverIdVal) {
      await query("DELETE FROM server_apps WHERE app_id = ?", [id]);
      await query("INSERT INTO server_apps (server_id, app_id) VALUES (?, ?)", [serverIdVal, id]);
    }
    const [row] = await query(
      `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
        (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
        (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count
       FROM apps a WHERE a.id = ?`,
      [id]
    );
    if (!row) {
      return res.status(500).json(errorJson("Failed to create app.", null));
    }
    res.status(201).json({
      id: row.id,
      userId: row.user_id,
      serverId: row.server_id ?? null,
      name: row.name,
      serialNumber: normalizeHex(row.serial_number ?? ""),
      licenseNumber: formatLicense(row.license_number),
      licensed: Boolean(row.licensed),
      createdAt: row.created_at,
      profileCount: Number(row.profile_count ?? 0),
    });
  } catch (err) {
    console.error("Admin create app error:", err);
    const code = err?.code;
    const msg =
      code === "ER_DUP_ENTRY"
        ? "An app with this serial number already exists."
        : code === "ER_NO_REFERENCED_ROW_2" || code === "ER_NO_REFERENCED_ROW"
          ? "Invalid server or user."
          : "Failed to create app.";
    res.status(code === "ER_DUP_ENTRY" || code === "ER_NO_REFERENCED_ROW_2" || code === "ER_NO_REFERENCED_ROW" ? 400 : 500).json(errorJson(msg, err));
  }
});

/** PATCH /admin/apps/:id - update app (admin can update any app) */
router.patch("/apps/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, serialNumber, licenseNumber, licensed, serverId } = req.body || {};
    const [existing] = await query("SELECT id FROM apps WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "App not found." });
    }
    const nameTrim = name != null ? String(name).trim() : undefined;
    const serialTrim = serialNumber != null ? normalizeHex(serialNumber) : undefined;
    const licenseTrim = licenseNumber !== undefined ? (licenseNumber == null ? null : normalizeHex(licenseNumber) || null) : undefined;
    const licensedVal = licensed === true || licensed === 1 ? 1 : licensed === false || licensed === 0 ? 0 : undefined;
    let serverIdVal = undefined;
    if (serverId !== undefined) {
      serverIdVal = (serverId ?? "").toString().trim() || null;
    }
    const updates = [];
    const values = [];
    if (nameTrim !== undefined) { updates.push("name = ?"); values.push(nameTrim); }
    if (serialTrim !== undefined) { updates.push("serial_number = ?"); values.push(serialTrim); }
    if (licenseTrim !== undefined) {
      updates.push("license_number = ?");
      values.push(licenseTrim);
      if (licensedVal === undefined) {
        updates.push("licensed = ?");
        values.push(licenseTrim ? 1 : 0);
      }
    }
    if (licensedVal !== undefined) {
      updates.push("licensed = ?");
      values.push(licensedVal);
    }
    if (updates.length) {
      values.push(id);
      await query(`UPDATE apps SET ${updates.join(", ")} WHERE id = ?`, values);
    }
    if (serverIdVal !== undefined) {
      await query("DELETE FROM server_apps WHERE app_id = ?", [id]);
      if (serverIdVal) {
        await query("INSERT INTO server_apps (server_id, app_id) VALUES (?, ?)", [serverIdVal, id]);
      }
    }
    const [row] = await query(
      `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
        (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
        (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count
       FROM apps a WHERE a.id = ?`,
      [id]
    );
    res.json({
      id: row.id,
      userId: row.user_id,
      serverId: row.server_id ?? null,
      name: row.name,
      serialNumber: normalizeHex(row.serial_number ?? ""),
      licenseNumber: formatLicense(row.license_number),
      licensed: Boolean(row.licensed),
      createdAt: row.created_at,
      profileCount: Number(row.profile_count ?? 0),
    });
  } catch (err) {
    console.error("Admin update app error:", err);
    res.status(500).json({ message: "Failed to update app." });
  }
});

/** DELETE /admin/apps/:id - delete app (admin can delete any app) */
router.delete("/apps/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await query("SELECT id FROM apps WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "App not found." });
    }
    await query("DELETE FROM apps WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin delete app error:", err);
    res.status(500).json({ message: "Failed to delete app." });
  }
});

/** POST /admin/apps/:appId/profiles - link profiles to an app (company/user scoped to app owner) */
router.post("/apps/:appId/profiles", async (req, res) => {
  try {
    const { appId } = req.params;
    const { profileIds } = req.body || {};

    const [app] = await query(
      `SELECT a.id, a.user_id, a.name, u.company_id
       FROM apps a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = ?`,
      [appId]
    );
    if (!app) {
      return res.status(404).json({ message: "App not found." });
    }

    if (req.user?.user_type === "admin") {
      if (req.user?.company_id) {
        if (app.user_id !== req.user.id && app.company_id !== req.user.company_id) {
          return res.status(403).json({ message: "Forbidden." });
        }
      } else if (app.user_id !== req.user.id) {
        return res.status(403).json({ message: "Forbidden." });
      }
    }

    const list = Array.isArray(profileIds)
      ? profileIds
          .map((id) => String(id ?? "").trim())
          .filter((id) => id.length > 0)
      : [];
    const uniqueIds = Array.from(new Set(list));

    if (uniqueIds.length > 0) {
      const placeholders = uniqueIds.map(() => "?").join(", ");
      const scopeRows = app.company_id
        ? await query(
            `SELECT p.id
             FROM profiles p
             JOIN users u ON u.id = p.user_id
             WHERE p.id IN (${placeholders})
               AND COALESCE(p.company_id, u.company_id) = ?`,
            [...uniqueIds, app.company_id]
          )
        : await query(
            `SELECT p.id
             FROM profiles p
             WHERE p.id IN (${placeholders})
               AND p.user_id = ?`,
            [...uniqueIds, app.user_id]
          );
      const allowedIds = scopeRows.map((r) => r.id);

      for (const profileId of allowedIds) {
        await query("DELETE FROM app_profiles WHERE profile_id = ?", [profileId]);
        await query("INSERT IGNORE INTO app_profiles (app_id, profile_id) VALUES (?, ?)", [appId, profileId]);
      }
    }

    const [row] = await query(
      `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
        (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
        (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count
       FROM apps a WHERE a.id = ?`,
      [appId]
    );

    res.json({
      id: row.id,
      userId: row.user_id,
      serverId: row.server_id ?? null,
      name: row.name,
      serialNumber: normalizeHex(row.serial_number ?? ""),
      licenseNumber: formatLicense(row.license_number),
      licensed: Boolean(row.licensed),
      createdAt: row.created_at,
      profileCount: Number(row.profile_count ?? 0),
    });
  } catch (err) {
    console.error("Admin add profiles to app error:", err);
    res.status(500).json({ message: "Failed to add profiles to app." });
  }
});

/** DELETE /admin/apps/:appId/profiles/:profileId - unlink profile from app; does not delete the profile */
router.delete("/apps/:appId/profiles/:profileId", async (req, res) => {
  try {
    const { appId, profileId } = req.params;
    const [profile] = await query("SELECT profile_id FROM app_profiles WHERE app_id = ? AND profile_id = ?", [appId, profileId]);
    if (!profile) {
      return res.status(404).json({ message: "Profile not found on this app." });
    }
    await query("DELETE FROM app_profiles WHERE app_id = ? AND profile_id = ?", [appId, profileId]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin remove profile from app error:", err);
    res.status(500).json({ message: "Failed to remove profile from app." });
  }
});

/** GET /admin/servers - list all servers (for New servers view) */
router.get("/servers", async (req, res) => {
  try {
    const rows = await query(
      `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at,
        u.email AS user_email, u.username AS user_username,
        (SELECT COUNT(*) FROM server_apps sa WHERE sa.server_id = s.id) AS app_count,
        (SELECT COUNT(*) FROM app_profiles ap JOIN server_apps sa ON sa.app_id = ap.app_id WHERE sa.server_id = s.id) AS profile_count
       FROM servers s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC`
    );
    res.json({
      servers: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        name: r.name,
        serialNumber: normalizeHex(r.serial_number),
        licenseNumber: formatLicense(r.license_number),
        licensed: Boolean(r.licensed),
        createdAt: r.created_at,
        userEmail: r.user_email,
        username: r.user_username,
        appCount: Number(r.app_count ?? 0),
        profileCount: Number(r.profile_count ?? 0),
      })),
    });
  } catch (err) {
    console.error("Admin servers error:", err);
    res.status(500).json({ message: "Failed to load servers." });
  }
});

/** GET /admin/profiles - list all profiles (for New profiles view); server -> app -> profile */
router.get("/profiles", async (req, res) => {
  try {
    const rows = await query(
      `SELECT p.id, p.user_id, COALESCE(p.company_id, u.company_id) AS company_id, p.visibility, p.name, p.image_url, p.active, p.charge, p.created_at, p.expires_at,
        ap.app_id AS app_id,
        sa.server_id AS server_id,
        u.email AS user_email, u.username AS user_username,
        t.name AS company_name,
        s.name AS server_name,
        a.name AS app_name
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
       LEFT JOIN app_profiles ap ON ap.profile_id = p.id
       LEFT JOIN apps a ON a.id = ap.app_id
       LEFT JOIN server_apps sa ON sa.app_id = ap.app_id
       LEFT JOIN servers s ON s.id = sa.server_id
       ORDER BY p.created_at DESC`
    );
    const now = new Date();
    res.json({
      profiles: rows.map((r) => {
        const expiresAt = r.expires_at ? new Date(r.expires_at) : null;
        const isExpired = expiresAt && now > expiresAt;
        return {
          id: r.id,
          userId: r.user_id,
          companyId: r.company_id ?? null,
          companyName: r.company_name ?? null,
          visibility: parseVisibility(r.visibility),
          serverId: r.server_id ?? null,
          appId: r.app_id ?? null,
          name: r.name,
          imageUrl: r.image_url ?? null,
          active: Boolean(r.active) && !isExpired,
          charge: Number(r.charge ?? 0),
          createdAt: r.created_at,
          expiresAt: r.expires_at ?? null,
          userEmail: r.user_email,
          username: r.user_username,
          serverName: r.server_name ?? null,
          appName: r.app_name ?? null,
        };
      }),
    });
  } catch (err) {
    console.error("Admin profiles error:", err);
    res.status(500).json({ message: "Failed to load profiles." });
  }
});

/** POST /admin/profiles - create profile for a client (admin); body: { userId, name, imageUrl?, active?, charge? } */
router.post("/profiles", async (req, res) => {
  try {
    const { userId, name, imageUrl, active, charge, sourcePhotoBase64, visibility } = req.body || {};
    const userIdTrim = (userId || "").trim();
    if (!userIdTrim) {
      return res.status(400).json({ message: "userId is required." });
    }
    const nameTrim = (name || "").trim();
    if (!nameTrim) {
      return res.status(400).json({ message: "Name is required." });
    }
    const [userRow] = await query("SELECT id, company_id FROM users WHERE id = ?", [userIdTrim]);
    if (!userRow) {
      return res.status(404).json({ message: "User not found." });
    }
    const id = randomUUID();
    const activeVal = active === false || active === "false" ? 0 : 1;
    const chargeVal = Number(charge) ?? 0;
    const visibilityVal = normalizeVisibility(visibility, userIdTrim);
    let imageUrlVal = (imageUrl || "").trim() || null;
    const companyIdVal = userRow.company_id ?? null;
    let modelVal = null;
    if (sourcePhotoBase64 == null || !String(sourcePhotoBase64).trim()) {
      return res.status(400).json({ message: "sourcePhotoBase64 is required." });
    }
    const rawBase64 = toRawBase64(sourcePhotoBase64);
    if (!rawBase64) {
      return res.status(400).json({ message: "Invalid source photo (base64 required)." });
    }
    imageUrlVal = imageUrlVal || toDataUrl(String(sourcePhotoBase64));
    if (!SERVER_URL) {
      return res.status(503).json({ message: "SERVER_URL is not configured." });
    }
    console.log("[Admin profile create] Calling FastAPI upload_source at", `${SERVER_URL.replace(/\/$/, "")}${UPLOAD_SOURCE_PATH.startsWith("/") ? UPLOAD_SOURCE_PATH : `/${UPLOAD_SOURCE_PATH}`}`);
    try {
      const { refactoredPhoto, model: refactoredModel, embedding: refactoredEmbedding } =
        await uploadSourceAndGetRefactored(rawBase64);
      imageUrlVal = toDataUrl(refactoredPhoto);
      modelVal = Array.isArray(refactoredEmbedding) && refactoredEmbedding.length >= 512
        ? JSON.stringify(refactoredEmbedding.slice(0, 512))
        : keepModelAsIs(refactoredModel);
      if (!modelVal) {
        return res.status(502).json({
          message: "upload_source did not return model.",
        });
      }
    } catch (uploadErr) {
      return res.status(502).json({
        message: `upload_source failed: ${uploadErr?.message || "unknown error"}`,
      });
    }
    await query(
      "INSERT INTO profiles (id, user_id, creator_user_id, visibility, company_id, name, image_url, model, active, charge, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 MONTH))",
      [id, userIdTrim, userIdTrim, visibilityVal, companyIdVal, nameTrim, imageUrlVal, modelVal, activeVal, chargeVal]
    );
    const [row] = await query(
      "SELECT id, user_id, visibility, name, image_url, model, active, charge, created_at, expires_at FROM profiles WHERE id = ?",
      [id]
    );
    const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
    const now = new Date();
    const isExpired = expiresAt && now > expiresAt;
    res.status(201).json({
      id: row.id,
      userId: row.user_id,
      visibility: parseVisibility(row.visibility),
      companyId: companyIdVal,
      name: row.name,
      imageUrl: row.image_url ?? null,
      model: modelToApi(row.model),
      active: Boolean(row.active) && !isExpired,
      charge: Number(row.charge ?? 0),
      createdAt: row.created_at,
      nextPaymentAt: row.expires_at ?? null,
    });
  } catch (err) {
    console.error("Admin create profile error:", err);
    res.status(500).json({ message: "Failed to create profile." });
  }
});

/** GET /admin/profiles/:id - get one profile (with imageUrl) for view/edit */
router.get("/profiles/:id", async (req, res) => {
  try {
    const [row] = await query(
      "SELECT id, user_id, visibility, name, image_url, model, active, charge, created_at, expires_at FROM profiles WHERE id = ?",
      [req.params.id]
    );
    if (!row) {
      return res.status(404).json({ message: "Profile not found." });
    }
    const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
    const now = new Date();
    const isExpired = expiresAt && now > expiresAt;
    res.json({
      id: row.id,
      userId: row.user_id,
      visibility: parseVisibility(row.visibility),
      name: row.name,
      imageUrl: row.image_url ?? null,
      model: modelToApi(row.model),
      active: Boolean(row.active) && !isExpired,
      charge: Number(row.charge ?? 0),
      createdAt: row.created_at,
      nextPaymentAt: row.expires_at ?? null,
    });
  } catch (err) {
    console.error("Admin get profile error:", err);
    res.status(500).json({ message: "Failed to load profile." });
  }
});

/** PATCH /admin/profiles/:id - update profile (admin override) */
router.patch("/profiles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, imageUrl, active, charge, visibility, userId: newUserId } = req.body || {};
    const [existing] = await query("SELECT id, name, user_id FROM profiles WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "Profile not found." });
    }
    const nameTrim = (name != null ? String(name).trim() : existing.name || "").trim();
    const activeVal = active === false || active === "false" ? 0 : 1;
    const chargeVal = Number(charge) ?? 0;
    const imageUrlVal = (imageUrl ?? "").trim() || null;
    const visibilityVal = visibility !== undefined
      ? normalizeVisibility(visibility, existing.user_id)
      : undefined;
    let userIdVal = existing.user_id;
    if (newUserId != null && String(newUserId).trim()) {
      const [targetUser] = await query("SELECT id FROM users WHERE id = ?", [String(newUserId).trim()]);
      if (!targetUser) {
        return res.status(400).json({ message: "Invalid owner (user not found)." });
      }
      userIdVal = targetUser.id;
    }
    const setUserId = userIdVal !== existing.user_id;
    await query(
      `UPDATE profiles
       SET name = ?, image_url = ?, active = ?, charge = ?${visibilityVal !== undefined ? ", visibility = ?" : ""}${setUserId ? ", user_id = ?, creator_user_id = ?" : ""}
       WHERE id = ?`,
      visibilityVal !== undefined
        ? (setUserId ? [nameTrim, imageUrlVal, activeVal, chargeVal, visibilityVal, userIdVal, userIdVal, id] : [nameTrim, imageUrlVal, activeVal, chargeVal, visibilityVal, id])
        : (setUserId ? [nameTrim, imageUrlVal, activeVal, chargeVal, userIdVal, userIdVal, id] : [nameTrim, imageUrlVal, activeVal, chargeVal, id])
    );
    const [row] = await query(
      "SELECT id, user_id, visibility, name, image_url, model, active, charge, created_at, expires_at FROM profiles WHERE id = ?",
      [id]
    );
    const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
    const now = new Date();
    const isExpired = expiresAt && now > expiresAt;
    res.json({
      id: row.id,
      userId: row.user_id,
      visibility: parseVisibility(row.visibility),
      name: row.name,
      imageUrl: row.image_url ?? null,
      model: modelToApi(row.model),
      active: Boolean(row.active) && !isExpired,
      charge: Number(row.charge ?? 0),
      createdAt: row.created_at,
      nextPaymentAt: row.expires_at ?? null,
    });
  } catch (err) {
    console.error("Admin update profile error:", err);
    res.status(500).json({ message: "Failed to update profile." });
  }
});

/** DELETE /admin/profiles/:id - delete profile (admin override); refunds credits pro-rata to profile owner */
router.delete("/profiles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await query(
      "SELECT id, user_id, charge, created_at, expires_at FROM profiles WHERE id = ?",
      [id]
    );
    if (!existing) {
      return res.status(404).json({ message: "Profile not found." });
    }
    const { refundCredits, ownerId } = getDeleteRefund(existing);

    const conn = await getConnection();
    try {
      await conn.beginTransaction();
      if (refundCredits > 0) {
        await conn.execute(
          "UPDATE users SET credits = credits + ? WHERE id = ?",
          [refundCredits, ownerId]
        );
      }
      await conn.execute("DELETE FROM profiles WHERE id = ?", [id]);
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }
    res.json({
      ok: true,
      refundCredits: refundCredits || undefined,
      refundedToCurrentUser: refundCredits > 0 && req.user?.id === ownerId,
    });
  } catch (err) {
    console.error("Admin delete profile error:", err);
    res.status(500).json({ message: "Failed to delete profile." });
  }
});

// --- Host agent API keys (for WebSocket auth). Create key here; use it in host app. ---

/** GET /admin/host-api-keys - list all host API keys (key value is never returned) */
router.get("/host-api-keys", async (req, res) => {
  try {
    const rows = await query(
      "SELECT id, label, created_at, revoked_at FROM host_api_keys ORDER BY created_at DESC"
    );
    res.json({
      keys: (rows || []).map((r) => ({
        id: r.id,
        label: r.label || null,
        createdAt: r.created_at,
        revokedAt: r.revoked_at || null,
      })),
    });
  } catch (err) {
    console.error("Admin host-api-keys list error:", err);
    res.status(500).json({ message: "Failed to list host API keys." });
  }
});

/** POST /admin/host-api-keys - create a new host API key. Body: { label? }. Returns key once; store it securely. */
router.post("/host-api-keys", async (req, res) => {
  try {
    const label = (req.body?.label ?? "").trim() || null;
    const id = randomUUID();
    const rawKey = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
    const keyHash = await bcrypt.hash(rawKey, 10);
    await query(
      "INSERT INTO host_api_keys (id, key_hash, label) VALUES (?, ?, ?)",
      [id, keyHash, label]
    );
    const [row] = await query("SELECT created_at FROM host_api_keys WHERE id = ?", [id]);
    res.status(201).json({
      id,
      label,
      key: rawKey,
      createdAt: row?.created_at,
      message: "Copy the key now; it will not be shown again.",
    });
  } catch (err) {
    console.error("Admin host-api-keys create error:", err);
    res.status(500).json({ message: "Failed to create host API key." });
  }
});

/** DELETE /admin/host-api-keys/:id - revoke a host API key (hosts using it will be disconnected on next auth check) */
router.delete("/host-api-keys/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await query("SELECT id FROM host_api_keys WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "Host API key not found." });
    }
    await query("UPDATE host_api_keys SET revoked_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin host-api-keys revoke error:", err);
    res.status(500).json({ message: "Failed to revoke host API key." });
  }
});

// --- Companies (superadmin only: list requests, approve/reject, list companies, edit, delete) ---

/** GET /admin/company-requests - list company_requests where status='pending' (superadmin only) */
router.get("/company-requests", superadminOnly, async (req, res) => {
  try {
    const rows = await query(
      "SELECT id, company_name, admin_name, admin_email, status, created_at FROM company_requests WHERE status = 'pending' ORDER BY created_at DESC"
    );
    res.json({
      requests: (rows || []).map((r) => ({
        id: r.id,
        companyName: r.company_name ?? "",
        adminName: r.admin_name ?? "",
        adminEmail: r.admin_email ?? "",
        status: r.status ?? "pending",
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error("Admin company-requests error:", err);
    res.status(500).json({ message: "Failed to load company requests." });
  }
});

/** POST /admin/company-requests/:id/approve - create company from request (active=1), create admin user if password was provided, set request status='approved' (superadmin only) */
router.post("/company-requests/:id/approve", superadminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const [reqRow] = await query(
      "SELECT id, company_name, admin_name, admin_email, admin_password_hash FROM company_requests WHERE id = ? AND status = 'pending'",
      [id]
    );
    if (!reqRow) {
      return res.status(404).json({ message: "Company request not found or already processed." });
    }
    const [existingCompany] = await query("SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(?)", [reqRow.company_name?.trim() ?? ""]);
    if (existingCompany) {
      return res.status(400).json({ message: "A company with this name already exists." });
    }
    const companyId = randomUUID();
    await query(
      "INSERT INTO companies (id, name, admin_name, admin_email, active) VALUES (?, ?, ?, ?, 1)",
      [companyId, (reqRow.company_name ?? "").trim(), reqRow.admin_name ?? "", reqRow.admin_email ?? ""]
    );
    const adminEmail = (reqRow.admin_email ?? "").trim().toLowerCase();
    const adminName = (reqRow.admin_name ?? "").trim();
    const adminPasswordHash = reqRow.admin_password_hash;
    if (adminPasswordHash && adminEmail && adminName) {
      const [existingByEmail] = await query("SELECT id FROM users WHERE email = ?", [adminEmail]);
      if (existingByEmail) {
        await query("UPDATE company_requests SET status = 'rejected' WHERE id = ?", [id]);
        await query("DELETE FROM companies WHERE id = ?", [companyId]);
        return res.status(400).json({ message: "This email is already registered (as customer or admin)." });
      }
      const [existingByUsername] = await query("SELECT id FROM users WHERE LOWER(username) = LOWER(?)", [adminName]);
      if (existingByUsername) {
        await query("UPDATE company_requests SET status = 'rejected' WHERE id = ?", [id]);
        await query("DELETE FROM companies WHERE id = ?", [companyId]);
        return res.status(400).json({ message: "Username already taken for company admin." });
      }
      const adminUserId = randomUUID();
      await query(
        "INSERT INTO users (id, email, username, password_hash, user_type, company_id, status) VALUES (?, ?, ?, ?, 'admin', ?, 'active')",
        [adminUserId, adminEmail, adminName, adminPasswordHash, companyId]
      );
    }
    await query("UPDATE company_requests SET status = 'approved' WHERE id = ?", [id]);
    const [companyRow] = await query(
      "SELECT id, name, admin_name, admin_email, active, created_at FROM companies WHERE id = ?",
      [companyId]
    );
    const [countRow] = await query("SELECT COUNT(*) AS n FROM users WHERE company_id = ?", [companyId]);
    res.json({
      id: companyRow.id,
      name: companyRow.name,
      adminName: companyRow.admin_name ?? "",
      adminEmail: companyRow.admin_email ?? "",
      active: Boolean(companyRow.active),
      createdAt: companyRow.created_at,
      memberCount: Number(countRow?.n ?? 0),
    });
  } catch (err) {
    console.error("Admin approve company request error:", err);
    res.status(500).json({ message: "Failed to approve company request." });
  }
});

/** POST /admin/company-requests/:id/reject - delete the request row (removes request and admin info); superadmin only */
router.post("/company-requests/:id/reject", superadminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const [reqRow] = await query("SELECT id FROM company_requests WHERE id = ? AND status = 'pending'", [id]);
    if (!reqRow) {
      return res.status(404).json({ message: "Company request not found or already processed." });
    }
    await query("DELETE FROM company_requests WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin reject company request error:", err);
    res.status(500).json({ message: "Failed to reject company request." });
  }
});

/** GET /admin/companies - list all companies with member count, active, invite_code (superadmin only) */
router.get("/companies", superadminOnly, async (req, res) => {
  try {
    const rows = await query(
      `SELECT t.id, t.name, t.admin_name, t.admin_email, t.active, t.invite_code, t.created_at,
        (SELECT COUNT(*) FROM users u WHERE u.company_id = t.id) AS member_count
       FROM companies t
       ORDER BY t.created_at DESC`
    );
    res.json({
      companies: (rows || []).map((r) => ({
        id: r.id,
        name: r.name,
        adminName: r.admin_name ?? "",
        adminEmail: r.admin_email ?? "",
        active: Boolean(r.active),
        inviteCode: r.invite_code ?? null,
        createdAt: r.created_at,
        memberCount: Number(r.member_count ?? 0),
      })),
    });
  } catch (err) {
    console.error("Admin companies error:", err);
    res.status(500).json({ message: "Failed to load companies." });
  }
});

/** Generate a random 6-digit numeric string (no leading zero for clarity). */
function randomSixDigitCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** POST /admin/companies - create company (name only, no admin, active=1, random 6-digit code); superadmin only */
router.post("/companies", superadminOnly, async (req, res) => {
  try {
    const { name: nameRaw } = req.body || {};
    const nameTrim = (nameRaw != null ? String(nameRaw).trim() : "") || "";
    if (!nameTrim) {
      return res.status(400).json({ message: "Company name is required." });
    }
    const [existing] = await query("SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(?)", [nameTrim]);
    if (existing) {
      return res.status(400).json({ message: "A company with this name already exists." });
    }
    const id = randomUUID();
    const inviteCode = randomSixDigitCode();
    await query(
      "INSERT INTO companies (id, name, admin_name, admin_email, active, invite_code) VALUES (?, ?, '', '', 1, ?)",
      [id, nameTrim, inviteCode]
    );
    const [row] = await query(
      "SELECT id, name, admin_name, admin_email, active, invite_code, created_at FROM companies WHERE id = ?",
      [id]
    );
    res.status(201).json({
      id: row.id,
      name: row.name,
      adminName: row.admin_name ?? "",
      adminEmail: row.admin_email ?? "",
      active: Boolean(row.active),
      inviteCode: row.invite_code ?? null,
      createdAt: row.created_at,
      memberCount: 0,
    });
  } catch (err) {
    console.error("Admin create company error:", err);
    res.status(500).json({ message: "Failed to create company." });
  }
});

/** GET /admin/company-pending-users
 *  - superadmin: list pending customer users across all companies
 *  - admin: list all users from the same company (active + pending)
 */
router.get("/company-pending-users", async (req, res) => {
  try {
    const isSuperadmin = req.user?.user_type === "superadmin";
    const viewerCompanyId = req.user?.company_id ?? null;
    let rows = [];
    if (isSuperadmin) {
      rows = await query(
        `SELECT u.id, u.email, u.username, COALESCE(u.status, 'active') AS status, u.created_at, u.company_id,
                COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.credits, 0) AS credits,
                t.name AS company_name
         FROM users u
         JOIN companies t ON t.id = u.company_id
         WHERE COALESCE(u.user_type, 'customer') = 'customer'
           AND COALESCE(u.status, 'active') = 'pending'
         ORDER BY u.created_at DESC`
      );
    } else if (viewerCompanyId) {
      rows = await query(
        `SELECT u.id, u.email, u.username, COALESCE(u.status, 'active') AS status, u.created_at, u.company_id,
                COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.credits, 0) AS credits,
                t.name AS company_name
         FROM users u
         JOIN companies t ON t.id = u.company_id
         WHERE u.company_id = ?
           AND COALESCE(u.user_type, 'customer') IN ('admin', 'customer')
           AND COALESCE(u.status, 'active') NOT IN ('rejected')
         ORDER BY u.created_at DESC`,
        [viewerCompanyId]
      );
    }
    res.json({
      users: (rows || []).map((r) => ({
        id: r.id,
        companyId: r.company_id,
        companyName: r.company_name ?? "",
        username: r.username ?? "",
        email: r.email ?? "",
        status: r.status ?? "pending",
        userType: r.user_type === "admin" ? "admin" : "customer",
        credits: Number(r.credits ?? 0),
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error("Admin company pending users error:", err);
    res.status(500).json({ message: "Failed to load pending users." });
  }
});

/** POST /admin/company-pending-users/:id/approve - approve pending customer user */
router.post("/company-pending-users/:id/approve", async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperadmin = req.user?.user_type === "superadmin";
    const viewerCompanyId = req.user?.company_id ?? null;
    const [existing] = await query(
      `SELECT id, email, username, company_id
       FROM users
       WHERE id = ?
         AND COALESCE(user_type, 'customer') = 'customer'
         AND COALESCE(status, 'active') = 'pending'`,
      [id]
    );
    if (!existing) {
      return res.status(404).json({ message: "Pending customer not found." });
    }
    if (!isSuperadmin) {
      if (!viewerCompanyId || existing.company_id !== viewerCompanyId) {
        return res.status(403).json({ message: "You can only approve pending customers in your own company." });
      }
    }
    await query("UPDATE users SET status = 'active' WHERE id = ?", [id]);
    const [updated] = await query(
      `SELECT u.id, u.email, u.username, COALESCE(u.status, 'active') AS status, u.created_at, t.id AS company_id, t.name AS company_name,
              COALESCE(u.user_type, 'customer') AS user_type
       FROM users u
       LEFT JOIN companies t ON t.id = u.company_id
       WHERE u.id = ?`,
      [id]
    );
    res.json({
      user: {
        id: updated.id,
        companyId: updated.company_id ?? null,
        companyName: updated.company_name ?? "",
        username: updated.username ?? "",
        email: updated.email ?? "",
        status: updated.status ?? "active",
        userType: updated.user_type === "admin" ? "admin" : "customer",
        createdAt: updated.created_at,
      },
    });
  } catch (err) {
    console.error("Admin approve pending customer error:", err);
    res.status(500).json({ message: "Failed to approve user." });
  }
});

/** POST /admin/company-pending-users/:id/reject - reject pending customer user (set status to rejected) */
router.post("/company-pending-users/:id/reject", async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperadmin = req.user?.user_type === "superadmin";
    const viewerCompanyId = req.user?.company_id ?? null;
    const [existing] = await query(
      `SELECT id, company_id
       FROM users
       WHERE id = ?
         AND COALESCE(user_type, 'customer') = 'customer'
         AND COALESCE(status, 'active') = 'pending'`,
      [id]
    );
    if (!existing) {
      return res.status(404).json({ message: "Pending customer not found." });
    }
    if (!isSuperadmin) {
      if (!viewerCompanyId || existing.company_id !== viewerCompanyId) {
        return res.status(403).json({ message: "You can only reject pending customers in your own company." });
      }
    }
    await query("UPDATE users SET status = 'rejected' WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin reject pending customer error:", err);
    res.status(500).json({ message: "Failed to reject user." });
  }
});

/** POST /admin/company-members - create a new account (customer) in the current admin's company.
 *  Body: { username, email, password }. Optional for superadmin: companyId (to add to a specific company).
 */
router.post("/company-members", async (req, res) => {
  try {
    const { username, email, password, companyId: bodyCompanyId } = req.body || {};
    const usernameTrim = (username ?? "").toString().trim();
    const emailTrim = (email ?? "").toString().trim().toLowerCase();
    const passwordVal = typeof password === "string" ? password : "";

    if (!usernameTrim) {
      return res.status(400).json({ message: "Username is required." });
    }
    if (!emailTrim) {
      return res.status(400).json({ message: "Email is required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      return res.status(400).json({ message: "Invalid email address." });
    }
    if (passwordVal.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const isSuperadmin = req.user?.user_type === "superadmin";
    const viewerCompanyId = req.user?.company_id ?? null;

    let companyId = null;
    if (isSuperadmin && bodyCompanyId != null && String(bodyCompanyId).trim()) {
      const [company] = await query("SELECT id FROM companies WHERE id = ?", [String(bodyCompanyId).trim()]);
      if (!company) {
        return res.status(404).json({ message: "Company not found." });
      }
      companyId = company.id;
    } else {
      if (!viewerCompanyId) {
        return res.status(403).json({ message: "You must belong to a company to add members." });
      }
      companyId = viewerCompanyId;
    }

    const [existingEmail] = await query("SELECT id FROM users WHERE email = ?", [emailTrim]);
    if (existingEmail) {
      return res.status(400).json({ message: "Email already registered." });
    }
    const [existingUsername] = await query("SELECT id FROM users WHERE LOWER(username) = LOWER(?)", [usernameTrim]);
    if (existingUsername) {
      return res.status(400).json({ message: "Username already taken." });
    }

    const id = randomUUID();
    const password_hash = await bcrypt.hash(passwordVal, 10);
    await query(
      "INSERT INTO users (id, email, username, password_hash, user_type, company_id, status) VALUES (?, ?, ?, ?, 'customer', ?, 'active')",
      [id, emailTrim, usernameTrim, password_hash, companyId]
    );

    const [companyRow] = await query("SELECT name FROM companies WHERE id = ?", [companyId]);
    const companyName = companyRow?.name ?? null;

    const [row] = await query(
      `SELECT u.id, u.email, u.username, u.credits, u.created_at, COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.status, 'active') AS status
       FROM users u WHERE u.id = ?`,
      [id]
    );

    res.status(201).json({
      user: {
        id: row.id,
        email: row.email,
        username: row.username,
        credits: Number(row.credits ?? 0),
        userType: row.user_type === "admin" ? "admin" : "customer",
        status: row.status ?? "active",
        companyId,
        companyName,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    console.error("Admin create company member error:", err);
    res.status(500).json({ message: "Failed to create account." });
  }
});

/** POST /admin/company-members/:id/charge-credits
 *  Move credits from current admin to a company member.
 *  Body: { amount: number }
 */
router.post("/company-members/:id/charge-credits", async (req, res) => {
  const actorId = req.user?.id;
  const targetId = req.params.id;
  const amount = Number(req.body?.amount);

  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) {
    return res.status(400).json({ message: "Amount must be a positive integer." });
  }
  if (!actorId) {
    return res.status(401).json({ message: "Unauthorized." });
  }
  if (!targetId) {
    return res.status(400).json({ message: "Target user is required." });
  }
  if (actorId === targetId) {
    return res.status(400).json({ message: "You cannot charge credits to your own account." });
  }

  const conn = await getConnection();
  try {
    await conn.beginTransaction();

    const [actorRows] = await conn.execute(
      "SELECT id, credits, company_id, COALESCE(user_type, 'customer') AS user_type FROM users WHERE id = ? FOR UPDATE",
      [actorId]
    );
    const actor = actorRows?.[0];
    if (!actor) {
      await conn.rollback();
      return res.status(404).json({ message: "Admin account not found." });
    }

    const [targetRows] = await conn.execute(
      "SELECT id, credits, company_id, username, COALESCE(user_type, 'customer') AS user_type FROM users WHERE id = ? FOR UPDATE",
      [targetId]
    );
    const target = targetRows?.[0];
    if (!target) {
      await conn.rollback();
      return res.status(404).json({ message: "Company member not found." });
    }

    const isSuperadmin = actor.user_type === "superadmin";
    if (!isSuperadmin) {
      if (!actor.company_id || !target.company_id || actor.company_id !== target.company_id) {
        await conn.rollback();
        return res.status(403).json({ message: "You can only charge members in your own company." });
      }
      if (target.user_type !== "customer") {
        await conn.rollback();
        return res.status(403).json({ message: "Only customer members can receive charged credits." });
      }
    }

    const actorCredits = Number(actor.credits ?? 0);
    if (actorCredits < amount) {
      await conn.rollback();
      return res.status(402).json({ message: "Insufficient credits." });
    }

    await conn.execute("UPDATE users SET credits = credits - ? WHERE id = ?", [amount, actorId]);
    await conn.execute("UPDATE users SET credits = credits + ? WHERE id = ?", [amount, targetId]);

    const [updatedActorRows] = await conn.execute("SELECT credits FROM users WHERE id = ?", [actorId]);
    const [updatedTargetRows] = await conn.execute("SELECT credits, username FROM users WHERE id = ?", [targetId]);
    const updatedActorCredits = Number(updatedActorRows?.[0]?.credits ?? 0);
    const updatedTargetCredits = Number(updatedTargetRows?.[0]?.credits ?? 0);

    await conn.commit();
    return res.json({
      ok: true,
      amount,
      actorCredits: updatedActorCredits,
      member: {
        id: target.id,
        username: updatedTargetRows?.[0]?.username ?? target.username ?? "",
        credits: updatedTargetCredits,
      },
    });
  } catch (err) {
    await conn.rollback();
    console.error("Admin charge company member credits error:", err);
    return res.status(500).json({ message: "Failed to charge member credits." });
  } finally {
    conn.release();
  }
});

/** POST /admin/company-members/:id/fund-credits
 *  Move credits from a company member to the current admin (gather funds from member).
 *  Body: { amount: number }
 */
router.post("/company-members/:id/fund-credits", async (req, res) => {
  const actorId = req.user?.id;
  const targetId = req.params.id;
  const amount = Number(req.body?.amount);

  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) {
    return res.status(400).json({ message: "Amount must be a positive integer." });
  }
  if (!actorId) {
    return res.status(401).json({ message: "Unauthorized." });
  }
  if (!targetId) {
    return res.status(400).json({ message: "Target user is required." });
  }
  if (actorId === targetId) {
    return res.status(400).json({ message: "You cannot fund from your own account." });
  }

  const conn = await getConnection();
  try {
    await conn.beginTransaction();

    const [actorRows] = await conn.execute(
      "SELECT id, credits, company_id, COALESCE(user_type, 'customer') AS user_type FROM users WHERE id = ? FOR UPDATE",
      [actorId]
    );
    const actor = actorRows?.[0];
    if (!actor) {
      await conn.rollback();
      return res.status(404).json({ message: "Admin account not found." });
    }

    const [targetRows] = await conn.execute(
      "SELECT id, credits, company_id, username, COALESCE(user_type, 'customer') AS user_type FROM users WHERE id = ? FOR UPDATE",
      [targetId]
    );
    const target = targetRows?.[0];
    if (!target) {
      await conn.rollback();
      return res.status(404).json({ message: "Company member not found." });
    }

    const isSuperadmin = actor.user_type === "superadmin";
    if (!isSuperadmin) {
      if (!actor.company_id || !target.company_id || actor.company_id !== target.company_id) {
        await conn.rollback();
        return res.status(403).json({ message: "You can only collect funds from members in your own company." });
      }
      if (target.user_type !== "customer") {
        await conn.rollback();
        return res.status(403).json({ message: "Only customer members can be funded from." });
      }
    }

    const targetCredits = Number(target.credits ?? 0);
    if (targetCredits < amount) {
      await conn.rollback();
      return res.status(402).json({ message: "Member has insufficient credits." });
    }

    await conn.execute("UPDATE users SET credits = credits - ? WHERE id = ?", [amount, targetId]);
    await conn.execute("UPDATE users SET credits = credits + ? WHERE id = ?", [amount, actorId]);

    const [updatedActorRows] = await conn.execute("SELECT credits FROM users WHERE id = ?", [actorId]);
    const [updatedTargetRows] = await conn.execute("SELECT credits, username FROM users WHERE id = ?", [targetId]);
    const updatedActorCredits = Number(updatedActorRows?.[0]?.credits ?? 0);
    const updatedTargetCredits = Number(updatedTargetRows?.[0]?.credits ?? 0);

    await conn.commit();
    return res.json({
      ok: true,
      amount,
      actorCredits: updatedActorCredits,
      member: {
        id: target.id,
        username: updatedTargetRows?.[0]?.username ?? target.username ?? "",
        credits: updatedTargetCredits,
      },
    });
  } catch (err) {
    await conn.rollback();
    console.error("Admin fund company member credits error:", err);
    return res.status(500).json({ message: "Failed to collect credits from member." });
  } finally {
    conn.release();
  }
});

/** PATCH /admin/companies/:id - update company (name, admin, active, or shuffle invite_code); superadmin only */
router.patch("/companies/:id", superadminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, adminName, adminEmail, active, shuffleCode } = req.body || {};
    const [existing] = await query("SELECT id, name, admin_name, admin_email, active, invite_code FROM companies WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "Company not found." });
    }
    let nameTrim = existing.name;
    if (name != null && String(name).trim()) {
      nameTrim = String(name).trim();
      const [dupe] = await query("SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(?) AND id != ?", [nameTrim, id]);
      if (dupe) {
        return res.status(400).json({ message: "A company with this name already exists." });
      }
    }
    const adminNameVal = adminName !== undefined ? String(adminName).trim() || "" : existing.admin_name ?? "";
    const adminEmailVal = adminEmail !== undefined ? String(adminEmail).trim() || "" : existing.admin_email ?? "";
    const activeVal = active === true || active === 1 ? 1 : 0;
    let inviteCodeVal = existing.invite_code;
    if (shuffleCode === true) {
      inviteCodeVal = randomSixDigitCode();
      await query("UPDATE companies SET name = ?, admin_name = ?, admin_email = ?, active = ?, invite_code = ? WHERE id = ?", [
        nameTrim,
        adminNameVal,
        adminEmailVal,
        activeVal,
        inviteCodeVal,
        id,
      ]);
    } else {
      await query(
        "UPDATE companies SET name = ?, admin_name = ?, admin_email = ?, active = ? WHERE id = ?",
        [nameTrim, adminNameVal, adminEmailVal, activeVal, id]
      );
    }
    const [row] = await query(
      "SELECT id, name, admin_name, admin_email, active, invite_code, created_at FROM companies WHERE id = ?",
      [id]
    );
    const [countRow] = await query("SELECT COUNT(*) AS n FROM users WHERE company_id = ?", [id]);
    res.json({
      id: row.id,
      name: row.name,
      adminName: row.admin_name ?? "",
      adminEmail: row.admin_email ?? "",
      active: Boolean(row.active),
      inviteCode: row.invite_code ?? null,
      createdAt: row.created_at,
      memberCount: Number(countRow?.n ?? 0),
    });
  } catch (err) {
    console.error("Admin update company error:", err);
    res.status(500).json({ message: "Failed to update company." });
  }
});

/** DELETE /admin/companies/:id - delete company and its admin user(s); unlink other members; superadmin only */
router.delete("/companies/:id", superadminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await query("SELECT id FROM companies WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "Company not found." });
    }
    // Delete the company's admin user(s) first (CASCADE will clean sessions, servers, apps, profiles)
    await query(
      "DELETE FROM users WHERE company_id = ? AND COALESCE(user_type, 'customer') = 'admin'",
      [id]
    );
    // Unlink remaining members (customers)
    await query("UPDATE users SET company_id = NULL WHERE company_id = ?", [id]);
    await query("DELETE FROM companies WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin delete company error:", err);
    res.status(500).json({ message: "Failed to delete company." });
  }
});

/** GET /admin/companies/:id/members - list users in this company; superadmin only */
router.get("/companies/:id/members", superadminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const [companyRow] = await query("SELECT id, name FROM companies WHERE id = ?", [id]);
    if (!companyRow) {
      return res.status(404).json({ message: "Company not found." });
    }
    const rows = await query(
      `SELECT id, email, username, credits, COALESCE(user_type, 'customer') AS user_type, COALESCE(status, 'active') AS status, created_at
       FROM users
       WHERE company_id = ?
       ORDER BY created_at DESC`,
      [id]
    );
    res.json({
      companyId: id,
      companyName: companyRow.name,
      members: (rows || []).map((r) => ({
        id: r.id,
        email: r.email,
        username: r.username,
        credits: Number(r.credits ?? 0),
        userType: r.user_type === "admin" ? "admin" : "customer",
        status: r.status === "pending" ? "pending" : "active",
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error("Admin company members error:", err);
    res.status(500).json({ message: "Failed to load company members." });
  }
});

// --- Admin notifications (e.g. new company member joined) ---

/** GET /admin/notifications - list unread admin notifications */
router.get("/notifications", async (req, res) => {
  try {
    const isSuperadmin = req.user?.user_type === "superadmin";
    const viewerCompanyId = req.user?.company_id ?? null;
    const audience = isSuperadmin ? "superadmin" : "admin";
    // Superadmin: see all superadmin + global. Company admin: only notifications for their company (no cross-company or global).
    const rows = isSuperadmin
      ? await query(
        `SELECT id, type, title, message, created_at, meta
         FROM admin_notifications
         WHERE \`read\` = 0
           AND audience IN ('all', ?)
         ORDER BY created_at DESC
         LIMIT 50`,
        [audience]
      )
      : viewerCompanyId
        ? await query(
          `SELECT id, type, title, message, created_at, meta
           FROM admin_notifications
           WHERE \`read\` = 0
             AND audience IN ('all', ?)
             AND company_id = ?
           ORDER BY created_at DESC
           LIMIT 50`,
          [audience, viewerCompanyId]
        )
        : [];
    res.json({
      notifications: (rows || []).map((r) => ({
        id: r.id,
        type: r.type || "info",
        title: r.title,
        message: r.message,
        createdAt: r.created_at,
        meta: r.meta ? (typeof r.meta === "string" ? JSON.parse(r.meta) : r.meta) : null,
      })),
    });
  } catch (err) {
    if (err?.code === "ER_NO_SUCH_TABLE") {
      return res.json({ notifications: [] });
    }
    console.error("Admin notifications error:", err);
    res.status(500).json({ message: "Failed to load notifications." });
  }
});

/** PATCH /admin/notifications/:id/read - mark notification as read */
router.patch("/notifications/:id/read", async (req, res) => {
  try {
    const { id } = req.params;
    await query("UPDATE admin_notifications SET `read` = 1 WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin mark notification read error:", err);
    res.status(500).json({ message: "Failed to update notification." });
  }
});

export default router;
