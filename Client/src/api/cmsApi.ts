// Use explicit API URL in production (e.g. VITE_API_URL); relative /api only works behind a proxy (e.g. Vite dev or nginx).
const API_BASE =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL)
    ? import.meta.env.VITE_API_URL.replace(/\/$/, "") + "/api"
    : "/api";

/** Resolve relative avatar URL to absolute so it works when frontend and API are on different origins (e.g. production). */
export function getResolvedAvatarUrl(avatarUrl: string | null | undefined): string | null {
  const raw = avatarUrl?.trim();
  if (!raw) return null;
  const trimmed = raw.replace(/[\s\r\n]+/g, "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      new URL(trimmed);
      return trimmed;
    } catch {
      return null;
    }
  }
  try {
    const apiOrigin =
      typeof API_BASE === "string" && API_BASE.startsWith("http")
        ? new URL(API_BASE).origin
        : typeof window !== "undefined"
          ? window.location.origin
          : "";
    const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const full = `${apiOrigin}${path}`;
    new URL(full);
    return full;
  } catch {
    return null;
  }
}

function toReadableApiError(message: string): string {
  const normalized = String(message || "").trim();
  if (!normalized) return "Request failed.";

  if (normalized.toLowerCase().startsWith("upload_source failed:")) {
    return "Unable to process the uploaded image right now. Please try again.";
  }

  if (normalized.toLowerCase() === "fetch failed") {
    return "Unable to reach the server. Please check your connection and try again.";
  }

  return normalized;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trimStart().toLowerCase().startsWith("<!doctype") || text.trimStart().toLowerCase().startsWith("<html")) {
      throw new Error(
        "Server returned an HTML page instead of JSON. The API may be unreachable (wrong URL, backend not running, or proxy misconfigured). Set VITE_API_URL to your API server URL when not using a proxy."
      );
    }
    throw new Error("Server response was not JSON.");
  }
  return (await res.json()) as T;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "include", // must match server CORS credentials: true
    ...options,
  });
  if (!res.ok) {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent("cms-unauthorized"));
    }
    let message = "Request failed";
    try {
      const data = await parseJsonOrThrow<{ message?: string; detail?: string }>(res);
      const detail = typeof data?.detail === "string" ? data.detail.trim() : "";
      const summary = typeof data?.message === "string" ? data.message : "";
      message = detail || summary || message;
    } catch (e) {
      if (e instanceof Error && e.message.includes("HTML page")) message = e.message;
    }
    throw new Error(toReadableApiError(message));
  }
  return parseJsonOrThrow<T>(res);
}

export type User = {
  id: string;
  email: string;
  username: string;
  credits?: number;
  avatarUrl?: string | null;
  type?: "admin" | "customer" | "superadmin";
  companyName?: string | null;
  companyAdminName?: string | null;
  companyAdminEmail?: string | null;
};
export type Server = {
  id: string;
  userId: string;
  name: string;
  serialNumber: string;
  licenseNumber?: string | null;
  licensed: boolean;
  createdAt: string;
  appCount?: number;
  profileCount?: number;
};

export type App = {
  id: string;
  userId: string;
  serverId: string | null;
  name: string;
  serialNumber: string;
  licenseNumber?: string | null;
  licensed: boolean;
  createdAt: string;
  profileCount?: number;
  username?: string;
  userEmail?: string;
};
/** "all" = visible to all team; string[] = visible to those user IDs (owner always included when saving). */
export type ProfileVisibility = "all" | string[];

export type Profile = {
  id: string;
  userId: string;
  ownerUsername?: string | null;
  ownerEmail?: string | null;
  visibility?: ProfileVisibility;
  companyId: string | null;
  companyName?: string | null;
  name: string;
  imageUrl: string | null;
  model: string | null;
  active: boolean;
  charge: number;
  createdAt: string;
  nextPaymentAt: string | null;
};

