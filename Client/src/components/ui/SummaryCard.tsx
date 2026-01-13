type Color = "blue" | "orange" | "teal";

const STAT_COLORS: Record<string, string> = {
  blue: "text-[#2C8FF4]",
  orange: "text-amber-600",
};

const ENTRIES_DRAWS_STATS = [
  { key: "entries", label: "Total entries", color: "blue" },
  { key: "draws", label: "Draws this event", color: "orange" },
] as const;

/** Single card showing entries count and draws count */
export function EntriesDrawsCard({ entries, draws }: { entries: number; draws: number }) {
  const values = { entries, draws };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 overflow-hidden flex flex-col min-h-[100px] h-full shadow-sm">
      <dl className="flex items-stretch divide-x divide-slate-200 flex-1 min-h-0">
        {ENTRIES_DRAWS_STATS.map(({ key, label, color }) => (
          <div key={key} className="flex-1 min-w-0 px-4 first:pl-0 last:pr-0 flex flex-col justify-center">
            <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</dt>
            <dd className={`mt-1 text-2xl font-bold ${STAT_COLORS[color]}`}>{values[key]}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 h-1 rounded-full bg-slate-200 shrink-0" role="presentation" />
    </div>
  );
}

export function SummaryCard({
  label,
  value,
  color,
  isText,
  center,
  highlight,
}: {
  label: string;
  value: number | string;
  color: Color;
  isText?: boolean;
  center?: boolean;
  highlight?: boolean;
}) {
  const colors: Record<Color, string> = {
    blue: "text-[#2C8FF4]",
    orange: "text-amber-600",
    teal: "text-teal-600",
  };
  return (
    <div
      className={`rounded-xl border bg-white p-3 overflow-hidden min-w-0 sm:p-4 shadow-sm ${highlight ? "border-teal-400 bg-teal-50/80 ring-1 ring-teal-200/60" : "border-slate-200"}`}
    >
      <p className={`text-xs font-medium text-slate-500 uppercase tracking-wider ${center ? "text-center" : ""}`}>{label}</p>
      <p className={`mt-1 text-xl font-bold sm:text-2xl ${colors[color]} ${isText ? "text-base sm:text-lg" : ""} ${center ? "text-center" : ""} ${isText && !center ? "truncate" : ""}`}>{value}</p>
      <div className={`mt-2 h-1 rounded-full ${highlight ? "bg-teal-300/60" : "bg-slate-200"}`} />
    </div>
  );
}
