import { useMemo, useState, useCallback, useEffect } from "react";
import DataTable from "react-data-table-component";
import type { TableColumn } from "react-data-table-component";
import { StyleSheetManager } from "styled-components";
import isPropValid from "@emotion/is-prop-valid";
import type { Profile, Server, App } from "../../api/cmsApi";
import type { User } from "../../api/cmsApi";
import { cmsApi } from "../../api/cmsApi";
import { IconPencil, IconTrash, IconSquaresGrid, IconTable, IconEye, IconCurrency } from "../ui/Icons";
import { TableActionButtons } from "../ui/TableActionButtons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { useNotifications } from "../../context/NotificationContext";
import { NothingFoundState } from "../ui/EmptySearchState";
import type { NewProfileModalSaveExtra } from "./NewProfileModal";
import { NewProfileModal } from "./NewProfileModal";
import { AddProfileToAppModal } from "./AddProfileToAppModal";
import { DeleteProfileConfirmModal } from "./DeleteProfileConfirmModal";

const PAGE_SIZES = [10, 15, 20, 25, 50];

// Summary card icons (reference design)
const IconUsers = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
const IconZap = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);
const IconAlert = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

function isValidImageSrc(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const s = url.trim();
  if (s.startsWith("data:image/") && s.includes(",")) return true;
  if (s.startsWith("http://") || s.startsWith("https://")) return true;
  return false;
}

type ProfilesPageProps = {
  user: User;
  server?: Server | null;
  app?: App | null;
  profiles: Profile[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onCreate: (payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }) => Promise<void>;
  onUpdate: (id: string, payload: { name: string; imageUrl: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }, extra?: NewProfileModalSaveExtra) => Promise<void>;
  onDelete: (id: string) => Promise<{ ok: boolean; refundCredits?: number; refundedToCurrentUser?: boolean } | void>;
  onViewAccount?: () => void;
  onAddProfiles?: (profileIds: string[]) => Promise<void>;
  /** Open the credits/top-up dialog (e.g. when charge fails due to insufficient credits). */
  onOpenCredits?: () => void;
  /** Called after user is updated (e.g. after successful charge so header credits refresh). */
  onUserUpdated?: (user: User) => void;
  /** Hide summary stats cards (used on app home page). */
  showSummaryCards?: boolean;
  /** Use compact padding (e.g. when embedded in admin layout with sidebar). */
  compactPadding?: boolean;
  clients?: Array<{ id: string; username: string; email: string; isAdmin?: boolean }>;
};