export const cmsApi = {
  auth: {
    signup: (
      email: string,
      username: string,
      password: string,
      companyName: string,
      userType: "admin" | "customer",
      inviteCode?: string
    ) =>
      request<{ user?: User; pendingApproval?: boolean; message?: string }>("/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          username: username.trim(),
          password,
          companyName: companyName.trim(),
          ...(inviteCode?.trim() ? { inviteCode: inviteCode.trim().replace(/\s/g, "") } : {}),
          userType,
        }),
      }),
    login: (username: string, password: string) =>
      request<{ user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password }),
      }),
    me: () => request<{ user: User }>("/auth/me"),
    /** Current user's company members (including company admin) for profile owner selector. */
    companyMembers: () =>
      request<{
        members: Array<{ id: string; username: string; email: string; isAdmin?: boolean }>;
      }>("/auth/company-members"),
    updateMe: (payload: { username?: string; email?: string; currentPassword?: string; newPassword?: string; avatar?: string | null }) =>
      request<{ user: User }>("/auth/me", { method: "PATCH", body: JSON.stringify(payload) }),
    updateAvatar: (avatarDataUrl: string) =>
      request<{ user: User }>("/auth/me", { method: "PATCH", body: JSON.stringify({ avatar: avatarDataUrl }) }),
    deleteAvatar: () =>
      request<{ user: User }>("/auth/me", { method: "PATCH", body: JSON.stringify({ avatar: null }) }),
    logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST", body: "{}" }),
    /** Public: list active company names for signup form selector. */
    listCompanies: () =>
      request<{ companies: Array<{ id: string; name: string }> }>("/auth/companies"),
    /** Public: validate invite code and get company (for client signup). Returns { exists, companyId?, companyName? }. */
    companyByCode: (code: string) =>
      request<{ exists: boolean; companyId?: string; companyName?: string | null; alreadyRegistered?: boolean }>(
        `/auth/company-by-code?code=${encodeURIComponent(code.trim().replace(/\s/g, ""))}`
      ),
    /** Public: check if a company name exists and is active (for signup form). */
    checkCompany: (name: string) =>
      request<{ exists: boolean; active: boolean }>(`/auth/check-company?name=${encodeURIComponent(name.trim())}`),
    /** Public: request a new company and admin account (inserts company_requests; superadmin approves to create both). */
    registerCompany: (companyName: string, adminName: string, adminEmail: string, password: string) =>
      request<{ message: string; requestId: string }>("/auth/register-company", {
        method: "POST",
        body: JSON.stringify({
          companyName: companyName.trim(),
          adminName: adminName.trim(),
          adminEmail: adminEmail.trim(),
          password,
        }),
      }),
  },
  servers: {
    list: () => request<{ servers: Server[] }>("/servers"),
    create: (payload: { name: string; serialNumber: string }) =>
      request<Server>("/servers", { method: "POST", body: JSON.stringify(payload) }),
    update: (id: string, payload: { name: string; serialNumber: string; licenseNumber?: string | null; licensed?: boolean }) =>
      request<Server>(`/servers/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    delete: (id: string) => request<{ ok: boolean }>(`/servers/${id}`, { method: "DELETE" }),
  },
  apps: {
    list: () => request<{ apps: App[] }>("/apps"),
    create: (payload: { name?: string; serialNumber: string; serverId?: string | null; userId?: string }) =>
      request<App>("/apps", { method: "POST", body: JSON.stringify(payload) }),
    update: (id: string, payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; licensed?: boolean; serverId?: string | null; userId?: string }) =>
      request<App>(`/apps/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    delete: (id: string) => request<{ ok: boolean }>(`/apps/${id}`, { method: "DELETE" }),
    addProfiles: (id: string, profileIds: string[]) =>
      request<App>(`/apps/${id}/profiles`, { method: "POST", body: JSON.stringify({ profileIds }) }),
    removeProfile: (appId: string, profileId: string) =>
      request<{ ok: boolean }>(`/apps/${appId}/profiles/${profileId}`, { method: "DELETE" }),
  },
  profiles: {
    list: (opts?: { serverId?: string | null; appId?: string | null }) => {
      const params = new URLSearchParams();
      if (opts?.serverId) params.set("serverId", opts.serverId);
      if (opts?.appId) params.set("appId", opts.appId);
      const q = params.toString();
      return request<{ profiles: Profile[] }>(q ? `/profiles?${q}` : "/profiles");
    },
    /** Create profile. When creating with a new image, include sourcePhotoBase64 (data URL or base64) so the backend can call FastAPI to fetch the face model. */
    create: (payload: { name: string; imageUrl?: string | null; model?: string | null; sourcePhotoBase64?: string | null; active?: boolean; charge?: number; visibility?: ProfileVisibility; serverId?: string | null; appId?: string | null }) =>
      request<Profile>("/profiles", { method: "POST", body: JSON.stringify(payload) }),
    update: (id: string, payload: { name?: string; imageUrl?: string | null; model?: string | null; active?: boolean; charge?: number; visibility?: ProfileVisibility }) =>
      request<Profile>(`/profiles/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    delete: (id: string) =>
      request<{ ok: boolean; refundCredits?: number; refundedToCurrentUser?: boolean }>(`/profiles/${id}`, {
        method: "DELETE",
      }),
    /** Charge (renew) profile with credits. Returns updated profile. Throws with message if insufficient credits (402). */
    charge: (id: string) => request<Profile>(`/profiles/${id}/charge`, { method: "POST", body: "{}" }),
  },
  payments: {
    /** Create a NOWPayments payment. Returns paymentDetails (pay_address, pay_amount, pay_currency) for in-app charge page. */
    createNowPayments: (payload: { price_amount: number; price_currency?: string; pay_currency?: string }) =>
      request<{
        paymentUrl: string | null;
        paymentDetails: {
          payment_id: string | number;
          pay_address: string;
          pay_amount: number;
          pay_currency: string;
          price_amount: number;
          price_currency: string;
          order_id: string;
        };
      }>("/payments/nowpayments-create", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },
  admin: {
    dashboard: () =>
      request<{
        totalClients: number;
        totalTeams: number;
        totalApps: number;
        totalServices: number;
        totalProfiles: number;
        activeProfiles: number;
        inactiveProfiles: number;
        liveServersCount: number;
        newServers: number;
        newProfiles: number;
      }>("/admin/dashboard"),
    dashboardSeries: () =>
      request<{
        clients: { month: Array<{ period: string; label: string; count: number }>; week: Array<{ period: string; label: string; count: number }> };
        servers: { month: Array<{ period: string; label: string; count: number }>; week: Array<{ period: string; label: string; count: number }> };
        apps: { month: Array<{ period: string; label: string; count: number }>; week: Array<{ period: string; label: string; count: number }> };
        profiles: { month: Array<{ period: string; label: string; count: number }>; week: Array<{ period: string; label: string; count: number }> };
      }>("/admin/dashboard/series"),
    clients: () =>
      request<{
        clients: Array<{
          id: string;
          email: string;
          username: string;
          companyId?: string | null;
          companyName?: string | null;
          credits: number;
          createdAt: string;
          userType: "admin" | "customer";
          status?: "active" | "pending";
          serverCount: number;
          profileCount: number;
        }>;
      }>("/admin/clients"),
    updateClient: (id: string, payload: { credits?: number; username?: string; email?: string; userType?: "admin" | "customer"; status?: "active" | "pending"; companyId?: string | null }) =>
      request<{
        client: {
          id: string;
          email: string;
          username: string;
          credits: number;
          createdAt: string;
          userType: "admin" | "customer";
          status?: "active" | "pending";
          companyId?: string | null;
          companyName?: string | null;
          serverCount: number;
          profileCount: number;
        };
      }>(`/admin/clients/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    deleteClient: (id: string) =>
      request<{ ok: boolean }>(`/admin/clients/${id}`, { method: "DELETE" }),
    servers: () =>
      request<{
        servers: Array<{
          id: string;
          userId: string;
          name: string;
          serialNumber: string;
          licenseNumber: string | null;
          licensed: boolean;
          createdAt: string;
          userEmail: string;
          username: string;
          appCount: number;
          profileCount: number;
        }>;
      }>("/admin/servers"),
    apps: () =>
      request<{
        apps: Array<{
          id: string;
          userId: string;
          companyId: string | null;
          serverId: string | null;
          name: string;
          serialNumber: string;
          licenseNumber: string | null;
          licensed: boolean;
          createdAt: string;
          userEmail: string;
          username: string;
          serverName: string | null;
          profileCount: number;
        }>;
      }>("/admin/apps"),
    createApp: (userId: string, payload: { name?: string; serialNumber: string; serverId?: string | null }) =>
      request<{
        id: string;
        userId: string;
        serverId: string | null;
        name: string;
        serialNumber: string;
        licenseNumber: string | null;
        licensed: boolean;
        createdAt: string;
        profileCount: number;
      }>("/admin/apps", { method: "POST", body: JSON.stringify({ userId, ...payload }) }),
    updateApp: (id: string, payload: { name?: string; serialNumber?: string; licenseNumber?: string | null; licensed?: boolean; serverId?: string | null }) =>
      request<{
        id: string;
        userId: string;
        serverId: string | null;
        name: string;
        serialNumber: string;
        licenseNumber: string | null;
        licensed: boolean;
        createdAt: string;
        profileCount: number;
      }>(`/admin/apps/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    deleteApp: (id: string) =>
      request<{ ok: boolean }>(`/admin/apps/${id}`, { method: "DELETE" }),
    addProfilesToApp: (appId: string, profileIds: string[]) =>
      request<App>(`/admin/apps/${appId}/profiles`, { method: "POST", body: JSON.stringify({ profileIds }) }),
    createProfile: (userId: string, payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active?: boolean; charge?: number; visibility?: ProfileVisibility }) =>
      request<Profile>("/admin/profiles", { method: "POST", body: JSON.stringify({ userId, ...payload }) }),
    profiles: () =>
      request<{
        profiles: Array<{
          id: string;
          userId: string;
          companyId: string | null;
          companyName: string | null;
          serverId: string | null;
          appId: string | null;
          name: string;
          imageUrl: string | null;
          active: boolean;
          charge: number;
          visibility?: ProfileVisibility;
          createdAt: string;
          expiresAt: string | null;
          userEmail: string;
          username: string;
          serverName: string | null;
          appName: string | null;
        }>;
      }>("/admin/profiles"),
    getProfile: (id: string) => request<Profile>(`/admin/profiles/${id}`),
    updateProfile: (id: string, payload: { name?: string; imageUrl?: string | null; active?: boolean; charge?: number; visibility?: ProfileVisibility; userId?: string }) =>
      request<Profile>(`/admin/profiles/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    deleteProfile: (id: string) =>
      request<{ ok: boolean; refundCredits?: number; refundedToCurrentUser?: boolean }>(
        `/admin/profiles/${id}`,
        { method: "DELETE" }
      ),
    /** Unlink profile from app (set app_id to null); does not delete the profile */
    removeProfileFromApp: (appId: string, profileId: string) =>
      request<{ ok: boolean }>(`/admin/apps/${appId}/profiles/${profileId}`, { method: "DELETE" }),
    companies: () =>
      request<{
        companies: Array<{
          id: string;
          name: string;
          adminName: string;
          adminEmail: string;
          active: boolean;
          inviteCode: string | null;
          createdAt: string;
          memberCount: number;
        }>;
      }>("/admin/companies"),
    createCompany: (name: string) =>
      request<{
        id: string;
        name: string;
        adminName: string;
        adminEmail: string;
        active: boolean;
        inviteCode: string | null;
        createdAt: string;
        memberCount: number;
      }>("/admin/companies", { method: "POST", body: JSON.stringify({ name: name.trim() }) }),
    companyPendingUsers: () =>
      request<{
        users: Array<{
          id: string;
          companyId: string | null;
          companyName: string;
          username: string;
          email: string;
          credits: number;
          status: string;
          userType: "admin" | "customer";
          createdAt: string;
        }>;
      }>("/admin/company-pending-users"),
    approveCompanyPendingUser: (id: string) =>
      request<{
        user: {
          id: string;
          companyId: string | null;
          companyName: string;
          username: string;
          email: string;
          status: string;
          userType: "admin" | "customer";
          createdAt: string;
        };
      }>(`/admin/company-pending-users/${id}/approve`, { method: "POST", body: "{}" }),
    rejectCompanyPendingUser: (id: string) =>
      request<{ ok: boolean }>(`/admin/company-pending-users/${id}/reject`, { method: "POST", body: "{}" }),
    updateCompany: (id: string, payload: { name?: string; adminName?: string; adminEmail?: string; active?: boolean; shuffleCode?: boolean }) =>
      request<{
        id: string;
        name: string;
        adminName: string;
        adminEmail: string;
        active: boolean;
        inviteCode: string | null;
        createdAt: string;
        memberCount: number;
      }>(`/admin/companies/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    deleteCompany: (id: string) =>
      request<{ ok: boolean }>(`/admin/companies/${id}`, { method: "DELETE" }),
    companyMembers: (companyId: string) =>
      request<{
        companyId: string;
        companyName: string;
        members: Array<{
          id: string;
          email: string;
          username: string;
          credits: number;
          userType: "admin" | "customer";
          status: "active" | "pending";
          createdAt: string;
        }>;
      }>(`/admin/companies/${companyId}/members`),
    /** Create a new account (customer) in the current admin's company. Optional companyId for superadmin. */
    createCompanyMember: (payload: { username: string; email: string; password: string; companyId?: string }) =>
      request<{
        user: {
          id: string;
          email: string;
          username: string;
          credits: number;
          userType: "admin" | "customer";
          status: string;
          companyId: string | null;
          companyName: string | null;
          createdAt: string;
        };
      }>("/admin/company-members", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    chargeCompanyMemberCredits: (memberId: string, amount: number) =>
      request<{
        ok: boolean;
        amount: number;
        actorCredits: number;
        member: {
          id: string;
          username: string;
          credits: number;
        };
      }>(`/admin/company-members/${memberId}/charge-credits`, {
        method: "POST",
        body: JSON.stringify({ amount }),
      }),
    fundCompanyMemberCredits: (memberId: string, amount: number) =>
      request<{
        ok: boolean;
        amount: number;
        actorCredits: number;
        member: {
          id: string;
          username: string;
          credits: number;
        };
      }>(`/admin/company-members/${memberId}/fund-credits`, {
        method: "POST",
        body: JSON.stringify({ amount }),
      }),
    notifications: () =>
      request<{
        notifications: Array<{
          id: string;
          type: string;
          title: string;
          message: string;
          createdAt: string;
          meta: Record<string, unknown> | null;
        }>;
      }>("/admin/notifications"),
    markNotificationRead: (id: string) =>
      request<{ ok: boolean }>(`/admin/notifications/${id}/read`, { method: "PATCH" }),
  },
};
