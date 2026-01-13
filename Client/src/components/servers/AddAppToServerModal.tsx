import { useState, useEffect, useMemo, useRef } from "react";
import { cmsApi, type App } from "../../api/cmsApi";
import { formatLicenseDisplay } from "../../utils/format";
import { CopiedLicenseDialog } from "../ui/CopiedLicenseDialog";
import { IconCopy } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";

type AddAppToServerModalProps = {
  show: boolean;
  serverId: string;
  currentAppIds: Set<string>;
  onClose: () => void;
  onAdd: (appIds: string[]) => Promise<void>;
};

export function AddAppToServerModal({
  show,
  serverId,
  currentAppIds,
  onClose,
  onAdd,
}: AddAppToServerModalProps) {
  const [allApps, setAllApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedLicense, setCopiedLicense] = useState<string | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (loading) showGlobalLoader("Loading apps…");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  const availableApps = useMemo(
    () => allApps.filter((a) => !currentAppIds.has(a.id)),
    [allApps, currentAppIds]
  );

  useEffect(() => {
    const el = selectAllRef.current;
    if (!el) return;
    const n = availableApps.length;
    el.indeterminate = n > 0 && selectedIds.length > 0 && selectedIds.length < n;
  }, [selectedIds.length, availableApps.length]);

  useEffect(() => {
    if (!show || !serverId) return;
    setSelectedIds([]);
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    cmsApi.apps
      .list()
      .then((res) => setAllApps(res.apps))
      .catch(() => setAllApps([]))
      .finally(() => setLoading(false));
  }, [show, serverId]);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (selectedIds.length >= availableApps.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(availableApps.map((a) => a.id));
    }
  };

  const handleAdd = async () => {
    const ids = selectedIds;
    if (ids.length === 0) {
      setError("Select at least one app.");
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    showGlobalLoader("Adding apps…");
    try {
      await onAdd(ids);
      const n = ids.length;
      setSuccessMessage(
        n === 1 ? "Added 1 app to the server." : `Added ${n} apps to the server.`
      );
      setTimeout(() => {
        onClose();
      }, 800);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add apps.");
    } finally {
      setSaving(false);
      hideGlobalLoader();
    }
  };

  if (!show) return null;

  const handleRowClick = (appId: string) => (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('input[type="checkbox"]')) return;
    toggleSelection(appId);
  };

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-app-title"
    >
      <div className="bg-white rounded-xl shadow-xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 id="add-app-title" className="text-lg font-semibold text-slate-900">
            Add app to server
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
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
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500" aria-busy="true">
              Loading…
            </div>
          ) : availableApps.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              No other apps available to add. All your apps are already on this
              server.
            </div>
          ) : (
            <div className="overflow-auto min-h-0 flex-1 px-1">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-3 py-3 w-10">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        checked={
                          availableApps.length > 0 &&
                          selectedIds.length === availableApps.length
                        }
                        onChange={toggleAll}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        aria-label="Select all"
                      />
                    </th>
                    <th className="text-left px-3 py-3 font-semibold text-slate-700">
                      Name
                    </th>
                    <th className="text-left px-3 py-3 font-semibold text-slate-700">
                      Serial number
                    </th>
                    <th className="text-left px-3 py-3 font-semibold text-slate-700">
                      License number
                    </th>
                    <th className="text-left px-3 py-3 font-semibold text-slate-700">
                      Status
                    </th>
                    <th className="text-left px-3 py-3 font-semibold text-slate-700">
                      Profiles
                    </th>
                    <th className="text-left px-3 py-3 font-semibold text-slate-700">
                      Created
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {availableApps.map((a) => (
                    <tr
                      key={a.id}
                      role="button"
                      tabIndex={0}
                      onClick={handleRowClick(a.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleSelection(a.id);
                        }
                      }}
                      className={`border-b border-slate-100 hover:bg-slate-50 cursor-pointer ${selectedIds.includes(a.id) ? "bg-indigo-50/50" : ""
                        }`}
                    >
                      <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(a.id)}
                          onChange={() => toggleSelection(a.id)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          aria-label={`Select ${a.name}`}
                        />
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{a.name}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600 text-xs min-w-[11rem]" title={a.serialNumber ?? undefined}>
                        {a.serialNumber ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600 text-xs min-w-[11rem]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate" title={a.licenseNumber?.trim() ? a.licenseNumber : undefined}>{a.licenseNumber?.trim() ? formatLicenseDisplay(a.licenseNumber) : "—"}</span>
                          {a.licenseNumber?.trim() && (
                            <button type="button" onClick={() => { navigator.clipboard.writeText(a.licenseNumber!); setCopiedLicense(a.licenseNumber!); }} className="shrink-0 p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Copy license" title="Copy license"><IconCopy className="w-4 h-4" /></button>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${a.licensed ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                          {a.licensed ? "Licensed" : "Unlicensed"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 tabular-nums">
                        {a.profileCount != null ? a.profileCount : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap" title={a.createdAt}>
                        {formatDateTime(a.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {successMessage && (
          <div className="shrink-0 px-4 py-2 bg-emerald-50 text-emerald-800 text-sm font-medium">
            {successMessage}
          </div>
        )}
        {error && (
          <div className="shrink-0 px-4 py-2 bg-red-50 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="shrink-0 flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAdd}
            disabled={saving || selectedIds.length === 0}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none"
          >
            {saving ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
      <CopiedLicenseDialog show={!!copiedLicense} license={copiedLicense ?? ""} onClose={() => setCopiedLicense(null)} />
    </div>
  );
}
