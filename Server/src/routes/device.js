import { Router } from "express";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import { PythonShell } from "python-shell";
import { query } from "../db.js";
import { canUserSeeProfileByEmail } from "../visibility.js";
import { tryAutoChargeExpiredProfile } from "./profiles.js";

const router = Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const modelScriptPath = path.resolve(__dirname, "../../model.py");

function modelToApi(rowModel) {
  if (rowModel == null) return null;
  const raw = Buffer.isBuffer(rowModel) ? rowModel.toString("utf8") : String(rowModel);
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Keep model as-is: JSON array (512-vector) or object with embedding
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed[0]?.model != null) {
        const firstModel = String(parsed[0].model).trim();
        if (firstModel) return firstModel;
      }
      return trimmed;
    } catch {
      // fall through
    }
  }
  return Buffer.isBuffer(rowModel) ? rowModel.toString("base64") : trimmed;
}

function decodeBase64EmbeddingToVector(base64Value) {
  const buf = Buffer.from(base64Value, "base64");
  if (buf.length !== 512 * 4) return null;
  const aligned = new ArrayBuffer(buf.length);
  new Uint8Array(aligned).set(buf);
  return Array.from(new Float32Array(aligned));
}

function parseModelVector(modelApiValue) {
  if (modelApiValue == null) return null;
  const s = String(modelApiValue).trim();
  if (!s) return null;

  // JSON array form (512-dimension vector)
  if (s.startsWith("[") && s.endsWith("]")) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length >= 512) {
        const numeric = parsed.slice(0, 512).map((n) => Number(n));
        if (numeric.every(Number.isFinite)) return numeric;
      }
    } catch {
      // fall through to base64 decode
    }
  }

  // JSON object form that contains an embedding-like field.
  if (s.startsWith("{") && s.endsWith("}")) {
    try {
      const parsed = JSON.parse(s);
      const candidate = Array.isArray(parsed?.embedding)
        ? parsed.embedding
        : (Array.isArray(parsed?.embeddings) ? parsed.embeddings : null);
      if (Array.isArray(candidate) && candidate.length >= 512) {
        const numeric = candidate.slice(0, 512).map((n) => Number(n));
        if (numeric.every(Number.isFinite)) return numeric;
      }
    } catch {
      // fall through to base64 decode
    }
  }

  // Base64 float32 blob form
  return decodeBase64EmbeddingToVector(s);
}

function parsePythonVectorFromOutput(lines) {
  const listLine = [...(lines ?? [])]
    .reverse()
    .find((line) => {
      const t = String(line ?? "").trim();
      return t.startsWith("[") && t.endsWith("]");
    });

  if (!listLine) {
    throw new Error("Python encryption output did not contain a vector.");
  }

  let parsed;
  try {
    parsed = JSON.parse(String(listLine).trim());
  } catch {
    throw new Error("Python encryption output was not valid JSON list.");
  }

  if (!Array.isArray(parsed) || parsed.length !== 512) {
    throw new Error("Encrypted vector has invalid length.");
  }
  const numeric = parsed.map((n) => Number(n));
  if (!numeric.every(Number.isFinite)) {
    throw new Error("Encrypted vector contains invalid numeric values.");
  }
  return numeric;
}

async function encryptModelForEmail(vector, email) {
  const args = ["--mode", "enc", "--id", email, "--vector", ...vector.map((n) => String(n))];
  // Windows typically has `python`; Unix has `python3`. Override with PYTHON_PATH.
  const pythonPath = process.env.PYTHON_PATH || (process.platform === "win32" ? "python" : "python3");
  console.log("[Device profile] PythonShell.run start", { script: modelScriptPath, pythonPath });
  const lines = await PythonShell.run(modelScriptPath, {
    mode: "text",
    pythonPath,
    args,
  });
  console.log("[Device profile] PythonShell.run done", { lineCount: lines?.length ?? 0 });
  return parsePythonVectorFromOutput(lines);
}

/**
 * POST /api/device/profiles/list
 * Body: { email: "user@example.com", password: "..." }
 * Sign-in with email/password; returns user info and team profiles visible to this user.
 * Visibility: "all" = visible to everyone; otherwise profile.visibility is a list of user emails (or IDs).
 * Response: { user: { id, email, username, ... }, profiles: [{ id, name, photo, active, expires_at }] }
 */
