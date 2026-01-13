import { useState, useRef, useEffect } from "react";
import { formatDate, formatDateTime } from "../../utils/format";

export type ProfileRow = {
  id: string;
  name: string;
  active: boolean;
  charge: number;
  createdAt: string;
  serverName: string | null;
  appName?: string | null;
  username: string;
  userEmail: string;
};

type RecentProfilesTableProps = {
  profiles: ProfileRow[];
};

function DotsMenuIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="6" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="12" cy="18" r="1.5" />
    </svg>
  );
}

function exportCSV(profiles: ProfileRow[]) {
  const headers = ["Profile Name", "Server", "App", "Client", "Status", "Charge", "Created"];
  const rows = profiles.map((p) => [
    p.name,
    p.serverName ?? "",
    p.appName ?? "",
    `${p.username} (${p.userEmail})`,
    p.active ? "Active" : "Inactive",
    String(p.charge),
    formatDateTime(p.createdAt),
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "recent-profiles.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function exportExcel(profiles: ProfileRow[]) {
  exportCSV(profiles);
}

function printTable() {
  window.print();
}

export function RecentProfilesTable({ profiles }: RecentProfilesTableProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [menuOpen]);

  const displayList = profiles.slice(0, 15);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden print:shadow-none">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <h3 className="text-base font-semibold text-slate-800">Recent Profiles</h3>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Table options"
          >
            <DotsMenuIcon className="h-5 w-5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg z-10">
              <button
                type="button"
                onClick={() => { exportCSV(displayList); setMenuOpen(false); }}
                className="flex w-full items-center px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                Export as CSV
              </button>
              <button
                type="button"
                onClick={() => { exportExcel(displayList); setMenuOpen(false); }}
                className="flex w-full items-center px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                Export as Excel
              </button>
              <button
                type="button"
                onClick={() => { printTable(); setMenuOpen(false); }}
                className="flex w-full items-center px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                Print Table
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Profile Name</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Server</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">App</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Client</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
              <th className="px-5 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">Charge</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {displayList.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-slate-500 text-sm">
                  No profiles yet.
                </td>
              </tr>
            ) : (
              displayList.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3 text-sm text-slate-900">{p.name}</td>
                  <td className="px-5 py-3 text-sm text-slate-600">{p.serverName ?? "—"}</td>
                  <td className="px-5 py-3 text-sm text-slate-600">{p.appName ?? "—"}</td>
                  <td className="px-5 py-3 text-sm text-slate-700">
                    <span className="font-medium text-slate-800">{p.username}</span>
                    <span className="text-slate-500"> · {p.userEmail}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-1.5 text-sm">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          p.active ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                        aria-hidden
                      />
                      {p.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-sm text-right text-slate-700">{p.charge}</td>
                  <td className="px-5 py-3 text-sm text-slate-600">{formatDate(p.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
