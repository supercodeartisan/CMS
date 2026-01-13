import { useEffect, useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { cmsApi, type Profile, type ProfileVisibility, type User } from "../../api/cmsApi";
import { useNotifications } from "../../context/NotificationContext";
import type { NewProfileModalSaveExtra } from "../profiles/NewProfileModal";
import { formatDateTime } from "../../utils/format";
import { ProfileIcon, IconSearch, IconCalendar, IconChevronDown, IconChevronUp, IconPlus } from "../ui/Icons";
import { TableActionButtons } from "../ui/TableActionButtons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { NewProfileModal } from "../profiles/NewProfileModal";
import { DeleteProfileConfirmModal } from "../profiles/DeleteProfileConfirmModal";

function isValidImageSrc(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const s = url.trim();
  if (s.startsWith("data:image/") && s.includes(",")) return true;
  if (s.startsWith("http://") || s.startsWith("https://")) return true;
  return false;
}

type ProfileRow = {
  id: string;
  userId: string;
  visibility?: ProfileVisibility;
  companyId: string | null;
  companyName: string | null;
  serverId: string | null;
  appId: string | null;
  name: string;
  imageUrl: string | null;
  active: boolean;
  charge: number;
  createdAt: string;
  expiresAt: string | null;
  userEmail: string;
  username: string;
  serverName: string | null;
  appName: string | null;
};

type DateRangeKey = "week" | "month" | "year" | "all";

const DATE_RANGES: { key: DateRangeKey; label: string }[] = [
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
  { key: "all", label: "All" },
];

const DAYS_FOR_RANGE: Record<Exclude<DateRangeKey, "all">, number> = {
  week: 7,
  month: 30,
  year: 365,
};

function getRangeStart(key: DateRangeKey): Date | null {
  if (key === "all") return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - DAYS_FOR_RANGE[key]);
  return d;
}

type AdminProfilesPageProps = {
  user?: User;
  onUserUpdated?: (user: User) => void;
};

