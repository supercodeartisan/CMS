import type { Event, Entry, WinnerMeta } from "../../global.d.ts";
import { useEffect, useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, FreeMode, Pagination } from "swiper/modules";
import type { Swiper as SwiperType } from "swiper";
import "swiper/css";
import "swiper/css/free-mode";
import "swiper/css/pagination";
import { formatDrawnAt } from "../../utils/format";
import { IconCrownGold } from "../ui/Icons";
import "./WinnersSwiper.css";

export type WinnerSlideItem = {
  event: Event;
  meta: WinnerMeta;
  entry: Entry | null;
};

export type WinnersSwiperProps = {
  items: WinnerSlideItem[];
  onViewWinner?: (event: Event) => void;
};

function WinnerCard({
  event,
  meta,
  entry,
  onViewWinner,
}: WinnerSlideItem & { onViewWinner?: (event: Event) => void }) {
  const glitterRef = useRef<HTMLDivElement>(null);
  const winnerRemoved = !entry;
  const sub = entry?.companyName ?? "";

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
      });
      s.style.setProperty("--op", (Math.random() * 0.55 + 0.2).toFixed(2));
      container.appendChild(s);
    }
  }, []);

  return (
    <div
      role={onViewWinner ? "button" : undefined}
      tabIndex={onViewWinner ? 0 : undefined}
      onClick={onViewWinner ? () => onViewWinner(event) : undefined}
      onKeyDown={
        onViewWinner
          ? (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onViewWinner(event);
            }
          }
          : undefined
      }
      className={`winners-swiper-card winner-card group relative rounded-[20px] overflow-hidden flex flex-col ${onViewWinner ? "cursor-pointer" : "cursor-default"}`}
      style={{
        width: "100%",
        height: 220,
        minHeight: 220,
        background: "linear-gradient(140deg, #111827 0%, #1a2236 55%, #111827 100%)",
        border: "1px solid rgba(212,175,55,0.2)",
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
            <span
              className="text-[9px] font-semibold uppercase tracking-[0.22em]"
              style={{ color: "#d4af37" }}
            >
              Winner
            </span>
          </div>
          <div className="min-w-0 flex-1 flex flex-col gap-1.5">
            {winnerRemoved ? (
              <>
                <p className="text-xl font-semibold text-[#f5f0e8] leading-tight tracking-tight">
                  Winner removed.
                </p>
                <p className="text-sm text-amber-200/90 font-medium">Redraw</p>
              </>
            ) : (
              <>
                <p
                  className="text-[28px] font-bold text-[#f5f0e8] leading-tight tracking-tight truncate"
                  style={{ fontFamily: "'Lora', serif" }}
                  title={entry.contactName}
                >
                  {entry.contactName}
                </p>
                {sub ? (
                  <p className="text-[15px] font-semibold truncate" style={{ color: "rgba(255,255,255,0.9)" }} title={sub}>
                    {sub}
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
                <span className="text-xs tracking-wide mt-1.5 block" style={{ color: "rgba(255,255,255,0.5)", letterSpacing: "0.04em" }}>
                  {formatDrawnAt(meta.drawnAt)}
                </span>
              </>
            )}
          </div>
          {(event.name || onViewWinner) && (
            <div className="flex flex-col items-end justify-start shrink-0 gap-4">
              {event.name && (
                <p
                  className="text-lg font-semibold text-right max-w-[160px] pr-4 line-clamp-2 break-words"
                  style={{ color: "rgba(255,255,255,0.9)" }}
                  title={event.name}
                >
                  {event.name}
                </p>
              )}
              {onViewWinner && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewWinner(event);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full text-[13.5px] font-bold text-[#1a1200] border-0 cursor-pointer whitespace-nowrap focus:outline-none opacity-0 translate-y-1.5 transition-[opacity,transform] duration-200 ease-out group-hover:opacity-100 group-hover:translate-y-0 hover:opacity-90 hover:-translate-y-0.5"
                  style={{
                    background: "linear-gradient(135deg, #c9a227, #e8c84a)",
                    padding: "11px 26px",
                    boxShadow: "0 4px 18px rgba(212,175,55,0.35)",
                  }}
                  aria-label={winnerRemoved ? `View event ${event.name}` : `View winner details for ${event.name}`}
                >
                  View →
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function WinnersSwiper({ items, onViewWinner }: WinnersSwiperProps) {
  const swiperRef = useRef<SwiperType | null>(null);
  const [isBeginning, setIsBeginning] = useState(true);
  const [isEnd, setIsEnd] = useState(false);

  const updateNav = () => {
    const swiper = swiperRef.current;
    if (swiper) {
      setIsBeginning(swiper.isBeginning);
      setIsEnd(swiper.isEnd);
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="winners-swiper-wrapper w-full shrink-0 pb-0">
      <button
        type="button"
        className="winners-swiper-arrow winners-swiper-arrow-prev"
        aria-label="Previous slide"
        disabled={isBeginning}
        onClick={() => swiperRef.current?.slidePrev()}
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <button
        type="button"
        className="winners-swiper-arrow winners-swiper-arrow-next"
        aria-label="Next slide"
        disabled={isEnd}
        onClick={() => swiperRef.current?.slideNext()}
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </button>
      <Swiper
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
          setIsBeginning(swiper.isBeginning);
          setIsEnd(swiper.isEnd);
        }}
        onSlideChange={updateNav}
        slidesPerView={1}
        spaceBetween={16}
        freeMode
        centerInsufficientSlides
        pagination={{ clickable: true }}
        autoplay={{ delay: 5 * 1000, disableOnInteraction: false }}
        modules={[Autoplay, FreeMode, Pagination]}
        className="winners-swiper"
        breakpoints={{
          640: { slidesPerView: 2 },
          1024: { slidesPerView: 3 },
        }}
      >
        {items.map(({ event, meta, entry }) => (
          <SwiperSlide key={`${event.id}-${meta.id}`}>
            <WinnerCard event={event} meta={meta} entry={entry} onViewWinner={onViewWinner} />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
