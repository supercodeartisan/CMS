import { useState, useMemo, useRef, useEffect } from "react";
import slugify from "slugify";
import { aspireHttp } from "../../api/aspireHttp";
import { toLocalYYYYMMDD, parseEventDateToLocal } from "../../utils/eventFormUtils";
import { Field } from "../ui/Field";
import { IconClipboard, IconCalendar, IconClock, IconMapPin, IconLink } from "../ui/Icons";

const JOIN_URL_BASE = "http://draw.aspirefundraising.com.au/event";

export type CreateEventPayload = {
  name: string;
  slug?: string;
  description?: string;
  location?: string;
  scheduledAt?: string;
  endsAt?: string;
  guests?: string[];
};

type CreateEventModalProps = {
  show: boolean;
  newEventName: string;
  setNewEventName: (v: string) => void;
  onClose: () => void;
  onSubmit: (payload: CreateEventPayload) => void;
  isCreating: boolean;
};

function formatDisplayDate(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDisplayTime(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const h = parseInt(hStr ?? "0", 10);
  const m = parseInt(mStr ?? "0", 10);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} ${period}`;
}

function toTime24(display: string): string {
  const match = display.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "14:00";
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (match[3].toUpperCase() === "PM" && h < 12) h += 12;
  if (match[3].toUpperCase() === "AM" && h === 12) h = 0;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export function CreateEventModal({
  show,
  newEventName,
  setNewEventName,
  onClose,
  onSubmit,
  isCreating,
}: CreateEventModalProps) {
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(() => formatDisplayDate(new Date()));
  const [eventTime, setEventTime] = useState(() => formatDisplayTime(new Date().toTimeString().slice(0, 5)));
  const [location, setLocation] = useState("");
  const [slug, setSlug] = useState("");
  const slugUserEdited = useRef(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [guests, setGuests] = useState<string[]>([]);
  const [, setGuestSuggestions] = useState<Array<{ email: string; companyName: string; contactName: string; phone: string }>>([]);
  const [, setGuestSuggestionsOpen] = useState(false);
  const [, setShowMeetingRoomInput] = useState(false);
  const [, setMeetingRoomName] = useState("");
  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (slugUserEdited.current) return;
    const generated = slugify(newEventName.trim(), { lower: true, strict: true }) || "";
    setSlug(generated);
  }, [newEventName]);

  useEffect(() => {
    const q = guestEmail.trim();
    if (!q) {
      setGuestSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      aspireHttp.entries.searchEmails(q).then((list) => {
        setGuestSuggestions(list);
        setGuestSuggestionsOpen(true);
      }).catch(() => {
        setGuestSuggestions([]);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [guestEmail]);

  const dateMin = useMemo(() => toLocalYYYYMMDD(new Date()), []);

  const handleClose = () => {
    if (!isCreating) {
      setDescription("");
      setEventDate(formatDisplayDate(new Date()));
      setEventTime(formatDisplayTime(new Date().toTimeString().slice(0, 5)));
      setLocation("");
      setSlug("");
      slugUserEdited.current = false;
      setGuestEmail("");
      setGuests([]);
      setGuestSuggestions([]);
      setGuestSuggestionsOpen(false);
      setShowMeetingRoomInput(false);
      setMeetingRoomName("");
      onClose();
    }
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

  function buildScheduledAt(): string | undefined {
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
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      if (start.getTime() < todayStart.getTime()) {
        const t = new Date();
        t.setHours(start.getHours(), start.getMinutes(), 0, 0);
        start = t;
      }
      return start.toISOString();
    } catch {
      return undefined;
    }
  }

  const handleSubmit = () => {
    const name = newEventName.trim();
    if (!name) return;
    const scheduledAt = buildScheduledAt();
    const emailTrim = guestEmail.trim();
    const hasValidEmail = emailTrim && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim);
    const guestsToSend = hasValidEmail && !guests.includes(emailTrim)
      ? [...guests, emailTrim]
      : guests;
    const slugValue = slugify(slug.trim(), { lower: true, strict: true }) || slugify(name, { lower: true, strict: true }) || undefined;
    onSubmit({
      name,
      slug: slugValue,
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      scheduledAt,
      guests: guestsToSend.length > 0 ? guestsToSend : undefined,
    });
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 placeholder:text-slate-400 outline-none transition-shadow focus:ring-2 focus:border-[#2C8FF4] focus:ring-[#2C8FF4]/20";
  const labelClass = "flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600";
  const iconBtn =
    "shrink-0 flex h-10 w-10 items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors";

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="absolute inset-0 bg-black/60" onClick={handleClose} aria-hidden />
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in overflow-hidden">
        <div className="flex items-center justify-between gap-2 bg-[#2C8FF4] px-4 py-3 sm:px-6 sm:py-4">
          <h2 className="font-display text-lg font-bold text-white">Create Event</h2>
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
              value={newEventName}
              onChange={(e) => setNewEventName(e.target.value)}
              className={`${inputClass} h-12 mt-1.5`}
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
            onClick={handleSubmit}
            className="rounded-xl bg-[#2C8FF4] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#2388e0] disabled:opacity-50"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
