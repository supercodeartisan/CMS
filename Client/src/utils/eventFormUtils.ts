export function parseDuration(s: string): { h: number; m: number } {
  const match = s.match(/^(\d+)h\s*(\d+)m$/i) || s.match(/^(\d+)h$/i) || s.match(/^(\d+)m$/i);
  if (!match) return { h: 0, m: 0 };
  if (match[2] != null) return { h: parseInt(match[1], 10) || 0, m: parseInt(match[2], 10) || 0 };
  if (s.includes("h")) return { h: parseInt(match[1], 10) || 0, m: 0 };
  return { h: 0, m: parseInt(match[1], 10) || 0 };
}

export function formatDuration(h: number, m: number): string {
  if (h === 0 && m === 0) return "0h 0m";
  return `${h}h ${m}m`.trim();
}

/** Format date for UI display: "YYYY-MM-DD". */
export function formatDisplayDate(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function toLocalYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const da = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${da}`;
}

/** Parse "YYYY-MM-DD" string to local date parts. Returns null if not in that format. */
export function parseEventDateToLocal(eventDate: string): { year: number; month: number; day: number } | null {
  const trimmed = eventDate.trim();
  const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatDisplayTime(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const h = parseInt(hStr ?? "0", 10);
  const m = parseInt(mStr ?? "0", 10);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${period}`;
}

export function toTime24(display: string): string {
  const match = display.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "14:00";
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (match[3].toUpperCase() === "PM" && h < 12) h += 12;
  if (match[3].toUpperCase() === "AM" && h === 12) h = 0;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

/** Compute duration string from scheduledAt and endsAt ISO strings */
export function durationFromSchedule(scheduledAt?: string, endsAt?: string): string {
  if (!scheduledAt || !endsAt) return "3h 45m";
  const start = new Date(scheduledAt).getTime();
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return "3h 45m";
  const totalMins = Math.round((end - start) / (60 * 1000));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return formatDuration(h, m);
}
