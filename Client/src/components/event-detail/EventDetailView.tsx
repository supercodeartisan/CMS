import { useState, useEffect, useMemo, useRef } from "react";
import DataTable from "react-data-table-component";
import type { TableColumn } from "react-data-table-component";
import type { Event, Entry, WinnerMeta } from "../../global.d.ts";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import type { TabId } from "../../types";
import { ENTRIES_PAGE_SIZE } from "../../types";
import { formatDrawnAt, formatDateTime } from "../../utils/format";
import { IconPencil, IconCrownGold, IconTrash } from "../ui/Icons";
import { EmptySearchState } from "../ui/EmptySearchState";
import { EventCard } from "../events/EventCard";

function WinnerBadge() {
  return (
    <div
      className="flex flex-col items-center gap-1.5"
      aria-label="Winner"
    >
      <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 bg-slate-800/95 border border-amber-400/25">
        <IconCrownGold className="w-6 h-6 text-amber-400" />
      </div>
      <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-amber-300/95">Winner</span>
    </div>
  );
}

function WinnerBadgeCompact() {
  return (
    <div
      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-slate-800/95 border border-amber-400/25 text-amber-400"
      aria-label="Winner"
      title="Winner"
    >
      <IconCrownGold className="w-3.5 h-3.5" />
    </div>
  );
}