router.post("/profiles/list", async (req, res) => {
  try {
    const email = (req.body?.email ?? "").toString().trim().toLowerCase();
    const password = req.body?.password;
    if (!email || password == null || (typeof password !== "string" && typeof password !== "number")) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const [userRow] = await query(
      `SELECT u.id, u.email, u.username, u.password_hash, u.credits, u.company_id, COALESCE(u.user_type, 'customer') AS user_type, COALESCE(u.status, 'active') AS status
       FROM users u
       WHERE u.email = ?`,
      [email]
    );

    if (!userRow || !(await bcrypt.compare(String(password), userRow.password_hash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (userRow.user_type === "customer" && userRow.status !== "active") {
      return res.status(403).json({ message: "Your account is pending approval. Please contact your admin." });
    }

    // Team profiles: same company as user, or owned by user. Then filter by visibility (all vs email list).
    const profileRows = await query(
      `SELECT p.id, p.name, p.image_url, p.active, p.expires_at, p.visibility, p.user_id, p.company_id, COALESCE(p.charge, 0) AS charge
       FROM profiles p
       WHERE p.user_id = ? OR (p.company_id IS NOT NULL AND p.company_id = ?)
       ORDER BY p.id DESC`,
      [userRow.id, userRow.company_id ?? ""]
    );

    const visible = profileRows.filter((row) =>
      canUserSeeProfileByEmail(row, email, userRow.id)
    );

    // Auto-charge expired profiles when owner has enough credits; otherwise notify and keep expired
    for (let i = 0; i < visible.length; i++) {
      const r = visible[i];
      const exp = r.expires_at ? new Date(r.expires_at) : null;
      if (exp && exp <= new Date() && (Number(r.charge) || 0) > 0) {
        const { updatedRow } = await tryAutoChargeExpiredProfile(r);
        visible[i] = updatedRow;
      }
    }

    const now = new Date();
    const profiles = visible.map((row) => {
      const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
      const isExpired = expiresAt && now > expiresAt;
      return {
        id: row.id,
        name: row.name,
        photo: row.image_url ?? null,
        active: Boolean(row.active) && !isExpired,
        expires_at: row.expires_at ?? null,
      };
    });

    const user = {
      id: userRow.id,
      email: userRow.email,
      username: userRow.username ?? "",
      credits: userRow.credits ?? 0,
      user_type: userRow.user_type,
    };

    res.json({ user, profiles });
  } catch (err) {
    console.error("Device profiles list error:", err);
    res.status(500).json({ message: "Failed to sign in or load profiles." });
  }
});

/**
 * POST /api/device/profile
 * Body: { email: "user@example.com", profileId: "uuid" }
 * Returns one profile with full model data. profileId is required.
 * Profile must belong to the user identified by email. Encryption uses email as device id.
 */
router.post("/profile", async (req, res) => {
  try {
    const email = (req.body?.email ?? "").toString().trim().toLowerCase();
    const profileId = (req.body?.profileId ?? "").toString().trim();
    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }
    if (!profileId) {
      return res.status(400).json({ message: "Profile ID is required." });
    }

    const [userRow] = await query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    if (!userRow) {
      return res.status(403).json({ message: "User not found." });
    }

    // Profile must belong to this user
    const [row] = await query(
      `SELECT p.id, p.name, p.image_url, p.active, p.charge, p.created_at, p.expires_at, p.model
       FROM profiles p
       WHERE p.id = ? AND p.user_id = ?
       LIMIT 1`,
      [profileId, userRow.id]
    );

    if (!row) {
      return res.status(404).json({ message: "Profile not found." });
    }

    const now = new Date();
    const expiresAt = row.expires_at ? new Date(row.expires_at) : null;
    const isExpired = expiresAt && now > expiresAt;
    const active = Boolean(row.active) && !isExpired;
    const modelApi = modelToApi(row.model);
    let modelVector = null;
    if (modelApi != null) {
      const vector = parseModelVector(modelApi);
      if (!vector) {
        throw new Error("Profile model is not a valid 512-vector.");
      }
      const pythonStart = Date.now();
      console.log("[Device profile] Before Python encrypt", {
        profileId,
        email: email.replace(/(.{2}).*@(.*)/, "$1…@$2"),
        scriptPath: modelScriptPath,
      });
      try {
        modelVector = await encryptModelForEmail(vector, email);
        const ms = Date.now() - pythonStart;
        console.log("[Device profile] After Python encrypt: success", { profileId, ms: `${ms}ms` });
      } catch (pythonErr) {
        const ms = Date.now() - pythonStart;
        console.error("[Device profile] After Python encrypt: failed", {
          profileId,
          ms: `${ms}ms`,
          error: pythonErr?.message ?? String(pythonErr),
        });
        throw pythonErr;
      }
    }

    // Return model as 512-number array (same format as stored), not as Buffer
    const profile = active
      ? { model: modelVector }
      : { model: null };

    res.json({ profile });
  } catch (err) {
    console.error("Device profile error:", err?.message ?? err);
    res.status(500).json({ message: "Failed to load profile(s)." });
  }
});

export default router;
