import { useMemo, useState, useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DataTable from "react-data-table-component";
import type { TableColumn } from "react-data-table-component";
import { cmsApi, type App, type User, type Server, type Profile } from "../../api/cmsApi";
import { IconSquaresGrid, IconTable, ProfileIcon, IconPencil, IconTrash, IconKey, IconDownload } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { NothingFoundState } from "../ui/EmptySearchState";
import { NewAppModal } from "./NewAppModal";
import { EditAppModal } from "./EditAppModal";
import type { NewAppModalSaveExtra } from "./NewAppModal";
import type { EditAppModalSaveExtra } from "./EditAppModal";
import { ProfilesPage } from "../profiles/ProfilesPage";
import { formatLicenseDisplay, downloadLicense } from "../../utils/format";
import { CopiedLicenseDialog } from "../ui/CopiedLicenseDialog";
import { LicenseCreatedDialog } from "../ui/LicenseCreatedDialog";
import { AddProfileToAppModal } from "../profiles/AddProfileToAppModal";

const PAGE_SIZES_TABLE = [10, 15, 20, 25, 50];
const PAGE_SIZES_CARD = [8, 12, 16, 32];

type AppCardProps = {
  app: App;
  serverName: string | null;
  formatDateTime: (dateStr: string | null) => string;
  onEdit: (app: App) => void;
  onDelete: (app: App) => void;
  onLicense: (app: App) => void;
  onClick: (app: App) => void;
};

function AppCard({ app, serverName, formatDateTime, onEdit, onDelete, onLicense, onClick }: AppCardProps) {
  const licenseDisplay = app.licenseNumber?.trim() ?? null;
  const handleDownloadLicense = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!licenseDisplay) return;
    downloadLicense(licenseDisplay);
  };

  const accentColor = app.licensed ? "#22c88a" : "#f59e0b";
  const profileCount = app.profileCount ?? 0;

  const isLicensed = app.licensed;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick(app)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(app);
        }
      }}
      className={`group w-[320px] rounded-[24px] py-3 px-5 relative overflow-hidden cursor-pointer transition-all duration-300 hover:translate-y-[-5px] shadow-[0_2px_0_rgba(255,255,255,0.8)_inset,0_8px_32px_rgba(80,100,160,0.1),0_1px_3px_rgba(80,100,160,0.08)] hover:shadow-[0_2px_0_rgba(255,255,255,0.8)_inset,0_20px_60px_rgba(80,100,160,0.18),0_4px_12px_rgba(80,100,160,0.1)] ${isLicensed ? "licensed" : "unlicensed"}`}
      style={{
        fontFamily: "'Syne', sans-serif",
        background: "rgba(255, 255, 255, 0.72)",
        backdropFilter: "blur(20px) saturate(180%)",
        WebkitBackdropFilter: "blur(20px) saturate(180%)",
        border: "1px solid rgba(255, 255, 255, 0.9)",
      }}
    >
      <div
        className="absolute -top-10 -right-10 w-[200px] h-[200px] rounded-full pointer-events-none blur-[55px] opacity-45 group-hover:opacity-70 transition-opacity duration-300"
        style={{ background: isLicensed ? "rgba(0, 196, 125, 0.35)" : "rgba(245, 158, 11, 0.3)" }}
        aria-hidden
      />
      <div className="absolute top-5 right-5 z-[2] flex gap-[5px]">
        <span className={`w-[7px] h-[7px] rounded-full ${isLicensed ? "bg-[#00c47d] shadow-[0_0_0_3px_rgba(0,196,125,0.2)] animate-pulse" : "bg-[#f59e0b] shadow-[0_0_0_3px_rgba(245,158,11,0.2)]"}`} />
        <span className="w-[7px] h-[7px] rounded-full bg-[#dde2ee]" />
        <span className="w-[7px] h-[7px] rounded-full bg-[#dde2ee]" />
      </div>
      <div className={`w-12 h-12 rounded-[14px] flex items-center justify-center mb-4 relative z-[1] border ${isLicensed ? "bg-[rgba(0,196,125,0.12)] border-[rgba(0,196,125,0.25)]" : "bg-[rgba(245,158,11,0.1)] border-[rgba(245,158,11,0.25)]"}`}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="3" y="3" width="7" height="7" rx="1.5" fill={accentColor} opacity="0.9" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" fill={accentColor} opacity="0.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" fill={accentColor} opacity="0.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" fill={accentColor} opacity="0.25" />
        </svg>
      </div>
      <div className="relative z-[1] flex flex-col">
        <div className="text-[21px] font-extrabold tracking-[-0.02em] text-[#0d0f14] mb-[5px] truncate" title={app.name}>{app.name}</div>
        <div className="font-mono text-[10.5px] text-[#8892a4] tracking-[0.02em] mb-3 min-w-0 overflow-hidden" style={{ fontFamily: "'DM Mono', monospace" }} title={app.serialNumber ?? undefined}>
          <span className="block truncate">ID · {app.serialNumber ?? "—"}</span>
        </div>
        <span className={`inline-flex items-center gap-[5px] py-[3px] px-2 rounded-md text-[10px] font-bold tracking-[0.05em] uppercase mb-4 w-fit border ${isLicensed ? "bg-[rgba(0,196,125,0.12)] text-[#009960] border-[rgba(0,196,125,0.25)]" : "bg-[rgba(245,158,11,0.1)] text-[#b45309] border-[rgba(245,158,11,0.25)]"}`}>
          <span className={`w-[5px] h-[5px] rounded-full ${isLicensed ? "bg-[#00c47d]" : "bg-[#f59e0b]"}`} />
          {isLicensed ? "Licensed" : "Unlicensed"}
        </span>
        <div className="flex flex-col gap-2 mb-4 mt-auto">
          <div className="flex items-center justify-between gap-3 py-2 px-3 bg-white/65 border border-black/6 rounded-[11px]">
            <span className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#8892a4] whitespace-nowrap">License</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className={`text-[11px] font-bold text-right truncate max-w-[120px] ${licenseDisplay ? "font-mono text-[#0d0f14] tracking-[0.04em]" : "text-[#8892a4] italic font-normal"}`} style={licenseDisplay ? { fontFamily: "'DM Mono', monospace" } : undefined} title={licenseDisplay ?? undefined}>{licenseDisplay ? formatLicenseDisplay(licenseDisplay, 16) : "Not activated"}</span>
              {licenseDisplay && (
                <button
                  type="button"
                  onClick={handleDownloadLicense}
                  className="shrink-0 p-1.5 rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
                  aria-label="Download license"
                  title="Download license"
                >
                  <IconDownload className="w-[11px] h-[11px]" />
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 py-2 px-3 bg-white/65 border border-black/6 rounded-[11px]">
            <span className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#8892a4] whitespace-nowrap">Server</span>
            <span className="text-[11px] font-bold text-right truncate max-w-[140px]" title={serverName ?? undefined}>{serverName ?? "—"}</span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2 px-3 bg-white/65 border border-black/6 rounded-[11px]">
            <span className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#8892a4] whitespace-nowrap">Profiles</span>
            <span className={`inline-flex items-center gap-[5px] py-[3px] px-[9px] rounded-full text-[11px] font-bold ${isLicensed ? "bg-[rgba(0,196,125,0.12)] text-[#009960] border border-[rgba(0,196,125,0.25)]" : "bg-[rgba(245,158,11,0.1)] text-[#b45309] border border-[rgba(245,158,11,0.25)]"}`}>
              <ProfileIcon className="w-[11px] h-[11px] shrink-0" />
              {profileCount} {profileCount === 1 ? "Profile" : "Profiles"}
            </span>
          </div>
        </div>
        <div className="h-px bg-black/7 mb-3" />
        <div className="flex flex-wrap gap-2 mb-2" onClick={(e) => e.stopPropagation()}>
          {!app.licensed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLicense(app);
              }}
              className="inline-flex items-center justify-center p-1 rounded-lg text-white transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              style={{
                background: "linear-gradient(135deg, #4f6ef7, #7b5ea7)",
                boxShadow: "0 4px 20px rgba(79, 110, 247, 0.35)",
              }}
              aria-label="Activate license"
              title="Activate license"
            >
              <IconKey className="w-6 h-6" />
            </button>
          )}
          <button type="button" onClick={() => onEdit(app)} className="inline-flex items-center justify-center rounded-lg p-2 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50" aria-label="Edit app" title="Edit"><IconPencil className="w-4 h-4" /></button>
          <button type="button" onClick={() => onDelete(app)} className="inline-flex items-center justify-center rounded-lg p-2 border border-red-200 text-red-700 bg-white hover:bg-red-50" aria-label="Delete app" title="Delete"><IconTrash className="w-4 h-4" /></button>
        </div>
        <div className="flex items-center gap-[5px] font-mono text-[10.5px] text-[#8892a4]" style={{ fontFamily: "'DM Mono', monospace" }}>
          <svg className="w-[11px] h-[11px] opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
          Created {formatDateTime(app.createdAt)}
        </div>
      </div>
    </div>
  );
}

