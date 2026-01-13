import { Router } from "express";
import { randomUUID } from "crypto";
import { query } from "../db.js";
import { authMiddleware } from "../auth.js";
import { normalizeHex } from "../hex.js";
import { signSerialNumber } from "../licenseSign.js";
import { errorJson } from "../errorResponse.js";

const router = Router();
router.use(authMiddleware);

/** License is stored as base64 signature; return as-is (do not normalizeHex). */
function formatLicense(val) {
  if (val == null || String(val).trim() === "") return null;
  return String(val).trim();
}

function rowToServer(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    serialNumber: normalizeHex(row.serial_number),
    licenseNumber: formatLicense(row.license_number),
    licensed: Boolean(row.licensed),
    createdAt: row.created_at,
    appCount: Number(row.app_count ?? 0),
    profileCount: Number(row.profile_count ?? 0),
  };
}

function isMissingServerRelationTableError(err) {
  if (!err || err.code !== "ER_NO_SUCH_TABLE") return false;
  const sql = String(err.sql || "").toLowerCase();
  return sql.includes("server_apps") || sql.includes("app_profiles");
}

router.get("/", async (req, res) => {
  console.log("[servers] GET / start userId=", req.user?.id);
  try {
    const isCompanyAdmin = req.user?.user_type === "admin" || req.user?.user_type === "superadmin";
    let rows = [];
    if (req.user?.user_type === "superadmin") {
      rows = await query(
        `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at,
         (SELECT COUNT(*) FROM server_apps sa WHERE sa.server_id = s.id) AS app_count,
         (SELECT COUNT(*) FROM app_profiles ap JOIN server_apps sa ON sa.app_id = ap.app_id WHERE sa.server_id = s.id) AS profile_count
         FROM servers s
         ORDER BY s.created_at DESC`
      );
    } else if (isCompanyAdmin && req.user.company_id) {
      rows = await query(
        `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at,
         (SELECT COUNT(*) FROM server_apps sa WHERE sa.server_id = s.id) AS app_count,
         (SELECT COUNT(*) FROM app_profiles ap JOIN server_apps sa ON sa.app_id = ap.app_id WHERE sa.server_id = s.id) AS profile_count
         FROM servers s
         JOIN users u ON u.id = s.user_id
         WHERE s.user_id = ? OR u.company_id = ?
         ORDER BY s.created_at DESC`,
        [req.user.id, req.user.company_id]
      );
    } else {
      rows = await query(
        `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at,
         (SELECT COUNT(*) FROM server_apps sa WHERE sa.server_id = s.id) AS app_count,
         (SELECT COUNT(*) FROM app_profiles ap JOIN server_apps sa ON sa.app_id = ap.app_id WHERE sa.server_id = s.id) AS profile_count
         FROM servers s
         WHERE s.user_id = ?
         ORDER BY s.created_at DESC`,
        [req.user.id]
      );
    }
    res.json({ servers: rows.map(rowToServer) });
  } catch (err) {
    if (isMissingServerRelationTableError(err)) {
      try {
        const isCompanyAdmin = req.user?.user_type === "admin" || req.user?.user_type === "superadmin";
        let rows = [];
        if (req.user?.user_type === "superadmin") {
          rows = await query(
            `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at
             FROM servers s
             ORDER BY s.created_at DESC`
          );
        } else if (isCompanyAdmin && req.user.company_id) {
          rows = await query(
            `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at
             FROM servers s
             JOIN users u ON u.id = s.user_id
             WHERE s.user_id = ? OR u.company_id = ?
             ORDER BY s.created_at DESC`,
            [req.user.id, req.user.company_id]
          );
        } else {
          rows = await query(
            `SELECT s.id, s.user_id, s.name, s.serial_number, s.license_number, s.licensed, s.created_at
             FROM servers s
             WHERE s.user_id = ?
             ORDER BY s.created_at DESC`,
            [req.user.id]
          );
        }
        return res.json({ servers: rows.map(rowToServer) });
      } catch (fallbackErr) {
        console.error("Servers list fallback error:", fallbackErr);
      }
    }
    console.error("Servers list error:", err);
    res.status(500).json(errorJson("Failed to load servers.", err));
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, serialNumber } = req.body || {};
    const nameTrim = (name || "").trim();
    const serialTrim = normalizeHex(String(serialNumber ?? "").trim());
    if (!nameTrim) {
      return res.status(400).json({ message: "Server name is required." });
    }
    if (!serialTrim) {
      return res.status(400).json({ message: "Serial number is required." });
    }
    const licenseSignature = signSerialNumber(serialTrim);
    const licenseTrim = licenseSignature != null ? licenseSignature : null;
    const licensedVal = licenseTrim ? 1 : 0;
    const id = randomUUID();
    await query(
      "INSERT INTO servers (id, user_id, name, serial_number, license_number, licensed) VALUES (?, ?, ?, ?, ?, ?)",
      [id, req.user.id, nameTrim, serialTrim, licenseTrim, licensedVal]
    );
    const [row] = await query(
      "SELECT id, user_id, name, serial_number, license_number, licensed, created_at FROM servers WHERE id = ?",
      [id]
    );
    if (!row) {
      return res.status(500).json(errorJson("Failed to create server.", null));
    }
    res.status(201).json(rowToServer(row));
  } catch (err) {
    console.error("Server create error:", err);
    const code = err?.code;
    const msg = code === "ER_DUP_ENTRY" ? "A server with this serial number already exists." : "Failed to create server.";
    res.status(code === "ER_DUP_ENTRY" ? 400 : 500).json(errorJson(msg, err));
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, serialNumber, licenseNumber, licensed } = req.body || {};
    const nameTrim = typeof name === "string" ? name.trim() : "";
    const serialTrim = normalizeHex(serialNumber != null ? serialNumber : "");
    const licenseTrim =
      licenseNumber !== undefined ? (licenseNumber == null ? null : normalizeHex(licenseNumber) || null) : undefined;
    const licensedVal =
      licensed === true || licensed === 1 ? 1 : licensed === false || licensed === 0 ? 0 : undefined;
    if (!nameTrim) {
      return res.status(400).json({ message: "Server name is required." });
    }
    if (!serialTrim) {
      return res.status(400).json({ message: "Serial number is required." });
    }
    const [existing] = await query(
      "SELECT id, user_id FROM servers WHERE id = ?",
      [id]
    );
    if (!existing || existing.user_id !== req.user.id) {
      return res.status(404).json({ message: "Server not found." });
    }
    const updates = ["name = ?", "serial_number = ?"];
    const values = [nameTrim, serialTrim];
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
    values.push(id, req.user.id);
    await query(`UPDATE servers SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`, values);
    const [row] = await query(
      "SELECT id, user_id, name, serial_number, license_number, licensed, created_at FROM servers WHERE id = ?",
      [id]
    );
    res.json(rowToServer(row));
  } catch (err) {
    console.error("Server update error:", err);
    res.status(500).json(errorJson("Failed to update server.", err));
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await query(
      "SELECT id, user_id FROM servers WHERE id = ?",
      [id]
    );
    if (!existing || existing.user_id !== req.user.id) {
      return res.status(404).json({ message: "Server not found." });
    }
    await query("DELETE FROM servers WHERE id = ? AND user_id = ?", [id, req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error("Server delete error:", err);
    res.status(500).json(errorJson("Failed to delete server.", err));
  }
});

export default router;
