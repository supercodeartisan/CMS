import { Router } from "express";
import { randomUUID } from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { PythonShell } from "python-shell";
import { query, getConnection } from "../db.js";
import { authMiddleware } from "../auth.js";
import { normalizeHex } from "../hex.js";
import { parseVisibility, normalizeVisibility as normalizeVisibilityValue, canUserSeeProfile } from "../visibility.js";

const PROFILE_CREATE_CREDITS = 50;
const SERVER_URL_RAW = (process.env.SERVER_URL || process.env.SERVERURL || "").trim();
/** Ensure base URL has a scheme so fetch() can parse it (Railway etc. may set SERVER_URL without https://). */
const SERVER_URL = SERVER_URL_RAW && !/^https?:\/\//i.test(SERVER_URL_RAW) ? `https://${SERVER_URL_RAW}` : SERVER_URL_RAW;
/** Path for upload_source (default /api/upload_source). Set e.g. UPLOAD_SOURCE_PATH=/upload_source if FastAPI has no /api prefix. */
const UPLOAD_SOURCE_PATH = (process.env.UPLOAD_SOURCE_PATH || "/api/upload_source").replace(/^\s+|\s+$/g, "") || "/api/upload_source";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const modelScriptPath = path.resolve(__dirname, "../../model.py");

const router = Router();
router.use(authMiddleware);

export const EMBEDDING_BYTES = 512 * 4;

function keepModelAsIs(value) {
  if (value == null) return null;
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value) || typeof value === "object") return JSON.stringify(value);
  return String(value);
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
      // fall through
    }
  }
  return Buffer.isBuffer(rowModel) ? rowModel.toString("base64") : trimmed;
}

export function embeddingFromModel(rowModel) {
  if (rowModel == null || !Buffer.isBuffer(rowModel) || rowModel.length !== EMBEDDING_BYTES) return null;
  const aligned = new ArrayBuffer(EMBEDDING_BYTES);
  new Uint8Array(aligned).set(rowModel);
  return Array.from(new Float32Array(aligned));
}

function modelBufferToVector(rowModel) {
  if (!Buffer.isBuffer(rowModel) || rowModel.length !== EMBEDDING_BYTES) return null;
  const aligned = new ArrayBuffer(EMBEDDING_BYTES);
  new Uint8Array(aligned).set(rowModel);
  return Array.from(new Float32Array(aligned));
}

function parsePythonVectorFromOutput(lines) {
  const listLine = [...(lines ?? [])]
    .reverse()
    .find((line) => {
      const t = String(line ?? "").trim();
      return t.startsWith("[") && t.endsWith("]");
    });
  if (!listLine) throw new Error("Python encryption output did not contain a vector.");
  const parsed = JSON.parse(String(listLine).trim());
  if (!Array.isArray(parsed) || parsed.length !== 512) {
    throw new Error("Encrypted vector has invalid length.");
  }
  const numeric = parsed.map((n) => Number(n));
  if (!numeric.every(Number.isFinite)) {
    throw new Error("Encrypted vector contains invalid numeric values.");
  }
  return numeric;
}

async function encryptModelForSerial(vector, serialNumber) {
  const args = ["--mode", "enc", "--id", serialNumber, "--vector", ...vector.map((n) => String(n))];
  const lines = await PythonShell.run(modelScriptPath, {
    mode: "text",
    pythonPath: process.env.PYTHON_PATH || "python3",
    args,
  });
  return parsePythonVectorFromOutput(lines);
}

async function rowToProfileEncrypted(row, serialNumber) {
  const base = rowToProfile(row);
  const vector = modelBufferToVector(row.model);
  if (!serialNumber || !vector) return base;
  const encryptedVector = await encryptModelForSerial(vector, serialNumber);
  return {
    ...base,
    model: encryptedVector,
    embedding: encryptedVector,
  };
}

function canManageCompanyResources(user) {
  return user?.user_type === "admin" || user?.user_type === "superadmin";
}