export function AdminProfilesPage({ user: _user, onUserUpdated }: AdminProfilesPageProps = {}) {
  const { addNotification } = useNotifications();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [profileSearch, setProfileSearch] = useState("");
  type ProfileSortKey = "name" | "owner" | "visibility" | "company" | "charge" | "status" | "createdAt" | "dueDate";
  const [profileSortKey, setProfileSortKey] = useState<ProfileSortKey>("createdAt");
  const [profileSortDir, setProfileSortDir] = useState<"asc" | "desc">("desc");
  const [viewingProfile, setViewingProfile] = useState<Profile | null>(null);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [profileToDelete, setProfileToDelete] = useState<ProfileRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [clients, setClients] = useState<Array<{ id: string; username: string; email: string }>>([]);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();

  const loadProfiles = useMemo(
    () => () =>
      cmsApi.admin.profiles().then((r) => setProfiles(r.profiles)),
    []
  );

  useEffect(() => {
    loadProfiles().catch((e) => setError(e instanceof Error ? e.message : "Failed to load profiles")).finally(() => setLoading(false));
  }, [loadProfiles]);

  const loadClients = useCallback(() => {
    cmsApi.admin.clients().then((r) => setClients(r.clients.map((c) => ({ id: c.id, username: c.username, email: c.email })))).catch(() => setClients([]));
  }, []);

  useEffect(() => {
    if (showNewModal || editingProfile) loadClients();
  }, [showNewModal, editingProfile, loadClients]);

  const filteredAndSortedProfiles = useMemo(() => {
    const rangeStart = getRangeStart(dateRange);
    let list = profiles;
    if (rangeStart) {
      list = list.filter((p) => new Date(p.createdAt) >= rangeStart);
    }
    const q = profileSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.username ?? "").toLowerCase().includes(q) ||
          (p.visibility === "all" ? "all" : Array.isArray(p.visibility) ? String(p.visibility.length) : "").toLowerCase().includes(q) ||
          (p.userEmail ?? "").toLowerCase().includes(q) ||
          (p.companyName ?? "").toLowerCase().includes(q)
      );
    }
    const dir = profileSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (profileSortKey) {
        case "name":
          cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
          break;
        case "owner":
          cmp = (a.username || a.userEmail).toLowerCase().localeCompare((b.username || b.userEmail).toLowerCase());
          break;
        case "visibility": {
          const va = a.visibility === "all" || (Array.isArray(a.visibility) && a.visibility.length === 0) ? "all" : "custom";
          const vb = b.visibility === "all" || (Array.isArray(b.visibility) && b.visibility.length === 0) ? "all" : "custom";
          cmp = va.localeCompare(vb) || (Array.isArray(a.visibility) && Array.isArray(b.visibility) ? a.visibility.length - b.visibility.length : 0);
          break;
        }
        case "company":
          cmp = (a.companyName ?? "").toLowerCase().localeCompare((b.companyName ?? "").toLowerCase());
          break;
        case "charge":
          cmp = a.charge - b.charge;
          break;
        case "status":
          cmp = (a.active ? 1 : 0) - (b.active ? 1 : 0);
          break;
        case "createdAt":
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case "dueDate":
          cmp = (a.expiresAt ? new Date(a.expiresAt).getTime() : 0) - (b.expiresAt ? new Date(b.expiresAt).getTime() : 0);
          break;
      }
      return dir * cmp;
    });
  }, [profiles, dateRange, profileSearch, profileSortKey, profileSortDir]);

  function toggleProfileSort(key: ProfileSortKey) {
    setProfileSortKey(key);
    setProfileSortDir((d) => (profileSortKey === key && d === "asc" ? "desc" : "asc"));
  }

  const formatDate = (s: string) => formatDateTime(s);

  const handleSave = async (payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: ProfileVisibility }, extra?: NewProfileModalSaveExtra) => {
    setSaving(true);
    try {
      if (editingProfile) {
        await cmsApi.admin.updateProfile(editingProfile.id, {
          ...payload,
          ...(extra?.userId !== undefined ? { userId: extra.userId } : {}),
        });
        setEditingProfile(null);
        setShowNewModal(false);
      } else if (extra?.userId) {
        await cmsApi.admin.createProfile(extra.userId, payload);
        setShowNewModal(false);
      }
      await loadProfiles();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!profileToDelete) return;
    setDeleting(true);
    try {
      const res = await cmsApi.admin.deleteProfile(profileToDelete.id);
      if (res?.refundCredits && res.refundCredits > 0) {
        if (res.refundedToCurrentUser) {
          const data = await cmsApi.auth.me();
          if (data?.user) onUserUpdated?.(data.user);
        }
        const message =
          res.refundedToCurrentUser
            ? `${res.refundCredits} credits refunded to your account.`
            : `${res.refundCredits} credits refunded to profile owner.`;
        addNotification({ title: "Profile deleted", message, type: "success" });
      }
      setProfileToDelete(null);
      await loadProfiles();
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (loading) showGlobalLoader("Loading profiles");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  if (loading) {
    return <div className="flex-1 min-h-0" aria-busy="true" />;
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <ProfileIcon className="w-7 h-7 text-slate-600" />
          <h1 className="text-2xl font-semibold text-slate-800">Profiles</h1>
        </div>
        <div className="flex-1 flex justify-center min-w-0 px-2">
          <div className="relative w-full max-w-xs">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              id="profile-search"
              type="search"
              placeholder="Search profiles…"
              value={profileSearch}
              onChange={(e) => setProfileSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              aria-label="Search profiles"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative min-w-[7rem]">
            <IconCalendar className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <select
              id="date-range-select"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-800 shadow-sm appearance-none focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              style={{
                backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E\")",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "right 0.5rem center",
                backgroundSize: "1.25rem 1.25rem",
              }}
              aria-label="Date range"
            >
              {DATE_RANGES.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => { setEditingProfile(null); setShowNewModal(true); }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
          >
            <IconPlus className="h-4 w-4" />
            New profile
          </button>
        </div>
      </div>
      <p className="text-slate-600 text-sm">
      </p>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-2 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider w-[72px] min-w-[72px]">
                  Image
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("name")} className="inline-flex items-center gap-1 group">
                    Profile
                    {profileSortKey === "name" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("owner")} className="inline-flex items-center gap-1 group">
                    Owner
                    {profileSortKey === "owner" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("visibility")} className="inline-flex items-center gap-1 group">
                    Visibility
                    {profileSortKey === "visibility" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("company")} className="inline-flex items-center gap-1 group">
                    Company
                    {profileSortKey === "company" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("charge")} className="inline-flex items-center gap-1 group">
                    Charge
                    {profileSortKey === "charge" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("createdAt")} className="inline-flex items-center gap-1 group">
                    Created
                    {profileSortKey === "createdAt" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("dueDate")} className="inline-flex items-center gap-1 group">
                    Due date
                    {profileSortKey === "dueDate" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <button type="button" onClick={() => toggleProfileSort("status")} className="inline-flex items-center gap-1 group">
                    Status
                    {profileSortKey === "status" ? (profileSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />) : <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>}
                  </button>
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredAndSortedProfiles.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    {profiles.length === 0 ? "No profiles yet." : "No profiles match your search or date range."}
                  </td>
                </tr>
              ) : (
                filteredAndSortedProfiles.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-2 py-3 align-middle">
                      <div
                        className="flex items-center justify-center w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0 border-2 border-slate-200"
                        aria-hidden
                      >
                        {isValidImageSrc(p.imageUrl) ? (
                          <img
                            src={p.imageUrl!}
                            alt=""
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                              const fallback = e.currentTarget.nextElementSibling;
                              if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                            }}
                          />
                        ) : null}
                        <span className={`text-slate-400 text-lg font-semibold ${isValidImageSrc(p.imageUrl) ? "hidden" : ""}`}>
                          {p.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{p.username || p.userEmail}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          p.visibility === "all" || (Array.isArray(p.visibility) && p.visibility.length === 0) ? "bg-sky-100 text-sky-800" : "bg-violet-100 text-violet-800"
                        }`}
                      >
                        {p.visibility === "all" || (Array.isArray(p.visibility) && p.visibility.length === 0) ? "All" : `Custom (${Array.isArray(p.visibility) ? p.visibility.length : 0})`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">{p.companyName ?? "—"}</td>
                    <td className="px-4 py-3 text-sm text-left text-slate-700">{p.charge}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{formatDate(p.createdAt)}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{p.expiresAt ? formatDate(p.expiresAt) : "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${p.active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"
                          }`}
                      >
                        {p.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center">
                      <TableActionButtons
                        onView={() => cmsApi.admin.getProfile(p.id).then(setViewingProfile).catch(() => {})}
                        onEdit={() => cmsApi.admin.getProfile(p.id).then((profile) => { setEditingProfile(profile); setShowNewModal(true); }).catch(() => {})}
                        onDelete={() => setProfileToDelete(p)}
                        viewLabel={`View image for ${p.name}`}
                        editLabel={`Edit ${p.name}`}
                        deleteLabel={`Delete ${p.name}`}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <NewProfileModal
        show={showNewModal}
        editing={editingProfile}
        userCredits={999}
        onClose={() => { setShowNewModal(false); setEditingProfile(null); }}
        onSave={handleSave}
        isSaving={saving}
        clients={clients}
        canChangeVisibility={true}
      />

      {viewingProfile && createPortal(
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center"
          onClick={() => setViewingProfile(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-view-image-title"
        >
          <div className="absolute inset-0 bg-black/60" aria-hidden />
          <div
            className="relative z-10 mx-3 sm:mx-6 flex flex-col w-full max-w-[560px] h-[80vh] max-h-[90vh] rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between shrink-0 px-4 py-3 border-b border-slate-200 bg-white">
              <h2 id="admin-view-image-title" className="text-lg font-bold text-slate-900 truncate pr-10">
                {viewingProfile.name}
              </h2>
              <button
                type="button"
                onClick={() => setViewingProfile(null)}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="relative flex-1 min-h-0 w-full bg-slate-50 overflow-hidden">
              {isValidImageSrc(viewingProfile.imageUrl) ? (
                <img
                  src={viewingProfile.imageUrl!}
                  alt={viewingProfile.name}
                  className="w-full h-full object-contain object-center"
                />
              ) : (
                <p className="text-slate-500 absolute inset-0 flex items-center justify-center">No image</p>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      <DeleteProfileConfirmModal
        profile={profileToDelete ? { id: profileToDelete.id, name: profileToDelete.name, userId: profileToDelete.userId, companyId: (profileToDelete as { companyId?: string | null }).companyId ?? null, imageUrl: null, model: null, active: profileToDelete.active, charge: profileToDelete.charge, createdAt: profileToDelete.createdAt, nextPaymentAt: profileToDelete.expiresAt } : null}
        onClose={() => setProfileToDelete(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={deleting}
        removeFromApp={false}
      />
    </div>
  );
}
