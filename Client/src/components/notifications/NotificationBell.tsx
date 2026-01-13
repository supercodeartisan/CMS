import { useState, useRef, useEffect } from "react";
import { useNotifications, type Notification, type NotificationType } from "../../context/NotificationContext";

function BellIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
  );
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  })}  |  ${d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  const startOfDayAfterTomorrow = new Date(startOfTomorrow);
  startOfDayAfterTomorrow.setDate(startOfDayAfterTomorrow.getDate() + 1);

  if (d >= startOfToday && d < startOfTomorrow) return "Today";
  if (d >= startOfTomorrow && d < startOfDayAfterTomorrow) return "Tomorrow";
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function NoticeIcon({ type }: { type: NotificationType }) {
  if (type === "success") {
    return (
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M5 12l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (type === "warning") {
    return (
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M12 9v4m0 4h.01" strokeLinecap="round" />
          <path d="M10.3 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.7 3.86a2 2 0 00-3.4 0z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (type === "error") {
    return (
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-100 text-rose-700">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sky-700">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4m0 4h.01" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function NotificationItem({
  notification,
  onMarkRead,
}: {
  notification: Notification;
  onMarkRead: (id: string) => void;
}) {
  const isUnread = !notification.read;
  const primaryText = isUnread
    ? (notification.message || notification.title)
    : (notification.title || notification.message);

  return (
    <button
      type="button"
      onClick={() => onMarkRead(notification.id)}
      className="w-full rounded-lg px-1 py-2 text-left transition-colors hover:bg-slate-100/80"
    >
      <div className="flex items-start gap-3.5">
        <NoticeIcon type={notification.type} />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm ${isUnread ? "font-medium text-slate-900" : "font-normal text-slate-700"}`}>{primaryText}</p>
          <p className="mt-1 text-[13px] text-slate-500">{formatDateTime(notification.createdAt)}</p>
        </div>
        {isUnread && (
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden />
        )}
      </div>
    </button>
  );
}

type NotificationBellProps = {
  /** "dark" for indigo header (client), "light" for white header (admin) */
  variant?: "dark" | "light";
};

/** Exclude "Payment created" so we only show charged payments (e.g. "Payment received"). */
function filterPaymentCreated(notifications: Notification[]) {
  return notifications.filter((n) => n.title !== "Payment created");
}

export function NotificationBell({ variant = "dark" }: NotificationBellProps) {
  const { notifications, markAsRead, markAllAsRead } = useNotifications();
  const displayed = filterPaymentCreated(notifications);
  const displayedUnreadCount = displayed.filter((n) => !n.read).length;
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [open, setOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [open]);

  const isLight = variant === "light";
  const byTab = tab === "unread" ? displayed.filter((n) => !n.read) : displayed;
  const grouped = byTab.reduce<Record<string, Notification[]>>((acc, n) => {
    const label = dayLabel(n.createdAt);
    if (!acc[label]) acc[label] = [];
    acc[label].push(n);
    return acc;
  }, {});
  const sectionLabels = Object.keys(grouped).sort((a, b) => {
    const ta = grouped[a]?.[0] ? new Date(grouped[a][0].createdAt).getTime() : 0;
    const tb = grouped[b]?.[0] ? new Date(grouped[b][0].createdAt).getTime() : 0;
    return tb - ta;
  });
  const buttonClass = isLight
    ? "relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
    : "relative p-2 rounded-lg text-white/90 hover:bg-white/20 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400/50";
  const toggleSection = (label: string) => {
    setExpandedSections((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <div className="relative flex items-center" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={buttonClass}
        aria-label={displayedUnreadCount > 0 ? `${displayedUnreadCount} unread notifications` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <BellIcon className="h-5 w-5 shrink-0" />
        {displayedUnreadCount > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-sm"
            aria-hidden
          >
            {displayedUnreadCount > 99 ? "99+" : displayedUnreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-[min(92vw,560px)] rounded-2xl border border-slate-200 bg-[#f5f6f8] shadow-xl"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-[20px] font-semibold leading-none text-slate-900">Notifications</h3>
              <p className="mt-2 text-sm text-slate-500">Stay Updated with Your Latest Notifications</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close notifications"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTab("all")}
                className={`border-b-2 pb-1 text-sm transition-colors ${
                  tab === "all"
                    ? "border-teal-900 font-semibold text-teal-900"
                    : "border-transparent font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setTab("unread")}
                className={`border-b-2 pb-1 text-sm transition-colors ${
                  tab === "unread"
                    ? "border-slate-900 font-semibold text-slate-900"
                    : "border-transparent font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                Unread ({displayedUnreadCount})
              </button>
            </div>
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={displayedUnreadCount === 0}
              className={`inline-flex items-center gap-1 text-sm font-medium ${displayedUnreadCount === 0
                ? "cursor-not-allowed text-slate-400"
                : "text-teal-900 hover:text-teal-700"
                }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M3 13l4 4 3-3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 13l4 4 7-7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Mark all as read
            </button>
          </div>

          <div className="max-h-[min(72vh,620px)] overflow-y-auto px-5 py-3">
            {byTab.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">No notifications yet.</div>
            ) : sectionLabels.map((label) => (
              <section key={label} className="mb-4">
                {label === "Today" ? (
                  <h4 className="mb-2 text-lg font-medium text-slate-500">{label}</h4>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleSection(label)}
                    className="mb-2 flex w-full items-center justify-between rounded-md px-1 py-1 text-left text-lg font-medium text-slate-500 hover:bg-slate-100/80"
                    aria-expanded={!!expandedSections[label]}
                  >
                    <span>{label}</span>
                    <span className="flex items-center gap-2 text-sm font-medium text-slate-400">
                      {grouped[label].length}
                      <svg
                        viewBox="0 0 24 24"
                        className={`h-4 w-4 transition-transform ${expandedSections[label] ? "rotate-180" : ""}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden
                      >
                        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </button>
                )}
                {(label === "Today" || expandedSections[label]) && (
                  <ul className="space-y-1">
                    {grouped[label].map((n) => (
                      <li key={n.id} className="border-b border-slate-200 last:border-b-0">
                        <NotificationItem notification={n} onMarkRead={markAsRead} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
