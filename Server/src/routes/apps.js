import { Router } from "express";
import { randomUUID } from "crypto";
import { query } from "../db.js";
import { authMiddleware } from "../auth.js";
import { normalizeHex } from "../hex.js";
import { canUserSeeProfile } from "../visibility.js";
import { signSerialNumber } from "../licenseSign.js";
import { errorJson } from "../errorResponse.js";

const router = Router();
router.use(authMiddleware);

/** License is stored as base64 signature; return as-is (do not normalizeHex). */
function formatLicense(val) {
  if (val == null || String(val).trim() === "") return null;
  return String(val).trim();
}

function rowToApp(row) {
  return {
    id: row.id,
    userId: row.user_id,
    serverId: row.server_id ?? null,
    name: row.name,
    serialNumber: normalizeHex(row.serial_number ?? ""),
    licenseNumber: formatLicense(row.license_number),
    licensed: Boolean(row.licensed),
    createdAt: row.created_at,
    profileCount: Number(row.profile_count ?? 0),
    username: row.username ?? undefined,
    userEmail: row.user_email ?? undefined,
  };
}

function isMissingAppRelationTableError(err) {
  if (!err || err.code !== "ER_NO_SUCH_TABLE") return false;
  const sql = String(err.sql || "").toLowerCase();
  return sql.includes("server_apps") || sql.includes("app_profiles");
}

function canManageCompanyResources(user) {
  return user?.user_type === "admin" || user?.user_type === "superadmin";
}

async function getAssignableUser(actor, targetUserId) {
  const targetId = (targetUserId ?? "").toString().trim();
  if (!targetId) return null;
  const [target] = await query(
    `SELECT id, company_id, COALESCE(status, 'active') AS status, COALESCE(user_type, 'customer') AS user_type
     FROM users
     WHERE id = ?`,
    [targetId]
  );
  if (!target) return null;
  if (actor?.user_type === "superadmin") return target;
  if (actor?.user_type !== "admin") {
    return target.id === actor?.id ? target : null;
  }
  if (!actor?.company_id || target.company_id !== actor.company_id) return null;
  if (target.status !== "active") return null;
  return target;
}

async function getAssignableServer(actor, ownerUserId, serverId) {
  const targetServerId = (serverId ?? "").toString().trim();
  if (!targetServerId) return null;
  if (actor?.user_type === "superadmin") {
    const [server] = await query("SELECT id FROM servers WHERE id = ?", [targetServerId]);
    return server ?? null;
  }
  if (canManageCompanyResources(actor) && actor?.company_id) {
    const [server] = await query(
      `SELECT s.id
       FROM servers s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?
         AND (s.user_id = ? OR u.company_id = ?)`,
      [targetServerId, actor.id, actor.company_id]
    );
    return server ?? null;
  }
  const [server] = await query("SELECT id FROM servers WHERE id = ? AND user_id = ?", [targetServerId, ownerUserId]);
  return server ?? null;
}

async function getManageableApp(appId, user) {
  const isCompanyAdmin = canManageCompanyResources(user);
  if (user?.user_type === "superadmin") {
    const [app] = await query(
      `SELECT a.id, a.user_id, a.name, u.username, u.email, u.company_id
       FROM apps a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = ?`,
      [appId]
    );
    return app ?? null;
  }
  if (isCompanyAdmin && user?.company_id) {
    const [app] = await query(
      `SELECT a.id, a.user_id, a.name, u.username, u.email, u.company_id
       FROM apps a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = ?
         AND (a.user_id = ? OR u.company_id = ?)`,
      [appId, user.id, user.company_id]
    );
    return app ?? null;
  }
  const [app] = await query(
    `SELECT a.id, a.user_id, a.name, u.username, u.email, u.company_id
     FROM apps a
     JOIN users u ON u.id = a.user_id
     WHERE a.id = ? AND a.user_id = ?`,
    [appId, user.id]
  );
  return app ?? null;
}

async function notifyCompanyAdminsAboutAppProfileAction({
  actor,
  app,
  actionTitle,
  actionMessage,
  meta,
}) {
  const companyId = app?.company_id ?? actor?.company_id ?? null;
  if (!companyId) return;
  await query(
    "INSERT INTO admin_notifications (id, type, title, message, `read`, audience, company_id, meta) VALUES (?, 'info', ?, ?, 0, 'admin', ?, ?)",
    [randomUUID(), actionTitle, actionMessage, companyId, JSON.stringify(meta)]
  );
}

