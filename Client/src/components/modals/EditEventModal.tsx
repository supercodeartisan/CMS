import { useState, useMemo, useRef, useEffect } from "react";
import slugify from "slugify";
import type { Event } from "../../global.d.ts";
import {
  formatDisplayDate,
  formatDisplayTime,
  toTime24,
  toLocalYYYYMMDD,
  parseEventDateToLocal,
} from "../../utils/eventFormUtils";
import { Field } from "../ui/Field";
import { IconClipboard, IconCalendar, IconClock, IconMapPin, IconLink } from "../ui/Icons";

const JOIN_URL_BASE = "http://draw.aspirefundraising.com.au/event";

export type UpdateEventPayload = {
  name: string;
  slug?: string;
  description?: string;
  location?: string;
  scheduledAt?: string;
  endsAt?: string;
  status?: "active" | "inactive";
};

type EditEventModalProps = {
  event: Event | null;
  onClose: () => void;
  onSave: (payload: UpdateEventPayload) => void;
  isSaving: boolean;
};

export function EditEventModal({ event, onClose, onSave, isSaving }: EditEventModalProps) {
  const [eventName, setEventName] = useState(event?.name ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [eventDate, setEventDate] = useState(() =>
    event?.scheduledAt ? formatDisplayDate(new Date(event.scheduledAt)) : formatDisplayDate(new Date())
  );
  const [eventTime, setEventTime] = useState(() =>
    event?.scheduledAt ? formatDisplayTime(new Date(event.scheduledAt).toTimeString().slice(0, 5)) : "02:00 PM"
  );
  const [location, setLocation] = useState(event?.location ?? "");
  const [slug, setSlug] = useState(event?.slug ?? "");
  const [status, setStatus] = useState<"active" | "inactive">((event?.status as "active" | "inactive") ?? "active");
  const slugUserEdited = useRef(false);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (slugUserEdited.current) return;
    const generated = slugify(eventName.trim(), { lower: true, strict: true }) || "";
    setSlug(generated);
  }, [eventName]);

  useEffect(() => {
    if (!event) return;
    const generated = slugify(event.name.trim(), { lower: true, strict: true }) || "";
    slugUserEdited.current = (event.slug ?? "") !== generated;
    setEventName(event.name);
    setDescription(event.description ?? "");
    setEventDate(
      event.scheduledAt ? formatDisplayDate(new Date(event.scheduledAt)) : formatDisplayDate(new Date())
    );
    setEventTime(
      event.scheduledAt
        ? formatDisplayTime(new Date(event.scheduledAt).toTimeString().slice(0, 5))
        : "02:00 PM"
    );
    setLocation(event.location ?? "");
    setSlug(event.slug ?? "");
    setStatus((event.status as "active" | "inactive") ?? "active");
  }, [event]);

  const dateMin = useMemo(() => toLocalYYYYMMDD(new Date()), []);

  const handleClose = () => {
    if (!isSaving) onClose();
  };

  const dateValue = useMemo(() => {
    const parsed = parseEventDateToLocal(eventDate);
    if (parsed) {
      const { year, month, day } = parsed;
      return `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
    }
    try {
      const d = new Date(eventDate);
      if (!Number.isNaN(d.getTime())) return toLocalYYYYMMDD(d);
      return toLocalYYYYMMDD(new Date());
    } catch {
      return toLocalYYYYMMDD(new Date());
    }
  }, [eventDate]);

  function buildScheduledAndEndTimes(): { scheduledAt?: string; endsAt?: string } {
    try {
      const parsed = parseEventDateToLocal(eventDate);
      let start: Date;
      if (parsed) {
        const { year, month, day } = parsed;
        start = new Date(year, month - 1, day);
      } else {
        const parts = eventDate.trim().split(/\s+/);
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const monthStr = parts[1]?.slice(0, 3) ?? "May";
        const monthNum = monthNames.indexOf(monthStr) + 1;
        let year = parseInt(parts[2] ?? "2023", 10);
        if (year < 100) year += 2000;
        const day = parseInt(parts[0] ?? "15", 10);
        start = new Date(year, monthNum - 1, day);
      }
      const [time, period] = (eventTime || "02:00 PM").split(" ");
      let h = parseInt((time || "02:00").split(":")[0] ?? "0", 10);
      const m = parseInt((time || "02:00").split(":")[1] ?? "0", 10);
      if (period?.toUpperCase() === "PM" && h < 12) h += 12;
      if (period?.toUpperCase() === "AM" && h === 12) h = 0;
      start.setHours(h, m, 0, 0);
      const scheduledAt = start.toISOString();
      return { scheduledAt, endsAt: scheduledAt };
    } catch {
      return {};
    }
  }

  const handleSave = () => {
    const name = eventName.trim();
    if (!name) return;
    const { scheduledAt, endsAt } = buildScheduledAndEndTimes();
    const slugValue = slug.trim() ? slug.trim().replace(/[^a-z0-9-]/gi, "-").replace(/-+/g, "-").toLowerCase() : undefined;
    onSave({
      name,
      slug: slugValue,
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      scheduledAt,
      endsAt,
      status,
    });
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 placeholder:text-slate-400 outline-none transition-shadow focus:ring-2 focus:border-[#2C8FF4] focus:ring-[#2C8FF4]/20";
  const labelClass = "flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600";
  const iconBtn =
    "shrink-0 flex h-10 w-10 items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors";

  if (!event) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="absolute inset-0 bg-transparent" onClick={handleClose} aria-hidden />
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in overflow-hidden">
        <div className="flex items-center justify-between gap-2 bg-[#2C8FF4] px-4 py-3 sm:px-6 sm:py-4">
          <h2 className="font-display text-lg font-bold text-white">Edit Event</h2>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/90 hover:bg-white/20 transition-colors"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div>
            <label className={labelClass}>
              <span className="text-[#2C8FF4] [&_svg]:w-4 [&_svg]:h-4"><IconClipboard /></span>
              Event name *
            </label>
            <input
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              className={`${inputClass} h-12 mt-1.5`}
              autoFocus
            />
            <div className="mt-3">
              <label className={labelClass}>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div className="mt-3">
              <label className={labelClass}>
                <span className="text-[#2C8FF4] [&_svg]:w-4 [&_svg]:h-4"><IconLink /></span>
                Join URL
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-slate-300 bg-slate-50 overflow-x-auto overflow-y-hidden focus-within:ring-2 focus-within:border-[#2C8FF4] focus-within:ring-[#2C8FF4]/20 focus-within:bg-white">
                <span className="shrink-0 px-3 py-3 text-slate-500 text-sm font-mono whitespace-nowrap">
                  {JOIN_URL_BASE}/
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    slugUserEdited.current = true;
                    setSlug(e.target.value);
                  }}
                  placeholder="event-slug"
                  className="flex-1 min-w-0 px-3 py-3 text-slate-800 bg-transparent border-0 font-mono text-sm placeholder:text-slate-400 focus:outline-none focus:ring-0"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>
                <span className="text-[#2C8FF4] [&_svg]:w-4 [&_svg]:h-4"><IconCalendar /></span>
                Date
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:border-[#2C8FF4] focus-within:ring-[#2C8FF4]/20 relative">
                <input
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="flex-1 min-w-0 px-4 py-3 text-sm text-slate-800 bg-transparent border-0 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                />
                <input
                  ref={dateInputRef}
                  type="date"
                  value={dateValue}
                  min={dateMin}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v) {
                      const [y, m, d] = v.split("-").map((n) => parseInt(n, 10));
                      setEventDate(formatDisplayDate(new Date(y, m - 1, d)));
                    }
                  }}
                  className="absolute right-0 top-0 h-10 w-10 opacity-0 cursor-pointer"
                  style={{ zIndex: 1 }}
                  aria-label="Open date picker"
                />
                <span className={iconBtn} aria-hidden style={{ pointerEvents: "none" }}>
                  <IconCalendar />
                </span>
              </div>
            </div>
            <div>
              <label className={labelClass}>
                <span className="text-[#2C8FF4] [&_svg]:w-4 [&_svg]:h-4"><IconClock /></span>
                Time
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:border-[#2C8FF4] focus-within:ring-[#2C8FF4]/20 relative">
                <input
                  type="text"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="flex-1 min-w-0 px-4 py-3 text-sm text-slate-800 bg-transparent border-0 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                />
                <input
                  ref={timeInputRef}
                  type="time"
                  value={toTime24(eventTime)}
                  onChange={(e) => setEventTime(formatDisplayTime(e.target.value))}
                  className="absolute right-0 top-0 h-10 w-10 opacity-0 cursor-pointer"
                  style={{ zIndex: 1 }}
                  aria-label="Open time picker"
                />
                <span className={iconBtn} aria-hidden style={{ pointerEvents: "none" }}>
                  <IconClock />
                </span>
              </div>
            </div>
          </div>

          <Field
            label="Location"
            value={location}
            onChange={setLocation}
            onEnter={() => { }}
            icon={<IconMapPin />}
            variant="light"
          />

          <div>
            <label className={labelClass}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
              className={`${inputClass} mt-1.5`}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="px-4 pb-4 flex flex-col-reverse gap-2 sm:px-6 sm:pb-6 sm:flex-row sm:justify-end sm:gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!eventName.trim() || isSaving}
            className="rounded-xl bg-[#2C8FF4] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#2388e0] disabled:opacity-50"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