async function getManageableAppForProfileAction(appId, user) {
  const isCompanyAdmin = canManageCompanyResources(user);
  if (user?.user_type === "superadmin") {
    const [app] = await query(
      `SELECT a.id, a.user_id, a.name, u.company_id, u.username, u.email
       FROM apps a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = ?`,
      [appId]
    );
    return app ?? null;
  }
  if (isCompanyAdmin && user?.company_id) {
    const [app] = await query(
      `SELECT a.id, a.user_id, a.name, u.company_id, u.username, u.email
       FROM apps a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = ?
         AND (a.user_id = ? OR u.company_id = ?)`,
      [appId, user.id, user.company_id]
    );
    return app ?? null;
  }
  const [app] = await query(
    `SELECT a.id, a.user_id, a.name, u.company_id, u.username, u.email
     FROM apps a
     JOIN users u ON u.id = a.user_id
     WHERE a.id = ? AND a.user_id = ?`,
    [appId, user.id]
  );
  return app ?? null;
}

async function getManageableProfileForMutation(profileId, user) {
  const isCompanyAdmin = canManageCompanyResources(user);
  if (user?.user_type === "superadmin") {
    const [profile] = await query(
      `SELECT p.id, p.name, p.active, p.expires_at, p.created_at, p.user_id, p.visibility,
              COALESCE(p.company_id, u.company_id) AS company_id, COALESCE(p.charge, 0) AS charge
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ?`,
      [profileId]
    );
    return profile ?? null;
  }
  if (isCompanyAdmin && user?.company_id) {
    const [profile] = await query(
      `SELECT p.id, p.name, p.active, p.expires_at, p.created_at, p.user_id, p.visibility,
              COALESCE(p.company_id, u.company_id) AS company_id, COALESCE(p.charge, 0) AS charge
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ?
         AND (p.user_id = ? OR COALESCE(p.company_id, u.company_id) = ?)`,
      [profileId, user.id, user.company_id]
    );
    return profile ?? null;
  }
  const [profile] = await query(
    `SELECT p.id, p.name, p.active, p.expires_at, p.created_at, p.user_id, p.visibility,
            COALESCE(p.company_id, u.company_id) AS company_id, COALESCE(p.charge, 0) AS charge
     FROM profiles p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ?
       AND (p.user_id = ? OR (? IS NOT NULL AND COALESCE(p.company_id, u.company_id) = ?))`,
    [profileId, user.id, user.company_id ?? null, user.company_id ?? null]
  );
  if (!profile) return null;
  return canUserSeeProfile(profile, user.id) ? profile : null;
}

/**
 * Compute pro-rata credit refund when a profile is deleted.
 * - Same calendar day (buy and delete today): full refund.
 * - Otherwise: refund = (remaining days until due date / total days in period) * charge.
 * @param {{ user_id: string, charge: number, created_at: Date|string, expires_at: Date|string|null }} profile
 * @returns {{ refundCredits: number, ownerId: string }}
 */
export function getDeleteRefund(profile) {
  const ownerId = profile.user_id;
  const chargeAmount = Number(profile.charge) || 0;
  if (chargeAmount <= 0) return { refundCredits: 0, ownerId };

  const now = new Date();
  const created = profile.created_at ? new Date(profile.created_at) : null;
  const expiresAt = profile.expires_at ? new Date(profile.expires_at) : null;

  if (!expiresAt || expiresAt <= now) return { refundCredits: 0, ownerId };

  const toDate = (d) => d.toISOString().slice(0, 10);
  if (created && toDate(created) === toDate(now)) {
    return { refundCredits: Math.round(chargeAmount), ownerId };
  }

  if (!created) return { refundCredits: Math.round(chargeAmount), ownerId };

  const totalMs = expiresAt - created;
  const remainingMs = expiresAt - now;
  if (totalMs <= 0) return { refundCredits: 0, ownerId };
  const refundCredits = Math.round((remainingMs / totalMs) * chargeAmount);
  return { refundCredits: Math.min(refundCredits, Math.round(chargeAmount)), ownerId };
}

