import { useState, useRef, useEffect } from "react";
import type { App } from "../../api/cmsApi";
import { normalizeHex } from "../../utils/hex";

export type EditAppModalSaveExtra = { userId: string };

type EditAppModalProps = {
  show: boolean;
  app: App | null;
  onClose: () => void;
  onSave: (appId: string, payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; licensed?: boolean }, extra?: EditAppModalSaveExtra) => Promise<void>;
  isSaving: boolean;
  /** When provided, show owner dropdown and allow owner transfer. */
  clients?: Array<{ id: string; username: string; email: string }>;
};

export function EditAppModal({
  show,
  app,
  onClose,
  onSave,
  isSaving,
  clients,
}: EditAppModalProps) {
  const [name, setName] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const isAdminEdit = (clients?.length ?? 0) > 0;

  useEffect(() => {
    if (show && app) {
      setName(app.name);
      setSerialNumber(app.serialNumber ?? "");
      setLicenseNumber(app.licenseNumber ?? "");
      setSelectedClientId(
        app.userId && clients?.some((c) => c.id === app.userId)
          ? app.userId
          : (clients?.[0]?.id ?? "")
      );
      setError(null);
      setTimeout(() => nameRef.current?.focus(), 80);
    }
  }, [show, app, clients]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    const nameTrim = name.trim() || app.name;
    if (isAdminEdit && !selectedClientId) {
      setError("Please select an owner.");
      return;
    }
    setError(null);
    try {
      await onSave(
        app.id,
        {
          name: nameTrim,
          serialNumber: normalizeHex(serialNumber) || undefined,
          licenseNumber: normalizeHex(licenseNumber) || null,
        },
        isAdminEdit && selectedClientId ? { userId: selectedClientId } : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update app.");
    }
  };

  if (!show || !app) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-app-title"
    >
      <div
        className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id="edit-app-title" className="text-lg font-bold text-slate-900">
            Edit app
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {isAdminEdit && (
            <div>
              <label htmlFor="edit-app-owner" className="block text-sm font-medium text-slate-700 mb-1">
                Owner
              </label>
              <select
                id="edit-app-owner"
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                required
              >
                {clients!.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.username || c.email}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="edit-app-name" className="block text-sm font-medium text-slate-700 mb-1">
              App name
            </label>
            <input
              id="edit-app-name"
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="edit-app-serial" className="block text-sm font-medium text-slate-700 mb-1">
              Serial number
            </label>
            <input
              id="edit-app-serial"
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="e.g. A1B2C3"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 font-mono focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="edit-app-license" className="block text-sm font-medium text-slate-700 mb-1">
              License number
            </label>
            <input
              id="edit-app-license"
              type="text"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="e.g. 0F1E2D"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 font-mono focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSaving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