export function ProfilesPage({
  user,
  app,
  profiles,
  loading,
  onRefresh,
  onCreate,
  onUpdate,
  onDelete,
  onAddProfiles,
  onOpenCredits,
  onUserUpdated,
  showSummaryCards = true,
  compactPadding = false,
  clients,
}: ProfilesPageProps) {
  const { addNotification } = useNotifications();
  const [viewMode, setViewMode] = useState<"table" | "card">(() => {
    try {
      const s = localStorage.getItem("cmsProfilesViewMode");
      if (s === "table" || s === "card") return s;
    } catch { /* ignore */ }
    return "table";
  });
  const [pageSize, setPageSizeState] = useState(10);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [viewingProfile, setViewingProfile] = useState<Profile | null>(null);
  const [profileToDelete, setProfileToDelete] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [profileToCharge, setProfileToCharge] = useState<Profile | null>(null);
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [showAddProfileModal, setShowAddProfileModal] = useState(false);

  const setPageSize = useCallback((n: number) => {
    setPageSizeState(n);
    setPage(1);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("cmsProfilesViewMode", viewMode);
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
      ? profiles
      : profiles.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.ownerUsername ?? "").toLowerCase().includes(q) ||
          (p.ownerEmail ?? "").toLowerCase().includes(q) ||
          String(p.charge).includes(q)
      );
    return [...list].sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0));
  }, [profiles, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const handleSave = async (
    payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility },
    extra?: NewProfileModalSaveExtra
  ) => {
    setSaving(true);
    try {
      if (editingProfile) {
        await onUpdate(editingProfile.id, { name: payload.name, imageUrl: payload.imageUrl, active: payload.active, charge: payload.charge, visibility: payload.visibility }, extra);
        setEditingProfile(null);
      } else {
        await onCreate(payload);
      }
      await onRefresh();
      setShowNewModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!profileToDelete) return;
    setDeleting(true);
    try {
      const res = await onDelete(profileToDelete.id);
      if (res?.refundCredits && res.refundCredits > 0) {
        const data = await cmsApi.auth.me();
        if (data?.user) onUserUpdated?.(data.user);
        const message =
          res.refundedToCurrentUser
            ? `${res.refundCredits} credits refunded to your account.`
            : `${res.refundCredits} credits refunded to profile owner.`;
        addNotification({ title: "Profile deleted", message, type: "success" });
      }
      await onRefresh();
      setProfileToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmCharge = async () => {
    if (!profileToCharge) return;
    setCharging(true);
    setChargeError(null);
    try {
      await cmsApi.profiles.charge(profileToCharge.id);
      const data = await cmsApi.auth.me();
      if (data?.user) onUserUpdated?.(data.user);
      await onRefresh();
      setProfileToCharge(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Charge failed.";
      if (message.includes("Insufficient") || message.includes("top up")) {
        setChargeError(message);
      } else {
        setChargeError(message);
      }
    } finally {
      setCharging(false);
    }
  };

  const handleCloseChargeDialog = () => {
    setProfileToCharge(null);
    setChargeError(null);
  };

  const handleTopUpAndClose = () => {
    onOpenCredits?.();
    handleCloseChargeDialog();
  };

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    const y = d.getFullYear();
    const M = String(d.getMonth() + 1).padStart(2, "0");
    const D = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const m = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${M}-${D}, ${h}:${m}`;
  };

  const daysUntil = (dateStr: string | null | undefined): number => {
    if (!dateStr) return 999;
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    return Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const summaryStats = useMemo(() => {
    const activeCount = profiles.filter((p) => p.active).length;
    const inactiveCount = profiles.length - activeCount;
    const duedProfiles = profiles.filter((p) => daysUntil(p.nextPaymentAt) <= 7);
    const dueSoonCount = duedProfiles.length;
    const duedProfileIds = new Set(duedProfiles.map((p) => p.id));
    const sortedByDue = [...profiles]
      .filter((p): p is Profile & { nextPaymentAt: string } => p.nextPaymentAt != null)
      .sort((a, b) => new Date(a.nextPaymentAt).getTime() - new Date(b.nextPaymentAt).getTime());
    const nextProfile = sortedByDue[0] ?? null;
    const nextDays = nextProfile ? daysUntil(nextProfile.nextPaymentAt) : 0;
    return { activeCount, inactiveCount, dueSoonCount, duedProfileIds, nextProfile, nextDays };
  }, [profiles]);

  const formatDateForSummary = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    const y = d.getFullYear();
    const M = String(d.getMonth() + 1).padStart(2, "0");
    const D = String(d.getDate()).padStart(2, "0");
    return `${y}-${M}-${D}`;
  };

  const duedProfileIds = summaryStats.duedProfileIds;
  const getCompanyName = useCallback((profile: Profile) => profile.companyName ?? user.companyName ?? "—", [user.companyName]);

  const tableColumns: TableColumn<Profile>[] = useMemo(
    () => [
      {
        id: "image",
        name: "Image",
        width: "100px",
        minWidth: "100px",
        cell: (row) => {
          const isDued = duedProfileIds.has(row.id);
          const isExpired = daysUntil(row.nextPaymentAt) < 0;
          return (
            <div
              className="flex items-center justify-center w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0"
              style={{
                border: isExpired ? "2px solid #dc2626" : isDued ? "2px solid #6366f1" : "2px solid #e2e8f0",
                boxShadow: isExpired ? "0 0 0 2px rgba(220,38,38,0.2)" : isDued ? "0 0 0 3px #e0e7ff" : undefined,
              }}
            >
              {isValidImageSrc(row.imageUrl) ? (
                <img
                  src={row.imageUrl!}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    const fallback = e.currentTarget.nextElementSibling;
                    if (fallback) fallback.classList.remove("hidden");
                  }}
                />
              ) : null}
              <span className={`text-slate-400 text-lg font-semibold ${isValidImageSrc(row.imageUrl) ? "hidden" : ""}`}>{row.name.charAt(0).toUpperCase()}</span>
            </div>
          );
        },
      },
      {
        id: "name",
        name: "Name",
        sortable: true,
        selector: (row) => row.name,
        minWidth: "90px",
        grow: 1,
        cell: (row) => {
          const isDued = duedProfileIds.has(row.id);
          return (
            <div className="flex items-center gap-2 min-w-0">
              <span className={`font-medium text-slate-900 truncate block ${isDued ? "font-semibold" : ""}`} title={row.name}>
                {row.name}
              </span>
              {isDued && (
                <span
                  className="shrink-0 text-[10px] font-bold uppercase tracking-wider rounded px-1.5 py-0.5 text-white"
                  style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", letterSpacing: "0.06em" }}
                >
                  Next
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "companyId",
        name: "Company",
        minWidth: "180px",
        grow: 1.3,
        sortable: true,
        selector: (row) => getCompanyName(row),
        cell: (row) => (
          <span className="text-xs text-slate-600 truncate" title={getCompanyName(row)}>
            {getCompanyName(row)}
          </span>
        ),
      },
      {
        id: "owner",
        name: "Owner",
        minWidth: "160px",
        grow: 1,
        sortable: true,
        selector: (row) => (row.ownerUsername ?? row.ownerEmail ?? row.userId ?? "").toLowerCase(),
        cell: (row) => (
          <span
            className="text-xs text-slate-600 truncate"
            title={row.ownerUsername ?? row.ownerEmail ?? row.userId ?? "—"}
          >
            {row.ownerUsername ?? row.ownerEmail ?? row.userId ?? "—"}
          </span>
        ),
      },
      {
        id: "charge",
        name: "Charge",
        width: "100px",
        minWidth: "100px",
        sortable: true,
        selector: (row) => row.charge,
        cell: (row) => <span className="text-slate-700">{Number(row.charge).toFixed(2)}</span>,
      },
      {
        id: "created",
        name: "Created",
        width: "200px",
        minWidth: "20px",
        sortable: true,
        selector: (row) => row.createdAt,
        cell: (row) => (
          <span className="whitespace-nowrap" style={{ fontSize: 13, color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
            {formatDateTime(row.createdAt)}
          </span>
        ),
      },
      {
        id: "due",
        name: "Due date",
        width: "220px",
        minWidth: "220px",
        sortable: true,
        selector: (row) => row.nextPaymentAt ?? "",
        cell: (row) => {
          const days = daysUntil(row.nextPaymentAt);
          const isExpired = days < 0;
          return (
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span style={{ fontSize: 13, color: isExpired || days <= 7 ? "#dc2626" : "#64748b", fontVariantNumeric: "tabular-nums" }}>
                {formatDateTime(row.nextPaymentAt)}
              </span>
              {isExpired ? (
                <span
                  className="text-[10px] font-bold rounded px-1.5 py-0.5"
                  style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}
                >
                  Expired
                </span>
              ) : days <= 7 ? (
                <span
                  className="text-[10px] font-bold rounded px-1.5 py-0.5"
                  style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}
                >
                  {days}d
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "visibility",
        name: "Visibility",
        width: "120px",
        minWidth: "120px",
        sortable: true,
        selector: (row) => (row.visibility === "all" || (Array.isArray(row.visibility) && row.visibility.length === 0) ? "all" : "custom"),
        cell: (row) => {
          const isAll = row.visibility === "all" || (Array.isArray(row.visibility) && row.visibility.length === 0);
          const count = Array.isArray(row.visibility) ? row.visibility.length : 0;
          return (
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${isAll ? "bg-sky-100 text-sky-800" : "bg-violet-100 text-violet-800"}`}
            >
              {isAll ? "All" : `Custom (${count})`}
            </span>
          );
        },
      },
      {
        id: "active",
        name: "Status",
        width: "100px",
        minWidth: "100px",
        cell: (row) => (
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}
          >
            {row.active ? "Active" : "Inactive"}
          </span>
        ),
      },
      {
        id: "actions",
        name: "Actions",
        width: "200px",
        minWidth: "200px",
        cell: (row) => {
          const dueDays = daysUntil(row.nextPaymentAt);
          const showCharge = dueDays <= 7; // due in 7 days or expired
          return (
            <TableActionButtons
              onView={() => setViewingProfile(row)}
              onCharge={showCharge ? () => { setChargeError(null); setProfileToCharge(row); } : undefined}
              onEdit={() => { setEditingProfile(row); setShowNewModal(true); }}
              onDelete={() => setProfileToDelete(row)}
              viewLabel="View image"
              chargeLabel="Charge with credits"
              editLabel="Edit"
              deleteLabel="Delete"
            />
          );
        },
        ignoreRowClick: true,
      },
    ],
    [duedProfileIds, getCompanyName]
  );

  const tableStyles = useMemo(
    () => ({
      tableWrapper: { style: { display: "flex", flexDirection: "column" as const, minHeight: 0, flex: 1, width: "100%" } },
      table: {
        style: {
          tableLayout: "fixed" as const,
          width: "100%",
          minWidth: "100%",
          borderCollapse: "collapse" as const,
          border: "1px solid #e2e8f0",
        },
      },
      headRow: {
        style: {
          backgroundColor: "#4f46e5",
          minHeight: "44px",
          color: "#fff",
          borderBottom: "2px solid #e2e8f0",
        },
      },
      headCells: {
        style: {
          color: "#fff",
          fontWeight: 600,
          fontSize: "13px",
          paddingLeft: "12px",
          paddingRight: "12px",
          paddingTop: "12px",
          paddingBottom: "12px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        },
      },
      rows: {
        style: {
          minHeight: "52px",
          borderBottom: "1px solid #e2e8f0",
          backgroundColor: "#fff",
        },
        stripedStyle: { backgroundColor: "#f8fafc" },
      },
      cells: {
        style: {
          paddingLeft: "12px",
          paddingRight: "12px",
          paddingTop: "10px",
          paddingBottom: "10px",
          fontSize: "14px",
          color: "#334155",
        },
      },
      pagination: { style: { borderTop: "1px solid #e2e8f0", backgroundColor: "#f8fafc", minHeight: "44px" } },
    }),
    []
  );

  if (loading) {
    return <div className="flex flex-1 flex-col min-h-0" aria-busy="true" />;
  }

  return (
    <div className={`flex flex-1 flex-col min-h-0 ${compactPadding ? "p-4 sm:p-6" : "px-10 py-4 sm:px-20 sm:py-6"}`}>
      {showSummaryCards && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1.4fr", gridTemplateRows: "104px", gap: 12, marginBottom: 16, alignItems: "stretch" }}>
          <SummaryCard
            icon={<IconUsers />}
            iconBg="linear-gradient(135deg, #6366f1, #8b5cf6)"
            label="Total Profiles"
            value={profiles.length}
            sub="all profiles"
            valueColor="#1e293b"
          />
          <SummaryCard
            icon={<IconZap />}
            iconBg="linear-gradient(135deg, #10b981, #059669)"
            label="Active"
            value={summaryStats.activeCount}
            sub={`${summaryStats.inactiveCount} inactive`}
            valueColor="#1e293b"
            bar={profiles.length > 0 ? summaryStats.activeCount / profiles.length : 0}
            barColor="#10b981"
          />
          <SummaryCard
            icon={<IconAlert />}
            iconBg="linear-gradient(135deg, #f97316, #ef4444)"
            label="Due in 7 Days"
            value={summaryStats.dueSoonCount}
            sub="need attention"
            valueColor={summaryStats.dueSoonCount > 0 ? "#dc2626" : "#1e293b"}
            urgent={summaryStats.dueSoonCount > 0}
          />
          <NextCard profile={summaryStats.nextProfile} days={summaryStats.nextDays} formatDate={formatDateForSummary} />
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 shrink-0 order-1">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group">
            <button
              type="button"
              onClick={() => setViewMode("card")}
              className={`flex items-center justify-center rounded-md p-2 text-sm font-medium ${viewMode === "card" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              aria-pressed={viewMode === "card"}
            >
              <IconSquaresGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center justify-center rounded-md p-2 text-sm font-medium ${viewMode === "table" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              aria-pressed={viewMode === "table"}
            >
              <IconTable className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="relative flex items-center justify-center flex-1 min-w-0 order-2">
          <div className="relative w-full max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search profiles..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-100 bg-white/80 text-sm text-slate-600 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 focus:bg-white"
            />
          </div>
        </div>
        <div className="shrink-0 order-3">
          {app && onAddProfiles ? (
            <button
              type="button"
              onClick={() => setShowAddProfileModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Add profiles
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setEditingProfile(null); setShowNewModal(true); }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              New profile
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
        {filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12">
            {search.trim() ? (
              <NothingFoundState message="No profiles match your search." />
            ) : (
              <NothingFoundState message="No profiles yet." />
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <StyleSheetManager
                shouldForwardProp={(prop) =>
                  prop !== "grow" && prop !== "minWidth" && isPropValid(prop)
                }
              >
                <DataTable
                  columns={tableColumns}
                  data={paginated}
                  keyField="id"
                  pagination={false}
                  striped
                  customStyles={tableStyles}
                  noDataComponent={<NothingFoundState message="No profiles." />}
                />
              </StyleSheetManager>
            </div>
            <div className="shrink-0 mt-auto border-t border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between text-sm text-slate-600">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2">
                  Rows per page:
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700"
                  >
                    {PAGE_SIZES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </span>
                <span>
                  {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="First page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Previous page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Next page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Last page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex-1 overflow-auto p-4" style={{ background: "#d6d8dc" }}>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-5 justify-items-center">
                {paginated.map((p) => {
                  const isDued = duedProfileIds.has(p.id);
                  const isExpiredCard = daysUntil(p.nextPaymentAt) < 0;
                  return (
                    <div
                      key={p.id}
                      className={`group w-[300px] rounded-[22px] overflow-hidden transition-all duration-200 ${isExpiredCard ? "hover:shadow-[0_0_0_3px_#dc2626,0_16px_48px_rgba(0,0,0,0.14)]" : "hover:shadow-[0_16px_48px_rgba(0,0,0,0.18),0_4px_12px_rgba(0,0,0,0.1)]"}`}
                      style={{
                        fontFamily: "'DM Sans', sans-serif",
                        boxShadow: isExpiredCard
                          ? "0 0 0 3px #dc2626, 0 12px 40px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06)"
                          : isDued
                            ? "0 0 0 3px #e0e7ff, 0 0 0 5px #6366f1, 0 12px 40px rgba(0,0,0,0.15), 0 2px 8px rgba(0,0,0,0.08)"
                            : "0 12px 40px rgba(0,0,0,0.15), 0 2px 8px rgba(0,0,0,0.08)",
                      }}
                    >
                      <div className="relative w-full h-[350px] overflow-hidden rounded-[22px]">
                        {/* Clickable image area: hover overlay with preview icon, click opens view modal */}
                        <button
                          type="button"
                          className="absolute inset-0 z-[1] w-full h-full cursor-pointer border-0 p-0 bg-transparent"
                          onClick={() => setViewingProfile(p)}
                          aria-label="View profile image"
                        >
                          <span className="sr-only">View image</span>
                        </button>
                        {/* Hover overlay: transparent effect + eye icon */}
                        <div
                          className="absolute inset-0 z-[2] flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                          aria-hidden
                        >
                          <span className="flex items-center justify-center w-14 h-14 rounded-full bg-white/30 backdrop-blur-sm">
                            <IconEye className="w-8 h-8 text-white drop-shadow-md" />
                          </span>
                        </div>
                        {/* Profile image / placeholder */}
                        <div
                          className="absolute inset-0"
                          style={isValidImageSrc(p.imageUrl) ? undefined : { background: "linear-gradient(160deg, #dedad4 0%, #b8b0a6 100%)" }}
                        >
                          {isValidImageSrc(p.imageUrl) ? (
                            <>
                              <img
                                src={p.imageUrl!}
                                alt=""
                                className="w-full h-full object-cover object-top bg-slate-100"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                  const fallback = e.currentTarget.nextElementSibling;
                                  if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                                }}
                              />
                              <span
                                className="absolute inset-0 flex items-center justify-center text-6xl font-bold text-[#a09890] opacity-70 pointer-events-none select-none hidden bg-[linear-gradient(160deg,#dedad4_0%,#b8b0a6_100%)]"
                                style={{ marginTop: "-40px" }}
                              >
                                {p.name.charAt(0).toUpperCase()}
                              </span>
                            </>
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center text-6xl font-bold text-[#a09890] opacity-70 pointer-events-none select-none" style={{ marginTop: "-40px" }}>
                              {p.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>

                        {/* Blur layer only: smooth fade, no text so content can sit sharp on top */}
                        <div
                          className="absolute bottom-0 left-0 z-0 h-[70px] w-full bg-white/20 backdrop-blur-md pointer-events-none"
                          style={{
                            borderBottomLeftRadius: "22px",
                            borderBottomRightRadius: "22px",
                            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.4) 25%, black 55%)",
                            maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.4) 25%, black 55%)",
                          }}
                        />
                        {/* Footer content on top: no blur, crisp text (own stacking context) */}
                        <div className="absolute bottom-0 left-0 right-0 z-10 pt-3 pb-2 px-4" style={{ isolation: "isolate" }}>
                          <div className="flex items-center gap-2 flex-nowrap min-w-0 mb-1 mt-3">
                            <h3
                              className="text-[18px] font-bold text-[#111] tracking-[-0.3px] truncate"
                              style={{ textShadow: "0 0 4px white, 0 0 8px rgba(255,255,255,0.8)" }}
                              title={`${p.name} - ${getCompanyName(p)}`}
                            >
                              {p.name} - {getCompanyName(p)}
                            </h3>
                            {isDued && (
                              <span
                                className="shrink-0 text-[10px] font-bold uppercase tracking-wider rounded px-1.5 py-0.5 text-white"
                                style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", letterSpacing: "0.06em", textShadow: "0 0 4px white, 0 0 8px rgba(255,255,255,0.8)" }}
                              >
                                Next
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 flex-nowrap min-w-0">
                            <span
                              className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold shrink-0 text-white"
                              style={
                                p.active
                                  ? {
                                    background: "linear-gradient(180deg, #34d399 0%, #059669 40%, #047857 100%)",
                                    boxShadow: "0 2px 4px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.3)",
                                  }
                                  : {
                                    background: "linear-gradient(180deg, #94a3b8 0%, #64748b 40%, #475569 100%)",
                                    boxShadow: "0 2px 4px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.25)",
                                  }
                              }
                            >
                              {p.active ? "Active" : "Inactive"}
                            </span>
                            {daysUntil(p.nextPaymentAt) < 0 ? (
                              <span
                                className="shrink-0 inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white"
                                style={{
                                  background: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)",
                                  boxShadow: "0 1px 2px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.2)",
                                }}
                              >
                                Expired
                              </span>
                            ) : (
                              <span className={`text-sm font-semibold shrink-0 ${isDued ? "text-red-600" : "text-[#1a1a1a]"}`}>
                                {p.nextPaymentAt
                                  ? `Due ${new Date(p.nextPaymentAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                                  : "—"}
                              </span>
                            )}
                            <div className="flex items-center gap-1 ml-auto shrink-0">
                              {isDued && (
                                <button
                                  type="button"
                                  onClick={() => { setChargeError(null); setProfileToCharge(p); }}
                                  className="p-2 rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-50"
                                  aria-label="Charge with credits"
                                  title="Charge with credits"
                                >
                                  <IconCurrency className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setProfileToDelete(p)}
                                className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                aria-label="Delete"
                              >
                                <IconTrash className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditingProfile(p); setShowNewModal(true); }}
                                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                                aria-label="Edit"
                              >
                                <IconPencil className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="shrink-0 mt-auto border-t border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between text-sm text-slate-600">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2">
                  Rows per page:
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700"
                  >
                    {PAGE_SIZES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </span>
                <span>
                  {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="First page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Previous page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Next page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Last page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <NewProfileModal
        show={showNewModal}
        editing={editingProfile}
        userCredits={user.credits ?? 0}
        onClose={() => { setShowNewModal(false); setEditingProfile(null); }}
        onSave={handleSave}
        isSaving={saving}
        clients={clients}
        canChangeVisibility={!editingProfile || editingProfile.userId === user.id || user.type === "admin" || user.type === "superadmin"}
      />

      {app && onAddProfiles && (
        <AddProfileToAppModal
          show={showAddProfileModal}
          appId={app.id}
          currentProfileIds={new Set(profiles.map((p) => p.id))}
          onClose={() => setShowAddProfileModal(false)}
          onAdd={onAddProfiles}
        />
      )}

      {/* View image modal */}
      {viewingProfile && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setViewingProfile(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-image-title"
        >
          <div
            className="relative flex w-fit max-w-[95vw] max-h-[90vh] flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between shrink-0 px-4 py-3 border-b border-slate-200 bg-white">
              <h2 id="view-image-title" className="text-lg font-bold text-slate-900 truncate pr-10">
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
            <div className="relative flex items-center justify-center min-h-0 w-full bg-slate-50 overflow-auto">
              {isValidImageSrc(viewingProfile.imageUrl) ? (
                <img
                  src={viewingProfile.imageUrl!}
                  alt={viewingProfile.name}
                  className="block w-auto h-auto max-w-[95vw] max-h-[calc(90vh-72px)] object-contain object-center"
                />
              ) : (
                <p className="text-slate-500 absolute inset-0 flex items-center justify-center">No image</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Charge with credits confirmation */}
      {profileToCharge && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="charge-profile-title"
        >
          <div className="absolute inset-0 bg-black/60" onClick={() => !charging && handleCloseChargeDialog()} aria-hidden />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-3 sm:px-6 sm:py-4">
              <h2 id="charge-profile-title" className="font-display text-lg font-bold text-white">
                Charge with credits
              </h2>
            </div>
            <div className="p-4 sm:p-6">
              <p className="text-sm text-slate-600">
                Renew <strong className="text-slate-800">{profileToCharge.name}</strong> using your credit balance.
              </p>
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Charge amount</span>
                  <span className="font-semibold text-slate-900">{Number(profileToCharge.charge).toFixed(2)} credits</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Your balance</span>
                  <span className="font-semibold text-slate-900">{user.credits ?? 0} credits</span>
                </div>
              </div>
              {!chargeError && (user.credits ?? 0) < Number(profileToCharge.charge) && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm text-amber-800">Insufficient balance. Top up to charge this profile.</p>
                  <button
                    type="button"
                    onClick={handleTopUpAndClose}
                    className="mt-3 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600"
                  >
                    Top up balance
                  </button>
                </div>
              )}
              {chargeError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-sm text-red-800">{chargeError}</p>
                  <button
                    type="button"
                    onClick={handleTopUpAndClose}
                    className="mt-3 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600"
                  >
                    Top up balance
                  </button>
                </div>
              )}
              <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={handleCloseChargeDialog}
                  disabled={charging}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                {!chargeError && (
                  <button
                    type="button"
                    onClick={handleConfirmCharge}
                    disabled={charging || (user.credits ?? 0) < Number(profileToCharge.charge)}
                    className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {charging ? "Charging…" : "Charge with credits"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <DeleteProfileConfirmModal
        profile={profileToDelete}
        onClose={() => setProfileToDelete(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={deleting}
        removeFromApp={!!app}
      />
    </div>
  );
}

// ── Summary cards (reference design) ──
type SummaryCardProps = {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: number | string;
  sub: string;
  valueColor?: string;
  urgent?: boolean;
  bar?: number;
  barColor?: string;
};

function SummaryCard({ icon, iconBg, label, value, sub, valueColor = "#1e293b", urgent, bar, barColor }: SummaryCardProps) {
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 14,
        padding: "12px 16px",
        border: urgent ? "1.5px solid #fecaca" : "1px solid #e2e8f0",
        boxShadow: urgent ? "0 4px 20px rgba(239,68,68,0.08)" : "0 2px 10px rgba(0,0,0,0.04)",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        position: "relative" as const,
        overflow: "hidden",
        minHeight: 0,
        height: "100%",
      }}
    >
      {urgent && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            background: "linear-gradient(90deg, #f97316, #ef4444)",
            borderRadius: "14px 14px 0 0",
          }}
        />
      )}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "#94a3b8", marginBottom: 4 }}>
            {label}
          </p>
          <p style={{ fontSize: 28, fontWeight: 700, color: valueColor, lineHeight: 1 }}>{value}</p>
        </div>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: iconBg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
      </div>
      <div>
        {bar !== undefined && barColor && (
          <div style={{ height: 4, background: "#f1f5f9", borderRadius: 99, marginBottom: 4, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${bar * 100}%`, background: barColor, borderRadius: 99, transition: "width 0.6s ease" }} />
          </div>
        )}
        <p style={{ fontSize: 12, color: "#94a3b8" }}>{sub}</p>
      </div>
    </div>
  );
}

type NextCardProps = {
  profile: Profile | null;
  days: number;
  formatDate: (dateStr: string | null) => string;
};

function NextCard({ profile, days, formatDate }: NextCardProps) {
  const urgent = days <= 7;
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 60%, #4c1d95 100%)",
        borderRadius: 14,
        padding: "12px 16px",
        border: "none",
        boxShadow: "0 4px 24px rgba(79,70,229,0.25)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative" as const,
        overflow: "hidden",
        minHeight: 0,
        height: "100%",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: 10,
          top: 10,
          width: 100,
          height: 100,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.05)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 20,
          bottom: 10,
          width: 80,
          height: 80,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.04)",
        }}
      />
      <p
        style={{
          fontSize: 11,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.1em",
          color: "rgba(196,181,253,0.8)",
          marginBottom: 2,
        }}
      >
        Next Charge
      </p>
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          {profile ? (
            <>
              <div
                className="flex items-center justify-center w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0"
                style={{ border: "1px solid rgba(255,255,255,0.35)" }}
              >
                {isValidImageSrc(profile.imageUrl) ? (
                  <img
                    src={profile.imageUrl!}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                      const fallback = e.currentTarget.nextElementSibling;
                      if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                    }}
                  />
                ) : null}
                <span className={`text-slate-400 text-lg font-semibold ${isValidImageSrc(profile.imageUrl) ? "hidden" : ""}`}>{profile.name.charAt(0).toUpperCase()}</span>
              </div>
              <span style={{ fontSize: 18, fontWeight: 700, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{profile.name}</span>
            </>
          ) : (
            <span style={{ fontSize: 18, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>No upcoming charges</span>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
          <p style={{ fontSize: 12, color: "rgba(196,181,253,0.7)", margin: 0 }}>
            {profile && profile.nextPaymentAt ? formatDate(profile.nextPaymentAt) : "—"}
          </p>
          {profile && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                background: urgent ? "rgba(239,68,68,0.25)" : "rgba(255,255,255,0.15)",
                color: urgent ? "#fca5a5" : "#c4b5fd",
                border: `1px solid ${urgent ? "rgba(239,68,68,0.4)" : "rgba(196,181,253,0.3)"}`,
                borderRadius: 6,
                padding: "4px 10px",
                backdropFilter: "blur(4px)",
              }}
            >
              {days < 0 ? "Expired" : `${days} days left`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