async function createCompanyAdminNotification({ companyId, title, message, meta }) {
  if (!companyId) return;
  await query(
    "INSERT INTO admin_notifications (id, type, title, message, `read`, audience, company_id, meta) VALUES (?, 'info', ?, ?, 0, 'admin', ?, ?)",
    [randomUUID(), title, message, companyId, JSON.stringify(meta)]
  );
}

/**
 * For an expired profile: if owner has enough credits, auto-charge (deduct, extend, set active).
 * Otherwise set active=0, set expiry_notified_at, and create admin notification once.
 * @param {object} row - Profile row with id, user_id, company_id, name, charge, expires_at
 * @returns {{ updatedRow: object }} Updated or original row to use in the response.
 */
async function tryAutoChargeExpiredProfile(row) {
  const id = row.id;
  const chargeAmount = Number(row.charge) || 0;
  const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
  const now = new Date();
  if (!expiresAt || expiresAt > now || chargeAmount <= 0) {
    return { updatedRow: row };
  }

  const [userRow] = await query("SELECT credits FROM users WHERE id = ?", [row.user_id]);
  const ownerCredits = Number(userRow?.credits) || 0;

  if (ownerCredits >= chargeAmount) {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();
      const [updateUser] = await conn.execute(
        "UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?",
        [chargeAmount, row.user_id, chargeAmount]
      );
      if (updateUser.affectedRows === 0) {
        await conn.rollback();
        // Race: credits no longer enough, fall through to insufficient path below
      } else {
        await conn.execute(
          `UPDATE profiles
           SET active = 1,
              expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 MONTH),
              expiry_notified_at = NULL
           WHERE id = ?`,
          [id]
        );
        await conn.commit();
        const [updated] = await query(
          `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
           FROM profiles p
           JOIN users u ON u.id = p.user_id
           LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
           WHERE p.id = ?`,
          [id]
        );
        if (updated) return { updatedRow: updated };
      }
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }
  }

  // Insufficient credits or charge failed: mark inactive and notify once
  const [current] = await query("SELECT expiry_notified_at FROM profiles WHERE id = ?", [id]);
  const alreadyNotified = current && current.expiry_notified_at != null;
  await query(
    "UPDATE profiles SET active = 0, expiry_notified_at = IFNULL(expiry_notified_at, UTC_TIMESTAMP()) WHERE id = ?",
    [id]
  );
  if (!alreadyNotified && row.company_id) {
    await createCompanyAdminNotification({
      companyId: row.company_id,
      title: "Profile expired",
      message: `Profile "${row.name || id}" expired. Insufficient credits to renew (need ${chargeAmount}, balance: ${ownerCredits}). Top up to renew.`,
      meta: { profileId: id, profileName: row.name },
    });
  }
  const [refetched] = await query(
    `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
     FROM profiles p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
     WHERE p.id = ?`,
    [id]
  );
  return { updatedRow: refetched || row };
}

export { tryAutoChargeExpiredProfile };

function normalizeVisibility(value, ownerId) {
  return normalizeVisibilityValue(value, ownerId);
}

function rowToProfile(row) {
  const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
  const now = new Date();
  const isExpired = expiresAt && now > expiresAt;
  const embedding = embeddingFromModel(row.model);
  return {
    id: row.id,
    userId: row.user_id,
    ownerUsername: row.owner_username ?? null,
    ownerEmail: row.owner_email ?? null,
    visibility: parseVisibility(row.visibility),
    companyId: row.company_id ?? null,
    companyName: row.company_name ?? null,
    name: row.name,
    imageUrl: row.image_url ?? null,
    model: modelToApi(row.model),
    ...(embedding != null && { embedding }),
    active: Boolean(row.active) && !isExpired,
    charge: Number(row.charge) || 0,
    createdAt: row.created_at,
    nextPaymentAt: row.expires_at ?? null,
  };
}

