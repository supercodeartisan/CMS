const LICENSE_FILE_NAME = "license.lic";

function downloadLicenseFile(licenseNumber: string) {
  const blob = new Blob([licenseNumber], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = LICENSE_FILE_NAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

type LicenseCreatedDialogProps = {
  show: boolean;
  licenseNumber: string;
  title?: string;
  onClose: () => void;
};

export function LicenseCreatedDialog({
  show,
  licenseNumber,
  title = "License created",
  onClose,
}: LicenseCreatedDialogProps) {
  if (!show) return null;
  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-created-title"
    >
      <div
        className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 id="license-created-title" className="text-lg font-bold text-slate-900">
            {title}
          </h2>
        </div>
        <div className="p-4">
          <p className="text-sm text-slate-600 mb-2">License number:</p>
          <pre className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-800 whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
            {licenseNumber || "—"}
          </pre>
          <p className="text-sm text-slate-500 mt-3">
            Save this license to your device. You can use it to activate your server or app.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              downloadLicenseFile(licenseNumber);
            }}
            className="px-4 py-2 rounded-lg border border-indigo-600 text-indigo-600 font-medium hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Download license.lic
          </button>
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

export { downloadLicenseFile, LICENSE_FILE_NAME };
