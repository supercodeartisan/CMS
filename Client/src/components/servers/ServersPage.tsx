import { useMemo, useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "react-data-table-component";
import type { TableColumn } from "react-data-table-component";
import { StyleSheetManager } from "styled-components";
import isPropValid from "@emotion/is-prop-valid";
import type { Server, User, Profile, App } from "../../api/cmsApi";
import { cmsApi } from "../../api/cmsApi";
import { UserSummary } from "../profiles/UserSummary";
import { IconSquaresGrid, IconTable, ServerRackIcon, ProfileIcon, IconPencil, IconTrash, IconKey, IconDownload } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { NothingFoundState } from "../ui/EmptySearchState";
import { formatLicenseDisplay, formatShortSerial, formatToISO, downloadLicense } from "../../utils/format";
import { CopiedLicenseDialog } from "../ui/CopiedLicenseDialog";
import { LicenseCreatedDialog } from "../ui/LicenseCreatedDialog";
import { NewServerModal } from "./NewServerModal";
import { EditServerModal } from "./EditServerModal";
import { AddAppToServerModal } from "./AddAppToServerModal";

const PAGE_SIZES = [10, 15, 20, 25, 50];

type ServersPageProps = {
  user: User;
  servers: Server[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onCreate: (payload: { name: string; serialNumber?: string; licenseNumber?: string | null }) => Promise<Server | void>;
  onUpdate: (id: string, payload: { name: string; serialNumber: string; licenseNumber?: string | null; licensed?: boolean }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onViewAccount?: () => void;
};

export function ServersPage({
  user,
  servers,
  loading,
  onRefresh,
  onCreate,
  onUpdate,
  onDelete,
  onViewAccount,
}: ServersPageProps) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"table" | "card">(() => {
    try {
      const s = localStorage.getItem("cmsServersViewMode");
      if (s === "table" || s === "card") return s;
    } catch { /* ignore */ }
    return "table";
  });
  const [pageSizeTable, setPageSizeTable] = useState(10);
  const [pageSizeCard, setPageSizeCard] = useState(10);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingServer, setEditingServer] = useState<Server | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [serverToDelete, setServerToDelete] = useState<Server | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [allApps, setAllApps] = useState<App[]>([]);
  const [serverToAddApps, setServerToAddApps] = useState<Server | null>(null);
  const [showAddAppModal, setShowAddAppModal] = useState(false);
  const [copiedLicense, setCopiedLicense] = useState<string | null>(null);
  const [createdLicense, setCreatedLicense] = useState<string | null>(null);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (loading) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  useEffect(() => {
    cmsApi.profiles
      .list()
      .then((res) => setProfiles(res.profiles))
      .catch(() => setProfiles([]));
  }, []);

  useEffect(() => {
    cmsApi.apps
      .list()
      .then((res) => setAllApps(res.apps))
      .catch(() => setAllApps([]));
  }, []);

  const pageSize = viewMode === "table" ? pageSizeTable : pageSizeCard;
  const setPageSize = useCallback(
    (n: number) => {
      if (viewMode === "table") setPageSizeTable(n);
      else setPageSizeCard(n);
      setPage(1);
    },
    [viewMode]
  );

  useEffect(() => {
    try {
      localStorage.setItem("cmsServersViewMode", viewMode);
    } catch { /* ignore */ }
  }, [viewMode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? servers
      : servers.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.serialNumber.toLowerCase().includes(q)
      );
    return [...list].sort((a, b) => (b.licensed ? 1 : 0) - (a.licensed ? 1 : 0));
  }, [servers, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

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

  const handleSave = async (payload: { name: string; serialNumber?: string; licenseNumber?: string | null }) => {
    setSaving(true);
    try {
      const created = await onCreate(payload);
      await onRefresh();
      setShowNewModal(false);
      if (created?.licenseNumber) {
        setCreatedLicense(created.licenseNumber);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (serverId: string, payload: { name: string; serialNumber: string }) => {
    setSavingEdit(true);
    try {
      await onUpdate(serverId, payload);
      await onRefresh();
      setEditingServer(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleActivateLicense = useCallback(
    async (server: Server) => {
      setSavingEdit(true);
      try {
        await onUpdate(server.id, {
          name: server.name,
          serialNumber: server.serialNumber,
          licenseNumber: "1",
          licensed: true,
        });
        await onRefresh();
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Failed to activate server license.");
      } finally {
        setSavingEdit(false);
      }
    },
    [onUpdate, onRefresh]
  );

  const handleDeleteClick = useCallback((e: React.MouseEvent, row: Server) => {
    e.stopPropagation();
    setServerToDelete(row);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!serverToDelete) return;
    setDeleting(true);
    try {
      await onDelete(serverToDelete.id);
      await onRefresh();
      setServerToDelete(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to delete server.");
    } finally {
      setDeleting(false);
    }
  }, [serverToDelete, onDelete, onRefresh]);

  const handleDeleteCancel = useCallback(() => {
    if (!deleting) setServerToDelete(null);
  }, [deleting]);

  const handleOpenAddApps = useCallback((e: React.MouseEvent, row: Server) => {
    e.stopPropagation();
    setServerToAddApps(row);
    setShowAddAppModal(true);
  }, []);

  const handleCloseAddApps = useCallback(() => {
    setShowAddAppModal(false);
    setServerToAddApps(null);
  }, []);

  const handleAddAppsToServer = useCallback(
    async (appIds: string[]) => {
      if (!serverToAddApps) return;
      await Promise.all(appIds.map((appId) => cmsApi.apps.update(appId, { serverId: serverToAddApps.id })));
      await Promise.all([
        onRefresh(),
        cmsApi.apps.list().then((res) => setAllApps(res.apps)).catch(() => setAllApps([])),
      ]);
      handleCloseAddApps();
    },
    [serverToAddApps, onRefresh, handleCloseAddApps]
  );

  const handleRowClick = useCallback(
    (row: Server) => {
      navigate(`/servers/${row.id}/apps`);
    },
    [navigate]
  );

  const currentAppIds = useMemo(
    () =>
      new Set(
        allApps
          .filter((app) => serverToAddApps != null && app.serverId === serverToAddApps.id)
          .map((app) => app.id)
      ),
    [allApps, serverToAddApps]
  );

  const tableColumns: TableColumn<Server>[] = useMemo(
    () => [
      {
        id: "name",
        name: "Name",
        sortable: true,
        selector: (row) => row.name,
        minWidth: "140px",
        grow: 1,
        cell: (row) => (
          <span className="font-medium text-slate-900 truncate block" title={row.name}>
            {row.name}
          </span>
        ),
      },
      {
        id: "serialNumber",
        name: "Serial number",
        sortable: true,
        selector: (row) => row.serialNumber,
        minWidth: "200px",
        width: "250px",
        cell: (row) => (
          <span className="block truncate whitespace-nowrap text-slate-700 font-mono text-sm" title={row.serialNumber}>
            {row.serialNumber}
          </span>
        ),
      },
      {
        id: "licenseNumber",
        name: "License number",
        sortable: true,
        selector: (row) => row.licenseNumber ?? "",
        minWidth: "200px",
        width: "250px",
        cell: (row) => (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-slate-700 font-mono text-sm truncate" title={row.licenseNumber?.trim() || undefined}>{row.licenseNumber?.trim() ? formatLicenseDisplay(row.licenseNumber) : "—"}</span>
            {row.licenseNumber?.trim() && (
              <button type="button" onClick={(e) => { e.stopPropagation(); downloadLicense(row.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Download license" title="Download license"><IconDownload className="w-4 h-4" /></button>
            )}
          </div>
        ),
      },
      {
        id: "appCount",
        name: "Apps",
        width: "80px",
        minWidth: "80px",
        sortable: true,
        selector: (row) => row.appCount ?? 0,
        cell: (row) => (
          <span className="text-slate-700 font-medium">
            {row.appCount ?? 0}
          </span>
        ),
      },
      {
        id: "profileCount",
        name: "Profiles",
        width: "90px",
        minWidth: "90px",
        sortable: true,
        selector: (row) => row.profileCount ?? 0,
        cell: (row) => (
          <span className="text-slate-700 font-medium">
            {row.profileCount ?? 0}
          </span>
        ),
      },
      {
        id: "created",
        name: "Created",
        width: "200px",
        minWidth: "200px",
        sortable: true,
        selector: (row) => row.createdAt,
        cell: (row) => (
          <span className="text-slate-700 whitespace-nowrap">
            {formatDateTime(row.createdAt)}
          </span>
        ),
      },
      {
        id: "status",
        name: "Status",
        width: "110px",
        minWidth: "110px",
        cell: (row) => (
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.licensed ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
              }`}
          >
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
              onClick={(e) => handleOpenAddApps(e, row)}
              className="inline-flex items-center justify-center rounded-lg p-2 border border-indigo-200 text-indigo-700 bg-white hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
              aria-label="Add app to server"
              title="Add app"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingServer(row);
              }}
              className="inline-flex items-center justify-center rounded-lg p-2 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
              aria-label="Edit server"
              title="Edit"
            >
              <IconPencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => handleDeleteClick(e, row)}
              className="inline-flex items-center justify-center rounded-lg p-2 border border-red-200 text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1"
              aria-label="Delete server"
              title="Delete"
            >
              <IconTrash className="w-4 h-4" />
            </button>
            {!row.licensed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleActivateLicense(row);
                }}
                className="inline-flex items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                aria-label="License"
                title="License"
              >
                <IconKey className="w-8 h-8" />
              </button>
            )}
          </div>
        ),
      },
    ],
    [handleDeleteClick, handleActivateLicense, handleOpenAddApps]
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
          cursor: "pointer",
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
    <div className="flex flex-1 flex-col min-h-0 p-4 sm:p-6">
      <UserSummary
        user={user}
        profiles={profiles}
        onViewAccount={onViewAccount}
        serverCount={servers.length}
        appTotal={allApps.length}
        appActive={allApps.filter((a) => a.licensed).length}
      />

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
              placeholder="Search servers..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-100 bg-white/80 text-sm text-slate-600 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 focus:bg-white"
            />
          </div>
        </div>
        <div className="shrink-0 order-3">
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            New server
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
        {filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12">
            {search.trim() ? (
              <NothingFoundState message="No servers match your search." />
            ) : (
              <NothingFoundState message="No servers yet. Create one to get started." />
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
                  noDataComponent={<NothingFoundState message="No servers." />}
                  onRowClicked={handleRowClick}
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
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Previous page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
                {paginated.map((s) => {
                  const isLicensed = s.licensed;
                  const appCount = s.appCount ?? 0;
                  const profileCount = s.profileCount ?? 0;
                  return (
                    <div
                      key={s.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/servers/${s.id}/apps`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          navigate(`/servers/${s.id}/apps`);
                        }
                      }}
                      className={`group w-[320px] rounded-[24px] py-3 px-5 relative overflow-hidden cursor-pointer transition-all duration-300 hover:translate-y-[-5px] shadow-[0_2px_0_rgba(255,255,255,0.8)_inset,0_8px_32px_rgba(80,100,160,0.1),0_1px_3px_rgba(80,100,160,0.08)] hover:shadow-[0_2px_0_rgba(255,255,255,0.8)_inset,0_20px_60px_rgba(80,100,160,0.18),0_4px_12px_rgba(80,100,160,0.1)] ${isLicensed ? "licensed" : "unlicensed"
                        }`}
                      style={{
                        fontFamily: "'Syne', sans-serif",
                        background: "rgba(255, 255, 255, 0.72)",
                        backdropFilter: "blur(20px) saturate(180%)",
                        WebkitBackdropFilter: "blur(20px) saturate(180%)",
                        border: "1px solid rgba(255, 255, 255, 0.9)",
                      }}
                    >
                      {/* Card glow */}
                      <div
                        className="absolute -top-10 -right-10 w-[200px] h-[200px] rounded-full pointer-events-none blur-[55px] opacity-45 group-hover:opacity-70 transition-opacity duration-300"
                        style={{
                          background: isLicensed ? "rgba(0, 196, 125, 0.35)" : "rgba(245, 158, 11, 0.3)",
                        }}
                        aria-hidden
                      />
                      {/* Status dots */}
                      <div className="absolute top-5 right-5 z-[2] flex gap-[5px]">
                        <span
                          className={`w-[7px] h-[7px] rounded-full ${isLicensed
                            ? "bg-[#00c47d] shadow-[0_0_0_3px_rgba(0,196,125,0.2)] animate-pulse"
                            : "bg-[#f59e0b] shadow-[0_0_0_3px_rgba(245,158,11,0.2)]"
                            }`}
                        />
                        <span className="w-[7px] h-[7px] rounded-full bg-[#dde2ee]" />
                        <span className="w-[7px] h-[7px] rounded-full bg-[#dde2ee]" />
                      </div>
                      {/* Server icon */}
                      <div
                        className={`w-12 h-12 rounded-[14px] flex items-center justify-center mb-4 relative z-[1] border ${isLicensed
                          ? "bg-[rgba(0,196,125,0.12)] border-[rgba(0,196,125,0.25)]"
                          : "bg-[rgba(245,158,11,0.1)] border-[rgba(245,158,11,0.25)]"
                          }`}
                      >
                        <ServerRackIcon className="w-6 h-6" stroke={isLicensed ? "#00c47d" : "#f59e0b"} />
                      </div>
                      {/* Card body */}
                      <div className="relative z-[1] flex flex-col">
                        <div className="text-[21px] font-extrabold tracking-[-0.02em] text-[#0d0f14] mb-[5px] truncate" title={s.name}>
                          {s.name}
                        </div>
                        <div className="font-mono text-[10.5px] text-[#8892a4] tracking-[0.02em] mb-3 min-w-0 flex items-center justify-between gap-2" style={{ fontFamily: "'DM Mono', monospace" }} title={s.serialNumber}>
                          <span className="truncate">ID · {formatShortSerial(s.serialNumber)}</span>
                          <span className="text-[9px] opacity-80 shrink-0" title={s.createdAt}>{formatToISO(s.createdAt)}</span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-[5px] py-[3px] px-2 rounded-md text-[10px] font-bold tracking-[0.05em] uppercase mb-4 w-fit border ${isLicensed
                            ? "bg-[rgba(0,196,125,0.12)] text-[#009960] border-[rgba(0,196,125,0.25)]"
                            : "bg-[rgba(245,158,11,0.1)] text-[#b45309] border-[rgba(245,158,11,0.25)]"
                            }`}
                        >
                          <span
                            className={`w-[5px] h-[5px] rounded-full ${isLicensed ? "bg-[#00c47d]" : "bg-[#f59e0b]"}`}
                          />
                          {isLicensed ? "Licensed" : "Unlicensed"}
                        </span>
                        <div className="flex flex-col gap-2 mb-4 mt-auto">
                          <div className="flex items-center justify-between gap-3 py-2 px-3 bg-white/65 border border-black/6 rounded-[11px]">
                            <span className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#8892a4] whitespace-nowrap">
                              License
                            </span>
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`text-[11px] font-bold text-right truncate max-w-[120px] ${s.licenseNumber?.trim() ? "font-mono text-[#0d0f14] tracking-[0.04em]" : "text-[#8892a4] italic font-normal"
                                  }`}
                                style={s.licenseNumber?.trim() ? { fontFamily: "'DM Mono', monospace" } : undefined}
                                title={s.licenseNumber?.trim() || undefined}
                              >
                                {s.licenseNumber?.trim() ? formatLicenseDisplay(s.licenseNumber) : "Not activated"}
                              </span>
                              {s.licenseNumber?.trim() && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    downloadLicense(s.licenseNumber!);
                                  }}
                                  className="shrink-0 p-1.5 rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
                                  aria-label="Download license"
                                  title="Download license"
                                >
                                  <IconDownload className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-3 py-2 px-3 bg-white/65 border border-black/6 rounded-[11px]">
                            <span className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#8892a4] whitespace-nowrap">
                              Apps
                            </span>
                            <span
                              className={`inline-flex items-center gap-[5px] py-[3px] px-[9px] rounded-full text-[11px] font-bold ${isLicensed
                                ? "bg-[rgba(0,196,125,0.12)] text-[#009960] border border-[rgba(0,196,125,0.25)]"
                                : "bg-[rgba(245,158,11,0.1)] text-[#b45309] border border-[rgba(245,158,11,0.25)]"
                                }`}
                            >
                              {appCount} {appCount === 1 ? "App" : "Apps"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 py-2 px-3 bg-white/65 border border-black/6 rounded-[11px]">
                            <span className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#8892a4] whitespace-nowrap">
                              Profiles
                            </span>
                            <span
                              className={`inline-flex items-center gap-[5px] py-[3px] px-[9px] rounded-full text-[11px] font-bold ${isLicensed
                                ? "bg-[rgba(0,196,125,0.12)] text-[#009960] border border-[rgba(0,196,125,0.25)]"
                                : "bg-[rgba(245,158,11,0.1)] text-[#b45309] border border-[rgba(245,158,11,0.25)]"
                                }`}
                            >
                              <ProfileIcon className="w-[11px] h-[11px] shrink-0" />
                              {profileCount} {profileCount === 1 ? "Profile" : "Profiles"}
                            </span>
                          </div>
                        </div>
                        <div className="h-px bg-black/7 mb-3" />
                        <div className="flex flex-wrap gap-2 mb-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => handleOpenAddApps(e, s)}
                            className="inline-flex items-center justify-center rounded-lg p-2 border border-indigo-200 text-indigo-700 bg-white hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                            aria-label="Add app to server"
                            title="Add app"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingServer(s);
                            }}
                            className="inline-flex items-center justify-center rounded-lg p-2 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                            aria-label="Edit server"
                            title="Edit"
                          >
                            <IconPencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteClick(e, s)}
                            className="inline-flex items-center justify-center rounded-lg p-2 border border-red-200 text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                            aria-label="Delete server"
                            title="Delete"
                          >
                            <IconTrash className="w-4 h-4" />
                          </button>
                          {!s.licensed && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleActivateLicense(s);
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
                <button type="button" onClick={() => setPage(1)} disabled={page <= 1} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="First page">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                </button>
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Previous page">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Next page">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
                <button type="button" onClick={() => setPage(totalPages)} disabled={page >= totalPages} className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Last page">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <NewServerModal
        show={showNewModal}
        onClose={() => setShowNewModal(false)}
        onSave={handleSave}
        isSaving={saving}
      />
      <EditServerModal
        show={editingServer !== null}
        server={editingServer}
        onClose={() => setEditingServer(null)}
        onSave={handleEditSave}
        isSaving={savingEdit}
      />
      {serverToAddApps && (
        <AddAppToServerModal
          show={showAddAppModal}
          serverId={serverToAddApps.id}
          currentAppIds={currentAppIds}
          onClose={handleCloseAddApps}
          onAdd={handleAddAppsToServer}
        />
      )}

      {serverToDelete && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={handleDeleteCancel}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-server-title"
        >
          <div
            className="relative w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-server-title" className="text-lg font-bold text-slate-900 mb-2">
              Delete server?
            </h2>
            <p className="text-sm text-slate-600 mb-4">
              Delete <span className="font-medium text-slate-900">&quot;{serverToDelete.name}&quot;</span>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleDeleteCancel}
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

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
