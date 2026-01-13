/**
 * Profile visibility: "all" (default, visible to all team) or list of user IDs (visible to selected + owner).
 * Stored in DB as: 'all' or JSON array string '["id1","id2"]'. Owner is always included when saving a list.
 */

/**
 * Parse raw DB visibility value to API shape: "all" | string[].
 */
export function parseVisibility(raw) {
  const v = raw == null ? "" : String(raw).trim();
  if (v === "" || v === "all") return "all";
  if (v === "public" || v === "private") return "all"; // legacy
  try {
    const arr = JSON.parse(v);
    if (Array.isArray(arr)) {
      const ids = arr.filter((id) => typeof id === "string" && id.trim()).map((id) => id.trim());
      return ids.length === 0 ? "all" : ids;
    }
  } catch {
    // ignore
  }
  return "all";
}

/**
 * Normalize request body visibility to DB value. ownerId is profile owner (always included when saving a list).
 * value: "all" | string[] | legacy "public" | "private".
 */
export function normalizeVisibility(value, ownerId) {
  if (value === "all" || value == null) return "all";
  if (typeof value === "string") {
    const s = value.trim().toLowerCase();
    if (s === "all" || s === "public") return "all";
    if (s === "private") return ownerId ? JSON.stringify([ownerId]) : "all";
  }
  if (Array.isArray(value)) {
    const ids = [...new Set(value.map((id) => String(id).trim()).filter(Boolean))];
    if (ownerId && !ids.includes(ownerId)) ids.push(ownerId);
    return ids.length === 0 ? "all" : JSON.stringify(ids.sort());
  }
  return "all";
}

/**
 * Whether a user can see a profile (for list filtering). row has .visibility (raw) and .user_id (owner).
 */
export function canUserSeeProfile(row, userId) {
  if (!userId) return false;
  if (row.user_id === userId) return true;
  const v = parseVisibility(row.visibility);
  if (v === "all") return true;
  return Array.isArray(v) && v.includes(userId);
}

/**
 * Whether a user can see a profile by email (for device/team list).
 * Visibility: "all" = visible to everyone; otherwise JSON array of user emails (or IDs).
 * Owner always sees the profile.
 */
export function canUserSeeProfileByEmail(row, userEmail, userId) {
  if (!row) return false;
  const email = typeof userEmail === "string" ? userEmail.trim().toLowerCase() : "";
  if (row.user_id === userId) return true;
  const v = parseVisibility(row.visibility);
  if (v === "all") return true;
  if (!Array.isArray(v) || v.length === 0) return false;
  return v.some((entry) => {
    const s = String(entry).trim().toLowerCase();
    return s === email || s === userId;
  });
}
