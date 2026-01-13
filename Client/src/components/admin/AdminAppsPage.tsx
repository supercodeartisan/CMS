import { useEffect, useState, useMemo, useCallback, Fragment } from "react";
import { createPortal } from "react-dom";
import { cmsApi } from "../../api/cmsApi";
import { formatDateTime, formatLicenseDisplay, downloadLicense } from "../../utils/format";
import { CopiedLicenseDialog } from "../ui/CopiedLicenseDialog";
import { LicenseCreatedDialog } from "../ui/LicenseCreatedDialog";
import { AppIcon, IconCalendar, IconChevronDown, IconChevronRight, IconChevronUp, IconSearch, IconDownload } from "../ui/Icons";
import { TableActionButtons } from "../ui/TableActionButtons";
import { EditAppModal } from "../apps/EditAppModal";
import { AddProfileToAppModal } from "../profiles/AddProfileToAppModal";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { NewAppModal } from "../apps/NewAppModal";
import type { App, Profile } from "../../api/cmsApi";

function StatusBadge({ status }: { status: "Active" | "Licensed" | "Pending" | "Inactive" }) {
  const styles: Record<string, string> = {
    Active: "bg-emerald-100 text-emerald-800 border border-emerald-200",
    Licensed: "bg-sky-100 text-sky-800 border border-sky-200",
    Pending: "bg-amber-100 text-amber-800 border border-amber-200",
    Inactive: "bg-slate-100 text-slate-600 border border-slate-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status] ?? styles.Pending}`}>
      {status}
    </span>
  );
}

type AppRow = {
  id: string;
  userId: string;
  companyId: string | null;
  serverId: string | null;
  name: string;
  serialNumber: string;
  licenseNumber: string | null;
  licensed: boolean;
  createdAt: string;
  userEmail: string;
  username: string;
  serverName: string | null;
  profileCount: number;
};

type ProfileRow = {
  id: string;
  userId: string;
  companyId: string | null;
  serverId: string | null;
  appId: string | null;
  name: string;
  imageUrl: string | null;
  active: boolean;
  charge: number;
  createdAt: string;
  expiresAt: string | null;
  userEmail: string;
  username: string;
  serverName: string | null;
  appName: string | null;
};

function isValidImageSrc(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const s = url.trim();
  if (s.startsWith("data:image/") && s.includes(",")) return true;
  if (s.startsWith("http://") || s.startsWith("https://")) return true;
  return false;
}

type DateRangeKey = "week" | "month" | "year" | "all";

const DATE_RANGES: { key: DateRangeKey; label: string }[] = [
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
  { key: "all", label: "All" },
];

const DAYS_FOR_RANGE: Record<Exclude<DateRangeKey, "all">, number> = {
  week: 7,
  month: 30,
  year: 365,
};

function getRangeStart(key: DateRangeKey): Date | null {
  if (key === "all") return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - DAYS_FOR_RANGE[key]);
  return d;
}