router.get("/", async (req, res) => {
  try {
    const canSeeAllVisibility = canManageCompanyResources(req.user);
    const serverId = (req.query.serverId || "").trim() || null;
    const appId = (req.query.appId || "").trim() || null;
    if (serverId) {
      let rows = await query(
        `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
         FROM profiles p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
         JOIN app_profiles ap ON ap.profile_id = p.id
         JOIN server_apps sa ON sa.app_id = ap.app_id AND sa.server_id = ?
         WHERE p.user_id = ?
         ORDER BY p.created_at DESC`,
        [serverId, req.user.id]
      );
      if (!canSeeAllVisibility) rows = rows.filter((r) => canUserSeeProfile(r, req.user.id));
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const exp = r.expires_at ? new Date(r.expires_at) : null;
        if (exp && exp <= new Date() && (Number(r.charge) || 0) > 0) {
          const { updatedRow } = await tryAutoChargeExpiredProfile(r);
          rows[i] = updatedRow;
        }
      }
      return res.json({ profiles: rows.map(rowToProfile) });
    }
    if (appId) {
      const app = await getManageableAppForProfileAction(appId, req.user);
      if (!app) return res.json({ profiles: [] });
      let rows = await query(
        `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
         FROM profiles p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
         JOIN app_profiles ap ON ap.profile_id = p.id
         WHERE ap.app_id = ?
           AND (p.user_id = ? OR (? IS NOT NULL AND COALESCE(p.company_id, u.company_id) = ?))
         ORDER BY p.created_at DESC`,
        [appId, req.user.id, req.user.company_id ?? null, req.user.company_id ?? null]
      );
      if (!canSeeAllVisibility) rows = rows.filter((r) => canUserSeeProfile(r, req.user.id));
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const exp = r.expires_at ? new Date(r.expires_at) : null;
        if (exp && exp <= new Date() && (Number(r.charge) || 0) > 0) {
          const { updatedRow } = await tryAutoChargeExpiredProfile(r);
          rows[i] = updatedRow;
        }
      }
      return res.json({ profiles: rows.map(rowToProfile) });
    }
    let rows = [];
    if (req.user.company_id) {
      rows = await query(
        `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
         FROM profiles p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
         WHERE COALESCE(p.company_id, u.company_id) = ?
         ORDER BY p.created_at DESC`,
        [req.user.company_id]
      );
    } else {
      rows = await query(
        `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
         FROM profiles p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
         WHERE p.user_id = ?
         ORDER BY p.created_at DESC`,
        [req.user.id]
      );
    }
    if (!canSeeAllVisibility) rows = rows.filter((r) => canUserSeeProfile(r, req.user.id));
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const exp = r.expires_at ? new Date(r.expires_at) : null;
      if (exp && exp <= new Date() && (Number(r.charge) || 0) > 0) {
        const { updatedRow } = await tryAutoChargeExpiredProfile(r);
        rows[i] = updatedRow;
      }
    }
    res.json({ profiles: rows.map(rowToProfile) });
  } catch (err) {
    console.error("Profiles list error:", err);
    res.status(500).json({ message: "Failed to load profiles." });
  }
});

/**
 * Extract raw base64 from a data URL (e.g. data:image/jpeg;base64,xxxx) or return as-is if already raw.
 */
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

/**
 * Call external SERVER_URL/api/upload_source with photo (base64).
 */