/** GET / - list current user's apps */
router.get("/", async (req, res) => {
  console.log("[apps] GET / start userId=", req.user?.id);
  try {
    const isCompanyAdmin = canManageCompanyResources(req.user);
    const isSuperadmin = req.user?.user_type === "superadmin";
    let rows = [];
    if (isSuperadmin) {
      rows = await query(
        `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
          (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
          (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count,
          u.username AS username,
          u.email AS user_email
         FROM apps a
         JOIN users u ON u.id = a.user_id
         ORDER BY a.created_at DESC`
      );
    } else if (isCompanyAdmin && req.user.company_id) {
      rows = await query(
        `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
          (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
          (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count,
          u.username AS username,
          u.email AS user_email
         FROM apps a
         JOIN users u ON u.id = a.user_id
         WHERE a.user_id = ? OR u.company_id = ?
         ORDER BY a.created_at DESC`,
        [req.user.id, req.user.company_id]
      );
    } else {
      rows = await query(
        `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
          (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
          (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count,
          u.username AS username,
          u.email AS user_email
         FROM apps a
         JOIN users u ON u.id = a.user_id
         WHERE a.user_id = ?
         ORDER BY a.created_at DESC`,
        [req.user.id]
      );
    }
    res.json({ apps: rows.map(rowToApp) });
  } catch (err) {
    if (isMissingAppRelationTableError(err)) {
      try {
        const isCompanyAdmin = canManageCompanyResources(req.user);
        const isSuperadmin = req.user?.user_type === "superadmin";
        let rows = [];
        if (isSuperadmin) {
          rows = await query(
            `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
              NULL AS server_id,
              0 AS profile_count,
              u.username AS username,
              u.email AS user_email
             FROM apps a
             JOIN users u ON u.id = a.user_id
             ORDER BY a.created_at DESC`
          );
        } else if (isCompanyAdmin && req.user.company_id) {
          rows = await query(
            `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
              NULL AS server_id,
              0 AS profile_count,
              u.username AS username,
              u.email AS user_email
             FROM apps a
             JOIN users u ON u.id = a.user_id
             WHERE a.user_id = ? OR u.company_id = ?
             ORDER BY a.created_at DESC`,
            [req.user.id, req.user.company_id]
          );
        } else {
          rows = await query(
            `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
              NULL AS server_id,
              0 AS profile_count,
              u.username AS username,
              u.email AS user_email
             FROM apps a
             JOIN users u ON u.id = a.user_id
             WHERE a.user_id = ?
             ORDER BY a.created_at DESC`,
            [req.user.id]
          );
        }
        return res.json({ apps: rows.map(rowToApp) });
      } catch (fallbackErr) {
        console.error("Apps list fallback error:", fallbackErr);
      }
    }
    console.error("Apps list error:", err);
    res.status(500).json(errorJson("Failed to load apps.", err));
  }
});

/** POST / - create app */
router.post("/", async (req, res) => {
  try {
    const { name, serialNumber, serverId, userId } = req.body || {};
    const nameTrim = (name || "").trim() || "App";
    const serialTrim = normalizeHex(String(serialNumber ?? "").trim());
    if (!serialTrim) {
      return res.status(400).json({ message: "Serial number is required." });
    }
    const licenseSignature = signSerialNumber(serialTrim);
    const licenseTrim = licenseSignature != null ? licenseSignature : null;
    const licensedVal = licenseTrim ? 1 : 0;
    const serverIdVal = (serverId ?? "").toString().trim() || null;
    const ownerUserId = (userId ?? req.user.id).toString().trim() || req.user.id;
    const owner = await getAssignableUser(req.user, ownerUserId);
    if (!owner) {
      return res.status(403).json({ message: "You can only create apps for active members of your company." });
    }
    const id = randomUUID();
    if (serverIdVal) {
      const server = await getAssignableServer(req.user, owner.id, serverIdVal);
      if (!server) return res.status(400).json({ message: "Server not found." });
    }
    await query(
      "INSERT INTO apps (id, user_id, name, serial_number, license_number, licensed) VALUES (?, ?, ?, ?, ?, ?)",
      [id, owner.id, nameTrim, serialTrim, licenseTrim, licensedVal]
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
    res.status(201).json(rowToApp(row));
  } catch (err) {
    console.error("App create error:", err);
    const code = err?.code;
    const msg =
      code === "ER_DUP_ENTRY"
        ? "An app with this serial number already exists."
        : code === "ER_NO_REFERENCED_ROW_2" || code === "ER_NO_REFERENCED_ROW"
          ? "Invalid server or owner."
          : "Failed to create app.";
    res.status(code === "ER_DUP_ENTRY" || code === "ER_NO_REFERENCED_ROW_2" || code === "ER_NO_REFERENCED_ROW" ? 400 : 500).json(errorJson(msg, err));
  }
});

/** PUT /:id - update app */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, serialNumber, licenseNumber, licensed, serverId, userId } = req.body || {};
    const existing = await getManageableApp(id, req.user);
    if (!existing) {
      return res.status(404).json({ message: "App not found." });
    }
    const nameTrim = name != null ? String(name).trim() : undefined;
    const serialTrim = serialNumber != null ? normalizeHex(serialNumber) : undefined;
    const licenseTrim = licenseNumber !== undefined ? (licenseNumber == null ? null : normalizeHex(licenseNumber) || null) : undefined;
    const licensedVal = licensed === true || licensed === 1 ? 1 : licensed === false || licensed === 0 ? 0 : undefined;
    let targetOwnerId = existing.user_id;
    if (userId !== undefined) {
      const owner = await getAssignableUser(req.user, userId);
      if (!owner) {
        return res.status(403).json({ message: "You can only allocate apps to active members of your company." });
      }
      targetOwnerId = owner.id;
    }
    let serverIdVal = undefined;
    const ownershipChanged = targetOwnerId !== existing.user_id;
    if (ownershipChanged && serverId === undefined) {
      // Clear server allocation when owner changes unless caller provided a server.
      serverIdVal = null;
    }
    if (serverId !== undefined) {
      serverIdVal = (serverId ?? "").toString().trim() || null;
      if (serverIdVal) {
        const server = await getAssignableServer(req.user, targetOwnerId, serverIdVal);
        if (!server) return res.status(400).json({ message: "Server not found." });
      }
    }
    const updates = [];
    const values = [];
    if (userId !== undefined) {
      updates.push("user_id = ?");
      values.push(targetOwnerId);
    }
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
    res.json(rowToApp(row));
  } catch (err) {
    console.error("App update error:", err);
    res.status(500).json(errorJson("Failed to update app.", err));
  }
});

