import { useState, useEffect } from "react";
import { isValidEmail } from "../../utils/validation";
import { cmsApi } from "../../api/cmsApi";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";

const ACCENT = "#22d3ee"; // cyan-400 / teal

const PASSWORD_CHECKS = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lower", label: "One lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "number", label: "One number", test: (p: string) => /\d/.test(p) },
  { id: "special", label: "One special character", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const;

function getPasswordChecks(password: string) {
  return PASSWORD_CHECKS.map(({ id, label, test }) => ({ id, label, pass: test(password) }));
}

function isStrongPassword(password: string) {
  return PASSWORD_CHECKS.every(({ test }) => test(password));
}

function CrossIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function LogoIcon({ className }: { className?: string }) {
  return (
    <img
      src="/logo.png"
      alt=""
      className={className}
      width={48}
      height={48}
      aria-hidden
    />
  );
}

type AuthViewProps = {
  onSignup: (
    email: string,
    username: string,
    password: string,
    companyName: string,
    userType: "admin" | "customer",
    inviteCode?: string
  ) => Promise<{ user?: unknown; pendingApproval?: boolean; message?: string } | void>;
  onLogin: (username: string, password: string) => Promise<void>;
  authError: string | null;
  clearError: () => void;
};

export function AuthView({ onSignup, onLogin, authError, clearError }: AuthViewProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [_companyName, setCompanyName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [companyFromCode, setCompanyFromCode] = useState<string | null>(null);
  const [signupStep, setSignupStep] = useState<"code" | "form">("code");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [keepConnected, setKeepConnected] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);
  const [signupPasswordFocused, setSignupPasswordFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [signupNotice, setSignupNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  useEffect(() => {
    if (mode === "signup") setSignupStep("code");
  }, [mode]);

  const codeTrim = inviteCode.trim().replace(/\s/g, "");
  const codeIsSixDigits = /^\d{6}$/.test(codeTrim);

  const handleContinueFromCode = async () => {
    if (!codeIsSixDigits) return;
    clearFieldError("inviteCode");
    setLoading(true);
    try {
      const data = await cmsApi.auth.companyByCode(codeTrim);
      if (data.exists && data.companyName) {
        if (data.alreadyRegistered) {
          setFieldErrors((prev) => ({ ...prev, inviteCode: "This company is already registered." }));
          return;
        }
        setCompanyFromCode(data.companyName);
        setSignupStep("form");
      } else {
        setFieldErrors((prev) => ({ ...prev, inviteCode: "Invalid invite code." }));
      }
    } catch {
      setFieldErrors((prev) => ({ ...prev, inviteCode: "Invalid invite code." }));
    } finally {
      setLoading(false);
    }
  };

  const handleBackToCode = () => {
    setSignupStep("code");
    setInviteCode("");
    setCompanyFromCode(null);
    setCompanyName("");
    clearFieldError("inviteCode");
    clearFieldError("companyName");
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSigninTabClick = () => {
    setMode("signin");
    clearError();
    setLocalError(null);
    setSignupNotice(null);
    setFieldErrors({});
  };

  const handleSignupTabClick = () => {
    setMode("signup");
    clearError();
    setLocalError(null);
    setSignupNotice(null);
    setFieldErrors({});
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    setSignupNotice(null);
    const u = username.trim();
    const errs: Record<string, string> = {};
    if (!u) errs.login = "E-mail or username is required.";
    if (!password) errs.password = "Password is required.";
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    showGlobalLoader("Signing in…");
    try {
      await onLogin(u, password);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
      hideGlobalLoader();
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    const em = email.trim().toLowerCase();
    const u = username.trim();
    const codeTrim = inviteCode.trim().replace(/\s/g, "");
    const cn = companyFromCode ?? "";
    const errs: Record<string, string> = {};
    if (!cn) errs.companyName = "Invalid invite code.";
    if (!em) errs.email = "Email is required.";
    else if (!isValidEmail(em)) errs.email = "Please enter a valid email address.";
    if (!u) errs.username = "Username is required.";
    if (!isStrongPassword(password)) errs.password = "Password does not meet all requirements.";
    if (password !== confirmPassword) errs.confirm = "Passwords do not match.";
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    showGlobalLoader("Creating account…");
    try {
      const result = await onSignup(em, u, password, cn, "admin", codeTrim);
      if (result && typeof result === "object" && "user" in result && result.user) {
        setSignupNotice("Account created. You are now signed in.");
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Sign up failed.");
    } finally {
      setLoading(false);
      hideGlobalLoader();
    }
  };

  const error = authError ?? localError;

  const inlineError = (field: string) =>
    fieldErrors[field] ? (
      <p className="mt-1 text-xs text-red-400" role="alert">
        {fieldErrors[field]}
      </p>
    ) : null;

  const inputBase =
    "w-full bg-transparent border-0 border-b border-white/70 px-0 py-2.5 text-white placeholder:text-white/50 outline-none transition-colors focus:border-[#22d3ee] focus:ring-0";
  const labelWhite = "text-sm font-medium text-white";

  return (
    <div className="fixed inset-0 flex min-h-screen flex-col overflow-auto bg-slate-900">
      {/* Blurred gradient background */}
      <div
        className="fixed inset-0 -z-10 opacity-90"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 20%, rgba(168,85,247,0.4), transparent 50%), radial-gradient(ellipse 60% 80% at 80% 60%, rgba(59,130,246,0.35), transparent 50%), radial-gradient(ellipse 70% 60% at 20% 70%, rgba(249,115,22,0.3), transparent 50%), radial-gradient(ellipse 50% 50% at 60% 90%, rgba(236,72,153,0.25), transparent 50%)",
        }}
      />
      <div
        className="fixed inset-0 -z-10 backdrop-blur-[120px]"
        style={{ background: "rgba(15,23,42,0.4)" }}
      />

      <div className="flex flex-1 flex-col items-center justify-center min-w-0 w-full px-4 py-8">
        <div className="w-full max-w-sm flex flex-col items-center">
          <LogoIcon className="mb-4 shrink-0" />
          <h1 className="text-xl font-semibold tracking-wide text-white uppercase mb-1">
            {mode === "signin" ? "LOGIN" : "SIGN UP"} PAGE
          </h1>
          <p className="text-sm text-white/90 mb-8">
            {mode === "signin" ? "Sign in to your account" : "Create your account"}
          </p>

          {/* Tabs */}
          <div className="flex rounded-lg border border-white/20 bg-white/5 p-0.5 mb-6 w-full" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={handleSigninTabClick}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${mode === "signin" ? "bg-white/20 text-white" : "text-white/70 hover:text-white"}`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              onClick={handleSignupTabClick}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${mode === "signup" ? "bg-white/20 text-white" : "text-white/70 hover:text-white"}`}
            >
              Sign up
            </button>
          </div>

        {mode === "signin" ? (
          <form onSubmit={handleSignIn} className="w-full space-y-5">
            <div>
              <label htmlFor="login-username" className={`block mb-1.5 ${labelWhite}`}>
                Your e-mail or username
              </label>
              <input
                id="login-username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearFieldError("login");
                }}
                autoComplete="username"
                className={inputBase}
              />
              {inlineError("login")}
            </div>
            <div>
              <label htmlFor="login-password" className={`block mb-1.5 ${labelWhite}`}>
                Your password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showLoginPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError("password");
                  }}
                  autoComplete="current-password"
                  className={`${inputBase} pr-10`}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowLoginPassword((v) => !v)}
                  className="absolute right-0 top-0 bottom-0 flex w-10 items-center justify-center text-white/60 hover:text-white focus:outline-none"
                  aria-label={showLoginPassword ? "Hide password" : "Show password"}
                >
                  {showLoginPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {inlineError("password")}
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepConnected}
                  onChange={(e) => setKeepConnected(e.target.checked)}
                  className="w-4 h-4 rounded border-white/50 bg-transparent text-[#22d3ee] focus:ring-[#22d3ee] focus:ring-offset-0 focus:ring-offset-transparent"
                />
                <span className="text-sm text-white">Keep me connected</span>
              </label>
              <a
                href="#"
                onClick={(e) => e.preventDefault()}
                className="text-sm text-white/60 hover:text-white/90 transition-colors"
              >
                Forgot Password?
              </a>
            </div>
            {error && (
              <p className="text-sm text-red-400 bg-red-500/10 rounded-lg px-3 py-2" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold text-white uppercase tracking-wide transition-opacity hover:opacity-95 active:opacity-90 disabled:opacity-60"
              style={{ background: ACCENT }}
            >
              {loading ? "Signing in…" : "Log in"}
            </button>
          </form>
        ) : signupStep === "code" ? (
          <div className="w-full space-y-5">
            <div>
              <label htmlFor="signup-invite-code" className={`block mb-1.5 ${labelWhite}`}>
                Invite code
              </label>
              <p className="text-xs text-white/70 mb-2">Enter the 6-digit code to set up your company admin account.</p>
              <input
                id="signup-invite-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={inviteCode}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setInviteCode(v);
                  clearFieldError("inviteCode");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (codeIsSixDigits) handleContinueFromCode();
                  }
                }}
                className={`${inputBase} w-full max-w-[8rem] font-mono text-center tracking-[0.4em] text-lg`}
                autoFocus
              />
              {inlineError("inviteCode")}
            </div>
            <button
              type="button"
              onClick={handleContinueFromCode}
              disabled={!codeIsSixDigits || loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold text-white uppercase tracking-wide transition-opacity hover:opacity-95 active:opacity-90 disabled:opacity-60"
              style={{ background: ACCENT }}
            >
              {loading ? "Checking…" : "Continue"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSignUp} className="w-full space-y-5">
            <div>
              <button
                type="button"
                onClick={handleBackToCode}
                className="text-xs text-white/70 hover:text-white underline"
              >
                Use a different code
              </button>
            </div>
            <div>
              <label htmlFor="signup-username" className={`block mb-1.5 ${labelWhite}`}>
                Username
              </label>
              <input
                id="signup-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearFieldError("username");
                }}
                autoComplete="username"
                className={inputBase}
              />
              {inlineError("username")}
            </div>
            <div>
              <label htmlFor="signup-email" className={`block mb-1.5 ${labelWhite}`}>
                Your e-mail
              </label>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
                autoComplete="email"
                className={inputBase}
              />
              {inlineError("email")}
            </div>
            <div>
              <label htmlFor="signup-password" className={`block mb-1.5 ${labelWhite}`}>
                Your password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showSignupPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError("password");
                  }}
                  onFocus={() => setSignupPasswordFocused(true)}
                  autoComplete="new-password"
                  className={`${inputBase} pr-10`}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowSignupPassword((v) => !v)}
                  className="absolute right-0 top-0 bottom-0 flex w-10 items-center justify-center text-white/60 hover:text-white focus:outline-none"
                  aria-label={showSignupPassword ? "Hide password" : "Show password"}
                >
                  {showSignupPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {inlineError("password")}
              {signupPasswordFocused && (() => {
                const unmet = getPasswordChecks(password).filter(({ pass }) => !pass);
                if (unmet.length === 0) return null;
                return (
                  <>
                    <p className="mt-2 text-xs text-white/70">Use a strong password with:</p>
                    <ul className="mt-1.5 space-y-1" role="list" aria-label="Password requirements">
                      {unmet.map(({ id, label }) => (
                        <li key={id} className="flex items-center gap-2 text-xs">
                          <CrossIcon className="shrink-0 text-white/40" aria-hidden />
                          <span className="text-white/50">{label}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                );
              })()}
            </div>
            <div>
              <label htmlFor="signup-confirm" className={`block mb-1.5 ${labelWhite}`}>
                Confirm password
              </label>
              <div className="relative">
                <input
                  id="signup-confirm"
                  type={showSignupConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearFieldError("confirm");
                    clearError();
                    setLocalError(null);
                  }}
                  autoComplete="new-password"
                  className={`${inputBase} pr-10`}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowSignupConfirm((v) => !v)}
                  className="absolute right-0 top-0 bottom-0 flex w-10 items-center justify-center text-white/60 hover:text-white focus:outline-none"
                  aria-label={showSignupConfirm ? "Hide password" : "Show password"}
                >
                  {showSignupConfirm ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {inlineError("confirm")}
            </div>
            {error && (
              <p className="text-sm text-red-400 bg-red-500/10 rounded-lg px-3 py-2" role="alert">
                {error}
              </p>
            )}
            {signupNotice && (
              <p className="text-sm text-emerald-300 bg-emerald-500/10 rounded-lg px-3 py-2" role="status">
                {signupNotice}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold text-white uppercase tracking-wide transition-opacity hover:opacity-95 active:opacity-90 disabled:opacity-60"
              style={{ background: ACCENT }}
            >
              {loading ? "Creating account…" : "Sign up"}
            </button>
          </form>
        )}
      </div>
    </div>
    </div >
  );
}
