import { useState, useRef, useEffect } from "react";
import type { Server } from "../../api/cmsApi";
import { normalizeHex } from "../../utils/hex";

type EditServerModalProps = {
  show: boolean;
  server: Server | null;
  onClose: () => void;
  onSave: (serverId: string, payload: { name: string; serialNumber: string }) => Promise<void>;
  isSaving: boolean;
};

export function EditServerModal({
  show,
  server,
  onClose,
  onSave,
  isSaving,
}: EditServerModalProps) {
  const [name, setName] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (show && server) {
      setName(server.name);
      setSerialNumber(server.serialNumber);
      setError(null);
      setTimeout(() => nameRef.current?.focus(), 80);
    }
  }, [show, server]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!server) return;
    const nameTrim = name.trim();
    const serialTrim = normalizeHex(serialNumber);
    if (!nameTrim) {
      setError("Server name is required.");
      return;
    }
    if (!serialTrim) {
      setError("Serial number is required.");
      return;
    }
    setError(null);
    try {
      await onSave(server.id, { name: nameTrim, serialNumber: serialTrim });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update server.");
    }
  };

  if (!show || !server) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-server-title"
    >
      <div
        className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id="edit-server-title" className="text-lg font-bold text-slate-900">
            Edit server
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
          <div>
            <label htmlFor="edit-server-name" className="block text-sm font-medium text-slate-700 mb-1">
              Server name
            </label>
            <input
              id="edit-server-name"
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="edit-server-serial" className="block text-sm font-medium text-slate-700 mb-1">
              Serial number
            </label>
            <input
              id="edit-server-serial"
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="e.g. A1B2C3"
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
