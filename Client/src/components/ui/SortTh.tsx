export function SortTh({
  label,
  sortKey,
  current,
  dir,
  onSort,
  alignRight,
}: {
  label: string;
  sortKey: string;
  current: string;
  dir: "asc" | "desc";
  onSort: () => void;
  alignRight?: boolean;
}) {
  const active = current === sortKey;
  return (
    <th className={`px-4 py-3 ${alignRight ? "text-right" : ""}`}>
      <button
        type="button"
        onClick={onSort}
        className={`inline-flex items-center gap-1.5 font-medium ${alignRight ? "ml-auto" : ""} ${active ? "text-[#2C8FF4]" : "text-slate-600 hover:text-slate-900"}`}
      >
        <span>{label}</span>
        <span className="inline-flex flex-col leading-none" aria-hidden>
          <svg className={`w-3 h-3 ${active && dir === "asc" ? "text-[#2C8FF4]" : "text-slate-400"}`} viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 3L2 7h8L6 3z" />
          </svg>
          <svg className={`w-3 h-3 -mt-0.5 ${active && dir === "desc" ? "text-[#2C8FF4]" : "text-slate-400"}`} viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 9l4-4H2l4 4z" />
          </svg>
        </span>
      </button>
    </th>
  );
}