type AppsPageProps = {
  user: User;
  apps: App[];
  servers: Server[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onCreate: (payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; serverId?: string | null; userId?: string }) => Promise<App | void>;
  onUpdate: (id: string, payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; licensed?: boolean; serverId?: string | null; userId?: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onViewAccount?: () => void;
};

export function AppsPage({ user, apps, servers, loading, onRefresh, onCreate, onUpdate, onDelete, onViewAccount }: AppsPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"table" | "card">(() => {
    try {
      const s = localStorage.getItem("cmsAppsViewMode");
      if (s === "table" || s === "card") return s;
    } catch { /* ignore */ }
    return "card";
  });
  const [pageSizeTable, setPageSizeTable] = useState(10);
  const [pageSizeCard, setPageSizeCard] = useState(8);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingApp, setEditingApp] = useState<App | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [appToDelete, setAppToDelete] = useState<App | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [companyMembers, setCompanyMembers] = useState<Array<{ id: string; username: string; email: string }>>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [selectedFromServerId, setSelectedFromServerId] = useState<string | null>(null);
  const [selectedAppProfiles, setSelectedAppProfiles] = useState<Profile[]>([]);
  const [selectedAppProfilesLoading, setSelectedAppProfilesLoading] = useState(false);
  const [addProfileTargetApp, setAddProfileTargetApp] = useState<App | null>(null);
  const [addProfileCurrentProfileIds, setAddProfileCurrentProfileIds] = useState<Set<string>>(new Set());
  const [copiedLicense, setCopiedLicense] = useState<string | null>(null);
  const [createdLicense, setCreatedLicense] = useState<string | null>(null);
  const hasReachedAppLimit = user.type === "customer" && apps.length >= 1;

  const pageSize = viewMode === "table" ? pageSizeTable : pageSizeCard;
  const setPageSize = useCallback((n: number) => {
    if (viewMode === "table") setPageSizeTable(n);
    else setPageSizeCard(n);
    setPage(1);
  }, [viewMode]);

  useEffect(() => {
    try {
      localStorage.setItem("cmsAppsViewMode", viewMode);
    } catch { /* ignore */ }
  }, [viewMode]);

  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  useEffect(() => {
    if (loading) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? apps
      : apps.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.serialNumber ?? "").toLowerCase().includes(q) ||
          (a.licenseNumber ?? "").toLowerCase().includes(q) ||
          (a.username ?? "").toLowerCase().includes(q) ||
          (a.userEmail ?? "").toLowerCase().includes(q)
      );
    return [...list].sort((a, b) => (b.licensed ? 1 : 0) - (a.licensed ? 1 : 0));
  }, [apps, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page, pageSize]);

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const formatDateOnly = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const licensedCount = apps.filter((a) => a.licensed).length;
  const unlicensedCount = apps.length - licensedCount;
  const showOwner = user.type === "admin" || user.type === "superadmin";

  useEffect(() => {
    if (user.type !== "admin" && user.type !== "superadmin") {
      setCompanyMembers([]);
      return;
    }
    if (user.type === "admin") {
      // Admin: only users from the same company
      cmsApi.admin
        .companyPendingUsers()
        .then((data) => {
          const members = (data.users || [])
            .filter((u) => (u.status ?? "active") === "active")
            .map((u) => ({
              id: u.id,
              username: u.username,
              email: u.email,
            }));
          setCompanyMembers(members);
        })
        .catch(() => setCompanyMembers([]));
    } else {
      // Superadmin: can assign to any client
      cmsApi.admin
        .clients()
        .then((data) => {
          const members = (data.clients || [])
            .filter((c) => (c.status ?? "active") === "active")
            .map((c) => ({
              id: c.id,
              username: c.username,
              email: c.email,
            }));
          setCompanyMembers(members);
        })
        .catch(() => setCompanyMembers([]));
    }
  }, [user.type]);

  const handleSave = async (
    payload: { name?: string; serialNumber: string; serverId?: string | null },
    extra?: NewAppModalSaveExtra
  ) => {
    if (hasReachedAppLimit) {
      window.alert("Customers can only create one app.");
      setShowNewModal(false);
      return;
    }
    setSaving(true);
    try {
      const created = await onCreate({
        ...payload,
        userId: extra?.userId,
      });
      await onRefresh();
      setShowNewModal(false);
      if (created?.licenseNumber) {
        setCreatedLicense(created.licenseNumber);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (
    appId: string,
    payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; licensed?: boolean; serverId?: string | null },
    extra?: EditAppModalSaveExtra
  ) => {
    setSavingEdit(true);
    try {
      await onUpdate(appId, { ...payload, userId: extra?.userId });
      await onRefresh();
      setEditingApp(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleActivateAppLicense = useCallback(
    async (app: App) => {
      setSavingEdit(true);
      try {
        await onUpdate(app.id, {
          licenseNumber: "1",
          licensed: true,
        });
        await onRefresh();
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Failed to activate app license.");
      } finally {
        setSavingEdit(false);
      }
    },
    [onUpdate, onRefresh]
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!appToDelete) return;
    setDeleting(true);
    try {
      await onDelete(appToDelete.id);
      await onRefresh();
      setAppToDelete(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to delete app.");
    } finally {
      setDeleting(false);
    }
  }, [appToDelete, onDelete, onRefresh]);

  const selectedApp = useMemo(
    () => (selectedAppId ? apps.find((a) => a.id === selectedAppId) ?? null : null),
    [apps, selectedAppId]
  );

  useEffect(() => {
    const navState = location.state as
      | { selectedAppId?: string; fromServer?: boolean; serverId?: string }
      | null;
    if (!navState?.selectedAppId) return;
    setSelectedAppId(navState.selectedAppId);
    setSelectedFromServerId(
      navState.fromServer && navState.serverId ? navState.serverId : null
    );
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!selectedAppId) return;
    if (!apps.some((a) => a.id === selectedAppId)) {
      setSelectedAppId(null);
      setSelectedFromServerId(null);
      setSelectedAppProfiles([]);
    }
  }, [apps, selectedAppId]);

  const loadSelectedAppProfiles = useCallback(async () => {
    if (!selectedAppId) {
      setSelectedAppProfiles([]);
      return [];
    }
    setSelectedAppProfilesLoading(true);
    try {
      const list = await cmsApi.profiles.list({ appId: selectedAppId });
      setSelectedAppProfiles(list.profiles);
      return list.profiles;
    } catch {
      setSelectedAppProfiles([]);
      return [];
    } finally {
      setSelectedAppProfilesLoading(false);
    }
  }, [selectedAppId]);

  useEffect(() => {
    if (!selectedAppId) {
      setSelectedAppProfiles([]);
      return;
    }
    loadSelectedAppProfiles();
  }, [selectedAppId, loadSelectedAppProfiles]);

  useEffect(() => {
    if (!addProfileTargetApp) {
      setAddProfileCurrentProfileIds(new Set());
      return;
    }
    cmsApi.profiles
      .list({ appId: addProfileTargetApp.id })
      .then((res) => setAddProfileCurrentProfileIds(new Set(res.profiles.map((p) => p.id))))
      .catch(() => setAddProfileCurrentProfileIds(new Set()));
  }, [addProfileTargetApp]);

  const handleCreateSelectedAppProfile = useCallback(
    async (payload: {
      name: string;
      imageUrl: string | null;
      sourcePhotoBase64?: string | null;
      active: boolean;
      charge: number;
    }) => {
      if (!selectedAppId) return;
      await cmsApi.profiles.create({ ...payload, appId: selectedAppId });
      await onRefresh();
      await loadSelectedAppProfiles();
    },
    [selectedAppId, onRefresh, loadSelectedAppProfiles]
  );

  const handleUpdateSelectedAppProfile = useCallback(
    async (
      id: string,
      payload: { name: string; imageUrl: string | null; active: boolean; charge: number }
    ) => {
      await cmsApi.profiles.update(id, payload);
      await loadSelectedAppProfiles();
    },
    [loadSelectedAppProfiles]
  );

  const handleDeleteSelectedAppProfile = useCallback(
    async (id: string) => {
      if (!selectedAppId) return;
      await cmsApi.apps.removeProfile(selectedAppId, id);
      await loadSelectedAppProfiles();
      await onRefresh();
    },
    [selectedAppId, loadSelectedAppProfiles, onRefresh]
  );

  const handleAddProfilesToSelectedApp = useCallback(
    async (profileIds: string[]) => {
      if (!selectedAppId) return;
      await cmsApi.apps.addProfiles(selectedAppId, profileIds);
      await onRefresh();
      await loadSelectedAppProfiles();
    },
    [selectedAppId, onRefresh, loadSelectedAppProfiles]
  );

  const handleAppClick = useCallback((row: App) => {
    setSelectedAppId(row.id);
    setSelectedFromServerId(null);
  }, []);

  const tableColumns: TableColumn<App>[] = useMemo(
    () => [
      { id: "name", name: "Name", sortable: true, selector: (row) => row.name, minWidth: "140px", grow: 1, cell: (row) => <span className="font-medium text-slate-900 truncate block" title={row.name}>{row.name}</span> },
      ...(showOwner
        ? [{
          id: "owner",
          name: "Owner",
          sortable: true,
          selector: (row: App) => row.username ?? row.userEmail ?? "",
          minWidth: "150px",
          cell: (row: App) => (
            <span className="text-slate-700 truncate block" title={row.userEmail ?? row.username ?? undefined}>
              {row.username || row.userEmail || "—"}
            </span>
          ),
        } satisfies TableColumn<App>]
        : []),
      {
        id: "serialNumber",
        name: "Serial number",
        sortable: true,
        selector: (row) => row.serialNumber ?? "",
        minWidth: "160px",
        cell: (row) => (
          <span className="block max-w-[220px] truncate whitespace-nowrap text-slate-700 font-mono text-sm" title={row.serialNumber ?? undefined}>
            {row.serialNumber ?? "—"}
          </span>
        ),
      },
      {
        id: "licenseNumber", name: "License number", sortable: true, selector: (row) => row.licenseNumber ?? "", minWidth: "160px", cell: (row) => (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-slate-700 font-mono text-sm truncate" title={row.licenseNumber?.trim() || undefined}>{row.licenseNumber?.trim() ? formatLicenseDisplay(row.licenseNumber) : "—"}</span>
            {row.licenseNumber?.trim() && (
              <button type="button" onClick={(e) => { e.stopPropagation(); downloadLicense(row.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Download license" title="Download license"><IconDownload className="w-4 h-4" /></button>
            )}
          </div>
        )
      },
      { id: "profileCount", name: "Profiles", width: "90px", sortable: true, selector: (row) => row.profileCount ?? 0, cell: (row) => <span className="text-slate-700 font-medium">{row.profileCount ?? 0}</span> },
      { id: "created", name: "Created", width: "200px", sortable: true, selector: (row) => row.createdAt, cell: (row) => <span className="text-slate-700 whitespace-nowrap">{formatDateTime(row.createdAt)}</span> },
      {
        id: "status",
        name: "Status",
        width: "110px",
        cell: (row) => (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.licensed ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            {row.licensed ? "Licensed" : "Unlicensed"}
          </span>
        ),
      },
      {
        id: "actions",
        name: "Action",
        width: "220px",
        minWidth: "220px",
        cell: (row) => (
          <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAddProfileTargetApp(row);
              }}
              className="inline-flex items-center justify-center rounded-lg p-2 border border-indigo-200 text-indigo-700 bg-white hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
              aria-label={`Add profile to ${row.name}`}
              title={`Add profile to ${row.name}`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
            {!row.licensed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleActivateAppLicense(row);
                }}
                className="inline-flex items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                aria-label="License"
                title="License"
              >
                <IconKey className="w-8 h-8" />
              </button>
            )}
            <button type="button" onClick={(e) => { e.stopPropagation(); setEditingApp(row); }} className="inline-flex items-center justify-center rounded-lg p-2 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1" aria-label="Edit app" title="Edit"><IconPencil className="w-4 h-4" /></button>
            <button type="button" onClick={(e) => { e.stopPropagation(); setAppToDelete(row); }} className="inline-flex items-center justify-center rounded-lg p-2 border border-red-200 text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1" aria-label="Delete app" title="Delete"><IconTrash className="w-4 h-4" /></button>
          </div>
        ),
        ignoreRowClick: true,
      },
    ],
    [servers, showOwner, handleActivateAppLicense]
  );

  const tableStyles = useMemo(
    () => ({
      tableWrapper: { style: { display: "flex", flexDirection: "column" as const, minHeight: 0, flex: 1, width: "100%" } },
      table: { style: { tableLayout: "fixed" as const, width: "100%", minWidth: "100%", borderCollapse: "collapse" as const, border: "1px solid #e2e8f0" } },
      headRow: { style: { backgroundColor: "#4f46e5", minHeight: "44px", color: "#fff", borderBottom: "2px solid #e2e8f0" } },
      headCells: { style: { color: "#fff", fontWeight: 600, fontSize: "13px", paddingLeft: "12px", paddingRight: "12px", paddingTop: "12px", paddingBottom: "12px", whiteSpace: "nowrap" as const, overflow: "hidden", textOverflow: "ellipsis" } },
      rows: { style: { minHeight: "52px", borderBottom: "1px solid #e2e8f0", backgroundColor: "#fff", cursor: "pointer" }, stripedStyle: { backgroundColor: "#f8fafc" } },
      cells: { style: { paddingLeft: "12px", paddingRight: "12px", paddingTop: "10px", paddingBottom: "10px", fontSize: "14px", color: "#334155" } },
      pagination: { style: { borderTop: "1px solid #e2e8f0", backgroundColor: "#f8fafc", minHeight: "44px" } },
    }),
    []
  );

  if (loading) {
    return <div className="flex flex-1 flex-col min-h-0" aria-busy="true" />;
  }

  if (selectedApp) {
    return (
      <div className="flex flex-1 flex-col min-h-0">
        <div className="shrink-0 px-4 sm:px-6 pt-4 sm:pt-6 mb-2">
          <button
            type="button"
            onClick={() => {
              if (selectedFromServerId) {
                navigate(`/servers/${selectedFromServerId}/apps`);
                return;
              }
              setSelectedAppId(null);
            }}
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            {selectedFromServerId ? "Back to servers" : "Back to apps"}
          </button>
        </div>

        <div className="shrink-0 px-4 sm:px-6 mb-2">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-3 sm:p-4">
              <div className="min-w-0">
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${selectedApp.licensed
                    ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                    : "bg-amber-100 text-amber-700 border border-amber-200"
                    }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${selectedApp.licensed ? "bg-emerald-500" : "bg-amber-500"}`} />
                  {selectedApp.licensed ? "Licensed" : "Unlicensed"}
                </span>
                <h2 className="mt-1 text-base font-bold text-slate-900 truncate" title={selectedApp.name}>
                  {selectedApp.name}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1" title={selectedApp.serialNumber ?? undefined}>
                    <svg className="h-3.5 w-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 3H5a2 2 0 00-2 2v4m16 0V5a2 2 0 00-2-2h-4M9 21H5a2 2 0 01-2-2v-4m16 0v4a2 2 0 01-2 2h-4" />
                    </svg>
                    ID · <span className="font-mono">{selectedApp.serialNumber ?? "—"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ProfileIcon className="h-3.5 w-3.5 text-slate-400" />
                    {(selectedApp.profileCount ?? 0)} profile{(selectedApp.profileCount ?? 0) !== 1 ? "s" : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <svg className="h-3.5 w-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    Created {formatDateOnly(selectedApp.createdAt)}
                  </span>
                  {showOwner && (selectedApp.username || selectedApp.userEmail) ? (
                    <span className="inline-flex items-center gap-1 truncate" title={selectedApp.userEmail ?? selectedApp.username ?? undefined}>
                      <svg className="h-3.5 w-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      Owner: {selectedApp.username || selectedApp.userEmail}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex">
          <ProfilesPage
            user={user}
            app={selectedApp}
            profiles={selectedAppProfiles}
            loading={selectedAppProfilesLoading}
            onRefresh={async () => {
              await loadSelectedAppProfiles();
            }}
            onCreate={handleCreateSelectedAppProfile}
            onUpdate={handleUpdateSelectedAppProfile}
            onDelete={handleDeleteSelectedAppProfile}
            onAddProfiles={handleAddProfilesToSelectedApp}
            onViewAccount={onViewAccount}
            showSummaryCards={false}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0 p-4 sm:p-6">
      <div className="mb-4">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Apps</h3>
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:gap-4">
              <div className="sm:border-r sm:border-slate-200 sm:pr-4 sm:min-w-0">
                <p className="text-sm text-slate-700">{apps.length} app{apps.length !== 1 ? "s" : ""}</p>
              </div>
              <div className="sm:flex-1 min-w-0 text-sm text-slate-700">
                <span>{apps.length} total</span>
                <span className="text-slate-400 mx-1.5">·</span>
                <span className="font-medium text-emerald-600">{licensedCount} licensed</span>
                <span className="text-slate-400 mx-1.5">·</span>
                <span className="text-slate-500">{unlicensedCount} unlicensed</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 shrink-0 order-1">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group">
            <button type="button" onClick={() => setViewMode("card")} className={`flex items-center justify-center rounded-md p-2 text-sm font-medium ${viewMode === "card" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`} aria-pressed={viewMode === "card"}>
              <IconSquaresGrid className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setViewMode("table")} className={`flex items-center justify-center rounded-md p-2 text-sm font-medium ${viewMode === "table" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`} aria-pressed={viewMode === "table"}>
              <IconTable className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="relative flex items-center justify-center flex-1 min-w-0 order-2">
          <div className="relative w-full max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </span>
            <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search apps..." className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-100 bg-white/80 text-sm text-slate-600 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 focus:bg-white" />
          </div>
        </div>
        <div className="shrink-0 order-3">
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            disabled={hasReachedAppLimit}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            title={hasReachedAppLimit ? "Customers can only create one app." : "Create a new app"}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            New app
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
        {filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12">
            {search.trim() ? <NothingFoundState message="No apps match your search." /> : <NothingFoundState message="No apps yet. Create one to get started." />}
          </div>
        ) : viewMode === "table" ? (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <DataTable
                columns={tableColumns}
                data={paginated}
                keyField="id"
                pagination={false}
                striped
                customStyles={tableStyles}
                noDataComponent={<NothingFoundState message="No apps." />}
                onRowClicked={handleAppClick}
              />
            </div>
            <div className="shrink-0 mt-auto border-t border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between text-sm text-slate-600">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2">Rows per page:
                  <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700">
                    {PAGE_SIZES_TABLE.map((n) => (<option key={n} value={n}>{n}</option>))}
                  </select>
                </span>
                <span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPage(1)} disabled={page <= 1} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="First page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg></button>
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Previous page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg></button>
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Next page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg></button>
                <button type="button" onClick={() => setPage(totalPages)} disabled={page >= totalPages} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Last page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" /></svg></button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex-1 overflow-auto p-4" style={{ background: "#d6d8dc", fontFamily: "'DM Sans', sans-serif" }}>
              <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-5 justify-items-center">
                {paginated.map((a) => (
                  <AppCard
                    key={a.id}
                    app={a}
                    serverName={a.serverId ? servers.find((s) => s.id === a.serverId)?.name ?? null : null}
                    formatDateTime={formatDateTime}
                    onEdit={setEditingApp}
                    onDelete={setAppToDelete}
                    onLicense={(app) => void handleActivateAppLicense(app)}
                    onClick={handleAppClick}
                  />
                ))}
              </div>
            </div>
            <div className="shrink-0 mt-auto border-t border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between text-sm text-slate-600">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2">Rows per page:
                  <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700">
                    {PAGE_SIZES_CARD.map((n) => (<option key={n} value={n}>{n}</option>))}
                  </select>
                </span>
                <span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPage(1)} disabled={page <= 1} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="First page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg></button>
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Previous page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg></button>
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Next page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg></button>
                <button type="button" onClick={() => setPage(totalPages)} disabled={page >= totalPages} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Last page"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" /></svg></button>
              </div>
            </div>
          </div>
        )}
      </div>

      <NewAppModal
        show={showNewModal}
        onClose={() => setShowNewModal(false)}
        onSave={handleSave}
        isSaving={saving}
        clients={companyMembers}
      />
      <EditAppModal
        show={editingApp !== null}
        app={editingApp}
        onClose={() => setEditingApp(null)}
        onSave={handleEditSave}
        isSaving={savingEdit}
        clients={companyMembers}
      />

      {appToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onClick={() => !deleting && setAppToDelete(null)} role="dialog" aria-modal="true" aria-labelledby="delete-app-title">
          <div className="relative w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <h2 id="delete-app-title" className="text-lg font-bold text-slate-900 mb-2">Delete app?</h2>
            <p className="text-sm text-slate-600 mb-4">Delete <span className="font-medium text-slate-900">&quot;{appToDelete.name}&quot;</span>? This cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => !deleting && setAppToDelete(null)} disabled={deleting} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={handleDeleteConfirm} disabled={deleting} className="px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2">{deleting ? "Deleting…" : "Delete"}</button>
            </div>
          </div>
        </div>
      )}

      {addProfileTargetApp && (
        <AddProfileToAppModal
          show={true}
          appId={addProfileTargetApp.id}
          currentProfileIds={addProfileCurrentProfileIds}
          onClose={() => setAddProfileTargetApp(null)}
          onAdd={async (profileIds) => {
            await cmsApi.apps.addProfiles(addProfileTargetApp.id, profileIds);
            await onRefresh();
            setAddProfileTargetApp(null);
          }}
        />
      )}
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
