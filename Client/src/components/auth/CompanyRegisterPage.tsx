import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { cmsApi } from "../../api/cmsApi";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";

const ACCENT = "#22d3ee";

export function CompanyRegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  const stateCompanyName = (location.state as { companyName?: string } | null)?.companyName ?? "";
  const [companyName, setCompanyName] = useState(stateCompanyName);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cn = companyName.trim();
    if (!cn) {
      setError("Company name is required.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    showGlobalLoader("Submitting…");
    try {
      await cmsApi.auth.registerCompany(cn, adminName.trim(), adminEmail.trim(), password);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setLoading(false);
      hideGlobalLoader();
    }
  };

  const labelWhite = "text-sm font-medium text-white";
  const inputBase =
    "w-full bg-transparent border-0 border-b border-white/70 px-0 py-2.5 text-white placeholder:text-white/50 outline-none transition-colors focus:border-[#22d3ee] focus:ring-0";

  return (
    <div className="fixed inset-0 flex min-h-screen flex-col overflow-auto bg-slate-900">
      <div
        className="fixed inset-0 -z-10 opacity-90"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 20%, rgba(168,85,247,0.4), transparent 50%), radial-gradient(ellipse 60% 80% at 80% 60%, rgba(59,130,246,0.35), transparent 50%)",
        }}
      />
      <div className="fixed inset-0 -z-10 backdrop-blur-[120px]" style={{ background: "rgba(15,23,42,0.4)" }} />

      <div className="flex flex-1 flex-col items-center justify-center min-w-0 w-full px-4 py-8">
        <div className="w-full max-w-sm flex flex-col items-center">
          <img src="/logo.png" alt="" className="mb-4 h-12 w-12 object-contain" />
          <h1 className="text-xl font-semibold tracking-wide text-white uppercase mb-1">Register your company</h1>
          <p className="text-sm text-white/90 mb-8 text-center">
            Request a company so your organization can sign up. A superadmin will review and activate it.
          </p>

          {success ? (
            <div className="w-full rounded-xl border border-white/20 bg-white/5 p-6 text-center">
              <p className="text-white font-medium">Request submitted</p>
              <p className="text-sm text-white/80 mt-2">
                Once a superadmin approves, your company and admin account will be created. You can then log in with your email or name and password.
              </p>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="mt-4 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                style={{ background: ACCENT }}
              >
                Back to sign up
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="w-full space-y-5">
              <div>
                <label htmlFor="company-name" className={`block mb-1.5 ${labelWhite}`}>
                  Company name
                </label>
                <input
                  id="company-name"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="admin-name" className={`block mb-1.5 ${labelWhite}`}>
                  Your name (admin)
                </label>
                <input
                  id="admin-name"
                  type="text"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="admin-email" className={`block mb-1.5 ${labelWhite}`}>
                  Your email (admin)
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="admin-password" className={`block mb-1.5 ${labelWhite}`}>
                  Password (admin)
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputBase} pr-10`}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-0 top-0 bottom-0 flex w-10 items-center justify-center text-white/60 hover:text-white focus:outline-none"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="mt-1 text-xs text-white/60">At least 6 characters. You will use this to log in after approval.</p>
              </div>
              <div>
                <label htmlFor="admin-confirm-password" className={`block mb-1.5 ${labelWhite}`}>
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="admin-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`${inputBase} pr-10`}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-0 top-0 bottom-0 flex w-10 items-center justify-center text-white/60 hover:text-white focus:outline-none"
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                  >
                    {showConfirm ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
              {error && (
                <p className="text-sm text-red-400 bg-red-500/10 rounded-lg px-3 py-2" role="alert">
                  {error}
                </p>
              )}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="flex-1 rounded-lg border border-white/30 py-2.5 text-sm font-medium text-white hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold text-white uppercase tracking-wide disabled:opacity-60"
                  style={{ background: ACCENT }}
                >
                  {loading ? "Submitting…" : "Submit request"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
