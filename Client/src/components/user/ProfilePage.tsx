import { useState, useCallback } from "react";
import { cmsApi, type User } from "../../api/cmsApi";

type ProfilePageProps = {
  user: User;
  onUserUpdated: (user: User) => void;
  onBack: () => void;
};

const inputBase =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
const labelClass = "text-sm font-medium text-slate-700";

export function ProfilePage({ user, onUserUpdated, onBack }: ProfilePageProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const resetForm = useCallback(() => {
    setUsername(user.username ?? "");
    setEmail(user.email ?? "");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }, [user.username, user.email]);

  const handleEdit = () => {
    resetForm();
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    resetForm();
  };

  const handleSave = async () => {
    setError(null);
    const newPwd = newPassword.trim();
    if (newPwd && newPwd !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (newPwd && newPwd.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPwd && !currentPassword.trim()) {
      setError("Current password is required to set a new password.");
      return;
    }
    const emailTrim = email.trim().toLowerCase();
    if (!emailTrim) {
      setError("Email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setError("Invalid email address.");
      return;
    }
    setSaving(true);
    try {
      const payload: { username?: string; email?: string; currentPassword?: string; newPassword?: string } = {
        username: username.trim(),
        email: emailTrim,
      };
      if (newPwd) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPwd;
      }
      const data = await cmsApi.auth.updateMe(payload);
      if (data?.user) {
        onUserUpdated(data.user);
        setEditing(false);
        resetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  const credits = user.credits ?? 0;
  const displayName = user.username;

  return (
    <div className="flex flex-col h-full overflow-hidden p-4 sm:p-6">
      <div className="shrink-0 flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-200/80 transition-colors"
          aria-label="Back"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <h1 className="text-xl font-semibold text-slate-900">Profile</h1>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="max-w-2xl">
          {/* Header: name + email */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">{displayName}</h2>
            <p className="mt-1 text-sm text-slate-500">{user.email || "—"}</p>
          </div>

          {/* Metrics row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Credits</p>
              <p className="mt-1 text-2xl font-semibold text-amber-600">{credits}</p>
            </div>
          </div>

          {/* Card: editable fields */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {error && (
              <div className="px-6 py-4 bg-red-50 border-b border-red-100 text-sm text-red-700">
                {error}
              </div>
            )}
            <div className="p-6 space-y-6">
              {/* Username */}
              <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 sm:gap-6 sm:items-center">
                <label className={labelClass}>Username</label>
                {editing ? (
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className={inputBase}
                    placeholder="Username"
                    autoComplete="username"
                  />
                ) : (
                  <p className="text-slate-900 py-2">{user.username || "—"}</p>
                )}
              </div>

              {/* Email */}
              <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 sm:gap-6 sm:items-center">
                <label className={labelClass}>Email address</label>
                {editing ? (
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`${inputBase} pl-10`}
                      placeholder="email@example.com"
                    />
                  </div>
                ) : (
                  <p className="text-slate-900 py-2">{user.email || "—"}</p>
                )}
              </div>

              {/* Password */}
              <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 sm:gap-6 sm:items-start">
                <label className={`${labelClass} pt-2`}>Password</label>
                {editing ? (
                  <div className="space-y-3">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={inputBase}
                      placeholder="Current password"
                      autoComplete="current-password"
                    />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={inputBase}
                      placeholder="New password (leave blank to keep)"
                      autoComplete="new-password"
                    />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={inputBase}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                    />
                  </div>
                ) : (
                  <p className="text-slate-500 py-2">••••••••</p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-end gap-3">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleEdit}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
                >
                  Edit profile
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
