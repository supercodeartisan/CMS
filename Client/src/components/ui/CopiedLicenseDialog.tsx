type CopiedLicenseDialogProps = {
  show: boolean;
  license: string;
  onClose: () => void;
};

export function CopiedLicenseDialog({ show, license, onClose }: CopiedLicenseDialogProps) {
  if (!show) return null;
  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="copied-license-title"
    >
      <div
        className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 id="copied-license-title" className="text-lg font-bold text-slate-900">
            License copied
          </h2>
        </div>
        <div className="p-4">
          <p className="text-sm text-slate-600 mb-2">License number copied to clipboard:</p>
          <pre className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-800 whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
            {license || "—"}
          </pre>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
