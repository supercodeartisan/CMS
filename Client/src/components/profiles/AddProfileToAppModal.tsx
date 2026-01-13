import { useState, useEffect, useMemo, useRef } from "react";
import { cmsApi, type Profile } from "../../api/cmsApi";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";

function isValidImageSrc(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const s = url.trim();
  if (s.startsWith("data:image/") && s.includes(",")) return true;
  if (s.startsWith("http://") || s.startsWith("https://")) return true;
  return false;
}

type AddProfileToAppModalProps = {
  show: boolean;
  appId: string;
  currentProfileIds: Set<string>;
  profiles?: Profile[];
  onClose: () => void;
  onAdd: (profileIds: string[]) => Promise<void>;
};

export function AddProfileToAppModal({
  show,
  appId,
  currentProfileIds,
  profiles,
  onClose,
  onAdd,
}: AddProfileToAppModalProps) {
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (loading) showGlobalLoader("Loading profiles…");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  const availableProfiles = useMemo(
    () => allProfiles.filter((p) => !currentProfileIds.has(p.id)),
    [allProfiles, currentProfileIds]
  );

  useEffect(() => {
    const el = selectAllRef.current;
    if (!el) return;
    const n = availableProfiles.length;
    el.indeterminate = n > 0 && selectedIds.length > 0 && selectedIds.length < n;
  }, [selectedIds.length, availableProfiles.length]);

  const previewProfile = useMemo(() => {
    if (!lastClickedId || !selectedIds.includes(lastClickedId)) {
      if (selectedIds.length === 0) return null;
      return allProfiles.find((p) => p.id === selectedIds[selectedIds.length - 1]) ?? null;
    }
    return allProfiles.find((p) => p.id === lastClickedId) ?? null;
  }, [lastClickedId, selectedIds, allProfiles]);

  useEffect(() => {
    if (!show || !appId) return;
    setSelectedIds([]);
    setLastClickedId(null);
    setError(null);
    setSuccessMessage(null);
    if (profiles) {
      setAllProfiles(profiles);
      setLoading(false);
      return;
    }
    setLoading(true);
    cmsApi.profiles
      .list()
      .then((res) => setAllProfiles(res.profiles))
      .catch(() => setAllProfiles([]))
      .finally(() => setLoading(false));
  }, [show, appId, profiles]);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => {
      const isAdding = !prev.includes(id);
      const next = isAdding ? [...prev, id] : prev.filter((x) => x !== id);
      if (isAdding) {
        setLastClickedId(id);
      } else {
        if (lastClickedId === id) setLastClickedId(next.length > 0 ? next[next.length - 1] : null);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.length >= availableProfiles.length) {
      setSelectedIds([]);
      setLastClickedId(null);
    } else {
      setSelectedIds(availableProfiles.map((p) => p.id));
      setLastClickedId(availableProfiles[availableProfiles.length - 1]?.id ?? null);
    }
  };

  const handleAdd = () => {
    const ids = selectedIds;
    if (ids.length === 0) {
      setError("Select at least one profile.");
      return;
    }
    setError(null);
    setSuccessMessage(null);
    // Close immediately for a snappy UX; complete save in background.
    onClose();
    void onAdd(ids).catch((e) => {
      window.alert(e instanceof Error ? e.message : "Failed to add profiles.");
    });
  };

  if (!show) return null;

  const handleRowClick = (profileId: string) => (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('input[type="checkbox"]')) return;
    toggleSelection(profileId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="add-profile-title">
      <div className="bg-white rounded-xl shadow-xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <h2 id="add-profile-title" className="text-lg font-semibold text-slate-900">
            Add profile to app
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 min-h-0 grid sm:grid-cols-[68%_32%] overflow-hidden">
          <div className="min-h-0 min-w-0 border-b sm:border-b-0 sm:border-r border-slate-200 overflow-hidden flex flex-col">
            {loading ? (
              <div className="flex items-center justify-center py-12 text-slate-500" aria-busy="true">
                Loading…
              </div>
            ) : availableProfiles.length === 0 ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                No other profiles available to add.
              </div>
            ) : (
              <div className="overflow-auto min-h-0 flex-1">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left p-2 w-10">
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          checked={availableProfiles.length > 0 && selectedIds.length === availableProfiles.length}
                          onChange={toggleAll}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          aria-label="Select all"
                        />
                      </th>
                      <th className="text-left p-2 font-semibold text-slate-700">Image</th>
                      <th className="text-left p-2 font-semibold text-slate-700">Name</th>
                      <th className="text-left p-2 font-semibold text-slate-700">Charge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {availableProfiles.map((p) => (
                      <tr
                        key={p.id}
                        role="button"
                        tabIndex={0}
                        onClick={handleRowClick(p.id)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleSelection(p.id); } }}
                        className={`border-b border-slate-100 hover:bg-slate-50 cursor-pointer ${selectedIds.includes(p.id) ? "bg-indigo-50/50" : ""}`}
                      >
                        <td className="p-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() => toggleSelection(p.id)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            aria-label={`Select ${p.name}`}
                          />
                        </td>
                        <td className="p-2">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                            {isValidImageSrc(p.imageUrl) ? (
                              <img
                                src={p.imageUrl!}
                                alt=""
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                  const fallback = e.currentTarget.nextElementSibling;
                                  if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                                }}
                              />
                            ) : null}
                            <span className={`block w-full h-full flex items-center justify-center text-slate-400 text-lg font-semibold ${isValidImageSrc(p.imageUrl) ? "hidden" : ""}`}>
                              {p.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        </td>
                        <td className="p-2 font-medium text-slate-900">{p.name}</td>
                        <td className="p-2 text-slate-600">{Number(p.charge).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="min-h-0 min-w-0 w-full overflow-auto px-2 py-3 bg-slate-50 border-t sm:border-t-0 sm:border-l-0 border-slate-200 flex flex-col items-center justify-center">
            {previewProfile ? (
              <div className="flex flex-col items-center gap-2 w-full justify-center">
                <div className="w-full aspect-square max-h-64 rounded-lg overflow-hidden bg-white border border-slate-200 shadow-inner flex items-center justify-center">
                  {isValidImageSrc(previewProfile.imageUrl) ? (
                    <img
                      src={previewProfile.imageUrl!}
                      alt={previewProfile.name}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        const fallback = e.currentTarget.nextElementSibling;
                        if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                      }}
                    />
                  ) : null}
                  <span className={`block w-full h-full flex items-center justify-center text-5xl font-semibold text-slate-300 ${isValidImageSrc(previewProfile.imageUrl) ? "hidden" : ""}`}>
                    {previewProfile.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-900 truncate w-full text-center shrink-0" title={previewProfile.name}>
                  {previewProfile.name}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center min-h-[160px] text-slate-400">
                <div className="w-24 h-24 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                  </svg>
                </div>
                <span className="text-sm mt-2 shrink-0">Select a profile</span>
              </div>
            )}
          </div>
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

        <div className="shrink-0 flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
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
            disabled={selectedIds.length === 0}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
