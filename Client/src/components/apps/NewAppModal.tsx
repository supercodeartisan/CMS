import { useState, useRef, useEffect } from "react";
import { normalizeHex } from "../../utils/hex";

export type NewAppModalSaveExtra = { userId: string };

type NewAppModalProps = {
  show: boolean;
  onClose: () => void;
  onSave: (payload: { name?: string; serialNumber: string }, extra?: NewAppModalSaveExtra) => Promise<void>;
  isSaving: boolean;
  /** When provided (admin create), show Owner dropdown; onSave will receive extra: { userId } */
  clients?: Array<{ id: string; username: string; email: string }>;
};

export function NewAppModal({ show, onClose, onSave, isSaving, clients }: NewAppModalProps) {
  const [name, setName] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const isAdminCreate = (clients?.length ?? 0) > 0;

  useEffect(() => {
    if (show) {
      setName("");
      setSerialNumber("");
      setError(null);
      setSelectedClientId(clients?.length ? (clients[0]?.id ?? "") : "");
      setTimeout(() => nameRef.current?.focus(), 80);
    }
  }, [show, clients]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = name.trim() || "App";
    const serialTrim = normalizeHex(serialNumber);
    if (isAdminCreate && !selectedClientId) {
      setError("Please select an owner.");
      return;
    }
    if (!serialTrim) {
      setError("Serial number is required.");
      return;
    }
    setError(null);
    try {
      await onSave(
        {
          name: nameTrim,
          serialNumber: serialTrim,
        },
        isAdminCreate && selectedClientId ? { userId: selectedClientId } : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create app.");
    }
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="new-app-title">
      <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 shrink-0">
          <h2 id="new-app-title" className="text-lg font-bold text-slate-900">Create app</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Close">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-auto">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
          {isAdminCreate && (
            <div>
              <label htmlFor="app-owner" className="block text-sm font-medium text-slate-700 mb-1">Owner</label>
              <select
                id="app-owner"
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
            <label htmlFor="app-name" className="block text-sm font-medium text-slate-700 mb-1">App name</label>
            <input id="app-name" ref={nameRef} type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="App" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
          </div>
          <div>
            <label htmlFor="app-serial" className="block text-sm font-medium text-slate-700 mb-1">Serial number</label>
            <input id="app-serial" type="text" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} placeholder="e.g. ABC123456" autoComplete="off" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 font-mono focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isSaving} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50">{isSaving ? "Creating…" : "Create app"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
