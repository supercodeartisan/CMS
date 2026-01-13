import { useMemo } from "react";
import type { User, Profile, Server, App } from "../../api/cmsApi";
import { formatShortSerial, formatToISO } from "../../utils/format";

type UserSummaryProps = {
  user: User;
  profiles: Profile[];
  onViewAccount?: () => void;
  /** When set, the second card shows server count instead of profile stats (e.g. on servers page). */
  serverCount?: number;
  /** Servers page: app total count to show in summary. */
  appTotal?: number;
  /** Servers page: app active (e.g. licensed) count to show in summary. */
  appActive?: number;
  /** Profiles under a server: show this server's info in the summary card. */
  server?: Server | null;
  /** Profiles under an app: show this app's info in the summary card. */
  app?: App | null;
  /** Profile page only: show second card as profile summary. Credits are shown in header badge + dialog. */
  showProfileSummaryInCreditsCard?: boolean;
};

export function UserSummary({ profiles, serverCount, server, app, appTotal, appActive, showProfileSummaryInCreditsCard }: UserSummaryProps) {
  const activeCount = profiles.filter((p) => p.active).length;
  const inactiveCount = profiles.length - activeCount;

  const DUE_DAYS = 7;
  const profilesDueWithinDeadline = useMemo(() => {
    const now = Date.now();
    const deadlineMs = now + DUE_DAYS * 24 * 60 * 60 * 1000;
    const withDueDate = profiles
      .filter((p): p is Profile & { nextPaymentAt: string } => {
        if (p.nextPaymentAt == null) return false;
        const t = new Date(p.nextPaymentAt).getTime();
        return t >= now && t <= deadlineMs;
      })
      .sort((a, b) => new Date(a.nextPaymentAt).getTime() - new Date(b.nextPaymentAt).getTime());
    return withDueDate;
    // 7-day due window requires current time; recompute when profiles change
    // eslint-disable-next-line react-compiler/react-compiler -- Date.now() used for 7-day deadline filter
  }, [profiles]);

  const nextChargingProfile = profilesDueWithinDeadline[0] ?? null;
  const dueWithinCount = profilesDueWithinDeadline.length;

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
    } catch {
      return "—";
    }
  };

  const showSecondCard = showProfileSummaryInCreditsCard;

  return (
    <div className={`mb-4 grid gap-4 ${showSecondCard ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
      {/* Part 1: Server info (when server provided) or Profiles/Servers status card */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
            {server ? "Server" : app ? "App" : serverCount !== undefined ? "Servers" : "Profiles"}
          </h3>
          {server ? (
            <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
              <li className="font-medium text-slate-900 truncate" title={server.name}>{server.name}</li>
              <li className="text-slate-500 text-xs flex items-center justify-between gap-2">
                <span className="min-w-0 truncate" title={server.serialNumber}>
                  Serial: {formatShortSerial(server.serialNumber)} · {server.licensed ? "Licensed" : "Not licensed"}
                </span>
                <span className="text-slate-400 text-[10px] font-mono shrink-0" title={server.createdAt}>{formatToISO(server.createdAt)}</span>
              </li>
            </ul>
          ) : app ? (
            <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
              <li className="font-medium text-slate-900 truncate" title={app.name}>{app.name}</li>
              <li className="text-slate-500 text-xs font-mono flex items-center justify-between gap-2">
                <span className="min-w-0 truncate" title={app.serialNumber || undefined}>
                  Serial: {formatShortSerial(app.serialNumber)} · {app.licensed ? "Licensed" : "Unlicensed"}
                </span>
                <span className="text-slate-400 text-[10px] shrink-0" title={app.createdAt}>{formatToISO(app.createdAt)}</span>
              </li>
            </ul>
          ) : serverCount !== undefined ? (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:gap-4">
              <div className="sm:border-r sm:border-slate-200 sm:pr-4 sm:min-w-0">
                <p className="text-sm text-slate-700">{serverCount} server{serverCount !== 1 ? "s" : ""}</p>
              </div>
              <div className="sm:flex-1 min-w-0 text-sm text-slate-700 flex flex-wrap items-center gap-x-1.5">
                {appTotal !== undefined && appActive !== undefined && (
                  <>
                    <span>Apps: {appTotal} total</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-emerald-600">{appActive} active</span>
                    <span className="text-slate-400">·</span>
                  </>
                )}
                <span>Profiles: {profiles.length} total</span>
                <span className="text-slate-400">·</span>
                <span className="font-medium text-emerald-600">{activeCount} active</span>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-700 flex flex-wrap items-center gap-x-1.5 whitespace-nowrap">
              <span>{profiles.length} total</span>
              <span className="text-slate-400">·</span>
              <span className="font-medium text-emerald-600">{activeCount} active</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">{inactiveCount} inactive</span>
              {dueWithinCount > 0 ? (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="font-medium text-amber-700">{dueWithinCount} due in 7 days</span>
                  {nextChargingProfile && (
                    <>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">Next: </span>
                      <span className="font-medium text-slate-900 truncate" title={nextChargingProfile.name}>{nextChargingProfile.name}</span>
                      <span className="text-slate-500"> {formatDate(nextChargingProfile.nextPaymentAt)}</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">No charges due in 7 days</span>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Part 2: Profile summary only when on profile page (credits moved to header badge + dialog) */}
      {showSecondCard && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Profiles</h3>
            <p className="mt-3 text-sm text-slate-700">{profiles.length} total · <span className="font-medium text-emerald-600">{activeCount} active</span> · <span className="text-slate-500">{inactiveCount} inactive</span></p>
          </div>
        </div>
      )}
    </div>
  );
}
