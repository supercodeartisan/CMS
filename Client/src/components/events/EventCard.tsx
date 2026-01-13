import { useState, useEffect } from "react";
import type { Event, Entry, WinnerMeta } from "../../global.d.ts";
import { formatEventDate, formatEventTime, formatDrawnAt, formatDrawOrDrawnDate, getCountdownTo } from "../../utils/format";
import { IconCrownGold, IconPencil, IconTrash, IconEnter } from "../ui/Icons";

const PUBLIC_BASE_URL = "http://draw.aspirefundraising.com.au";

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

export type EventCardProps = {
  event: Event;
  entryCount?: number;
  winnerMeta?: WinnerMeta | null;
  winnerEntry?: Entry | null;
  showCheckbox?: boolean;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  onCardClick?: () => void;
  onEditEvent?: (event: Event) => void;
  onDeleteEvent?: (event: Event) => void;
  showPublicLink?: boolean;
  className?: string;
};

export function EventCard({
  event: ev,
  entryCount,
  winnerMeta,
  winnerEntry,
  showCheckbox,
  selected,
  onSelectedChange,
  onCardClick,
  onEditEvent,
  onDeleteEvent,
  showPublicLink,
  className = "",
}: EventCardProps) {
  const start = ev.scheduledAt ?? ev.createdAt;
  const dateStr = formatEventDate(start);
  const startTime = formatEventTime(start);
  const drawAt = ev.scheduledAt ?? ev.createdAt ?? "";
  const hasWinner = !!(winnerMeta && winnerEntry);
  const showWinnerInfo = hasWinner;

  const overlayPadding = showCheckbox
    ? "p-2 pt-3 pl-7 sm:p-3 sm:pl-8 sm:pb-1"
    : "p-2 sm:p-3 pl-8 pr-8 sm:pl-10 sm:pr-10 sm:pb-0";

  return (
    <div
      role={onCardClick ? "button" : undefined}
      tabIndex={onCardClick ? 0 : undefined}
      onClick={onCardClick ? (e) => { if ((e.target as HTMLElement).closest("button")) return; onCardClick(); } : undefined}
      onKeyDown={onCardClick ? (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        if ((e.target as HTMLElement).closest("button")) return;
        e.preventDefault();
        onCardClick();
      } : undefined}
      className={`group relative h-full min-h-0 w-full rounded-xl border border-slate-200 overflow-hidden transition-shadow bg-cover bg-no-repeat [box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.08)] hover:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.14)] ${onCardClick ? "cursor-pointer" : ""} ${className}`}
      style={{ backgroundImage: "url(/card-bg.png)", backgroundColor: "#e2e8f0", backgroundPosition: "center 10%" }}
    >
      {showCheckbox && (
        <div className="absolute left-1.5 top-3 z-20" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={!!selected}
            onChange={(e) => {
              e.stopPropagation();
              onSelectedChange?.(e.target.checked);
            }}
            className="h-3.5 w-3.5 rounded border-slate-300 text-[#2C8FF4] focus:ring-[#2C8FF4] bg-white/90"
            aria-label={`Select ${ev.name}`}
          />
        </div>
      )}
      {winnerMeta && winnerEntry && (
        <div className="absolute right-2 top-2 z-20 flex items-center gap-1 rounded-md bg-amber-500/95 px-2 py-1 text-xs font-semibold shadow-md pointer-events-none" title={`Winner: ${winnerEntry.contactName}`}>
          <IconCrownGold className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[8rem] text-amber-100">{winnerEntry.contactName}</span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
      <div className="absolute inset-0 flex flex-col pointer-events-none">
        <div className="flex-1 flex items-center justify-center p-2 pt-4 sm:pt-5">
          <div className="flex flex-col items-center justify-center gap-1 text-center max-w-full min-w-0 px-2 py-1">
            <h3 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#ffffff] text-center line-clamp-2 leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] [text-shadow:0_0_16px_rgba(255,255,255,0.8)]" title={ev.name}>{ev.name}</h3>
            {ev.description?.trim() ? (
              <p className="text-base sm:text-lg font-semibold text-[#ffffff] line-clamp-2 min-w-0 w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] [text-shadow:0_0_12px_rgba(255,255,255,0.8)]" title={ev.description}>{ev.description}</p>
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
      <div className={`absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col z-10 overflow-auto sm:pb-0.5 ${overlayPadding}`}>
        <div className="flex flex-col flex-1 min-h-0 justify-end space-y-1.5 text-left">
          <div className="shrink-0 mb-1 min-w-0">
            <p className="text-xl font-bold text-white truncate drop-shadow-sm" title={ev.name}>{ev.name}</p>
            {ev.description?.trim() ? (
              <p className="text-xs text-white/90 truncate mt-0.5 drop-shadow-sm" title={ev.description}>{ev.description}</p>
            ) : null}
          </div>
          {showWinnerInfo ? (
            <dl className="space-y-0.5 text-xs text-white/95 drop-shadow-sm">
              <div className="flex justify-between gap-2"><dt className="text-white/80">Winner</dt><dd className="truncate text-amber-300 font-semibold">{winnerEntry.contactName}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-white/80">Company</dt><dd className="truncate">{winnerEntry.companyName || "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-white/80">Drawn at</dt><dd className="truncate">{formatDrawnAt(winnerMeta.drawnAt)}</dd></div>
            </dl>
          ) : (
            <>
              {drawAt && <DrawCountdown targetIso={drawAt} />}
              <dl className="space-y-0.5 text-xs text-white/95 drop-shadow-sm">
                <div className="flex justify-between gap-2"><dt className="text-white/80">Date</dt><dd className="truncate">{dateStr}, {startTime}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-white/80">Location</dt><dd className="truncate">{ev.location ?? "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-white/80">Entries</dt><dd>{entryCount ?? "—"}</dd></div>
              </dl>
            </>
          )}
          <div className="mt-auto flex items-center justify-end gap-1 pt-1 -mb-3 sm:-mb-4" onClick={(e) => e.stopPropagation()}>
            {showPublicLink && ev.slug && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(`${PUBLIC_BASE_URL}/event/${ev.slug}`, "_blank", "noopener,noreferrer");
                }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/20 text-white hover:bg-white/30 transition-colors"
                title="View public link"
                aria-label="View public link"
              >
                <IconEnter className="w-4 h-4" />
              </button>
            )}
            {onEditEvent && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onEditEvent(ev); }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/20 text-white hover:bg-white/30 transition-colors" title="Edit" aria-label="Edit"><IconPencil className="w-3.5 h-3.5" /></button>
            )}
            {onDeleteEvent && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onDeleteEvent(ev); }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-300/80 bg-red-500/80 text-white hover:bg-red-500 transition-colors" title="Delete" aria-label="Delete"><IconTrash className="w-3.5 h-3.5" /></button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