function LastWinnerCard({
  entry,
  meta,
  eventName,
  onDrawNowClick,
  drawDisabled,
}: {
  entry: Entry | null;
  meta: WinnerMeta | null;
  eventName?: string;
  onDrawNowClick?: () => void;
  drawDisabled?: boolean;
}) {
  const glitterRef = useRef<HTMLDivElement>(null);
  const hasWinner = !!entry;
  const companyOnly = hasWinner && entry ? (entry.companyName ?? "") : "";

  useEffect(() => {
    if (!hasWinner) return;
    const container = glitterRef.current;
    if (!container) return;
    for (let i = 0; i < 65; i++) {
      const s = document.createElement("div");
      const size = Math.random() * 2.8 + 1;
      Object.assign(s.style, {
        position: "absolute",
        borderRadius: "50%",
        width: `${size}px`,
        height: `${size}px`,
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 100}%`,
        background: `hsl(${42 + Math.random() * 18}deg, 88%, ${55 + Math.random() * 28}%)`,
        opacity: 0,
        animation: `winner-card-twinkle ${(Math.random() * 3 + 2).toFixed(1)}s ${(Math.random() * 5).toFixed(1)}s infinite ease-in-out`,
      });
      s.style.setProperty("--op", (Math.random() * 0.55 + 0.2).toFixed(2));
      container.appendChild(s);
    }
  }, [hasWinner]);

  const cardBaseStyle = {
    position: "relative" as const,
    width: "100%",
    height: 220,
    minHeight: 220,
    background: "linear-gradient(140deg, #111827 0%, #1a2236 55%, #111827 100%)",
    borderRadius: 20,
    border: "1px solid rgba(212,175,55,0.2)",
    overflow: "hidden" as const,
    boxShadow: "0 0 0 1px rgba(0,0,0,0.12)",
  };

  if (!hasWinner) {
    const emptyCardStyle = {
      position: "relative" as const,
      width: "100%",
      minHeight: "130px",
      background: "linear-gradient(145deg, rgba(69,26,3,0.92) 0%, rgba(69,26,3,0.82) 50%, #1c1814 100%)",
      borderRadius: 20,
      border: "1px solid rgba(251,191,36,0.35)",
      overflow: "hidden" as const,
      boxShadow: "0 0 48px rgba(251,191,36,0.22), 0 0 0 1px rgba(251,191,36,0.08)",
    };
    return (
      <div className="relative h-full min-h-[130px] sm:min-h-[150px]" style={emptyCardStyle} data-drawn-at={undefined}>
        <div
          style={{
            position: "absolute",
            top: -80,
            right: -60,
            width: 320,
            height: 320,
            background: "radial-gradient(circle, rgba(251,191,36,0.12) 0%, transparent 65%)",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
        <button
          type="button"
          onClick={onDrawNowClick}
          disabled={drawDisabled || !onDrawNowClick}
          className="relative z-10 flex inset-0 w-full h-full min-h-[130px] sm:min-h-[150px] items-center justify-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-inset"
          aria-label="Start draw"
        >
          <span className="flex flex-col items-center gap-2">
            <div
              className="winner-crown-glow w-14 h-14 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: "linear-gradient(145deg, #1e1800, #3d3000)",
                border: "1.5px solid rgba(212,175,55,0.4)",
              }}
            >
              <span className="text-amber-200/90 text-xl font-medium">?</span>
            </div>
            <span className="text-xl text-amber-100 font-medium">Draw Now</span>
          </span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="winner-card relative flex flex-col rounded-[20px] overflow-hidden"
      style={cardBaseStyle}
      data-drawn-at={meta?.drawnAt ?? undefined}
    >
      <div
        style={{
          position: "absolute",
          top: -100,
          right: -80,
          width: 360,
          height: 360,
          background: "radial-gradient(circle, rgba(212,175,55,0.13) 0%, transparent 68%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      <div
        ref={glitterRef}
        style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}
      />
      <div className="relative z-[5] flex flex-1 min-h-0 flex-col justify-center" style={{ padding: "2px 20px" }}>
        <div className="flex items-start gap-9">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div
              className="winner-crown-glow w-[58px] h-[58px] rounded-full flex items-center justify-center shrink-0"
              style={{
                background: "linear-gradient(145deg, #1e1800, #3d3000)",
                border: "1.5px solid rgba(212,175,55,0.5)",
              }}
            >
              <IconCrownGold className="w-[26px] h-[26px] text-amber-400" />
            </div>
            <span className="text-[9px] font-semibold uppercase tracking-[0.22em]" style={{ color: "#d4af37" }}>
              Winner
            </span>
          </div>
          <div className="min-w-0 flex-1 flex flex-col gap-1.5">
            <p
              className="text-[28px] font-bold text-[#f5f0e8] leading-tight tracking-tight truncate"
              style={{ fontFamily: "'Lora', serif" }}
              title={entry.contactName}
            >
              {entry.contactName}
            </p>
            {companyOnly ? (
              <p className="text-[15px] font-semibold truncate" style={{ color: "rgba(255,255,255,0.9)" }} title={companyOnly}>
                {companyOnly}
              </p>
            ) : null}
            {entry.phone && (
              <p className="text-[13px] font-medium mt-1 truncate" style={{ color: "rgba(255,255,255,0.75)" }}>
                {entry.phone}
              </p>
            )}
            {entry.email && (
              <p className="text-[13px] font-medium truncate" style={{ color: "rgba(255,255,255,0.75)" }}>
                {entry.email}
              </p>
            )}
            {meta?.drawnAt && (
              <span className="text-xs tracking-wide mt-1.5 block" style={{ color: "rgba(255,255,255,0.5)", letterSpacing: "0.04em" }}>
                {formatDrawnAt(meta.drawnAt)}
              </span>
            )}
          </div>
          {eventName && (
            <div className="flex flex-col items-end justify-start shrink-0 gap-4">
              <p
                className="text-lg font-semibold text-right max-w-[160px] pr-4 line-clamp-2 break-words"
                style={{ color: "rgba(255,255,255,0.9)" }}
                title={eventName}
              >
                {eventName}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusFilterSegmented({
  value,
  onChange,
}: {
  value: "all" | "active" | "inactive";
  onChange: (v: "all" | "active" | "inactive") => void;
}) {
  const options: { id: "all" | "active" | "inactive"; label: string }[] = [
    { id: "all", label: "All" },
    { id: "active", label: "Active" },
    { id: "inactive", label: "Inactive" },
  ];
  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Status filter">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`flex items-center justify-center rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${value === opt.id ? "bg-white text-[#2C8FF4] shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          title={opt.id === "all" ? "All statuses" : opt.label}
          aria-label={opt.id === "all" ? "All statuses" : opt.label}
          aria-pressed={value === opt.id}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const DRAW_GIFT_STATIC_URL = "/draw-gift-static.png";
const getDrawVideoUrl = () => {
  const base = import.meta.env.BASE_URL;
  return (base.endsWith("/") ? base : base + "/") + "Draw_Video.mp4";
};
const DRAW_VIDEO_URL = getDrawVideoUrl();

const DRAW_VIDEO_LOG = "[Draw video]";
function logDrawVideo(msg: string, detail?: unknown) {
  if (detail !== undefined) console.log(DRAW_VIDEO_LOG, msg, detail);
  else console.log(DRAW_VIDEO_LOG, msg);
}

import emptyEntriesUrl from "../../assets/empty-entries.svg";

export type SortKey = "contactName" | "companyName" | "email" | "phone" | "updatedAt" | "status";

export type EventDetailViewProps = {
  entriesLoading?: boolean;
  selectedEvent: Event;
  activeNav: "entries" | "live-draw";
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  onBackToEvents: () => void;
  entriesSearch: string;
  setEntriesSearch: (v: string) => void;
  entriesStatusFilter: "all" | "active" | "inactive";
  setEntriesStatusFilter: (v: "all" | "active" | "inactive") => void;
  setShowAddEntryModal: (v: boolean) => void;
  entries: Entry[];
  sortedEntries: Entry[];
  entriesPage: number;
  setEntriesPage: (p: number | ((prev: number) => number)) => void;
  entriesTotalPages: number;
  paginatedEntries: Entry[];
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  setSortKey: (k: SortKey) => void;
  setSortDir: (d: "asc" | "desc" | ((prev: "asc" | "desc") => "asc" | "desc")) => void;
  setEntryToDelete: (e: Entry | null) => void;
  setEntryToEdit: (e: Entry | null) => void;
  selectedEntryIds: string[];
  onSelectedEntryIdsChange: (ids: string[]) => void;
  onRequestBulkDeleteEntries: () => void;
  count: number;
  drawableCount: number;
  winnersCount: number;
  latestWinnerEntry: Entry | null;
  error: string | null;
  drawDisplay: Entry | null;
  winner: Entry | null;
  isDrawing: boolean;
  drawRunId: number;
  onStartDraw: () => void;
  onStopDraw: () => void;
  onDrawAgain: () => void;
  onDrawVideoEnded: (runId: number) => void;
  latestWinnerMeta: WinnerMeta | null;
  onEditEvent?: (event: Event) => void;
  onDeleteEvent?: (event: Event) => void;
};

export function EventDetailView({
  entriesLoading = false,
  selectedEvent,
  activeTab,
  setActiveTab,
  entriesSearch,
  setEntriesSearch,
  entriesStatusFilter,
  setEntriesStatusFilter,
  setShowAddEntryModal,
  sortedEntries,
  entriesPage,
  setEntriesPage,
  paginatedEntries = [],
  sortKey,
  sortDir,
  setSortKey,
  setSortDir,
  setEntryToDelete,
  setEntryToEdit,
  selectedEntryIds,
  onSelectedEntryIdsChange,
  onRequestBulkDeleteEntries,
  count,
  drawableCount,
  winnersCount,
  latestWinnerEntry,
  error,
  drawDisplay,
  winner,
  isDrawing,
  drawRunId,
  onStartDraw,
  onStopDraw,
  onDrawAgain,
  onDrawVideoEnded,
  latestWinnerMeta,
  onEditEvent,
  onDeleteEvent,
}: EventDetailViewProps) {
  const [videoError, setVideoError] = useState(false);
  const [fullPageVideoShown, setFullPageVideoShown] = useState(false);
  const fullPageVideoRef = useRef<HTMLVideoElement>(null);
  const liveDrawVideoRef = useRef<HTMLVideoElement>(null);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (entriesLoading) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [entriesLoading, showGlobalLoader, hideGlobalLoader]);

  useEffect(() => {
    if (activeTab !== "live-draw" || !isDrawing || videoError || fullPageVideoShown) return;
    const el = liveDrawVideoRef.current;
    if (!el) return;
    queueMicrotask(() => setVideoError(false));
    logDrawVideo("play() called (draw button clicked)");
    el.currentTime = 0;
    const p = el.play();
    if (p && typeof p.catch === "function") p.catch((e) => {
      logDrawVideo("play() failed", e);
      setVideoError(true);
    });
  }, [activeTab, isDrawing, drawRunId, videoError, fullPageVideoShown]);

  useEffect(() => {
    if (!fullPageVideoShown || !isDrawing) return;
    const el = fullPageVideoRef.current;
    if (!el) return;
    el.currentTime = 0;
    const p = el.play();
    if (p && typeof p.catch === "function") p.catch(() => { });
  }, [fullPageVideoShown, isDrawing, drawRunId]);

  useEffect(() => {
    if (activeTab !== "live-draw") return;
    const el = liveDrawVideoRef.current;
    if (!el) return;
    logDrawVideo("preload started (draw page visible, video loading)");
    const onLoadStart = () => logDrawVideo("loadstart");
    const onProgress: EventListener = (e) => {
      const v = (e as ProgressEvent<HTMLVideoElement>).target as HTMLVideoElement | null;
      if (v?.buffered?.length) logDrawVideo("progress", { buffered: v.buffered.length, currentTime: v.currentTime });
    };
    const onLoadedMetadata = () => logDrawVideo("loadedmetadata");
    const onLoadedData = () => logDrawVideo("loadeddata");
    const onCanPlay = () => logDrawVideo("canplay");
    const onCanPlayThrough = () => logDrawVideo("canplaythrough (ready to play)");
    const onError: EventListener = (e) => {
      const v = (e as unknown as { target?: HTMLVideoElement }).target?.error;
      logDrawVideo("error", v ? { code: v.code, message: v.message } : String(e));
    };
    const onAbort = () => logDrawVideo("abort");
    const onPlaying = () => logDrawVideo("playing");
    const onPause = () => logDrawVideo("pause");
    el.addEventListener("loadstart", onLoadStart);
    el.addEventListener("progress", onProgress);
    el.addEventListener("loadedmetadata", onLoadedMetadata);
    el.addEventListener("loadeddata", onLoadedData);
    el.addEventListener("canplay", onCanPlay);
    el.addEventListener("canplaythrough", onCanPlayThrough);
    el.addEventListener("error", onError);
    el.addEventListener("abort", onAbort);
    el.addEventListener("playing", onPlaying);
    el.addEventListener("pause", onPause);
    return () => {
      el.removeEventListener("loadstart", onLoadStart);
      el.removeEventListener("progress", onProgress);
      el.removeEventListener("loadedmetadata", onLoadedMetadata);
      el.removeEventListener("loadeddata", onLoadedData);
      el.removeEventListener("canplay", onCanPlay);
      el.removeEventListener("canplaythrough", onCanPlayThrough);
      el.removeEventListener("error", onError);
      el.removeEventListener("abort", onAbort);
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("pause", onPause);
    };
  }, [activeTab]);

  const effectiveWinner = winner ?? latestWinnerEntry;
  const winnerRemoved = !!latestWinnerMeta && !latestWinnerEntry && !winner;
  const winnerEntry = winner ? (drawDisplay ?? winner) : (latestWinnerEntry ?? drawDisplay);
  const winnerDrawnAt = latestWinnerMeta?.drawnAt
    ? formatDrawnAt(latestWinnerMeta.drawnAt)
    : formatDrawnAt(new Date().toISOString());
  const showDrawAgainButton = effectiveWinner || winnerRemoved;

  const entryColumns: TableColumn<Entry>[] = useMemo(
    () => [
      {
        id: "contactName",
        name: "Name",
        sortable: true,
        selector: (row) => row.contactName,
        width: "230px",
        minWidth: "230px",
        cell: (row) => {
          const isWinner = latestWinnerEntry?.id === row.id;
          return (
            <span className={`flex items-center gap-2 font-medium min-w-0 whitespace-nowrap ${isWinner ? "text-[#FFEBAD]" : "text-slate-900"}`} title={row.contactName}>
              <span className="min-w-0 truncate">{row.contactName}</span>
              {isWinner && <WinnerBadgeCompact />}
            </span>
          );
        },
      },
      {
        id: "companyName",
        name: "Company",
        sortable: true,
        selector: (row) => row.companyName,
        width: "230px",
        minWidth: "230px",
        cell: (row) => {
          const isWinner = latestWinnerEntry?.id === row.id;
          return (
            <span className={`truncate block min-w-0 ${isWinner ? "text-slate-200/90" : "text-slate-600"}`} title={row.companyName ?? undefined}>
              {row.companyName || "—"}
            </span>
          );
        },
      },
      {
        id: "phone",
        name: "Phone",
        sortable: true,
        selector: (row) => row.phone ?? "",
        width: "200px",
        minWidth: "200px",
        cell: (row) => {
          const isWinner = latestWinnerEntry?.id === row.id;
          return (
            <span className={`truncate block min-w-0 ${isWinner ? "text-slate-200/90" : "text-slate-600"}`} title={row.phone || undefined}>
              {row.phone || "—"}
            </span>
          );
        },
      },
      {
        id: "email",
        name: "Email",
        sortable: true,
        selector: (row) => row.email,
        width: "200px",
        minWidth: "200px",
        cell: (row) => {
          const isWinner = latestWinnerEntry?.id === row.id;
          return (
            <span className={`truncate block min-w-0 ${isWinner ? "text-slate-200/90" : "text-slate-600"}`} title={row.email}>
              {row.email}
            </span>
          );
        },
      },
      {
        id: "consent",
        name: "Consent",
        sortable: true,
        selector: (row) => row.consent ?? "",
        width: "130px",
        minWidth: "130px",
        cell: (row) => {
          const consent = row.consent ?? "Yes";
          const isWinner = latestWinnerEntry?.id === row.id;
          return (
            <span className={`truncate block min-w-0 ${isWinner ? "text-slate-200/90" : "text-slate-600"}`} title={consent}>
              {consent}
            </span>
          );
        },
      },
      {
        id: "updatedAt",
        name: "Updated at",
        sortable: true,
        selector: (row) => (row.updatedAt?.trim() ? row.updatedAt : row.createdAt) ?? "",
        width: "200px",
        minWidth: "200px",
        cell: (row) => {
          const iso = row.updatedAt?.trim() ? row.updatedAt : row.createdAt;
          const isWinner = latestWinnerEntry?.id === row.id;
          const text = iso ? formatDateTime(iso) : "—";
          return (
            <span className={`truncate block min-w-0 ${isWinner ? "text-slate-200/90" : "text-slate-600"}`} title={iso ?? undefined}>
              {text}
            </span>
          );
        },
      },
      {
        id: "status",
        name: "Status",
        sortable: true,
        selector: (row) => row.status ?? "active",
        width: "150px",
        minWidth: "150px",
        cell: (row) => {
          const status = row.status ?? "active";
          const isWinner = latestWinnerEntry?.id === row.id;
          const isActive = status === "active";
          return (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${isWinner
                ? isActive
                  ? "bg-amber-400/25 text-amber-200"
                  : "bg-slate-600/50 text-slate-300"
                : isActive
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-slate-200 text-slate-600"
                }`}
              title={status}
            >
              {status === "active" ? "Active" : "Inactive"}
            </span>
          );
        },
      },
      {
        id: "actions",
        name: <span className="block text-left w-full">Actions</span>,
        width: "80px",
        minWidth: "80px",
        style: { overflow: "visible" },
        cell: (row) => {
          const isWinner = latestWinnerEntry?.id === row.id;
          const winnerBtnClass =
            "border-2 border-amber-400/90 bg-amber-950/90 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.35),inset_0_0_16px_rgba(0,0,0,0.2)] hover:bg-amber-900/90";
          const editBtnClass = isWinner
            ? winnerBtnClass
            : "border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:border-slate-400 transition-colors";
          const deleteBtnClass = isWinner
            ? winnerBtnClass
            : "border border-red-300 bg-red-50 text-red-600 hover:bg-red-100 transition-colors";
          return (
            <div className="flex shrink-0 items-center justify-end gap-1 pr-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEntryToEdit(row);
                }}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${editBtnClass}`}
                title="Edit"
                aria-label="Edit"
              >
                <IconPencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEntryToDelete(row);
                }}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${deleteBtnClass}`}
                title="Delete"
                aria-label="Delete"
              >
                <IconTrash className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
        ignoreRowClick: true,
      },
    ],
    [setEntryToEdit, setEntryToDelete, latestWinnerEntry?.id]
  );

  const handleStartDraw = () => {
    setFullPageVideoShown(true);
    onStartDraw();
  };
  const handleDrawAgain = () => {
    setFullPageVideoShown(true);
    onDrawAgain();
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {fullPageVideoShown && (
        <div
          className="absolute inset-0 z-[100] flex flex-col bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url("${DRAW_GIFT_STATIC_URL}")` }}
        >
          <video
            ref={fullPageVideoRef}
            src={DRAW_VIDEO_URL}
            preload="auto"
            className="absolute inset-0 h-full w-full object-cover"
            muted
            playsInline
            onEnded={() => onDrawVideoEnded(drawRunId)}
            onError={() => onDrawVideoEnded(drawRunId)}
          />
          {!isDrawing && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center bg-cover bg-center bg-no-repeat"
              style={{ backgroundImage: `url("${DRAW_GIFT_STATIC_URL}")` }}
            >
              <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                <div
                  className="h-[120vmax] w-[120vmax] rounded-full bg-amber-400/30 animate-spread-from-center"
                  style={{ maxHeight: "120vmax", maxWidth: "120vmax" }}
                  aria-hidden
                />
              </div>
              <div className="relative z-10 flex w-full min-w-0 flex-1 flex-col items-center justify-end gap-5 px-4 pb-16 sm:px-6 sm:pb-12">
                <div className="w-full max-w-[min(100%,550px)] animate-draw-reveal origin-center">
                  <div className="relative w-full flex flex-col items-stretch gap-2 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-950/90 via-amber-950/80 to-[#1c1814] px-6 py-4 shadow-[0_0_48px_rgba(251,191,36,0.25),0_0_0_1px_rgba(251,191,36,0.08)] sm:flex-row sm:items-center sm:gap-5 sm:px-8 sm:py-5 min-h-[100px] sm:min-h-[120px] min-w-0">
                    <div className="relative shrink-0 flex flex-col items-center gap-1.5">
                      <WinnerBadge />
                    </div>
                    <div className="min-w-0 flex-1 flex flex-row items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex flex-col justify-center text-left gap-0.5">
                        <p className="font-display text-lg font-bold text-amber-100 truncate sm:text-xl" title={winnerEntry?.contactName}>
                          {winnerEntry?.contactName ?? "—"}
                        </p>
                        {winnerEntry?.companyName && (
                          <p className="text-sm text-slate-200/90 truncate sm:text-base" title={winnerEntry.companyName}>
                            {winnerEntry.companyName}
                          </p>
                        )}
                      </div>
                      <p className="text-sm text-amber-100/95 shrink-0 text-right sm:text-base whitespace-nowrap" title="Draw date and time">
                        {winnerDrawnAt}
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFullPageVideoShown(false);
                    setActiveTab("entries");
                  }}
                  className="rounded-full bg-[#2C8FF4] px-8 py-3 text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors"
                >
                  Return
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-auto pt-4 pb-4 bg-slate-50 sm:pt-5 sm:pb-5">
        {error && (
          <div className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {activeTab === "entries" && (
          <>
            {entriesLoading ? (
              <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center rounded-xl border border-slate-200 py-24 sm:min-h-[340px] opacity-100" aria-busy="true">
                Loading…
              </div>
            ) : (
              <>
                <div className="flex min-h-0 flex-1 flex-col gap-4 px-2 sm:px-4">
                  <div className="shrink-0 flex justify-center">
                    <div className="grid w-[62%] min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="min-h-[165px] sm:min-h-[200px] w-full">
                        <EventCard
                          event={selectedEvent}
                          entryCount={count}
                          winnerMeta={latestWinnerMeta}
                          winnerEntry={latestWinnerEntry}
                          onEditEvent={onEditEvent}
                          onDeleteEvent={onDeleteEvent}
                          showPublicLink
                          onCardClick={selectedEvent.slug ? () => window.open(`http://draw.aspirefundraising.com.au/event/${selectedEvent.slug}`, "_blank", "noopener,noreferrer") : undefined}
                          className="h-full"
                        />
                      </div>
                      <LastWinnerCard
                        entry={latestWinnerEntry}
                        meta={latestWinnerMeta}
                        eventName={selectedEvent.name}
                        onDrawNowClick={drawableCount > 0 ? () => { setActiveTab("live-draw"); handleStartDraw(); } : undefined}
                        drawDisabled={isDrawing || drawableCount === 0}
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-3 sm:mt-4 sm:grid sm:grid-cols-[1fr_minmax(0,2fr)_1fr] sm:items-center sm:gap-3">
                    <div className="flex items-center justify-start gap-3">
                      <StatusFilterSegmented
                        value={entriesStatusFilter}
                        onChange={setEntriesStatusFilter}
                      />
                    </div>
                    <div className="relative w-full min-w-0 max-w- sm:max-w-lg sm:justify-self-center">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 z-10 text-slate-400" aria-hidden>
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </span>
                      <input
                        type="search"
                        value={entriesSearch}
                        onChange={(e) => setEntriesSearch(e.target.value)}
                        placeholder="Search entries..."
                        className="w-full min-w-0 rounded-lg border-2 border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2C8FF4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2C8FF4]/20"
                      />
                    </div>
                    <div className="sm:justify-self-end flex flex-nowrap items-center gap-2">
                      {selectedEntryIds.length > 0 && (
                        <button
                          type="button"
                          onClick={onRequestBulkDeleteEntries}
                          className="flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-red-300 bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition-colors sm:px-4 sm:py-2"
                        >
                          <IconTrash className="w-4 h-4" />
                          Delete ({selectedEntryIds.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAddEntryModal(true)}
                        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2C8FF4] px-4 pt-2 pb-2 text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors"
                      >
                        <span className="text-base leading-none">+</span>
                        New Entry
                      </button>
                      {isDrawing ? (
                        <button
                          type="button"
                          onClick={onStopDraw}
                          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 transition-colors"
                        >
                          Stop
                        </button>
                      ) : (
                        <div className={`shrink-0 draw-button-highlight ${drawableCount >= 1 ? "draw-button-highlight--animate" : ""}`}>
                          <button
                            type="button"
                            onClick={latestWinnerEntry || (latestWinnerMeta && !latestWinnerEntry) ? handleDrawAgain : handleStartDraw}
                            disabled={drawableCount < 1}
                            aria-disabled={drawableCount < 1}
                            className="draw-button-inner flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2C8FF4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2388e0] transition-colors disabled:opacity-50 disabled:pointer-events-none"
                          >
                            {latestWinnerEntry || (latestWinnerMeta && !latestWinnerEntry) ? "Redraw" : "Draw"}
                            <span
                              className="inline-flex items-center justify-center rounded-full bg-white/25 px-2.5 py-0.5 text-xs font-bold tabular-nums"
                              title={winnersCount === 1 ? "Drawn 1 time" : `Drawn ${winnersCount} times`}
                            >
                              {winnersCount}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {count === 0 ? (
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-slate-200 bg-white">
                      <div className="flex flex-1 min-h-0 flex-col items-center justify-center py-12 px-4 text-center sm:py-20 sm:px-6">
                        <img src={emptyEntriesUrl} alt="" className="h-24 w-auto opacity-80 sm:h-32" />
                        <h3 className="mt-6 text-lg font-semibold text-slate-900 sm:mt-8 sm:text-xl">No entries yet</h3>
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-slate-200 bg-white">
                      <div className="flex min-h-0 flex-1 flex-col min-w-0 overflow-hidden">
                        <DataTable
                          columns={entryColumns}
                          data={paginatedEntries}
                          keyField="id"
                          progressPending={entriesLoading}
                          sortServer
                          onSort={(selectedColumn, sortDirection) => {
                            const id = selectedColumn.id as SortKey;
                            setSortKey(id);
                            setSortDir(sortDirection === "asc" ? "asc" : "desc");
                          }}
                          defaultSortFieldId={sortKey}
                          defaultSortAsc={sortDir === "asc"}
                          pagination
                          paginationServer
                          paginationTotalRows={sortedEntries.length}
                          paginationPerPage={ENTRIES_PAGE_SIZE}
                          paginationDefaultPage={entriesPage}
                          onChangePage={(page) => setEntriesPage(page)}
                          onRowClicked={(row) => setEntryToEdit(row)}
                          conditionalRowStyles={[
                            {
                              when: (row) => latestWinnerEntry?.id === row.id,
                              style: {
                                backgroundImage: "linear-gradient(to bottom right, rgba(69,26,3,0.9), rgba(69,26,3,0.8), #1c1814)",
                                backgroundColor: "#1c1814",
                                color: "#fef3c7",
                                border: "1px solid rgba(251,191,36,0.4)",
                                boxShadow: "0 0 48px rgba(251,191,36,0.25), 0 0 0 1px rgba(251,191,36,0.08)",
                              },
                            },
                          ]}
                          selectableRows={true}
                          selectableRowSelected={(row) => selectedEntryIds.includes(row.id)}
                          onSelectedRowsChange={({ selectedRows }) => {
                            const currentPageIds = paginatedEntries.map((e) => e.id);
                            const idsFromOtherPages = selectedEntryIds.filter((id) => !currentPageIds.includes(id));
                            const newIds = [...idsFromOtherPages, ...selectedRows.map((r) => r.id)];
                            const newSet = new Set(newIds);
                            const oldSet = new Set(selectedEntryIds);
                            if (newSet.size !== oldSet.size || [...newSet].some((id) => !oldSet.has(id))) {
                              onSelectedEntryIdsChange(newIds);
                            }
                          }}
                          customStyles={{
                            tableWrapper: {
                              style: {
                                display: "flex",
                                flexDirection: "column",
                                height: "100%",
                                minHeight: 0,
                                width: "100%",
                                overflow: "hidden",
                              },
                            },
                            table: {
                              style: { tableLayout: "fixed", width: "100%" },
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
                                paddingBottom: "2px",
                              },
                            },
                            headCells: {
                              style: {
                                color: "#fff",
                                fontWeight: 600,
                                fontSize: "13px",
                              },
                            },
                            rows: { style: { cursor: "pointer", minHeight: "44px", paddingTop: "2px" } },
                            cells: {
                              style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
                            },
                            pagination: {
                              style: {
                                flexShrink: 0,
                                borderTop: "1px solid #e2e8f0",
                                backgroundColor: "#f1f5f9",
                                color: "#334155",
                                fontSize: "12px",
                                minHeight: "44px",
                              },
                            },
                          }}
                          noDataComponent={<EmptySearchState message="No entries match your search." />}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {activeTab === "live-draw" && (
          <div className="relative min-h-[75vh] md:min-h-[80vh] w-full overflow-hidden rounded-2xl bg-slate-900">
            <div className="absolute inset-0">
              <div
                className={`absolute inset-0 ${isDrawing && !videoError ? "z-10" : "pointer-events-none invisible"}`}
                style={isDrawing && !videoError ? { contain: "layout paint", willChange: "transform" } : undefined}
                aria-hidden={!isDrawing || videoError}
              >
                <video
                  ref={liveDrawVideoRef}
                  src={DRAW_VIDEO_URL}
                  preload="auto"
                  className="h-full w-full object-cover"
                  muted
                  playsInline
                  onEnded={() => {
                    logDrawVideo("ended");
                    onDrawVideoEnded(drawRunId);
                  }}
                  onError={() => setVideoError(true)}
                  aria-hidden
                />
              </div>
              {isDrawing && videoError ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 py-6 text-center text-slate-500 bg-slate-800/50">
                  <span className="text-4xl">🎁</span>
                  <p className="text-sm font-medium text-slate-400">Drawing winner…</p>
                </div>
              ) : null}
              {!isDrawing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-amber-50/95 via-stone-100 to-amber-100/90">
                  <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
                    <div className="absolute top-[15%] left-0 right-0 h-32 bg-gradient-to-b from-amber-200/20 to-transparent rounded-full blur-2xl" />
                    <div className="absolute bottom-[20%] left-1/4 right-1/4 h-24 bg-gradient-to-t from-amber-300/15 to-transparent rounded-full blur-xl" />
                  </div>
                  <div className="relative flex flex-col items-center">
                    <div className="h-48 w-48 sm:h-56 sm:w-56 rounded-full border-[6px] border-amber-400/90 bg-gradient-to-br from-amber-200/30 to-amber-100/50 shadow-[0_0_40px_rgba(251,191,36,0.25),inset_0_0_30px_rgba(255,255,255,0.4)] flex items-center justify-center ring-4 ring-amber-500/30 ring-offset-4 ring-offset-amber-50/80">
                      <span className="text-5xl sm:text-6xl text-amber-600/40" aria-hidden>🎁</span>
                    </div>
                    <div className="mt-4 flex flex-col items-center">
                      <div className="h-2 w-28 sm:w-32 rounded-full bg-gradient-to-b from-amber-400 to-amber-600 shadow-md" />
                      <div className="h-14 w-36 sm:w-40 -mt-1 rounded-b-lg bg-gradient-to-b from-slate-700 to-slate-900 flex items-center justify-center shadow-lg border border-slate-600/50">
                        <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400/95">Winner</span>
                      </div>
                    </div>
                  </div>
                  <div className="absolute left-[10%] top-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600/90">Congratulations</span>
                    <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-gradient-to-br from-amber-400/30 to-amber-600/40 px-2.5 py-1.5 shadow-md">
                      <IconCrownGold className="h-5 w-5" />
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-900/90">Winner</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-900/40 via-slate-900/20 to-slate-950/80" />

            <div className="relative z-10 flex h-full flex-col items-center px-4 pt-6 pb-20 gap-4 sm:px-8 sm:pt-10 sm:pb-24 sm:gap-6">
              <div className="text-center" />

              <div className="flex flex-1 items-center justify-center w-full">
                {effectiveWinner ? (
                  <div className="w-full max-w-[54rem] animate-draw-reveal origin-center px-2">
                    <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-950/90 via-amber-950/80 to-[#1c1814] p-4 shadow-[0_0_48px_rgba(251,191,36,0.25),0_0_0_1px_rgba(251,191,36,0.08)] sm:flex-row sm:items-center sm:gap-4 sm:p-5">
                      <div className="relative shrink-0 flex flex-col items-center justify-center gap-2 min-h-[7rem] sm:min-h-[8.25rem]">
                        <WinnerBadge />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-row items-center justify-between gap-3 text-center sm:text-left">
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-2xl font-bold text-amber-100 truncate sm:text-4xl">
                            {winnerEntry?.contactName ?? "—"}
                          </p>
                          {winnerEntry?.companyName && (
                            <p className="mt-1 text-xl text-slate-200/90 truncate sm:text-2xl">{winnerEntry.companyName}</p>
                          )}
                        </div>
                        <p className="text-lg text-slate-200/90 shrink-0 text-right sm:text-xl" title="Draw date and time">{winnerDrawnAt}</p>
                      </div>
                    </div>
                  </div>
                ) : winnerRemoved ? (
                  <div className="w-full max-w-[54rem] animate-draw-reveal origin-center px-2">
                    <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-950/90 via-amber-950/80 to-[#1c1814] p-4 shadow-[0_0_48px_rgba(251,191,36,0.25),0_0_0_1px_rgba(251,191,36,0.08)] sm:flex-row sm:items-center sm:gap-4 sm:p-5">
                      <div className="relative shrink-0 flex flex-col items-center justify-center gap-2 min-h-[7rem] sm:min-h-[8.25rem]">
                        <WinnerBadge />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col gap-1 text-center sm:text-left">
                        <p className="font-display text-2xl font-bold text-amber-100 sm:text-3xl">
                          Winner removed.
                        </p>
                        <p className="text-lg font-medium text-amber-200/90">
                          Redraw
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center">
                    {isDrawing ? (
                      <>
                        <p className="font-display text-2xl font-semibold text-slate-50 animate-pulse">
                          Drawing…
                        </p>
                        <p className="mt-1 text-xs text-slate-200/80">
                          The winner will be revealed when the animation finishes.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-display text-2xl font-semibold text-slate-50">
                          Ready to draw
                        </p>
                        <p className="mt-1 text-xs text-slate-200/80">
                          Press Start Draw to play the animation and select a winner.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 sm:bottom-8 sm:gap-3">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                  {isDrawing ? (
                    <button
                      type="button"
                      onClick={onStopDraw}
                      className="rounded-full bg-red-600 px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-white shadow-[0_4px_14px_rgba(0,0,0,0.25),inset_0_2px_0_0_rgba(255,255,255,0.15)] hover:bg-red-500 sm:px-6 sm:py-3"
                    >
                      Stop
                    </button>
                  ) : showDrawAgainButton ? (
                    <button
                      type="button"
                      onClick={handleDrawAgain}
                      disabled={drawableCount < 1}
                      className="flex items-center gap-2 rounded-full border border-slate-600 bg-slate-700 px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-slate-200 shadow-[0_4px_14px_rgba(0,0,0,0.25),inset_0_2px_0_0_rgba(255,255,255,0.1)] hover:bg-slate-600 disabled:opacity-50 sm:px-6 sm:py-3"
                    >
                      Redraw
                      <span
                        className="inline-flex items-center justify-center rounded-full bg-slate-600 px-2.5 py-1 text-xs font-bold text-white tabular-nums"
                        title={`Drawn ${winnersCount} ${winnersCount === 1 ? "time" : "times"}`}
                      >
                        {winnersCount}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleStartDraw}
                        disabled={drawableCount < 1}
                        className="rounded-full bg-emerald-500 px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-white shadow-[0_4px_14px_rgba(0,0,0,0.25),inset_0_2px_0_0_rgba(255,255,255,0.15)] hover:bg-emerald-400 disabled:opacity-50 sm:px-6 sm:py-3"
                      >
                        Start Draw
                      </button>
                      <span
                        className="inline-flex items-center justify-center rounded-full bg-slate-600 px-2.5 py-1 text-xs font-bold text-white tabular-nums"
                        title={`Drawn ${winnersCount} ${winnersCount === 1 ? "time" : "times"}`}
                      >
                        {winnersCount}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
