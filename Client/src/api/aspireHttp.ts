import type { Event, Entry, WinnerMeta, ActivityItem } from "../global.d.ts";

const API_BASE = "/api"; // Adjust if Laravel is mounted elsewhere

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    credentials: "include", // must match server CORS credentials: true
    ...options,
  });

  if (!res.ok) {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent("aspire-unauthorized"));
    }
    let message = "Request failed";
    try {
      const data = await res.json();
      if (typeof data?.message === "string") message = data.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const aspireHttp = {
  auth: {
    login: (username: string, password: string) =>
      request<any>("/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
    logout: () =>
      request<void>("/logout", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    changePassword: (params: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
      request<void>("/password/change", {
        method: "POST",
        body: JSON.stringify({
          current_password: params.currentPassword,
          password: params.newPassword,
          password_confirmation: params.confirmPassword,
        }),
      }),
    me: () => request<any>("/me"),
    joinedEvents: () => request<{ eventIds: string[] }>("/me/joined-events"),
  },
  events: {
    list: (minimal?: boolean) =>
      request<{
        events: Event[];
        eventEntryCounts: Record<string, number>;
        eventLatestWinnerMeta: Record<string, WinnerMeta | null>;
        winnerEntriesByEventId: Record<string, Entry>;
        latestDrawWinnerEntry: Entry | null;
      }>(`/events${minimal ? "?minimal=1" : ""}`),
    /** Events with winnerName for datatable display. */
    datatable: () =>
      request<{
        events: (Event & { winnerName?: string | null })[];
        eventEntryCounts: Record<string, number>;
      }>("/events/datatable"),
    detail: (eventId: string) =>
      request<{
        entries: Entry[];
        activity: ActivityItem[];
        winners: WinnerMeta[];
        latestWinnerMeta: WinnerMeta | null;
        latestWinnerEntry: Entry | null;
      }>(`/events/${eventId}/detail`),
    create: (payload: { name: string; slug?: string; description?: string; location?: string; scheduledAt?: string; endsAt?: string }) =>
      request<Event>("/events", { method: "POST", body: JSON.stringify(payload) }),
    getBySlug: (slug: string) =>
      request<Event>(`/events/by-slug/${encodeURIComponent(slug)}`),
    update: (eventId: string, payload: { name: string; slug?: string; description?: string; location?: string; scheduledAt?: string; endsAt?: string; status?: "active" | "inactive" }) =>
      request<Event>(`/events/${eventId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (eventId: string) =>
      request<boolean>(`/events/${eventId}`, {
        method: "DELETE",
      }),
  },
  activity: {
    list: (eventId: string, limit?: number) =>
      request<ActivityItem[]>(`/events/${eventId}/activity${limit ? `?limit=${limit}` : ""}`),
  },
  entries: {
    list: (eventId: string) => request<Entry[]>(`/events/${eventId}/entries`),
    searchEmails: (q: string) =>
      request<Array<{ email: string; companyName: string; contactName: string; phone: string }>>(
        `/entries/search?q=${encodeURIComponent(q)}`
      ),
    lookup: (email: string) =>
      request<{ companyName: string; contactName: string; phone: string; email: string }>(
        `/entries/lookup?email=${encodeURIComponent(email)}`
      ).catch(() => null),
    add: (entry: Entry) =>
      request<boolean>(`/events/${entry.eventId}/entries`, {
        method: "POST",
        body: JSON.stringify(entry),
      }),
    addBySlug: (
      slug: string,
      data: {
        companyName: string;
        contactName: string;
        phone: string;
        email: string;
        status?: "active" | "inactive";
        consent?: string;
      }
    ) =>
      request<boolean>(`/events/by-slug/${encodeURIComponent(slug)}/entries`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (entry: Entry) =>
      request<boolean>(`/entries/${entry.id}`, {
        method: "PUT",
        body: JSON.stringify(entry),
      }),
    remove: (id: string) =>
      request<boolean>(`/entries/${id}`, {
        method: "DELETE",
      }),
    clear: (eventId: string) =>
      request<boolean>(`/events/${eventId}/entries/clear`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
  },
  winner: {
    latest: (eventId: string) => request<WinnerMeta | null>(`/events/${eventId}/winner/latest`),
    save: (eventId: string, entryId: string) =>
      request<WinnerMeta>(`/events/${eventId}/winner`, {
        method: "POST",
        body: JSON.stringify({ entryId }),
      }),
  },
  winners: {
    list: (eventId: string) => request<WinnerMeta[]>(`/events/${eventId}/winners`),
  },
};

