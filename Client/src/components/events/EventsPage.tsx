import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import DataTable from "react-data-table-component";
import type { TableColumn } from "react-data-table-component";
import type { Event, Entry, WinnerMeta } from "../../global.d.ts";
import { formatEventDate, formatEventTime, formatDrawnAt, formatDrawOrDrawnDate, getCountdownTo } from "../../utils/format";
import { IconCalendar, IconCrownGold, IconPencil, IconTrash, IconEnter, IconSquaresGrid, IconTable } from "../ui/Icons";
import { EmptySearchState } from "../ui/EmptySearchState";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { WinnersSwiper, type WinnerSlideItem } from "./WinnersSwiper";
import { EventCard } from "./EventCard";

const PUBLIC_BASE_URL = "http://draw.aspirefundraising.com.au";

export type EventsPageProps = {
  events: Event[];
  eventsLoading: boolean;
  filteredEvents: Event[];
  eventEntryCounts: Record<string, number>;
  eventLatestWinnerMeta: Record<string, WinnerMeta | null>;
  winnerEntriesByEventId: Record<string, Entry>;
  eventsPage: number;
  setEventsPage: (p: number | ((prev: number) => number)) => void;
  eventsPageSize: number;
  setEventsPageSize: (n: number) => void;
  eventsViewMode: "card" | "table";
  setEventsViewMode: (m: "card" | "table") => void;
  eventsTotalPages: number;
  paginatedEvents: Event[];
  eventsSortKey: "name" | "date" | "draw" | "entries" | "winner";
  eventsSortDir: "asc" | "desc";
  setEventsSortKey: (k: "name" | "date" | "draw" | "entries" | "winner") => void;
  setEventsSortDir: (d: "asc" | "desc" | ((prev: "asc" | "desc") => "asc" | "desc")) => void;
  eventsSearch: string;
  setEventsSearch: (v: string) => void;
  onOpenCreateEventModal: () => void;
  setSelectedEvent: (e: Event | null) => void;
  setActiveNav: (nav: "events" | "entries" | "live-draw" | "register") => void;
  setActiveTab: (tab: "entries" | "live-draw" | "settings") => void;
  setEventToEdit: (e: Event | null) => void;
  setEventToDelete: (e: Event | null) => void;
  onSelectedEventsChange: (ids: string[]) => void;
  onRequestBulkDelete: (ids: string[]) => void;
  isAuthenticated: boolean;
  userType?: "admin" | "customer" | "superadmin" | null;
  onOpenJoin?: (ev: Event) => void;
};

