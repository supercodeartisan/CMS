
type ClearEntriesModalProps = {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isClearing: boolean;
};

export function ClearEntriesModal({ show, onClose, onConfirm, isClearing }: ClearEntriesModalProps) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div
        className="absolute inset-0 bg-black/60"
        onClick={() => !isClearing && onClose()}
        aria-hidden
      />
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in overflow-hidden">
        <div className="bg-[#2C8FF4] px-4 py-3 sm:px-6 sm:py-4">
          <h3 className="font-display text-lg font-bold text-white">Clear all entries?</h3>
        </div>
        <div className="p-4 sm:p-6">
          <p className="text-sm text-slate-600">This will permanently delete all entries for this event.</p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => !isClearing && onClose()}
              disabled={isClearing}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isClearing}
              className="rounded-xl bg-red-500 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-red-600 disabled:opacity-60"
            >
              {isClearing ? "Clearing…" : "Clear all"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