export function AdminAppsPage() {
  const [apps, setApps] = useState<AppRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [viewingProfile, setViewingProfile] = useState<ProfileRow | null>(null);
  const [appSearch, setAppSearch] = useState("");
  const [editingApp, setEditingApp] = useState<AppRow | null>(null);
  const [appToDelete, setAppToDelete] = useState<AppRow | null>(null);
  const [showNewAppModal, setShowNewAppModal] = useState(false);
  const [savingApp, setSavingApp] = useState(false);
  const [deletingApp, setDeletingApp] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [addProfileTargetApp, setAddProfileTargetApp] = useState<AppRow | null>(null);
  const [clients, setClients] = useState<Array<{ id: string; username: string; email: string }>>([]);
  type AppSortKey = "name" | "serialNumber" | "licenseNumber" | "owner" | "profileCount" | "status" | "createdAt";
  const [appSortKey, setAppSortKey] = useState<AppSortKey>("createdAt");
  const [appSortDir, setAppSortDir] = useState<"asc" | "desc">("desc");
  const [copiedLicense, setCopiedLicense] = useState<string | null>(null);
  const [createdLicense, setCreatedLicense] = useState<string | null>(null);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  const loadData = useCallback(async () => {
    try {
      const [appsRes, profilesRes] = await Promise.all([cmsApi.admin.apps(), cmsApi.admin.profiles()]);
      setApps(appsRes.apps);
      setProfiles(profilesRes.profiles);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadClients = useCallback(() => {
    cmsApi.admin.clients().then((r) => setClients(r.clients.map((c) => ({ id: c.id, username: c.username, email: c.email })))).catch(() => setClients([]));
  }, []);

  useEffect(() => {
    if (showNewAppModal) loadClients();
  }, [showNewAppModal, loadClients]);

  const profilesByAppId = useMemo(() => {
    const map = new Map<string, ProfileRow[]>();
    for (const p of profiles) {
      if (p.appId) {
        const list = map.get(p.appId) ?? [];
        list.push(p);
        map.set(p.appId, list);
      }
    }
    return map;
  }, [profiles]);

  const filteredAndSortedApps = useMemo(() => {
    const rangeStart = getRangeStart(dateRange);
    let list = apps;
    if (rangeStart) {
      list = list.filter((a) => new Date(a.createdAt) >= rangeStart);
    }
    const q = appSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.serialNumber.toLowerCase().includes(q) ||
          (a.licenseNumber ?? "").toLowerCase().includes(q) ||
          (a.serverName ?? "").toLowerCase().includes(q) ||
          (a.username ?? "").toLowerCase().includes(q) ||
          (a.userEmail ?? "").toLowerCase().includes(q)
      );
    }
    const dir = appSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (appSortKey) {
        case "name":
          cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
          break;
        case "serialNumber":
          cmp = a.serialNumber.toLowerCase().localeCompare(b.serialNumber.toLowerCase());
          break;
        case "licenseNumber":
          cmp = (a.licenseNumber ?? "").localeCompare(b.licenseNumber ?? "");
          break;
        case "owner":
          cmp = (a.username || a.userEmail).toLowerCase().localeCompare((b.username || b.userEmail).toLowerCase());
          break;
        case "profileCount":
          cmp = a.profileCount - b.profileCount;
          break;
        case "status":
          cmp = (a.licensed ? 1 : 0) - (b.licensed ? 1 : 0);
          break;
        case "createdAt":
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return dir * cmp;
    });
  }, [apps, dateRange, appSearch, appSortKey, appSortDir]);

  function toggleAppSort(key: AppSortKey) {
    setAppSortKey(key);
    setAppSortDir((d) => (appSortKey === key && d === "asc" ? "desc" : "asc"));
  }

  const formatDate = (s: string) => formatDateTime(s);

  const addableProfilesForTargetApp = useMemo((): Profile[] => {
    if (!addProfileTargetApp) return [];
    const filtered = addProfileTargetApp.companyId
      ? profiles.filter((p) => p.companyId === addProfileTargetApp!.companyId)
      : profiles.filter((p) => p.userId === addProfileTargetApp!.userId);
    return filtered.map((p) => ({
      id: p.id,
      userId: p.userId,
      companyId: p.companyId ?? null,
      name: p.name,
      imageUrl: p.imageUrl,
      model: null,
      active: p.active,
      charge: p.charge,
      createdAt: p.createdAt,
      nextPaymentAt: p.expiresAt ?? null,
    }));
  }, [profiles, addProfileTargetApp]);

  async function handleConfirmDeleteApp() {
    if (!appToDelete) return;
    setDeletingApp(true);
    setDeleteError(null);
    try {
      await cmsApi.admin.deleteApp(appToDelete.id);
      setAppToDelete(null);
      await loadData();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete app.");
    } finally {
      setDeletingApp(false);
    }
  }

  useEffect(() => {
    if (loading) showGlobalLoader("Loading apps");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  if (loading) {
    return <div className="flex-1 min-h-0" aria-busy="true" />;
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <AppIcon className="w-7 h-7 text-slate-600" stroke="currentColor" />
          <h1 className="text-2xl font-semibold text-slate-800">Apps</h1>
        </div>
        <div className="flex-1 flex justify-center min-w-0 px-2">
          <div className="relative w-full max-w-xs">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              id="app-search"
              type="search"
              placeholder="Search apps…"
              value={appSearch}
              onChange={(e) => setAppSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              aria-label="Search apps"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative min-w-[7rem]">
            <IconCalendar className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <select
              id="date-range-select"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-800 shadow-sm appearance-none focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              style={{
                backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E\")",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "right 0.5rem center",
                backgroundSize: "1.25rem 1.25rem",
              }}
              aria-label="Date range"
            >
              {DATE_RANGES.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAppModal(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:ring-offset-1"
          >
            <svg className="w-5 h-5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            New app
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-[#f9fafb]">
                  <th className="w-10 py-2.5 pl-4" aria-label="Expand" />
                  {[
                    { key: "name" as const, label: "App" },
                    { key: "serialNumber" as const, label: "Serial" },
                    { key: "licenseNumber" as const, label: "License Number" },
                    { key: "owner" as const, label: "Owner" },
                    { key: "profileCount" as const, label: "Profiles" },
                    { key: "status" as const, label: "Status" },
                    { key: "createdAt" as const, label: "Created" },
                  ].map(({ key, label }) => (
                    <th key={key} className="whitespace-nowrap py-2.5 px-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-600">
                      <button type="button" onClick={() => toggleAppSort(key)} className="inline-flex items-center gap-1 group">
                        {label}
                        {appSortKey === key ? (appSortDir === "asc" ? <IconChevronUp className="h-4 w-4" /> : <IconChevronDown className="h-4 w-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="h-4 w-4" /></span>}
                      </button>
                    </th>
                  ))}
                  <th className="whitespace-nowrap py-2.5 px-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedApps.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-sm text-slate-500">
                      {apps.length === 0 ? "No apps yet." : "No apps match your search or date range."}
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedApps.map((a) => {
                    const isExpanded = expandedAppId === a.id;
                    const appProfiles = profilesByAppId.get(a.id) ?? [];
                    const toggleRow = () => setExpandedAppId((id) => (id === a.id ? null : a.id));
                    return (
                      <Fragment key={a.id}>
                        <tr
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleRow();
                            }
                          }}
                          className={`cursor-pointer select-none transition-colors duration-150 ${isExpanded ? "bg-[#eff6ff]" : "bg-white hover:bg-slate-50/80"}`}
                          aria-expanded={isExpanded}
                        >
                          <td className="py-3 pl-4" onClick={toggleRow}>
                            {appProfiles.length > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleRow(); }}
                                className="p-0.5 rounded text-slate-400 hover:text-slate-600"
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? "Collapse profiles" : "Expand profiles"}
                              >
                                {isExpanded ? <IconChevronDown className="h-4 w-4 text-blue-500" /> : <IconChevronRight className="h-4 w-4 text-slate-400" />}
                              </button>
                            ) : (
                              <span className="inline-block w-5" aria-hidden />
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-sm font-bold text-slate-900" onClick={toggleRow}>{a.name}</td>
                          <td className="py-3 px-3.5 text-[13px] font-mono text-slate-500" onClick={toggleRow}>
                            <span className="block max-w-[220px] truncate whitespace-nowrap" title={a.serialNumber}>
                              {a.serialNumber}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-sm text-slate-600 font-mono" onClick={toggleRow}>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate" title={a.licenseNumber?.trim() || undefined}>{a.licenseNumber?.trim() ? formatLicenseDisplay(a.licenseNumber) : "–"}</span>
                            {a.licenseNumber?.trim() && (
                              <button type="button" onClick={(e) => { e.stopPropagation(); downloadLicense(a.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Download license" title="Download license"><IconDownload className="w-4 h-4" /></button>
                            )}
                          </div>
                        </td>
                          <td className="py-3 px-3.5 text-sm text-slate-600" onClick={toggleRow}>{a.username || a.userEmail}</td>
                          <td className="py-3 px-3.5" onClick={toggleRow}>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">{a.profileCount}</span>
                          </td>
                          <td className="py-3 px-3.5" onClick={toggleRow}>
                            <StatusBadge status={a.licensed ? "Licensed" : "Pending"} />
                          </td>
                          <td className="py-3 px-3.5 text-sm text-slate-500" onClick={toggleRow}>{formatDate(a.createdAt)}</td>
                          <td className="py-3 px-3.5 text-left" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAddProfileTargetApp(a)}
                                className="inline-flex items-center justify-center rounded-lg p-2 border border-indigo-200 text-indigo-700 bg-white hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                                aria-label={`Add profile to ${a.name}`}
                                title={`Add profile to ${a.name}`}
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                                </svg>
                              </button>
                              <TableActionButtons
                                onEdit={() => setEditingApp(a)}
                                onDelete={() => {
                                  setAppToDelete(a);
                                  setDeleteError(null);
                                }}
                                editLabel={`Edit app ${a.name}`}
                                deleteLabel={`Delete app ${a.name}`}
                              />
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={9} className="border-b border-slate-100 bg-[#eff6ff] py-1 pl-4 pr-4 pb-3 pt-1">
                              {appProfiles.length === 0 ? (
                                <p className="pl-10 text-sm text-slate-500">No profiles on this app.</p>
                              ) : (
                                <div className="ml-10 overflow-hidden rounded-xl border border-[#bfdbfe] bg-white shadow-sm" style={{ boxShadow: "0 1px 4px rgba(59,130,246,0.08)" }}>
                                  <table className="min-w-full border-collapse">
                                    <thead>
                                      <tr className="bg-[#ede9fe]">
                                        {["Profile", "Owner", "Charge", "Status", "Created", "Due Date", "Actions"].map((h) => (
                                          <th key={h} className={`whitespace-nowrap py-2 px-3.5 text-[11px] font-bold uppercase tracking-wider text-violet-700 ${h === "Actions" ? "text-center" : "text-left"}`}>
                                            {h}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {appProfiles.map((p, pi) => (
                                        <tr key={p.id} className={`transition-colors duration-100 ${pi % 2 === 0 ? "bg-white" : "bg-[#faf5ff]"}`}>
                                          <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-[13px] font-semibold text-violet-900">{p.name}</td>
                                          <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-[13px] text-slate-600">{p.username || p.userEmail}</td>
                                          <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-[13px] font-bold text-slate-700">{p.charge}</td>
                                          <td className="border-b border-[#f5f3ff] py-2.5 px-3.5">
                                            <StatusBadge status={p.active ? "Active" : "Inactive"} />
                                          </td>
                                          <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-[13px] text-slate-500">{formatDate(p.createdAt)}</td>
                                          <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-[13px] text-slate-500">{p.expiresAt ? formatDate(p.expiresAt) : "–"}</td>
                                        <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-center">
                                          <TableActionButtons
                                            onView={() => setViewingProfile(p)}
                                            onDelete={async () => {
                                              try {
                                                await cmsApi.admin.removeProfileFromApp(a.id, p.id);
                                                loadData();
                                              } catch (e) {
                                                setError(e instanceof Error ? e.message : "Failed to remove profile from app.");
                                              }
                                            }}
                                            viewLabel="View profile image"
                                            deleteLabel={`Remove profile ${p.name} from app`}
                                            size="sm"
                                          />
                                        </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
      </div>

      <NewAppModal
        show={showNewAppModal}
        onClose={() => setShowNewAppModal(false)}
        onSave={async (payload, extra) => {
          setSavingApp(true);
          try {
            if (extra?.userId) {
              const app = await cmsApi.admin.createApp(extra.userId, payload);
              setShowNewAppModal(false);
              loadData();
              if (app?.licenseNumber) {
                setCreatedLicense(app.licenseNumber);
              }
            }
          } finally {
            setSavingApp(false);
          }
        }}
        isSaving={savingApp}
        clients={clients}
      />

      <EditAppModal
          show={!!editingApp}
          app={editingApp ? ({ id: editingApp.id, userId: editingApp.userId, serverId: editingApp.serverId, name: editingApp.name, serialNumber: editingApp.serialNumber, licenseNumber: editingApp.licenseNumber ?? null, licensed: editingApp.licensed, createdAt: editingApp.createdAt } satisfies App) : null}
          onClose={() => setEditingApp(null)}
          onSave={async (appId, payload) => {
            setSavingApp(true);
            try {
              await cmsApi.admin.updateApp(appId, payload);
              setEditingApp(null);
              loadData();
            } finally {
              setSavingApp(false);
            }
          }}
          isSaving={savingApp}
        />

        {appToDelete && (
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-app-title"
          >
            <div
              className="absolute inset-0 bg-black/60"
              onClick={() => {
                if (!deletingApp) {
                  setAppToDelete(null);
                  setDeleteError(null);
                }
              }}
              aria-hidden
            />
            <div className="relative z-10 mx-3 sm:mx-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="bg-indigo-600 px-4 py-3 sm:px-6 sm:py-4">
                <h2 id="delete-app-title" className="font-display text-lg font-bold text-white">
                  Delete app?
                </h2>
              </div>
              <div className="p-4 sm:p-6">
                <p className="text-sm text-slate-600">
                  Delete app <strong className="text-slate-800">{appToDelete.name}</strong>? This cannot be undone.
                </p>
                {deleteError && <p className="mt-2 text-sm text-red-600">{deleteError}</p>}
                <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!deletingApp) {
                        setAppToDelete(null);
                        setDeleteError(null);
                      }
                    }}
                    disabled={deletingApp}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteApp}
                    disabled={deletingApp}
                    className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                  >
                    {deletingApp ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View profile image modal */}
        {viewingProfile && createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center"
            onClick={() => setViewingProfile(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-view-profile-image-title"
          >
            <div className="absolute inset-0 bg-black/60" aria-hidden />
            <div
              className="relative z-10 mx-3 sm:mx-6 flex flex-col w-full max-w-[560px] h-[80vh] max-h-[90vh] rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between shrink-0 px-4 py-3 border-b border-slate-200 bg-white">
                <h2 id="admin-view-profile-image-title" className="text-lg font-bold text-slate-900 truncate pr-10">
                  {viewingProfile.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setViewingProfile(null)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
                  aria-label="Close"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="relative flex-1 min-h-0 w-full bg-slate-50 overflow-hidden">
                {isValidImageSrc(viewingProfile.imageUrl) ? (
                  <img
                    src={viewingProfile.imageUrl!}
                    alt={viewingProfile.name}
                    className="w-full h-full object-contain object-center"
                  />
                ) : (
                  <p className="text-slate-500 absolute inset-0 flex items-center justify-center">No image</p>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {addProfileTargetApp && (
        <AddProfileToAppModal
          show={true}
          appId={addProfileTargetApp.id}
          currentProfileIds={new Set((profilesByAppId.get(addProfileTargetApp.id) ?? []).map((p) => p.id))}
          profiles={addableProfilesForTargetApp}
          onClose={() => setAddProfileTargetApp(null)}
          onAdd={async (profileIds) => {
            try {
              await cmsApi.admin.addProfilesToApp(addProfileTargetApp.id, profileIds);
              await loadData();
              setAddProfileTargetApp(null);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Failed to add profiles to app.");
              throw e;
            }
          }}
        />
      )}

      {/* Hierarchy legend */}
      <div className="mt-3.5 flex flex-wrap items-center gap-5 pl-1">
        <span className="text-xs text-slate-400">Hierarchy:</span>
        {[
          { bg: "#dbeafe", border: "#bfdbfe", label: "App level" },
          { bg: "#ede9fe", border: "#ddd6fe", label: "Profile level" },
        ].map(({ bg, border, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <div className="h-3 w-3 rounded-sm border" style={{ background: bg, borderColor: border }} aria-hidden />
            <span className="text-xs text-slate-500">{label}</span>
          </div>
        ))}
      </div>
      <CopiedLicenseDialog show={!!copiedLicense} license={copiedLicense ?? ""} onClose={() => setCopiedLicense(null)} />
      <LicenseCreatedDialog
        show={!!createdLicense}
        licenseNumber={createdLicense ?? ""}
        title="App license created"
        onClose={() => setCreatedLicense(null)}
      />
    </div>
  );
}