export function EventsPage({
  events,
  eventsLoading,
  filteredEvents,
  eventEntryCounts,
  eventLatestWinnerMeta,
  winnerEntriesByEventId,
  eventsPage,
  setEventsPage,
  eventsPageSize,
  setEventsPageSize,
  eventsViewMode,
  setEventsViewMode,
  paginatedEvents,
  eventsSortKey,
  eventsSortDir,
  setEventsSortKey,
  setEventsSortDir,
  eventsSearch,
  setEventsSearch,
  onOpenCreateEventModal,
  setSelectedEvent,
  setActiveNav,
  setActiveTab,
  setEventToEdit,
  setEventToDelete,
  onSelectedEventsChange,
  onRequestBulkDelete,
  isAuthenticated,
  userType,
  onOpenJoin,
}: EventsPageProps) {
  const isAdmin = userType === "admin" || userType === "superadmin";
  const [linkDialogUrl, setLinkDialogUrl] = useState<string | null>(null);
  const [linkDialogCopied, setLinkDialogCopied] = useState(false);
  // Single selection state by event id — shared between card and table view so selection persists when switching views
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (eventsLoading) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [eventsLoading, showGlobalLoader, hideGlobalLoader]);

  // Prune selection when events are removed (e.g. after bulk delete) so Delete button and counts stay correct
  const eventIds = useMemo(() => new Set(events.map((e) => e.id)), [events]);
  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => eventIds.has(id)));
  }, [eventIds]);

  const selectAllCardRef = useRef<HTMLInputElement>(null);
  const ignoreNextEmptyTableSelectionRef = useRef(false);
  useEffect(() => {
    ignoreNextEmptyTableSelectionRef.current = eventsViewMode === "table";
  }, [eventsViewMode]);
  useEffect(() => {
    const el = selectAllCardRef.current;
    if (!el) return;
    const some = paginatedEvents.some((e) => selectedIds.includes(e.id));
    const all = paginatedEvents.length > 0 && paginatedEvents.every((e) => selectedIds.includes(e.id));
    el.indeterminate = some && !all;
  }, [paginatedEvents, selectedIds]);

  useEffect(() => {
    onSelectedEventsChange(selectedIds);
  }, [selectedIds, onSelectedEventsChange]);

  useEffect(() => {
    if (linkDialogUrl) setLinkDialogCopied(false);
  }, [linkDialogUrl]);

  const drawnEventsByLatestDate = useMemo(() => {
    const withDraw = events.filter((ev) => {
      const meta = eventLatestWinnerMeta[ev.id];
      if (!meta?.drawnAt) return false;
      return Number.isFinite(new Date(meta.drawnAt).getTime());
    });
    return [...withDraw].sort((a, b) => {
      const ma = eventLatestWinnerMeta[a.id]!;
      const mb = eventLatestWinnerMeta[b.id]!;
      const ta = new Date(ma.drawnAt!).getTime();
      const tb = new Date(mb.drawnAt!).getTime();
      return tb - ta;
    });
  }, [events, eventLatestWinnerMeta]);

  function DrawCountdown({ targetIso }: { targetIso: string }) {
    const [parts, setParts] = useState(() => getCountdownTo(targetIso));
    useEffect(() => {
      setParts(getCountdownTo(targetIso));
      const t = setInterval(() => setParts(getCountdownTo(targetIso)), 1000);
      return () => clearInterval(t);
    }, [targetIso]);
    if (!parts) return <span className="text-white/90 font-medium">Not drawed yet</span>;
    return (
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex flex-col leading-tight shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-white/80">Draw closing</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-white/80">in</span>
        </div>
        <span className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums truncate">
          {String(parts.days).padStart(2, "0")}d {String(parts.hours).padStart(2, "0")}h {String(parts.minutes).padStart(2, "0")}m {String(parts.seconds).padStart(2, "0")}s
        </span>
      </div>
    );
  }

  const winnerSlideItems: WinnerSlideItem[] = useMemo(() => {
    return drawnEventsByLatestDate
      .map((ev): WinnerSlideItem | null => {
        const meta = eventLatestWinnerMeta[ev.id];
        const entry = winnerEntriesByEventId[ev.id] ?? null;
        if (!meta) return null;
        return { event: ev, meta, entry };
      })
      .filter((x): x is WinnerSlideItem => x != null);
  }, [drawnEventsByLatestDate, eventLatestWinnerMeta, winnerEntriesByEventId]);

  const handleTableRowClicked = useCallback(
    (row: Event) => {
      setSelectedEvent(row);
      if (isAuthenticated && isAdmin) {
        setActiveNav("entries");
        setActiveTab("entries");
      } else if (onOpenJoin) {
        onOpenJoin(row);
      } else {
        setActiveNav("register");
      }
    },
    [isAuthenticated, userType, onOpenJoin, setSelectedEvent, setActiveNav, setActiveTab]
  );

  const eventColumns: TableColumn<Event>[] = useMemo(
    () => [
      {
        id: "name",
        name: "Event",
        sortable: true,
        width: "180px",
        selector: (row) => row.name,
        cell: (row) => (
          <div
            className="cursor-pointer min-h-[44px] flex items-center -m-2 p-2"
            onDoubleClick={() => handleTableRowClicked(row)}
            role="button"
            tabIndex={0}
            title="Double-click to open"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleTableRowClicked(row);
              }
            }}
          >
            <span className="truncate font-medium text-slate-900 block" title={row.description ?? undefined}>
              {row.name}
            </span>
          </div>
        ),
      },
      {
        id: "winner",
        name: "Winner",
        sortable: true,
        width: "200px",
        selector: (row) => {
          const entry = winnerEntriesByEventId[row.id];
          if (!entry) return "";
          return (entry.contactName?.trim() || entry.companyName?.trim() || "—").trim();
        },
        cell: (row) => {
          const entry = winnerEntriesByEventId[row.id];
          const drawCount = row.drawCount ?? 0;
          const hasDraw = drawCount > 0;
          if (!entry) return <span className="text-slate-400 text-xs">—</span>;
          const name = (entry.contactName?.trim() || entry.companyName?.trim() || "—").trim();
          return (
            <span className="flex items-center gap-2 min-w-0">
              {hasDraw && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEvent(row);
                    setActiveNav("entries");
                    setActiveTab("entries");
                  }}
                  className="shrink-0 inline-flex items-center justify-center rounded-full w-8 h-8 cursor-pointer transition-opacity hover:opacity-90"
                  style={{
                    background: "linear-gradient(145deg, #1a1200 0%, #2a1e00 100%)",
                    border: "1.5px solid rgba(255,210,0,0.35)",
                    boxShadow: "0 0 12px rgba(255,200,0,0.25)",
                  }}
                  aria-label="View winner"
                  title="View winner"
                >
                  <IconCrownGold className="w-4 h-4 shrink-0" />
                </button>
              )}
              <div
                className="cursor-pointer min-h-[44px] flex items-center -m-2 p-2 truncate text-slate-700 min-w-0"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handleTableRowClicked(row);
                }}
                role="button"
                tabIndex={0}
                title="Double-click to open"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleTableRowClicked(row);
                  }
                }}
              >
                <span className="truncate block" title={name}>
                  {name}
                </span>
              </div>
            </span>
          );
        },
        ignoreRowClick: true,
      },
      {
        id: "date",
        name: "Date",
        sortable: true,
        width: "180px",
        selector: (row) => row.scheduledAt ?? row.createdAt ?? "",
        cell: (row) => {
          const start = row.scheduledAt ?? row.createdAt;
          const text = `${formatEventDate(start)}, ${formatEventTime(start)}`;
          return (
            <div
              className="cursor-pointer min-h-[44px] flex items-center -m-2 p-2"
              onDoubleClick={() => handleTableRowClicked(row)}
              role="button"
              tabIndex={0}
              title="Double-click to open"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleTableRowClicked(row);
                }
              }}
            >
              {text}
            </div>
          );
        },
      },
      {
        id: "location",
        name: "Location",
        selector: (row) => row.location ?? "—",
        width: "150px",
        cell: (row) => (
          <div
            className="cursor-pointer min-h-[44px] flex items-center -m-2 p-2"
            onDoubleClick={() => handleTableRowClicked(row)}
            role="button"
            tabIndex={0}
            title="Double-click to open"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleTableRowClicked(row);
              }
            }}
          >
            <span className="truncate block" title={row.location ?? undefined}>
              {row.location ?? "—"}
            </span>
          </div>
        ),
      },
      {
        id: "url",
        name: "URL",
        width: "440px",
        cell: (row) => {
          if (!row.slug) return <span className="text-slate-400 text-xs">—</span>;
          const full = `${PUBLIC_BASE_URL}/event/${row.slug}`;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setLinkDialogUrl(full);
              }}
              className="truncate block w-full text-left text-slate-600 text-xs font-mono hover:text-[#2C8FF4] hover:underline cursor-pointer bg-transparent border-0 p-0"
              title={full}
            >
              {full}
            </button>
          );
        },
        ignoreRowClick: true,
      },
      {
        id: "entries",
        name: "Entries",
        sortable: true,
        width: "95px",
        cell: (row) => (
          <div
            className="cursor-pointer min-h-[44px] flex items-center -m-2 p-2"
            onDoubleClick={() => handleTableRowClicked(row)}
            role="button"
            tabIndex={0}
            title="Double-click to open"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleTableRowClicked(row);
              }
            }}
          >
            {eventEntryCounts[row.id] ?? "—"}
          </div>
        ),
      },
      {
        id: "status",
        name: "Status",
        width: "76px",
        cell: (row) => (
          <div
            className="cursor-pointer min-h-[44px] flex items-center -m-2 p-2"
            onDoubleClick={() => handleTableRowClicked(row)}
            role="button"
            tabIndex={0}
            title="Double-click to open"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleTableRowClicked(row);
              }
            }}
          >
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${(row.status ?? "active") === "active" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}
            >
              {(row.status ?? "active") === "active" ? "Active" : "Inactive"}
            </span>
          </div>
        ),
      },
      {
        id: "actions",
        name: "Actions",
        width: "140px",
        cell: (row) => (
          <div className="flex justify-end">
            <span className="inline-flex items-center gap-1 flex-wrap justify-end" onClick={(e) => e.stopPropagation()}>
              {isAuthenticated && isAdmin ? (
                <>
                  {row.slug && (
                    <button
                      type="button"
                      onClick={() => window.open(`${PUBLIC_BASE_URL}/event/${row.slug}`, "_blank", "noopener,noreferrer")}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:border-slate-400 transition-colors"
                      title="View public link"
                      aria-label="View public link"
                    >
                      <IconEnter className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEventToEdit(row)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:border-slate-400 transition-colors"
                    title="Edit"
                    aria-label="Edit"
                  >
                    <IconPencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventToDelete(row)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-red-300 bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                    title="Delete"
                    aria-label="Delete"
                  >
                    <IconTrash className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenJoin) onOpenJoin(row);
                    else {
                      setSelectedEvent(row);
                      setActiveNav("register");
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-full bg-[#2C8FF4] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors"
                  title="Join"
                  aria-label="Join"
                >
                  Join
                </button>
              )}
            </span>
          </div>
        ),
        ignoreRowClick: true,
      },
    ],
    [
      eventEntryCounts,
      winnerEntriesByEventId,
      isAuthenticated,
      userType,
      setEventToEdit,
      setEventToDelete,
      setSelectedEvent,
      setActiveNav,
      setActiveTab,
      onOpenJoin,
      handleTableRowClicked,
    ]
  );

  const cardViewPaginationColumns: TableColumn<Event>[] = useMemo(
    () => [{ id: "_", name: "", selector: () => "", width: "1px" }],
    []
  );

  const slimeFooterStyle = useMemo(
    () => ({
      flexShrink: 0,
      borderTop: "1px solid #e2e8f0",
      backgroundColor: "#f1f5f9",
      color: "#334155",
      fontSize: "12px",
      minHeight: "44px",
    }),
    []
  );

  const cardViewPaginationStyles = useMemo(
    () => ({
      tableWrapper: {
        style: {
          display: "flex",
          flexDirection: "column" as const,
          flexShrink: 0,
        },
      },
      responsiveWrapper: {
        style: { display: "none" },
      },
      pagination: {
        style: slimeFooterStyle,
      },
    }),
    [slimeFooterStyle]
  );

  const tableCustomStyles = useMemo(
    () => ({
      tableWrapper: {
        style: {
          display: "flex",
          flexDirection: "column" as const,
          height: "100%",
          minHeight: 0,
          width: "100%",
          overflow: "hidden",
        },
      },
      table: {
        style: {
          tableLayout: "fixed" as const,
          width: "100%",
        },
      },
      responsiveWrapper: {
        style: {
          flex: 1,
          minHeight: 0,
          overflow: "auto",
        },
      },
      headRow: {
        style: {
          backgroundColor: "#2C8FF4",
          minHeight: "40px",
          borderBottom: "1px solid #e2e8f0",
        },
      },
      headCells: {
        style: {
          color: "#fff",
          fontWeight: 600,
          fontSize: "13px",
        },
      },
      rows: { style: { cursor: "pointer", minHeight: "44px" } },
      pagination: {
        style: slimeFooterStyle,
      },
    }),
    [slimeFooterStyle]
  );

  const handleTableChangePage = useCallback((page: number) => setEventsPage(page), [setEventsPage]);
  const handleTableChangeRowsPerPage = useCallback(
    (rowsPerPage: number) => {
      setEventsPageSize(rowsPerPage);
      setEventsPage(1);
    },
    [setEventsPageSize, setEventsPage]
  );
  const handleTableSelectedRowsChange = useCallback(
    ({ selectedRows }: { selectedRows: Event[] }) => {
      const currentPageIds = new Set(paginatedEvents.map((e) => e.id));
      setSelectedIds((prev) => {
        const idsFromOtherPages = prev.filter((id) => !currentPageIds.has(id));
        const newIds = [...idsFromOtherPages, ...selectedRows.map((r) => r.id)];

        if (selectedRows.length === 0 && prev.some((id) => currentPageIds.has(id))) {
          if (ignoreNextEmptyTableSelectionRef.current) {
            ignoreNextEmptyTableSelectionRef.current = false;
            return prev;
          }
        } else {
          ignoreNextEmptyTableSelectionRef.current = false;
        }
        if (prev.length !== newIds.length || newIds.some((id, i) => prev[i] !== id)) return newIds;
        return prev;
      });
    },
    [paginatedEvents]
  );
  const handleTableSort = useCallback(
    (selectedColumn: TableColumn<Event>, sortDirection: "asc" | "desc") => {
      const id = selectedColumn.id != null ? String(selectedColumn.id) : "name";
      setEventsSortKey(id as "name" | "date" | "draw" | "entries" | "winner");
      setEventsSortDir(sortDirection === "asc" ? "asc" : "desc");
    },
    [setEventsSortKey, setEventsSortDir]
  );
  const selectableRowSelectedFn = useCallback(
    (row: Event) => selectedIds.includes(row.id),
    [selectedIds]
  );
  const tableNoDataComponent = useMemo(
    () =>
      eventsSearch.trim() ? (
        <EmptySearchState message="No events match your search." />
      ) : (
        <div className="py-8 text-center text-sm text-slate-500">No events yet.</div>
      ),
    [eventsSearch]
  );

  return (
    <div className="flex w-full flex-1 flex-col min-h-0">
      <div className="flex w-full flex-1 flex-col px-2 pt-3 pb-2 min-h-0 sm:px-4 sm:pt-4 sm:pb-3">
        {eventsLoading ? (
          <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center py-24 sm:min-h-[340px] opacity-100" aria-busy="true">
            Loading…
          </div>
        ) : (
          <>
            {winnerSlideItems.length > 0 && isAuthenticated && isAdmin && (
              <WinnersSwiper
                items={winnerSlideItems}
                onViewWinner={
                  isAuthenticated && isAdmin
                    ? (ev) => {
                      setSelectedEvent(ev);
                      setActiveNav("entries");
                      setActiveTab("entries");
                    }
                    : undefined
                }
              />
            )}
            {events.length > 0 && (
              <div className="mt-3 flex flex-col gap-3 sm:mt-4 sm:grid sm:grid-cols-[1fr_minmax(0,2fr)_1fr] sm:items-center sm:gap-3">
                <div className="flex items-center justify-start gap-3">
                  {isAuthenticated && isAdmin && (
                    <>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="View mode">
                        <button
                          type="button"
                          onClick={() => setEventsViewMode("card")}
                          className={`flex items-center justify-center rounded-md p-1.5 text-sm font-medium transition-colors ${eventsViewMode === "card" ? "bg-white text-[#2C8FF4] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                          title="Card view"
                          aria-label="Card view"
                          aria-pressed={eventsViewMode === "card"}
                        >
                          <IconSquaresGrid className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEventsViewMode("table")}
                          className={`flex items-center justify-center rounded-md p-1.5 text-sm font-medium transition-colors ${eventsViewMode === "table" ? "bg-white text-[#2C8FF4] shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                          title="Table view"
                          aria-label="Table view"
                          aria-pressed={eventsViewMode === "table"}
                        >
                          <IconTable className="w-4 h-4" />
                        </button>
                      </div>
                      {eventsViewMode === "card" && (
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                          <input
                            ref={selectAllCardRef}
                            type="checkbox"
                            checked={paginatedEvents.length > 0 && paginatedEvents.every((e) => selectedIds.includes(e.id))}
                            onChange={() => {
                              const pageIds = new Set(paginatedEvents.map((e) => e.id));
                              setSelectedIds((prev) => {
                                const allOnPageSelected = pageIds.size > 0 && [...pageIds].every((id) => prev.includes(id));
                                if (allOnPageSelected) return prev.filter((id) => !pageIds.has(id));
                                return [...new Set([...prev, ...paginatedEvents.map((e) => e.id)])];
                              });
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-[#2C8FF4] focus:ring-[#2C8FF4]"
                            aria-label={paginatedEvents.length > 0 && paginatedEvents.every((e) => selectedIds.includes(e.id)) ? "Deselect all" : "Select all"}
                          />
                          {paginatedEvents.length > 0 && paginatedEvents.every((e) => selectedIds.includes(e.id)) ? "Deselect all" : "Select all"}
                        </label>
                      )}
                    </>
                  )}
                </div>
                <div className="relative w-full min-w-0 max-w-lg sm:max-w-xl sm:justify-self-center">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </span>
                  <input
                    id="events-search"
                    type="search"
                    value={eventsSearch}
                    onChange={(e) => setEventsSearch(e.target.value)}
                    placeholder="Search event, location, winner..."
                    className="w-full min-w-0 rounded-lg border-2 border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2C8FF4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2C8FF4]/20"
                  />
                </div>
                <div className="sm:justify-self-end flex items-center gap-2">
                  {isAuthenticated && isAdmin && selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onRequestBulkDelete(selectedIds)}
                      className="flex items-center justify-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition-colors sm:px-4 sm:py-2"
                    >
                      <IconTrash className="w-4 h-4" />
                      Delete ({selectedIds.length})
                    </button>
                  )}
                  {isAuthenticated && isAdmin && (
                    <button
                      type="button"
                      onClick={onOpenCreateEventModal}
                      className="flex items-center justify-center gap-1.5 rounded-full bg-[#2C8FF4] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors sm:px-4 sm:py-2"
                    >
                      <span className="text-base leading-none">+</span>
                      New event
                    </button>
                  )}
                </div>
              </div>
            )}
            {events.length === 0 ? (
              <div className="mt-8 shrink-0 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center sm:mt-12 sm:p-16">
                <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-100 text-3xl text-slate-400">
                  <IconCalendar />
                </div>
                <p className="font-display text-lg font-semibold text-slate-900">No events yet</p>
                {isAuthenticated && isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenCreateEventModal}
                    className="mt-6 flex items-center justify-center gap-1.5 rounded-full bg-[#2C8FF4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors mx-auto"
                  >
                    <span className="text-base leading-none">+</span>
                    New event
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-1 flex min-h-0 flex-1 flex-col overflow-hidden min-h-[260px] sm:mt-2 sm:min-h-[340px]">
                <div
                  className={`mt-1 flex min-h-0 flex-1 flex-col overflow-hidden border border-slate-200 bg-white w-full sm:mt-2 ${isAdmin && eventsViewMode === "table" ? "shadow-md" : "shadow-sm"}`}
                >
                  {filteredEvents.length === 0 ? (
                    eventsSearch.trim() ? (
                      <EmptySearchState message="No events match your search." />
                    ) : (
                      <div className="py-12 text-center text-sm text-slate-500">No events yet.</div>
                    )
                  ) : !isAdmin ? (
                    <>
                      <div className="entriesScroll min-h-0 flex-1 flex flex-col overflow-x-auto overflow-y-auto min-w-0 pt-5 px-5 pb-4 sm:pt-6 sm:px-6 sm:pb-5">
                        <div className="grid flex-1 min-h-0 grid-cols-4 grid-rows-[1fr_1fr] gap-3 sm:gap-4">
                          {paginatedEvents.map((ev) => {
                            const start = ev.scheduledAt ?? ev.createdAt;
                            const dateStr = formatEventDate(start);
                            const startTime = formatEventTime(start);
                            const drawAt = ev.scheduledAt ?? ev.createdAt ?? "";
                            const winnerMeta = eventLatestWinnerMeta[ev.id];
                            const winnerEntry = winnerEntriesByEventId[ev.id];
                            const showWinnerInfo = !!(winnerMeta && winnerEntry);
                            return (
                              <div
                                key={ev.id}
                                className="group relative h-full min-h-0 w-full border border-slate-200 overflow-hidden transition-shadow bg-cover bg-no-repeat bg-center [box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.08)] hover:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.14)]"
                                style={{ backgroundImage: "url(/card-bg.png)", backgroundColor: "#e2e8f0" }}
                              >
                                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
                                {winnerMeta && winnerEntry && (
                                  <div className="absolute right-2 top-2 z-20 flex items-center gap-1 rounded-md bg-amber-500/95 px-2 py-1 text-xs font-semibold shadow-md pointer-events-none" title={`Winner: ${winnerEntry.contactName}`}>
                                    <IconCrownGold className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate max-w-[8rem] text-amber-100">{winnerEntry.contactName}</span>
                                  </div>
                                )}
                                <div className="absolute inset-0 flex flex-col pointer-events-none">
                                  <div className="flex-1 flex items-center justify-center p-2 pt-4 sm:pt-5">
                                    <div className="flex flex-col items-center justify-center gap-1 text-center max-w-full min-w-0 px-2 py-1">
                                      <h3
                                        className="text-xl sm:text-2xl md:text-3xl font-bold text-[#ffffff] text-center line-clamp-2 leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] [text-shadow:0_0_16px_rgba(255,255,255,0.8)]"
                                        title={ev.name}
                                      >
                                        {ev.name}
                                      </h3>
                                      {ev.description?.trim() ? (
                                        <p className="text-base sm:text-lg font-semibold text-[#ffffff] line-clamp-2 min-w-0 w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] [text-shadow:0_0_12px_rgba(255,255,255,0.8)]" title={ev.description}>
                                          {ev.description}
                                        </p>
                                      ) : null}
                                    </div>
                                  </div>
                                  {drawAt ? (
                                    <div className="shrink-0 bg-[#2C8FF4] py-1 px-2 text-center">
                                      <span className="text-sm font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">
                                        {formatDrawOrDrawnDate(drawAt, !!(winnerMeta && winnerEntry))}
                                      </span>
                                    </div>
                                  ) : null}
                                </div>
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col p-2 sm:p-3 z-10 overflow-auto">
                                  <div className="flex flex-col flex-1 min-h-0 justify-end space-y-1.5">
                                    <div className="shrink-0 mb-1 min-w-0">
                                      <p className="text-sm font-bold text-white truncate drop-shadow-sm" title={ev.name}>{ev.name}</p>
                                      {ev.description?.trim() ? (
                                        <p className="text-xs text-white/90 truncate mt-0.5 drop-shadow-sm" title={ev.description}>{ev.description}</p>
                                      ) : null}
                                    </div>
                                    {showWinnerInfo ? (
                                      <>
                                        <dl className="space-y-0.5 text-xs text-white/95 drop-shadow-sm">
                                          <div className="flex justify-between gap-2">
                                            <dt className="text-white/80">Winner</dt>
                                            <dd className="truncate text-amber-300 font-semibold">{winnerEntry.contactName}</dd>
                                          </div>
                                          <div className="flex justify-between gap-2">
                                            <dt className="text-white/80">Company</dt>
                                            <dd className="truncate">{winnerEntry.companyName || "—"}</dd>
                                          </div>
                                          <div className="flex justify-between gap-2">
                                            <dt className="text-white/80">Drawn at</dt>
                                            <dd className="truncate">{formatDrawnAt(winnerMeta.drawnAt)}</dd>
                                          </div>
                                        </dl>
                                      </>
                                    ) : (
                                      <>
                                        {drawAt && (
                                          <DrawCountdown targetIso={drawAt} />
                                        )}
                                        <dl className="space-y-0.5 text-xs text-white/95 drop-shadow-sm">
                                          <div className="flex justify-between gap-2">
                                            <dt className="text-white/80">Date</dt>
                                            <dd className="truncate">{dateStr}, {startTime}</dd>
                                          </div>
                                          <div className="flex justify-between gap-2">
                                            <dt className="text-white/80">Location</dt>
                                            <dd className="truncate">{ev.location ?? "—"}</dd>
                                          </div>
                                          <div className="flex justify-between gap-2">
                                            <dt className="text-white/80">Entries</dt>
                                            <dd>{eventEntryCounts[ev.id] ?? "—"}</dd>
                                          </div>
                                        </dl>
                                        <div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSelectedEvent(ev);
                                              if (onOpenJoin) onOpenJoin(ev);
                                              else setActiveNav("register");
                                            }}
                                            className="w-full rounded-lg bg-[#2C8FF4] px-3 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors drop-shadow-md"
                                            title="Join"
                                            aria-label="Join"
                                          >
                                            Join
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <DataTable
                        columns={cardViewPaginationColumns}
                        data={paginatedEvents}
                        keyField="id"
                        pagination
                        paginationServer
                        paginationTotalRows={filteredEvents.length}
                        paginationPerPage={eventsPageSize}
                        paginationRowsPerPageOptions={[8, 12, 16, 32]}
                        paginationDefaultPage={eventsPage}
                        onChangePage={handleTableChangePage}
                        onChangeRowsPerPage={handleTableChangeRowsPerPage}
                        customStyles={cardViewPaginationStyles}
                      />
                    </>
                  ) : eventsViewMode === "card" ? (
                    <div className="flex min-h-0 flex-1 flex-col min-w-0 overflow-hidden">
                      {eventsLoading ? (
                        <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center py-24 sm:min-h-[340px] opacity-100" aria-busy="true">
                          Loading…
                        </div>
                      ) : filteredEvents.length === 0 ? (
                        eventsSearch.trim() ? (
                          <EmptySearchState message="No events match your search." />
                        ) : (
                          <div className="py-8 text-center text-sm text-slate-500">No events yet.</div>
                        )
                      ) : (
                        <>
                          <div className="entriesScroll min-h-0 flex-1 flex flex-col overflow-auto pt-5 px-5 pb-4 sm:pt-6 sm:px-6 sm:pb-5">
                            <div className="grid flex-1 min-h-0 grid-cols-4 grid-rows-[1fr_1fr] gap-3 sm:gap-4">
                              {paginatedEvents.map((ev) => (
                                <EventCard
                                  key={ev.id}
                                  event={ev}
                                  entryCount={eventEntryCounts[ev.id]}
                                  winnerMeta={eventLatestWinnerMeta[ev.id]}
                                  winnerEntry={winnerEntriesByEventId[ev.id]}
                                  showCheckbox={isAuthenticated && isAdmin}
                                  selected={selectedIds.includes(ev.id)}
                                  onSelectedChange={(checked) => {
                                    if (checked) {
                                      setSelectedIds((prev) => (prev.includes(ev.id) ? prev : [...prev, ev.id]));
                                    } else {
                                      setSelectedIds((prev) => prev.filter((id) => id !== ev.id));
                                    }
                                  }}
                                  onCardClick={() => {
                                    setSelectedEvent(ev);
                                    setActiveNav("entries");
                                    setActiveTab("entries");
                                  }}
                                  onEditEvent={setEventToEdit}
                                  onDeleteEvent={setEventToDelete}
                                  showPublicLink
                                />
                              ))}
                            </div>
                          </div>
                          <DataTable
                            columns={cardViewPaginationColumns}
                            data={paginatedEvents}
                            keyField="id"
                            pagination
                            paginationServer
                            paginationTotalRows={filteredEvents.length}
                            paginationPerPage={eventsPageSize}
                            paginationRowsPerPageOptions={[8, 12, 16, 32]}
                            paginationDefaultPage={eventsPage}
                            onChangePage={handleTableChangePage}
                            onChangeRowsPerPage={handleTableChangeRowsPerPage}
                            customStyles={cardViewPaginationStyles}
                          />
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex min-h-0 flex-1 flex-col min-w-0 overflow-hidden">
                      <DataTable
                        columns={eventColumns}
                        data={paginatedEvents}
                        keyField="id"
                        progressPending={eventsLoading}
                        selectableRows={isAuthenticated && isAdmin}
                        selectableRowSelected={selectableRowSelectedFn}
                        onSelectedRowsChange={handleTableSelectedRowsChange}
                        sortServer
                        onSort={handleTableSort}
                        defaultSortFieldId={eventsSortKey}
                        defaultSortAsc={eventsSortDir === "asc"}
                        pagination
                        paginationServer
                        paginationTotalRows={filteredEvents.length}
                        paginationPerPage={eventsPageSize}
                        paginationRowsPerPageOptions={[10, 15, 20, 25, 50]}
                        paginationDefaultPage={eventsPage}
                        onChangePage={handleTableChangePage}
                        onChangeRowsPerPage={handleTableChangeRowsPerPage}
                        customStyles={tableCustomStyles}
                        noDataComponent={tableNoDataComponent}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {linkDialogUrl && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 animate-fade-in">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setLinkDialogUrl(null)}
            aria-hidden
          />
          <div className="relative w-max min-w-[20rem] max-w-[90vw] rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in overflow-hidden">
            <div className="flex items-center justify-between gap-2 bg-[#2C8FF4] px-4 py-3 sm:px-6 sm:py-4">
              <h3 className="font-display text-lg font-bold text-white">Public Link</h3>
              <button
                type="button"
                onClick={() => setLinkDialogUrl(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/90 hover:bg-white/20 transition-colors"
                aria-label="Close"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4 sm:p-6 min-w-0">
              <p
                className="text-sm text-slate-600 font-mono whitespace-nowrap overflow-x-auto mb-4 py-1 -mx-1 px-1 min-w-0"
                title={linkDialogUrl}
              >
                {linkDialogUrl}
              </p>
              {linkDialogCopied && (
                <p className="text-sm text-emerald-600 font-medium mb-2 animate-fade-in" role="status">
                  Copied public link
                </p>
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    window.open(linkDialogUrl, "_blank", "noopener,noreferrer");
                    setLinkDialogUrl(null);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(linkDialogUrl).then(() => {
                      setLinkDialogCopied(true);
                      window.setTimeout(() => setLinkDialogCopied(false), 1500);
                    });
                  }}
                  className="rounded-xl border border-[#2C8FF4] bg-[#2C8FF4] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2388e0]"
                >
                  Copy
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
