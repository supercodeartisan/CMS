import { useEffect, useState, useMemo, useCallback, Fragment } from "react";
import { createPortal } from "react-dom";
import { cmsApi, type Server, type App, type Profile } from "../../api/cmsApi";
import { formatDateTime, formatLicenseDisplay, downloadLicense } from "../../utils/format";
import { CopiedLicenseDialog } from "../ui/CopiedLicenseDialog";
import { LicenseCreatedDialog } from "../ui/LicenseCreatedDialog";
import { IconCalendar, IconChevronDown, IconChevronRight, IconChevronUp, IconSearch, IconEye, IconPencil, IconTrash, IconKey, ServerRackIcon, IconDownload } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { EditServerModal } from "../servers/EditServerModal";
import { NewServerModal } from "../servers/NewServerModal";
import { AddAppToServerModal } from "../servers/AddAppToServerModal";
import { EditAppModal } from "../apps/EditAppModal";
import type { NewProfileModalSaveExtra } from "../profiles/NewProfileModal";
import { NewProfileModal } from "../profiles/NewProfileModal";
import { DeleteProfileConfirmModal } from "../profiles/DeleteProfileConfirmModal";

function isValidImageSrc(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const s = url.trim();
  return s.startsWith("data:image/") && s.includes(",") || s.startsWith("http://") || s.startsWith("https://");
}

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

type ServerRow = {
  id: string;
  userId: string;
  name: string;
  serialNumber: string;
  licenseNumber: string | null;
  licensed: boolean;
  createdAt: string;
  userEmail: string;
  username: string;
  appCount: number;
  profileCount: number;
};

type AppRow = {
  id: string;
  userId: string;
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
  serverId: string | null;
  appId: string | null;
  name: string;
  active: boolean;
  charge: number;
  createdAt: string;
  expiresAt: string | null;
  userEmail: string;
  username: string;
  serverName: string | null;
  appName: string | null;
};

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

