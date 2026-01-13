import { useState, useEffect, useCallback, useRef, type ChangeEvent } from "react";
import { cmsApi, type User } from "../../api/cmsApi";
import { useAvatarUrl } from "../../hooks/useAvatarUrl";

export type ProfileDialogProps = {
  user: User;
  onClose: () => void;
  onUserUpdated: (user: User) => void;
};

const inputBase =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
const labelClass = "block text-sm font-medium text-slate-700 mb-1";

function EditIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );
}

function CompanyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-1a4 4 0 00-5-3.87M17 20H7m10 0v-1c0-.65-.12-1.27-.34-1.85M7 20H2v-1a4 4 0 015-3.87M7 20v-1c0-.65.12-1.27.34-1.85m0 0a5 5 0 019.32 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM6 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  );
}

export function ProfileDialog({ user, onClose, onUserUpdated }: ProfileDialogProps) {
  const { src: avatarSrc } = useAvatarUrl(user.avatarUrl);
  const showCompanyTab = user.type === "customer" || user.type === "admin";
  const [activeTab, setActiveTab] = useState<"account" | "company">("account");
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUsername(user.username ?? "");
    setEmail(user.email ?? "");
  }, [user.username, user.email]);

  const resetForm = useCallback(() => {
    setUsername(user.username ?? "");
    setEmail(user.email ?? "");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }, [user.username, user.email]);

  const handleStartEdit = () => {
    resetForm();
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setEditing(false);
    resetForm();
  };

  const handleTabChange = (tab: "account" | "company") => {
    if (editing) handleCancelEdit();
    setError(null);
    setActiveTab(tab);
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSavePhoto = async () => {
    if (!avatarFile || !avatarPreview) return;
    setSavingPhoto(true);
    setError(null);
    try {
      const data = await cmsApi.auth.updateAvatar(avatarPreview);
      if (data?.user) {
        onUserUpdated(data.user);
        setAvatarPreview(null);
        setAvatarFile(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save photo.");
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleDeletePhoto = async () => {
    setSavingPhoto(true);
    setError(null);
    try {
      const data = await cmsApi.auth.deleteAvatar();
      if (data?.user) {
        onUserUpdated(data.user);
        setAvatarPreview(null);
        setAvatarFile(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove photo.");
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleUpdate = async () => {
    setError(null);
    const usernameTrim = username.trim();
    const emailTrim = email.trim().toLowerCase();
    if (!usernameTrim) {
      setError("Username is required.");
      return;
    }
    if (!emailTrim) {
      setError("E-Mail is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setError("Invalid email address.");
      return;
    }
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
    setSaving(true);
    try {
      const payload: { username?: string; email?: string; currentPassword?: string; newPassword?: string; avatar?: string | null } = {
        username: usernameTrim,
        email: emailTrim,
      };
      if (newPwd) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPwd;
      }
      if (avatarPreview) {
        payload.avatar = avatarPreview;
      }
      const data = await cmsApi.auth.updateMe(payload);
      if (data?.user) {
        onUserUpdated(data.user);
        setEditing(false);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setAvatarPreview(null);
        setAvatarFile(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  const credits = user.credits ?? 0;
  useEffect(() => {
    if (!showCompanyTab && activeTab === "company") {
      setActiveTab("account");
    }
  }, [showCompanyTab, activeTab]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" aria-hidden onClick={onClose} />
      <div
        className="relative flex w-full max-w-3xl max-h-[95vh] rounded-xl bg-white shadow-xl overflow-hidden flex-col sm:flex-row"
        role="dialog"
        aria-modal="true"
        aria-labelledby={activeTab === "company" ? "company-info-title" : "account-details-title"}
      >
        {/* Left sidebar */}
        <div className="shrink-0 w-full sm:w-56 bg-slate-50 border-b sm:border-b-0 sm:border-r border-slate-200 p-4 flex flex-col items-center">
          <div className="mt-6 sm:mt-8 flex flex-col items-center w-full">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
              aria-label="Add or change photo"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-24 h-24 rounded-full bg-slate-200 flex flex-col items-center justify-center text-slate-500 hover:bg-slate-300 transition-colors overflow-hidden border-2 border-slate-300 border-dashed"
              aria-label="Add or change photo"
            >
              {avatarPreview ? (
                <img src={avatarPreview} alt="" className="w-full h-full object-cover" />
              ) : avatarSrc ? (
                <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
              ) : (
                <UserIcon className="h-12 w-12 text-slate-400" />
              )}
            </button>
            <span className="mt-2 text-xs text-slate-500 text-center">
              {avatarPreview ? "Click to change photo" : "Click to add photo"}
            </span>
            {avatarSrc && !avatarPreview && (
              <button
                type="button"
                onClick={handleDeletePhoto}
                disabled={savingPhoto}
                className="mt-2 text-xs text-red-600 hover:text-red-700 hover:underline disabled:opacity-50"
              >
                Remove photo
              </button>
            )}
          </div>
          <nav className="flex sm:flex-col gap-1 mt-6 w-full" aria-label="Profile sections">
            <button
              type="button"
              onClick={() => handleTabChange("account")}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${activeTab === "account"
                  ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                  : "text-slate-600 hover:bg-slate-100"
                }`}
              aria-current={activeTab === "account" ? "page" : undefined}
            >
              <svg className={`h-5 w-5 ${activeTab === "account" ? "text-indigo-600" : "text-slate-400"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Account Details
            </button>
            {showCompanyTab && (
              <button
                type="button"
                onClick={() => handleTabChange("company")}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${activeTab === "company"
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-600 hover:bg-slate-100"
                  }`}
                aria-current={activeTab === "company" ? "page" : undefined}
              >
                <CompanyIcon className={`h-5 w-5 ${activeTab === "company" ? "text-indigo-600" : "text-slate-400"}`} />
                Company Info
              </button>
            )}
          </nav>
        </div>

        {/* Right content */}
        <div className="flex-1 min-h-0 overflow-auto flex flex-col">
          <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <h2
              id={activeTab === "company" ? "company-info-title" : "account-details-title"}
              className="text-lg font-semibold text-slate-900"
            >
              {activeTab === "company" ? "Company Info" : "Account Details"}
            </h2>
            <div className="flex items-center gap-1">
              {activeTab === "account" && !editing && (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Edit account details"
                >
                  <EditIcon className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[320px] p-6 space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
                {error}
              </div>
            )}

            {activeTab === "account" ? (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                  <div>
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
                      <p className="text-slate-900 py-2">{user.type === "superadmin" ? (user.username ? `${user.username} - Super Admin` : "Super Admin") : user.type === "admin" ? (user.username ? `${user.username} - Admin` : "Admin") : (user.username || "—")}</p>
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>E-Mail</label>
                    {editing ? (
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputBase}
                        placeholder="example@mail.com"
                      />
                    ) : (
                      <p className="text-slate-900 py-2">{user.email || "—"}</p>
                    )}
                  </div>
                  <div>
                    {editing ? (
                      <div className="space-y-4 border-t border-slate-200 pt-4">
                        <div>
                          <label className={labelClass}>Current password</label>
                          <input
                            type="password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            className={inputBase}
                            autoComplete="current-password"
                          />
                        </div>
                        <div>
                          <label className={labelClass}>New password</label>
                          <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className={inputBase}
                            autoComplete="new-password"
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Confirm new password</label>
                          <input
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className={inputBase}
                            autoComplete="new-password"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <label className={labelClass}>Password</label>
                        <p className="text-slate-500 py-2">........</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                  <p className="text-xs font-medium text-amber-700">Credits</p>
                  <p className="mt-1 text-2xl font-semibold text-amber-600">{credits}</p>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                <div>
                  <label className={labelClass}>Company Name</label>
                  <p className="text-slate-900 py-2">{user.companyName?.trim() || "—"}</p>
                </div>
                <div>
                  <label className={labelClass}>Company Admin</label>
                  <p className="text-slate-900 py-2">{user.companyAdminName?.trim() || "—"}</p>
                </div>
                <div>
                  <label className={labelClass}>Admin Email</label>
                  <p className="text-slate-900 py-2 break-all">{user.companyAdminEmail?.trim() || "—"}</p>
                </div>
              </div>
            )}
          </div>

          {activeTab === "account" && editing && (
            <div className="shrink-0 px-6 py-4 border-t border-slate-200 flex justify-end items-center gap-3 bg-slate-50/50">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdate}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {saving ? "Updating..." : "Update"}
              </button>
            </div>
          )}
          {activeTab === "account" && !editing && avatarPreview && (
            <div className="shrink-0 px-6 py-4 border-t border-slate-200 flex justify-end items-center gap-3 bg-slate-50/50">
              <button
                type="button"
                onClick={handleSavePhoto}
                disabled={savingPhoto}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                aria-label="Save photo"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                {savingPhoto ? "Saving..." : "Save"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