/** DELETE /:id */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getManageableApp(id, req.user);
    if (!existing) {
      return res.status(404).json({ message: "App not found." });
    }
    await query("DELETE FROM apps WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("App delete error:", err);
    res.status(500).json(errorJson("Failed to delete app.", err));
  }
});

/** POST /:id/profiles - add existing profiles to this app */
router.post("/:id/profiles", async (req, res) => {
  try {
    const { id } = req.params;
    const { profileIds } = req.body || {};
    const existing = await getManageableApp(id, req.user);
    if (!existing) {
      return res.status(404).json({ message: "App not found." });
    }
    const list = Array.isArray(profileIds) ? profileIds.filter((p) => typeof p === "string" && p.trim()) : [];
    let linkedCount = 0;
    for (const profileId of list) {
      const [profileRow] = await query(
        `SELECT p.id, p.user_id, p.visibility
         FROM profiles p
         JOIN users u ON u.id = p.user_id
         WHERE p.id = ?
           AND (p.user_id = ? OR (? IS NOT NULL AND u.company_id = ?))`,
        [profileId, req.user.id, req.user.company_id ?? null, req.user.company_id ?? null]
      );
      const profile = profileRow?.[0];
      if (!profile || !canUserSeeProfile(profile, req.user.id)) continue;
      await query("DELETE FROM app_profiles WHERE profile_id = ?", [profileId]);
      await query("INSERT IGNORE INTO app_profiles (app_id, profile_id) VALUES (?, ?)", [id, profileId]);
      linkedCount += 1;
    }
    if (linkedCount > 0) {
      await notifyCompanyAdminsAboutAppProfileAction({
        actor: req.user,
        app: existing,
        actionTitle: "Profiles linked to app",
        actionMessage: `${req.user.username} linked ${linkedCount} profile${linkedCount === 1 ? "" : "s"} to app "${existing.name ?? id}".`,
        meta: {
          appId: id,
          appName: existing.name ?? null,
          actorUserId: req.user.id,
          actorUsername: req.user.username,
          linkedCount,
        },
      });
    }
    const [row] = await query(
      `SELECT a.id, a.user_id, a.name, a.serial_number, a.license_number, a.licensed, a.created_at,
        (SELECT sa.server_id FROM server_apps sa WHERE sa.app_id = a.id LIMIT 1) AS server_id,
        (SELECT COUNT(*) FROM app_profiles ap WHERE ap.app_id = a.id) AS profile_count
       FROM apps a WHERE a.id = ?`,
      [id]
    );
    res.json(rowToApp(row));
  } catch (err) {
    console.error("App add profiles error:", err);
    res.status(500).json(errorJson("Failed to add profiles to app.", err));
  }
});

/** DELETE /:id/profiles/:profileId - remove profile from this app */
router.delete("/:id/profiles/:profileId", async (req, res) => {
  try {
    const { id: appId, profileId } = req.params;
    const app = await getManageableApp(appId, req.user);
    if (!app) {
      return res.status(404).json({ message: "App not found." });
    }
    const [profileRows] = await query(
      `SELECT p.id, p.user_id, p.visibility
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       JOIN app_profiles ap ON ap.profile_id = p.id AND ap.app_id = ?
       WHERE p.id = ?
         AND (p.user_id = ? OR (? IS NOT NULL AND u.company_id = ?))`,
      [appId, profileId, req.user.id, req.user.company_id ?? null, req.user.company_id ?? null]
    );
    const profile = profileRows?.[0];
    if (!profile || !canUserSeeProfile(profile, req.user.id)) {
      return res.status(404).json({ message: "Profile not found in this app." });
    }
    await query("DELETE FROM app_profiles WHERE app_id = ? AND profile_id = ?", [appId, profileId]);
    await notifyCompanyAdminsAboutAppProfileAction({
      actor: req.user,
      app,
      actionTitle: "Profile removed from app",
      actionMessage: `${req.user.username} removed a profile from app "${app.name ?? appId}".`,
      meta: {
        appId,
        appName: app.name ?? null,
        profileId,
        actorUserId: req.user.id,
        actorUsername: req.user.username,
      },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("App remove profile error:", err);
    res.status(500).json(errorJson("Failed to remove profile from app.", err));
  }
});

export default router;