async function uploadSourceAndGetRefactored(photoBase64) {
  const baseUrl = SERVER_URL.replace(/\/$/, "");
  const path = UPLOAD_SOURCE_PATH.startsWith("/") ? UPLOAD_SOURCE_PATH : `/${UPLOAD_SOURCE_PATH}`;
  const url = `${baseUrl}${path}`;
  const body = JSON.stringify({ image_base64: photoBase64, kwargs: {} });
  console.log("[upload_source] Request URL:", url, "body length:", body.length);
  let res;
  try {
    res = await fetch(url, {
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
  if (!res.ok) {
    const text = await res.text();
    console.error("[upload_source] Upstream error:", res.status, "URL:", url, "body preview:", text.slice(0, 300));
    throw new Error(`Upload source failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  console.log("[upload_source] Success, keys:", data ? Object.keys(data) : []);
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

router.post("/", async (req, res) => {
  const actorUserId = req.user.id;
  const credits = Number(req.user.credits) || 0;
  if (credits < PROFILE_CREATE_CREDITS) {
    return res.status(402).json({
      message: `Insufficient credits. Creating a profile costs ${PROFILE_CREATE_CREDITS} credits. You have ${credits}.`,
    });
  }
  try {
    const { name, imageUrl, model, active, charge, serverId, appId, sourcePhotoBase64, visibility } = req.body || {};
    const hasSourcePhoto = sourcePhotoBase64 != null && String(sourcePhotoBase64).trim().length > 0;
    const sourcePhotoLen = hasSourcePhoto ? String(sourcePhotoBase64).trim().length : 0;
    console.log("[Profile create] sourcePhotoBase64 present:", hasSourcePhoto, "length:", sourcePhotoLen, "SERVER_URL set:", !!SERVER_URL);
    const nameTrim = (name || "").trim();
    if (!nameTrim) {
      return res.status(400).json({ message: "Name is required." });
    }
    const serverIdVal = (serverId || "").trim() || null;
    let appIdVal = (appId || "").trim() || null;
    const id = randomUUID();
    const activeVal = active === false || active === "false" ? 0 : 1;
    const chargeVal = Number(charge) ?? PROFILE_CREATE_CREDITS;
    let profileOwnerUserId = actorUserId;
    let companyIdVal = req.user.company_id ?? null;

    let imageUrlVal = (imageUrl || "").trim() || null;
    let modelVal = null;
    const conn = await getConnection();
    let pendingAdminNotification = null;
    try {
      await conn.beginTransaction();
      if (!appIdVal && serverIdVal) {
        const [rows] = await conn.execute(
          `SELECT sa.app_id
           FROM server_apps sa
           JOIN apps a ON a.id = sa.app_id
           WHERE sa.server_id = ? AND a.user_id = ?
           LIMIT 1`,
          [serverIdVal, profileOwnerUserId]
        );
        appIdVal = rows?.[0]?.app_id ?? null;
      }
      let appForNotification = null;
      if (appIdVal) {
        const manageableApp = await getManageableAppForProfileAction(appIdVal, req.user);
        if (!manageableApp) {
          await conn.rollback();
          return res.status(400).json({ message: "App not found." });
        }
        appForNotification = manageableApp;
        // Admins can create profile directly under company member app owner.
        if (canManageCompanyResources(req.user)) {
          profileOwnerUserId = manageableApp.user_id;
          companyIdVal = manageableApp.company_id ?? companyIdVal;
        }
      }
      if (sourcePhotoBase64 == null || !String(sourcePhotoBase64).trim()) {
        await conn.rollback();
        return res.status(400).json({ message: "sourcePhotoBase64 is required." });
      }
      const rawBase64 = toRawBase64(sourcePhotoBase64);
      if (!rawBase64) {
        await conn.rollback();
        return res.status(400).json({ message: "Invalid source photo (base64 required)." });
      }
      imageUrlVal = imageUrlVal || toDataUrl(String(sourcePhotoBase64));
      if (!SERVER_URL) {
        await conn.rollback();
        return res.status(503).json({ message: "SERVER_URL is not configured." });
      }
      console.log("[Profile create] Calling FastAPI upload_source at", `${SERVER_URL.replace(/\/$/, "")}${UPLOAD_SOURCE_PATH.startsWith("/") ? UPLOAD_SOURCE_PATH : `/${UPLOAD_SOURCE_PATH}`}`);
      try {
        const { refactoredPhoto, model: refactoredModel, embedding: refactoredEmbedding } =
          await uploadSourceAndGetRefactored(rawBase64);
        imageUrlVal = toDataUrl(refactoredPhoto);
        modelVal = Array.isArray(refactoredEmbedding) && refactoredEmbedding.length >= 512
          ? JSON.stringify(refactoredEmbedding.slice(0, 512))
          : refactoredModel;
        if (!modelVal) {
          await conn.rollback();
          return res.status(502).json({
            message: "upload_source did not return model.",
          });
        }
      } catch (uploadErr) {
        await conn.rollback();
        return res.status(502).json({
          message: `upload_source failed: ${uploadErr?.message || "unknown error"}`,
        });
      }
      const [updateResult] = await conn.execute(
        "UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?",
        [PROFILE_CREATE_CREDITS, actorUserId, PROFILE_CREATE_CREDITS]
      );
      if (updateResult.affectedRows === 0) {
        await conn.rollback();
        return res.status(402).json({
          message: `Insufficient credits. Creating a profile costs ${PROFILE_CREATE_CREDITS} credits.`,
        });
      }
      const visibilityVal = normalizeVisibility(visibility, profileOwnerUserId);
      await conn.execute(
        "INSERT INTO profiles (id, user_id, creator_user_id, visibility, company_id, name, image_url, model, active, charge, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 MONTH))",
        [id, profileOwnerUserId, profileOwnerUserId, visibilityVal, companyIdVal, nameTrim, imageUrlVal, modelVal, activeVal, chargeVal]
      );
      if (appIdVal) {
        await conn.execute("DELETE FROM app_profiles WHERE profile_id = ?", [id]);
        await conn.execute("INSERT INTO app_profiles (app_id, profile_id) VALUES (?, ?)", [appIdVal, id]);
        pendingAdminNotification = {
          companyId: companyIdVal ?? req.user.company_id ?? null,
          title: "New app profile added",
          message: `${req.user.username} added profile "${nameTrim}" to app "${appForNotification?.name ?? appIdVal}".`,
          meta: {
            appId: appIdVal,
            appName: appForNotification?.name ?? null,
            profileId: id,
            profileName: nameTrim,
            actorUserId: req.user.id,
            actorUsername: req.user.username,
            ownerUserId: profileOwnerUserId,
          },
        };
      }
      await conn.commit();
      if (pendingAdminNotification) {
        await createCompanyAdminNotification(pendingAdminNotification);
      }
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }
    const [row] = await query(
      `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
       WHERE p.id = ?`,
      [id]
    );
    res.status(201).json(rowToProfile(row));
  } catch (err) {
    console.error("Profile create error:", err);
    res.status(500).json({ message: "Failed to create profile." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, imageUrl, model, active, charge, visibility } = req.body || {};
    const existing = await getManageableProfileForMutation(id, req.user);
    if (!existing) {
      return res.status(404).json({ message: "Profile not found." });
    }
    const nameTrim = (name != null ? String(name).trim() : existing.name || "").trim();
    const isExpired = existing.expires_at && new Date(existing.expires_at) <= new Date();
    // Expired profiles: ignore request active flag; keep inactive until renewed.
    const activeVal = isExpired ? 0 : (active === false || active === "false" ? 0 : 1);
    const chargeVal = Number(charge) ?? 0;
    const canChangeVisibility = existing.user_id === req.user.id || canManageCompanyResources(req.user);
    const requestedVisibility = visibility !== undefined ? normalizeVisibility(visibility, existing.user_id) : undefined;
    if (!canChangeVisibility && requestedVisibility !== undefined) {
      return res.status(403).json({ message: "Only the profile owner or an admin can change visibility." });
    }
    const visibilityVal = requestedVisibility !== undefined ? requestedVisibility : existing.visibility;
    const imageUrlVal = (imageUrl ?? "").trim() || null;
    let modelVal = undefined;
    if (model !== undefined) {
      if (model != null && model !== "") {
        const s = String(model).trim();
        if (s) {
          const decoded = Buffer.from(s, "base64");
          if (decoded.length !== EMBEDDING_BYTES) {
            return res.status(400).json({ message: "Model must be a 512-d embedding." });
          }
          modelVal = decoded;
        }
      } else {
        modelVal = null;
      }
    }
    const updates = ["name = ?", "image_url = ?", "active = ?", "charge = ?", "visibility = ?"];
    const values = [nameTrim, imageUrlVal, activeVal, chargeVal, visibilityVal];
    if (modelVal !== undefined) {
      updates.push("model = ?");
      values.push(modelVal);
    }
    values.push(id);
    await query(
      `UPDATE profiles SET ${updates.join(", ")}
       WHERE id = ?`,
      values
    );
    const [row] = await query(
      `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
       WHERE p.id = ?`,
      [id]
    );
    res.json(rowToProfile(row));
  } catch (err) {
    console.error("Profile update error:", err);
    res.status(500).json({ message: "Failed to update profile." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getManageableProfileForMutation(id, req.user);
    if (!existing) {
      return res.status(404).json({ message: "Profile not found." });
    }
    const { refundCredits, ownerId } = getDeleteRefund(existing);
    const isAdmin = req.user?.user_type === "admin" || req.user?.user_type === "superadmin";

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

    if (refundCredits > 0 && !isAdmin && existing.company_id) {
      await createCompanyAdminNotification({
        companyId: existing.company_id,
        title: "Profile deleted",
        message: `${req.user?.username ?? "User"} deleted profile "${existing.name ?? id}". ${refundCredits} credits refunded to profile owner.`,
        meta: { profileId: id, profileName: existing.name, refundCredits, ownerId, actorUserId: req.user?.id },
      });
    }

    res.json({
      ok: true,
      refundCredits: refundCredits || undefined,
      refundedToCurrentUser: refundCredits > 0 && req.user?.id === ownerId,
    });
  } catch (err) {
    console.error("Profile delete error:", err);
    res.status(500).json({ message: "Failed to delete profile." });
  }
});

/**
 * POST /api/profiles/:id/charge
 * Charge (renew) profile with user credits. Deducts profile.charge from user credits,
 * sets profile active and extends expires_at by 1 month.
 */
router.post("/:id/charge", async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userCredits = Number(req.user.credits) || 0;
  const serialNumber = normalizeHex(
    String(req.body?.serialNumber ?? req.query?.serialNumber ?? "").trim()
  );

  try {
    if (!serialNumber) {
      return res.status(400).json({ message: "serialNumber is required." });
    }
    const profile = await getManageableProfileForMutation(id, req.user);
    if (!profile) {
      return res.status(404).json({ message: "Profile not found." });
    }

    const chargeAmount = Number(profile.charge) || 0;
    if (chargeAmount <= 0) {
      return res.status(400).json({ message: "Profile has no charge amount set." });
    }

    if (userCredits < chargeAmount) {
      return res.status(402).json({
        message: `Insufficient credits. This profile costs ${chargeAmount} credits. You have ${userCredits}. Need to top up balance.`,
      });
    }

    const conn = await getConnection();
    try {
      await conn.beginTransaction();
      const [updateUser] = await conn.execute(
        "UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?",
        [chargeAmount, userId, chargeAmount]
      );
      if (updateUser.affectedRows === 0) {
        await conn.rollback();
        return res.status(402).json({
          message: `Insufficient credits. This profile costs ${chargeAmount} credits. Need to top up balance.`,
        });
      }
      // Extend: if expires_at is in the future, add 1 month from it; otherwise from now. Clear expiry_notified_at so we notify again on next expiry.
      await conn.execute(
        `UPDATE profiles
         SET active = 1,
            expires_at = IF(expires_at IS NOT NULL AND expires_at > UTC_TIMESTAMP(), DATE_ADD(expires_at, INTERVAL 1 MONTH), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 MONTH)),
            expiry_notified_at = NULL
         WHERE id = ?`,
        [id]
      );
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const [row] = await query(
      `SELECT p.id, p.user_id, u.username AS owner_username, u.email AS owner_email, p.visibility, COALESCE(p.company_id, u.company_id) AS company_id, t.name AS company_name, p.name, p.image_url, p.model, p.active, p.charge, p.created_at, p.expires_at
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN companies t ON t.id = COALESCE(p.company_id, u.company_id)
       WHERE p.id = ?`,
      [id]
    );
    const encryptedProfile = await rowToProfileEncrypted(row, serialNumber);
    res.json(encryptedProfile);
  } catch (err) {
    console.error("Profile charge error:", err);
    res.status(500).json({ message: "Failed to charge profile." });
  }
});

export default router;
