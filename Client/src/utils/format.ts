/** Download license string as a file (license.lic). */
export function downloadLicense(licenseNumber: string): void {
  const blob = new Blob([licenseNumber], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "license.lic";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Short display for long license (e.g. base64 signature). Returns first maxLen chars + "…" or the full string if shorter. */
export function formatLicenseDisplay(license: string | null | undefined, maxLen = 24): string {
  if (license == null || typeof license !== "string") return "—";
  const s = license.trim();
  if (!s) return "—";
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen) + "…";
}

/** Truncated serial for display: first head chars + "..." + last tail chars, or full string if short. */
export function formatShortSerial(serial: string | null | undefined, head = 20, tail = 20): string {
  if (serial == null || typeof serial !== "string") return "—";
  const s = serial.trim();
  if (!s) return "—";
  if (s.length <= head + tail) return s;
  return s.slice(0, head) + "..." + s.slice(-tail);
}

/** Format ISO date string to ISO 8601 (e.g. 2026-03-09T14:30:00.000Z) for display. */
export function formatToISO(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toISOString();
  } catch {
    return iso;
  }
}

/** Format ISO date string to "YYYY-MM-DD HH:mm" (24-hour). Use for all UI date+time display. */
export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    const h = d.getHours().toString().padStart(2, "0");
    const min = d.getMinutes().toString().padStart(2, "0");
    return `${y}-${m}-${day} ${h}:${min}`;
  } catch {
    return iso;
  }
}

/** Format ISO date string to "YYYY-MM-DD". Use for date-only display. */
export function formatEventDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    return `${y}-${m}-${day}`;
  } catch {
    return iso;
  }
}

/** Alias for date-only display: "YYYY-MM-DD". */
export const formatDate = formatEventDate;

/** Format ISO date string to "HH:mm" (24-hour). */
export function formatEventTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const h = d.getHours().toString().padStart(2, "0");
    const min = d.getMinutes().toString().padStart(2, "0");
    return `${h}:${min}`;
  } catch {
    return iso;
  }
}

export function formatEventDateTime(iso: string): string {
  return formatDateTime(iso);
}

/** Format draw date for display. Use drawn=true when the draw has happened, false for scheduled. */
export function formatDrawOrDrawnDate(iso: string, drawn: boolean): string {
  try {
    const prefix = drawn ? "Drawn" : "Draw";
    return `${prefix} ${formatDateTime(iso)}`;
  } catch {
    return iso;
  }
}

/** @deprecated Use formatDrawOrDrawnDate(iso, true) for "Drawn ..." */
export function formatDrawnDate(iso: string): string {
  return formatDrawOrDrawnDate(iso, true);
}

/** Format drawn-at timestamp for UI: "YYYY-MM-DD HH:mm". */
export function formatDrawnAt(iso: string): string {
  return formatDateTime(iso);
}

export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number } | null;

export function getCountdownTo(targetIso: string): CountdownParts {
  try {
    const target = new Date(targetIso).getTime();
    if (Number.isNaN(target)) return null;
    const now = Date.now();
    const diff = Math.max(0, target - now);
    if (diff === 0) return null;
    const seconds = Math.floor((diff / 1000) % 60);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    return { days, hours, minutes, seconds };
  } catch {
    return null;
  }
}
