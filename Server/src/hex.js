/**
 * Serial and license numbers are stored and shown in hex style (e.g. A83D23...).
 * Normalize: strip 0x prefix and non-hex chars, output uppercase.
 */
function normalizeHex(value) {
  if (value == null || typeof value !== "string") return "";
  const s = value.trim().replace(/^0x/i, "").replace(/[^0-9A-Fa-f]/g, "");
  return s.toUpperCase();
}

export { normalizeHex };