export function AdminServersPage() {
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [expandedServerId, setExpandedServerId] = useState<string | null>(null);
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [serverSearch, setServerSearch] = useState("");
  type ServerSortKey = "name" | "serialNumber" | "licenseNumber" | "owner" | "appCount" | "profileCount" | "status" | "createdAt";
  const [serverSortKey, setServerSortKey] = useState<ServerSortKey>("createdAt");
  const [serverSortDir, setServerSortDir] = useState<"asc" | "desc">("desc");
  const [editingServer, setEditingServer] = useState<ServerRow | null>(null);
  const [editingApp, setEditingApp] = useState<AppRow | null>(null);
  const [showNewServerModal, setShowNewServerModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingServer, setCreatingServer] = useState(false);
  const [profileToDelete, setProfileToDelete] = useState<ProfileRow | null>(null);
  const [viewingProfile, setViewingProfile] = useState<Profile | null>(null);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [clients, setClients] = useState<Array<{ id: string; username: string; email: string }>>([]);
  const [deleting, setDeleting] = useState(false);
  const [serverToAddApps, setServerToAddApps] = useState<ServerRow | null>(null);
  const [showAddAppModal, setShowAddAppModal] = useState(false);
  const [copiedLicense, setCopiedLicense] = useState<string | null>(null);
  const [createdLicense, setCreatedLicense] = useState<string | null>(null);

  function loadData() {
    return Promise.all([cmsApi.admin.servers(), cmsApi.admin.apps(), cmsApi.admin.profiles()])
      .then(([serversRes, appsRes, profilesRes]) => {
        setServers(serversRes.servers);
        setApps(appsRes.apps);
        setProfiles(profilesRes.profiles);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load data"));
  }

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, []);

  const loadClients = useCallback(() => {
    cmsApi.admin.clients().then((r) => setClients(r.clients.map((c) => ({ id: c.id, username: c.username, email: c.email })))).catch(() => setClients([]));
  }, []);

  useEffect(() => {
    if (showProfileModal) loadClients();
  }, [showProfileModal, loadClients]);

  const appsByServerId = useMemo(() => {
    const map = new Map<string, AppRow[]>();
    for (const a of apps) {
      if (a.serverId) {
        const list = map.get(a.serverId) ?? [];
        list.push(a);
        map.set(a.serverId, list);
      }
    }
    return map;
  }, [apps]);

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

  const filteredAndSortedServers = useMemo(() => {
    const rangeStart = getRangeStart(dateRange);
    let list = servers;
    if (rangeStart) {
      list = list.filter((s) => new Date(s.createdAt) >= rangeStart);
    }
    const q = serverSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.serialNumber.toLowerCase().includes(q) ||
          (s.licenseNumber ?? "").toLowerCase().includes(q) ||
          (s.username ?? "").toLowerCase().includes(q) ||
          (s.userEmail ?? "").toLowerCase().includes(q)
      );
    }
    const dir = serverSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (serverSortKey) {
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
        case "appCount":
          cmp = (a.appCount ?? 0) - (b.appCount ?? 0);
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
  }, [servers, dateRange, serverSearch, serverSortKey, serverSortDir]);

  function toggleServerSort(key: ServerSortKey) {
    setServerSortKey(key);
    setServerSortDir((d) => (serverSortKey === key && d === "asc" ? "desc" : "asc"));
  }

  const formatDate = (s: string) => formatDateTime(s);

  async function handleSaveServer(_serverId: string, payload: { name: string; serialNumber: string }) {
    if (!editingServer) return;
    setSaving(true);
    try {
      await cmsApi.servers.update(editingServer.id, payload);
      setEditingServer(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateServer(payload: { name: string; serialNumber: string }) {
    setCreatingServer(true);
    try {
      const server = await cmsApi.servers.create(payload);
      await loadData();
      setShowNewServerModal(false);
      if (server?.licenseNumber) {
        setCreatedLicense(server.licenseNumber);
      }
    } finally {
      setCreatingServer(false);
    }
  }

  async function handleSaveApp(_appId: string, payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; serverId?: string | null }) {
    if (!editingApp) return;
    setSaving(true);
    try {
      await cmsApi.apps.update(editingApp.id, payload);
      setEditingApp(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProfile(
    payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility },
    extra?: NewProfileModalSaveExtra
  ) {
    if (!editingProfile) return;
    setSaving(true);
    try {
      await cmsApi.admin.updateProfile(editingProfile.id, {
        name: payload.name,
        imageUrl: payload.imageUrl,
        active: payload.active,
        charge: payload.charge,
        visibility: payload.visibility,
        ...(extra?.userId !== undefined ? { userId: extra.userId } : {}),
      });
      setEditingProfile(null);
      setShowProfileModal(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteServer(server: ServerRow) {
    setDeleting(true);
    try {
      await cmsApi.servers.delete(server.id);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete server");
    } finally {
      setDeleting(false);
    }
  }

  async function handleDeleteApp(app: AppRow) {
    setDeleting(true);
    try {
      await cmsApi.apps.delete(app.id);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete app");
    } finally {
      setDeleting(false);
    }
  }

  function handleOpenAddApp(server: ServerRow) {
    setServerToAddApps(server);
    setShowAddAppModal(true);
  }

  function handleCloseAddApp() {
    setShowAddAppModal(false);
    setServerToAddApps(null);
  }

  async function handleAddAppsToServer(appIds: string[]) {
    if (!serverToAddApps) return;
    setSaving(true);
    try {
      await Promise.all(
        appIds.map((appId) =>
          cmsApi.admin.updateApp(appId, { serverId: serverToAddApps.id })
        )
      );
      await loadData();
      handleCloseAddApp();
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDeleteProfile() {
    if (!profileToDelete) return;
    if (!profileToDelete.appId) {
      setProfileToDelete(null);
      return;
    }
    setDeleting(true);
    try {
      await cmsApi.admin.removeProfileFromApp(profileToDelete.appId, profileToDelete.id);
      setProfileToDelete(null);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to remove profile from app");
    } finally {
      setDeleting(false);
    }
  }

  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  useEffect(() => {
    if (loading) showGlobalLoader("Loading servers");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  const currentAppIds = useMemo(
    () =>
      new Set(
        apps
          .filter((a) => serverToAddApps != null && a.serverId === serverToAddApps.id)
          .map((a) => a.id)
      ),
    [apps, serverToAddApps]
  );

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
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <ServerRackIcon className="w-7 h-7 text-slate-600" stroke="currentColor" />
            <h1 className="text-2xl font-semibold text-slate-800">Servers</h1>
          </div>
          <div className="flex-1 flex justify-center min-w-0 px-2">
            <div className="relative w-full max-w-xs">
              <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="server-search"
                type="search"
                placeholder="Search servers..."
                value={serverSearch}
                onChange={(e) => setServerSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                aria-label="Search servers"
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
              onClick={() => setShowNewServerModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:ring-offset-1"
            >
              <svg className="w-5 h-5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              New server
            </button>
          </div>
        </div>

        {/* Card */}
        <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-[#f9fafb]">
                  <th className="w-10 py-2.5 pl-4" aria-label="Expand" />
                  {[
                    { key: "name" as const, label: "Server" },
                    { key: "serialNumber" as const, label: "Serial" },
                    { key: "licenseNumber" as const, label: "License Number" },
                    { key: "owner" as const, label: "Owner" },
                    { key: "appCount" as const, label: "Apps" },
                    { key: "profileCount" as const, label: "Profiles" },
                    { key: "status" as const, label: "Status" },
                    { key: "createdAt" as const, label: "Created" },
                  ].map(({ key, label }) => (
                    <th key={key} className="whitespace-nowrap py-2.5 px-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-600">
                      <button type="button" onClick={() => toggleServerSort(key)} className="inline-flex items-center gap-1 group">
                        {label}
                        {serverSortKey === key ? (serverSortDir === "asc" ? <IconChevronUp className="h-4 w-4" /> : <IconChevronDown className="h-4 w-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="h-4 w-4" /></span>}
                      </button>
                    </th>
                  ))}
                  <th className="whitespace-nowrap py-2.5 px-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-600 w-32">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedServers.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                      {servers.length === 0 ? "No servers yet." : "No servers match your search or date range."}
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedServers.map((s) => {
                    const isExpanded = expandedServerId === s.id;
                    const serverApps = appsByServerId.get(s.id) ?? [];
                    const hasAppsOrProfiles = serverApps.length > 0;
                    const toggleRow = () => {
                      setExpandedServerId((id) => (id === s.id ? null : s.id));
                      if (expandedServerId === s.id) setExpandedAppId(null);
                    };
                    return (
                      <Fragment key={s.id}>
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
                            {hasAppsOrProfiles ? (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleRow(); }}
                                className="p-0.5 rounded text-slate-400 hover:text-slate-600"
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? "Collapse apps" : "Expand apps"}
                              >
                                {isExpanded ? <IconChevronDown className="h-4 w-4 text-blue-500" /> : <IconChevronRight className="h-4 w-4 text-slate-400" />}
                              </button>
                            ) : (
                              <span className="inline-block w-5" aria-hidden />
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-sm font-bold text-slate-900" onClick={toggleRow}>{s.name}</td>
                          <td className="py-3 px-3.5 text-[13px] font-mono text-slate-500" onClick={toggleRow}>{s.serialNumber}</td>
                          <td className="py-3 px-3.5 text-sm text-slate-600 font-mono" onClick={toggleRow}>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="truncate" title={s.licenseNumber?.trim() || undefined}>{s.licenseNumber?.trim() ? formatLicenseDisplay(s.licenseNumber) : "–"}</span>
                              {s.licenseNumber?.trim() && (
                                <button type="button" onClick={(e) => { e.stopPropagation(); downloadLicense(s.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Download license" title="Download license"><IconDownload className="w-4 h-4" /></button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-sm text-slate-600" onClick={toggleRow}>{s.username || s.userEmail}</td>
                          <td className="py-3 px-3.5" onClick={toggleRow}>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">{s.appCount ?? 0}</span>
                          </td>
                          <td className="py-3 px-3.5" onClick={toggleRow}>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">{s.profileCount}</span>
                          </td>
                          <td className="py-3 px-3.5" onClick={toggleRow}>
                            <StatusBadge status={s.licensed ? "Licensed" : "Pending"} />
                          </td>
                          <td className="py-3 px-3.5 text-sm text-slate-500" onClick={toggleRow}>{formatDate(s.createdAt)}</td>
                          <td className="py-3 px-3.5 text-left" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-start gap-1">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleOpenAddApp(s); }}
                                className="inline-flex items-center justify-center p-2 rounded-lg border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300"
                                aria-label={`Add app to ${s.name}`}
                                title="Add app"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setEditingServer(s); }}
                                className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400"
                                aria-label={`Edit server ${s.name}`}
                                title="Edit"
                              >
                                <IconPencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm(`Delete server "${s.name}"? This cannot be undone.`)) handleDeleteServer(s);
                                }}
                                disabled={deleting}
                                className="inline-flex items-center justify-center p-2 rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 hover:border-red-400 disabled:opacity-50"
                                aria-label={`Delete server ${s.name}`}
                                title="Delete"
                              >
                                <IconTrash className="h-4 w-4" />
                              </button>
                              {!s.licensed && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); /* TODO: license/activate server */ }}
                                  className="inline-flex items-center justify-center p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                                  aria-label="License"
                                  title="License"
                                >
                                  <IconKey className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={10} className="border-b border-slate-100 bg-[#eff6ff] py-1 pl-4 pr-4 pb-3 pt-1">
                              {serverApps.length === 0 ? (
                                <p className="pl-10 text-sm text-slate-500">No apps on this server.</p>
                              ) : (
                                <div className="ml-10 overflow-hidden rounded-xl border border-[#bfdbfe] bg-white shadow-sm" style={{ boxShadow: "0 1px 4px rgba(59,130,246,0.08)" }}>
                                  <table className="min-w-full border-collapse">
                                    <thead>
                                      <tr className="bg-[#dbeafe]">
                                        <th className="w-8 py-2 pl-3" aria-label="Expand" />
                                        {["App", "Serial", "License Number", "Owner", "Profiles", "Status", "Created"].map((h) => (
                                          <th key={h} className="whitespace-nowrap py-2 px-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-blue-700">{h}</th>
                                        ))}
                                        <th className="whitespace-nowrap py-2 px-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-blue-700 w-28">Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {serverApps.map((a) => {
                                        const appExpanded = expandedAppId === a.id;
                                        const appProfiles = profilesByAppId.get(a.id) ?? [];
                                        const toggleAppRow = () => setExpandedAppId((id) => (id === a.id ? null : a.id));
                                        return (
                                          <Fragment key={a.id}>
                                            <tr
                                              role="button"
                                              tabIndex={0}
                                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleAppRow(); } }}
                                              className={`cursor-pointer select-none transition-colors duration-150 ${appExpanded ? "bg-[#f5f3ff]" : "bg-white"}`}
                                              aria-expanded={appExpanded}
                                            >
                                              <td className="border-b border-[#eff6ff] py-2.5 pl-3" onClick={toggleAppRow}>
                                                {appProfiles.length > 0 ? (
                                                  <button type="button" onClick={(e) => { e.stopPropagation(); toggleAppRow(); }} className="p-0.5 rounded text-blue-400 hover:text-blue-600" aria-expanded={appExpanded}>
                                                    {appExpanded ? <IconChevronDown className="h-3.5 w-3.5 text-violet-500" /> : <IconChevronRight className="h-3.5 w-3.5 text-blue-400" />}
                                                  </button>
                                                ) : (
                                                  <span className="inline-block w-5" aria-hidden />
                                                )}
                                              </td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5 text-[13px] font-bold text-blue-900" onClick={toggleAppRow}>{a.name}</td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5 text-[11px] font-mono text-slate-400" onClick={toggleAppRow}>{a.serialNumber}</td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5 text-[11px] font-mono text-slate-400" onClick={toggleAppRow}>
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                  <span className="truncate" title={a.licenseNumber?.trim() || undefined}>{a.licenseNumber?.trim() ? formatLicenseDisplay(a.licenseNumber) : "–"}</span>
                                                  {a.licenseNumber?.trim() && (
                                                    <button type="button" onClick={(e) => { e.stopPropagation(); downloadLicense(a.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Download license" title="Download license"><IconDownload className="w-3.5 h-3.5" /></button>
                                                  )}
                                                </div>
                                              </td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5 text-[13px] text-slate-600" onClick={toggleAppRow}>{a.username || a.userEmail}</td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5" onClick={toggleAppRow}>
                                                <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border border-[#bfdbfe] bg-[#dbeafe] text-xs font-bold text-blue-800">{a.profileCount}</span>
                                              </td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5" onClick={toggleAppRow}>
                                                <StatusBadge status={a.licensed ? "Licensed" : "Pending"} />
                                              </td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5 text-[13px] text-slate-500" onClick={toggleAppRow}>{formatDate(a.createdAt)}</td>
                                              <td className="border-b border-[#eff6ff] py-2.5 px-3.5 text-left" onClick={(e) => e.stopPropagation()}>
                                                <div className="inline-flex items-center justify-start gap-1">
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      if (window.confirm(`Delete app "${a.name}"? This cannot be undone.`)) handleDeleteApp(a);
                                                    }}
                                                    disabled={deleting}
                                                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 hover:border-red-400 disabled:opacity-50"
                                                    aria-label={`Delete app ${a.name}`}
                                                    title="Delete"
                                                  >
                                                    <IconTrash className="h-3.5 w-3.5" />
                                                  </button>
                                                </div>
                                              </td>
                                            </tr>
                                            {appExpanded && (
                                              <tr>
                                                <td colSpan={9} className="border-b border-[#eff6ff] bg-[#f5f3ff] py-1 pl-3 pr-3 pb-3 pt-1">
                                                  {appProfiles.length === 0 ? (
                                                    <p className="pl-7 text-[13px] text-slate-500">No profiles on this app.</p>
                                                  ) : (
                                                    <div className="ml-7 overflow-hidden rounded-lg border border-[#ddd6fe] bg-white shadow-sm" style={{ boxShadow: "0 1px 3px rgba(139,92,246,0.08)" }}>
                                                      <table className="min-w-full border-collapse">
                                                        <thead>
                                                          <tr className="bg-[#ede9fe]">
                                                            {["Profile", "Owner", "Charge", "Status", "Created", "Due Date"].map((h) => (
                                                              <th key={h} className="whitespace-nowrap py-2 px-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-violet-700">{h}</th>
                                                            ))}
                                                            <th className="whitespace-nowrap py-2 px-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-violet-700 w-28">Actions</th>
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
                                                              <td className="border-b border-[#f5f3ff] py-2.5 px-3.5 text-left">
                                                                <div className="inline-flex items-center justify-start gap-1">
                                                                  <button
                                                                    type="button"
                                                                    onClick={() => cmsApi.admin.getProfile(p.id).then(setViewingProfile).catch(() => { })}
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400"
                                                                    aria-label={`View image for ${p.name}`}
                                                                    title="View"
                                                                  >
                                                                    <IconEye className="h-3.5 w-3.5" />
                                                                  </button>
                                                                  <button
                                                                    type="button"
                                                                    onClick={() => setProfileToDelete(p)}
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 hover:border-red-400"
                                                                    aria-label={`Delete ${p.name}`}
                                                                    title="Delete"
                                                                  >
                                                                    <IconTrash className="h-3.5 w-3.5" />
                                                                  </button>
                                                                </div>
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
                                      })}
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

        {/* Legend */}
        <div className="mt-3.5 flex flex-wrap items-center gap-5 pl-1">
          <span className="text-xs text-slate-400">Hierarchy:</span>
          {[
            { bg: "#dbeafe", border: "#bfdbfe", label: "Server level" },
            { bg: "#ede9fe", border: "#ddd6fe", label: "App level" },
            { bg: "#fff", border: "#e5e7eb", label: "Profile level" },
          ].map(({ bg, border, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded-sm border" style={{ background: bg, borderColor: border }} aria-hidden />
              <span className="text-xs text-slate-500">{label}</span>
            </div>
          ))}
        </div>
      </div>

      <EditServerModal
        show={editingServer !== null}
        server={editingServer as Server | null}
        onClose={() => setEditingServer(null)}
        onSave={handleSaveServer}
        isSaving={saving}
      />
      {serverToAddApps && (
        <AddAppToServerModal
          show={showAddAppModal}
          serverId={serverToAddApps.id}
          currentAppIds={currentAppIds}
          onClose={handleCloseAddApp}
          onAdd={handleAddAppsToServer}
        />
      )}
      <NewServerModal
        show={showNewServerModal}
        onClose={() => setShowNewServerModal(false)}
        onSave={handleCreateServer}
        isSaving={creatingServer}
      />
      <EditAppModal
        show={editingApp !== null}
        app={editingApp as App | null}
        onClose={() => setEditingApp(null)}
        onSave={handleSaveApp}
        isSaving={saving}
      />
      <NewProfileModal
        show={showProfileModal}
        editing={editingProfile}
        userCredits={999}
        onClose={() => { setShowProfileModal(false); setEditingProfile(null); }}
        onSave={handleSaveProfile}
        isSaving={saving}
        clients={clients}
        canChangeVisibility={true}
      />
      {viewingProfile && createPortal(
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center"
          onClick={() => setViewingProfile(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-view-profile-title"
        >
          <div className="absolute inset-0 bg-black/60" aria-hidden />
          <div
            className="relative z-10 mx-3 sm:mx-6 flex flex-col w-full max-w-[560px] h-[80vh] max-h-[90vh] rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between shrink-0 px-4 py-3 border-b border-slate-200 bg-white">
              <h2 id="admin-view-profile-title" className="text-lg font-bold text-slate-900 truncate pr-10">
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
      <DeleteProfileConfirmModal
        profile={profileToDelete ? { id: profileToDelete.id, name: profileToDelete.name, userId: profileToDelete.userId, companyId: null, imageUrl: null, model: null, active: profileToDelete.active, charge: profileToDelete.charge, createdAt: profileToDelete.createdAt, nextPaymentAt: profileToDelete.expiresAt } : null}
        onClose={() => setProfileToDelete(null)}
        onConfirm={handleConfirmDeleteProfile}
        isDeleting={deleting}
        removeFromApp={true}
      />
      <CopiedLicenseDialog show={!!copiedLicense} license={copiedLicense ?? ""} onClose={() => setCopiedLicense(null)} />
      <LicenseCreatedDialog
        show={!!createdLicense}
        licenseNumber={createdLicense ?? ""}
        title="Server license created"
        onClose={() => setCreatedLicense(null)}
      />
    </div>
  );
}
