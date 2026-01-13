import { useMemo, useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "react-data-table-component";
import type { TableColumn } from "react-data-table-component";
import type { App, User, Server } from "../../api/cmsApi";
import { IconSquaresGrid, IconTable, AppIcon, ProfileIcon, ClockIcon, IconTrash, IconCopy } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { NothingFoundState } from "../ui/EmptySearchState";
import { formatLicenseDisplay, formatShortSerial, formatToISO } from "../../utils/format";
import { CopiedLicenseDialog } from "../ui/CopiedLicenseDialog";
import { AddAppToServerModal } from "./AddAppToServerModal";

const PAGE_SIZES_TABLE = [10, 15, 20, 25, 50];
const PAGE_SIZES_CARD = [8, 12, 16, 32];

type ServerAppsPageProps = {
  user: User;
  server: Server | null;
  apps: App[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onAddApps: (appIds: string[]) => Promise<void>;
  onRemoveApp: (appId: string) => Promise<void>;
  onViewAccount?: () => void;
};

export function ServerAppsPage({
  user: _user,
  server,
  apps,
  loading,
  onRefresh,
  onAddApps,
  onRemoveApp,
  onViewAccount: _onViewAccount,
}: ServerAppsPageProps) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"table" | "card">(() => {
    try {
      const s = localStorage.getItem("cmsServerAppsViewMode");
      if (s === "table" || s === "card") return s;
    } catch {
      /* ignore */
    }
    return "table";
  });
  const [pageSizeTable, setPageSizeTable] = useState(10);
  const [pageSizeCard, setPageSizeCard] = useState(8);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [showAddAppModal, setShowAddAppModal] = useState(false);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (loading) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);
  const [appToRemove, setAppToRemove] = useState<App | null>(null);
  const [removing, setRemoving] = useState(false);
  const [copiedLicense, setCopiedLicense] = useState<string | null>(null);

  const serverApps = useMemo(
    () => (server ? apps.filter((a) => a.serverId === server.id) : []),
    [apps, server]
  );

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
      localStorage.setItem("cmsServerAppsViewMode", viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? serverApps
      : serverApps.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.serialNumber ?? "").toLowerCase().includes(q) ||
          (a.licenseNumber ?? "").toLowerCase().includes(q)
      );
    return [...list].sort((a, b) => (b.licensed ? 1 : 0) - (a.licensed ? 1 : 0));
  }, [serverApps, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const handleRowClick = useCallback(
    (row: App) => {
      navigate("/apps", {
        state: server?.id
          ? { selectedAppId: row.id, fromServer: true, serverId: server.id }
          : { selectedAppId: row.id },
      });
    },
    [navigate, server?.id]
  );

  const handleRemoveConfirm = useCallback(async () => {
    if (!appToRemove) return;
    setRemoving(true);
    try {
      await onRemoveApp(appToRemove.id);
      await onRefresh();
      setAppToRemove(null);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Failed to remove app from server."
      );
    } finally {
      setRemoving(false);
    }
  }, [appToRemove, onRemoveApp, onRefresh]);

  const currentAppIds = useMemo(
    () => new Set(serverApps.map((a) => a.id)),
    [serverApps]
  );

  const tableColumns: TableColumn<App>[] = useMemo(
    () => [
      {
        id: "name",
        name: "Name",
        sortable: true,
        selector: (row) => row.name,
        width: "250px",
        cell: (row) => (
          <span
            className="font-medium text-slate-900 truncate block"
            title={row.name}
          >
            {row.name}
          </span>
        ),
      },
      {
        id: "serialNumber",
        name: "Serial number",
        sortable: true,
        selector: (row) => row.serialNumber ?? "",
        width: "350px",
        cell: (row) => (
          <span className="text-slate-700 font-mono text-sm whitespace-nowrap truncate block" title={row.serialNumber ?? undefined}>
            {row.serialNumber ?? "—"}
          </span>
        ),
      },
      {
        id: "licenseNumber",
        name: "License number",
        sortable: true,
        selector: (row) => row.licenseNumber ?? "",
        width: "350px",
        cell: (row) => (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-slate-700 font-mono text-sm truncate" title={row.licenseNumber?.trim() || undefined}>{row.licenseNumber?.trim() ? formatLicenseDisplay(row.licenseNumber) : "—"}</span>
            {row.licenseNumber?.trim() && (
              <button type="button" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(row.licenseNumber!); setCopiedLicense(row.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Copy license" title="Copy license"><IconCopy className="w-4 h-4" /></button>
            )}
          </div>
        ),
      },
      {
        id: "profileCount",
        name: "Profiles",
        width: "150px",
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
        width: "250px",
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
        width: "150px",
        cell: (row) => (
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${row.licensed
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-800"
              }`}
          >
            {row.licensed ? "Licensed" : "Unlicensed"}
          </span>
        ),
      },
      {
        id: "actions",
        name: "Action",
        width: "100px",
        ignoreRowClick: true,
        cell: (row) => (
          <div
            className="flex flex-wrap items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAppToRemove(row);
              }}
              className="inline-flex items-center justify-center rounded-lg p-2 border border-red-200 text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1"
              aria-label="Delete"
              title="Delete"
            >
              <IconTrash className="w-4 h-4" />
            </button>
          </div>
        ),
      },
    ],
    []
  );

  const tableStyles = useMemo(
    () => ({
      tableWrapper: {
        style: {
          display: "flex",
          flexDirection: "column" as const,
          minHeight: 0,
          flex: 1,
          width: "100%",
        },
      },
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
          whiteSpace: "nowrap" as const,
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
      pagination: {
        style: {
          borderTop: "1px solid #e2e8f0",
          backgroundColor: "#f8fafc",
          minHeight: "44px",
        },
      },
    }),
    []
  );

  if (loading) {
    return <div className="flex flex-1 flex-col min-h-0" aria-busy="true" />;
  }

  const licensedCount = serverApps.filter((a) => a.licensed).length;
  const unlicensedCount = serverApps.length - licensedCount;

  return (
    <div className="flex flex-1 flex-col min-h-0 p-4 sm:p-6 sm:pt-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 items-start">
        {server ? (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                {server.name}
              </h3>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                <li className="text-slate-500 text-xs flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate" title={server.serialNumber}>
                    Serial: {formatShortSerial(server.serialNumber)} · {server.licensed ? "Licensed" : "Not licensed"}
                  </span>
                  <span className="text-slate-400 text-[10px] font-mono shrink-0" title={server.createdAt}>{formatToISO(server.createdAt)}</span>
                </li>
              </ul>
            </div>
          </div>
        ) : null}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
              Apps on this server
            </h3>
            <p className="mt-3 text-sm text-slate-700 flex flex-wrap items-center gap-x-1.5 whitespace-nowrap">
              <span>{serverApps.length} app{serverApps.length !== 1 ? "s" : ""}</span>
              <span className="text-slate-400">·</span>
              <span>{serverApps.length} total</span>
              <span className="text-slate-400">·</span>
              <span className="font-medium text-emerald-600">{licensedCount} licensed</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">{unlicensedCount} unlicensed</span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 shrink-0 order-1">
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            role="group"
          >
            <button
              type="button"
              onClick={() => setViewMode("card")}
              className={`flex items-center justify-center rounded-md p-2 text-sm font-medium ${viewMode === "card"
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
                }`}
              aria-pressed={viewMode === "card"}
            >
              <IconSquaresGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center justify-center rounded-md p-2 text-sm font-medium ${viewMode === "table"
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
                }`}
              aria-pressed={viewMode === "table"}
            >
              <IconTable className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="relative flex items-center justify-center flex-1 min-w-0 order-2">
          <div className="relative w-full max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search apps..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-100 bg-white/80 text-sm text-slate-600 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 focus:bg-white"
            />
          </div>
        </div>
        <div className="shrink-0 order-3">
          <button
            type="button"
            onClick={() => setShowAddAppModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
            Add app
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
        {filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12">
            {search.trim() ? (
              <NothingFoundState message="No apps match your search." />
            ) : (
              <NothingFoundState message="No apps on this server yet. Add apps to get started." />
            )}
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
                onRowClicked={handleRowClick}
              />
            </div>
            <div className="shrink-0 mt-auto border-t border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between text-sm text-slate-600">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2">
                  Rows per page:
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700"
                  >
                    {(viewMode === "table"
                      ? PAGE_SIZES_TABLE
                      : PAGE_SIZES_CARD
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </span>
                <span>
                  {(page - 1) * pageSize + 1}–
                  {Math.min(page * pageSize, filtered.length)} of{" "}
                  {filtered.length}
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
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Previous page"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Next page"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Last page"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div
              className="flex-1 overflow-auto p-4"
              style={{ background: "#d6d8dc" }}
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-5 justify-items-center">
                {paginated.map((a) => {
                  const isLicensed = a.licensed;
                  const profileCount = a.profileCount ?? 0;
                  return (
                    <div
                      key={a.id}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        navigate("/apps", {
                          state: server?.id
                            ? { selectedAppId: a.id, fromServer: true, serverId: server.id }
                            : { selectedAppId: a.id },
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          navigate("/apps", {
                            state: server?.id
                              ? { selectedAppId: a.id, fromServer: true, serverId: server.id }
                              : { selectedAppId: a.id },
                          });
                        }
                      }}
                      className="group w-[320px] rounded-[24px] p-[26px] relative overflow-hidden transition-all duration-300 cursor-pointer shadow-[0_2px_0_rgba(255,255,255,0.8)_inset,0_8px_32px_rgba(80,100,160,0.1),0_1px_3px_rgba(80,100,160,0.08)] hover:shadow-[0_2px_0_rgba(255,255,255,0.8)_inset,0_20px_60px_rgba(80,100,160,0.18),0_4px_12px_rgba(80,100,160,0.1)]"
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
                        style={{
                          background: isLicensed
                            ? "rgba(0, 196, 125, 0.35)"
                            : "rgba(245, 158, 11, 0.3)",
                        }}
                        aria-hidden
                      />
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
                      <div
                        className={`w-12 h-12 rounded-[14px] flex items-center justify-center mb-[18px] relative z-[1] border ${isLicensed
                          ? "bg-[rgba(0,196,125,0.12)] border-[rgba(0,196,125,0.25)]"
                          : "bg-[rgba(245,158,11,0.1)] border-[rgba(245,158,11,0.25)]"
                          }`}
                      >
                        <AppIcon
                          className="w-6 h-6"
                          stroke={isLicensed ? "#00c47d" : "#f59e0b"}
                        />
                      </div>
                      <div className="relative z-[1] flex flex-col">
                        <div className="text-[21px] font-extrabold tracking-[-0.02em] text-[#0d0f14] mb-[5px] truncate" title={a.name}>
                          {a.name}
                        </div>
                        <div
                          className="font-mono text-[10.5px] text-[#8892a4] tracking-[0.02em] mb-4 min-w-0 overflow-hidden"
                          style={{ fontFamily: "'DM Mono', monospace" }}
                          title={a.serialNumber ?? ""}
                        >
                          <span className="block truncate">ID · {a.serialNumber || "—"}</span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-[5px] py-[3px] px-2 rounded-md text-[10px] font-bold tracking-[0.05em] uppercase mb-5 w-fit border ${isLicensed
                            ? "bg-[rgba(0,196,125,0.12)] text-[#009960] border-[rgba(0,196,125,0.25)]"
                            : "bg-[rgba(245,158,11,0.1)] text-[#b45309] border-[rgba(245,158,11,0.25)]"
                            }`}
                        >
                          <span
                            className={`w-[5px] h-[5px] rounded-full ${isLicensed ? "bg-[#00c47d]" : "bg-[#f59e0b]"
                              }`}
                          />
                          {isLicensed ? "Licensed" : "Unlicensed"}
                        </span>
                        <div className="flex flex-col gap-2 mb-[18px] mt-auto">
                          <div className="flex items-center justify-between gap-3 py-[9px] px-3 bg-white/65 border border-black/6 rounded-[11px]">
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
                        <div className="h-px bg-black/7 mb-[14px]" />
                        <div className="flex flex-wrap gap-2 mb-3" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setAppToRemove(a)}
                            className="inline-flex items-center justify-center rounded-lg p-2 border border-red-200 text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                            aria-label="Delete"
                            title="Delete"
                          >
                            <IconTrash className="w-4 h-4" />
                          </button>
                        </div>
                        <div
                          className="flex items-center gap-[5px] font-mono text-[10.5px] text-[#8892a4]"
                          style={{ fontFamily: "'DM Mono', monospace" }}
                        >
                          <ClockIcon className="w-[11px] h-[11px] opacity-40" />
                          Created {formatDateTime(a.createdAt)}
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
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700"
                  >
                    {PAGE_SIZES_CARD.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </span>
                <span>
                  {(page - 1) * pageSize + 1}–
                  {Math.min(page * pageSize, filtered.length)} of {filtered.length}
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
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Previous page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Next page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Last page"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {server && (
        <AddAppToServerModal
          show={showAddAppModal}
          serverId={server.id}
          currentAppIds={currentAppIds}
          onClose={() => setShowAddAppModal(false)}
          onAdd={onAddApps}
        />
      )}

      {appToRemove && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => !removing && setAppToRemove(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-app-title"
        >
          <div
            className="relative w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="remove-app-title" className="text-lg font-bold text-slate-900 mb-2">
              Remove app from server?
            </h2>
            <p className="text-sm text-slate-600 mb-4">
              Remove <span className="font-medium text-slate-900">&quot;{appToRemove.name}&quot;</span> from this server?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => !removing && setAppToRemove(null)}
                disabled={removing}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRemoveConfirm}
                disabled={removing}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white font-medium hover:bg-amber-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2"
              >
                {removing ? "Removing…" : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      <CopiedLicenseDialog show={!!copiedLicense} license={copiedLicense ?? ""} onClose={() => setCopiedLicense(null)} />
    </div>
  );
}
