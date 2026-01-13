import React, { useEffect, useRef } from "react";
import type { Event, Entry, WinnerMeta } from "../../global.d.ts";
import { formatDrawnAt } from "../../utils/format";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { IconCrownGold } from "../ui/Icons";

function WinnerCardContent({
  event,
  winnerMeta,
  winnerEntry,
}: {
  event: Event;
  winnerMeta: WinnerMeta;
  winnerEntry: Entry;
}) {
  const glitterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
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
      } as React.CSSProperties);
      s.style.setProperty("--op", (Math.random() * 0.55 + 0.2).toFixed(2));
      container.appendChild(s);
    }
  }, []);

  const sub = [event.name, winnerEntry.companyName].filter(Boolean).join(" · ") || event.name;

  return (
    <div
      className="winner-card"
      style={{
        position: "relative",
        width: "100%",
        background: "linear-gradient(140deg, #111827 0%, #1a2236 55%, #111827 100%)",
        borderRadius: 20,
        border: "1px solid rgba(212,175,55,0.2)",
        overflow: "hidden",
        boxShadow: "0 0 0 1px rgba(0,0,0,0.12)",
      }}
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
      <div style={{ position: "relative", zIndex: 1, padding: "40px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <div
              className="winner-crown-glow"
              style={{
                width: 58,
                height: 58,
                borderRadius: "50%",
                background: "linear-gradient(145deg, #1e1800, #3d3000)",
                border: "1.5px solid rgba(212,175,55,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconCrownGold className="w-[26px] h-[26px] text-amber-400" />
            </div>
            <span
              style={{
                fontSize: 9,
                fontWeight: 600,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: "#d4af37",
              }}
            >
              Winner
            </span>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                fontFamily: "'Lora', serif",
                fontSize: 28,
                fontWeight: 700,
                color: "#f5f0e8",
                lineHeight: 1.2,
              }}
            >
              {winnerEntry.contactName}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 500, color: "rgba(255,255,255,0.5)" }}>{sub}</div>
            {winnerEntry.phone && (
              <div style={{ fontSize: 13, fontWeight: 400, color: "rgba(255,255,255,0.32)", marginTop: 4 }}>
                {winnerEntry.phone}
              </div>
            )}
            {winnerEntry.email && (
              <div style={{ fontSize: 13, fontWeight: 400, color: "rgba(255,255,255,0.32)" }}>
                {winnerEntry.email}
              </div>
            )}
          </div>
          <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", alignSelf: "flex-end", gap: 14 }}>
            <span
              style={{
                fontSize: 12,
                color: "rgba(255,255,255,0.28)",
                letterSpacing: "0.04em",
                whiteSpace: "nowrap",
              }}
            >
              {formatDrawnAt(winnerMeta.drawnAt)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

type EventWinnerModalProps = {
  event: Event | null;
  winnerMeta: WinnerMeta | null;
  winnerEntry: Entry | null;
  winnerEntryLoading: boolean;
  onClose: () => void;
};

export function EventWinnerModal({
  event,
  winnerMeta,
  winnerEntry,
  winnerEntryLoading,
  onClose,
}: EventWinnerModalProps) {
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  useEffect(() => {
    if (winnerEntryLoading) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [winnerEntryLoading, showGlobalLoader, hideGlobalLoader]);

  if (!event) return null;
  const hasWinner = !!winnerMeta && !!winnerEntry;
  const showWinner = !winnerEntryLoading && hasWinner;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
        aria-hidden
      />
      <div
        className="relative w-full max-w-md rounded-3xl border border-slate-700/80 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 px-4 pt-4 pb-5 shadow-[0_30px_80px_rgba(0,0,0,0.7)] animate-scale-in sm:px-6 sm:pt-5 sm:pb-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-winner-modal-title"
      >
        <div className="flex items-start justify-between gap-4 pr-8">
          <div className="min-w-0">
            <h3
              id="event-winner-modal-title"
              className="font-display text-lg font-semibold tracking-tight text-slate-50"
            >
              {event.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-600/70 bg-slate-800/80 text-slate-400 hover:border-slate-400 hover:bg-slate-700 hover:text-slate-100 transition-all focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-slate-900"
            aria-label="Close"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {winnerEntryLoading ? (
          <div className="mt-5 flex min-h-[260px] flex-1 flex-col items-center justify-center rounded-2xl border border-slate-700/80 bg-slate-900/50 px-4 py-24 opacity-100 sm:min-h-[340px]" aria-busy="true">
            Loading…
          </div>
        ) : showWinner ? (
          <div className="mt-5">
            <WinnerCardContent
              event={event}
              winnerMeta={winnerMeta}
              winnerEntry={winnerEntry}
            />
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">No draw has been run for this event yet.</p>
        )}
      </div>
    </div>
  );
}
