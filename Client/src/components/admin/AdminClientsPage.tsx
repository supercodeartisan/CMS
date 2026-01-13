import { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { cmsApi } from "../../api/cmsApi";
import { formatDate, formatDateTime } from "../../utils/format";
import { IconUsers, IconPencil, IconTrash, IconChevronDown, IconChevronUp, IconSearch, IconArrowLeft, IconCalendar, IconPlus, IconEye, IconEyeSlash, IconCharge } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { useNotifications } from "../../context/NotificationContext";

function StatusBadge({ status }: { status: "Active" | "Licensed" | "Pending" | "Inactive" }) {
  const styles: Record<string, string> = {
    Active: "bg-emerald-100 text-emerald-800 border border-emerald-200",
    Licensed: "bg-sky-100 text-sky-800 border border-sky-200",
    Pending: "bg-amber-100 text-amber-800 border border-amber-200",
    Inactive: "bg-slate-100 text-slate-600 border border-slate-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status] ?? styles.Pending}`}>
      {status}
    </span>
  );
}

type Client = {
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
};

type CompanyOption = {
  id: string;
  name: string;
};

type ServerRow = {
  id: string;
  userId: string;
  name: string;
  serialNumber: string;
  licenseNumber?: string | null;
  licensed: boolean;
  createdAt: string;
  userEmail: string;
  username: string;
  appCount: number;
  profileCount: number;
};

type AppRow = {
  id: string;
  userId: string;
  serverId: string | null;
  name: string;
  serialNumber: string;
  licenseNumber?: string | null;
  licensed: boolean;
  createdAt: string;
  userEmail: string;
  username: string;
  serverName: string | null;
  profileCount: number;
};

type ProfileRow = {
  id: string;
  userId: string;
  serverId: string | null;
  appId: string | null;
  name: string;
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

type StatusFilterKey = "all" | "active" | "pending";
const STATUS_FILTERS: { key: StatusFilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "pending", label: "Pending" },
];

const DAYS_FOR_RANGE: Record<Exclude<DateRangeKey, "all">, number> = {
  week: 7,
  month: 30,
  year: 365,
};
const ADMIN_CLIENTS_REFRESH_MS = 30_000;

function getRangeStart(key: DateRangeKey): Date | null {
  if (key === "all") return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - DAYS_FOR_RANGE[key]);
  return d;
}

export function AdminClientsPage() {
  const location = useLocation();
  const [clients, setClients] = useState<Client[]>([]);
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [editCredits, setEditCredits] = useState("");
  const [editUserType, setEditUserType] = useState<"admin" | "customer">("customer");
  const [editStatus, setEditStatus] = useState<"active" | "pending">("active");
  const [editCompanyId, setEditCompanyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [clientToCharge, setClientToCharge] = useState<Client | null>(null);
  const [chargeAmount, setChargeAmount] = useState("50");
  const [chargingClient, setChargingClient] = useState(false);
  const [chargeClientError, setChargeClientError] = useState<string | null>(null);
  const [clientSearch, setClientSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>("all");
  type ClientSortKey = "username" | "email" | "credits" | "userType" | "createdAt";
  const [clientSortKey, setClientSortKey] = useState<ClientSortKey>("username");
  const [clientSortDir, setClientSortDir] = useState<"asc" | "desc">("asc");

  const DEFAULT_NEW_CLIENT_PASSWORD = "FB@2026!";
  const [showNewClientModal, setShowNewClientModal] = useState(false);
  const [newClientUsername, setNewClientUsername] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientPassword, setNewClientPassword] = useState(DEFAULT_NEW_CLIENT_PASSWORD);
  const [newClientCompanyId, setNewClientCompanyId] = useState("");
  const [showNewClientPassword, setShowNewClientPassword] = useState(false);
  const [creatingNewClient, setCreatingNewClient] = useState(false);
  const [newClientError, setNewClientError] = useState<string | null>(null);

  const { addNotification } = useNotifications();

  useEffect(() => {
    let cancelled = false;
    const loadData = async (isInitial: boolean) => {
      try {
        const [clientsRes, serversRes, appsRes, profilesRes, companiesRes] = await Promise.all([
          cmsApi.admin.clients(),
          cmsApi.admin.servers(),
          cmsApi.admin.apps(),
          cmsApi.admin.profiles(),
          cmsApi.admin.companies(),
        ]);
        if (cancelled) return;
        setClients(clientsRes.clients);
        setServers(serversRes.servers);
        setApps(appsRes.apps);
        setProfiles(profilesRes.profiles);
        setCompanies(companiesRes.companies.map((c) => ({ id: c.id, name: c.name })));
        setError(null);
      } catch (e) {
        if (!cancelled && isInitial) {
          setError(e instanceof Error ? e.message : "Failed to load data");
        }
      } finally {
        if (!cancelled && isInitial) setLoading(false);
      }
    };
    loadData(true);
    const timer = window.setInterval(() => {
      loadData(false);
    }, ADMIN_CLIENTS_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const state = location.state as { selectedClientId?: string } | null;
    const id = state?.selectedClientId;
    if (id && clients.some((c) => c.id === id)) {
      setSelectedClientId(id);
    }
  }, [location.state, clients]);

  const serversByUserId = useMemo(() => {
    const map = new Map<string, ServerRow[]>();
    for (const s of servers) {
      const list = map.get(s.userId) ?? [];
      list.push(s);
      map.set(s.userId, list);
    }
    return map;
  }, [servers]);

  const filteredAndSortedClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const rangeStart = getRangeStart(dateRange);
    let list = clients;
    if (q) {
      list = list.filter(
        (c) =>
          c.username.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
      );
    }
    if (rangeStart) {
      list = list.filter((c) => new Date(c.createdAt) >= rangeStart);
    }
    if (statusFilter !== "all") {
      const status = statusFilter;
      list = list.filter((c) => (c.status ?? "active") === status);
    }
    const dir = clientSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let va: string | number;
      let vb: string | number;
      switch (clientSortKey) {
        case "username":
          va = a.username.toLowerCase();
          vb = b.username.toLowerCase();
          break;
        case "email":
          va = a.email.toLowerCase();
          vb = b.email.toLowerCase();
          break;
        case "credits":
          va = a.credits;
          vb = b.credits;
          break;
        case "userType":
          va = a.userType;
          vb = b.userType;
          break;
        case "createdAt":
          va = new Date(a.createdAt).getTime();
          vb = new Date(b.createdAt).getTime();
          break;
        default:
          return 0;
      }
      if (typeof va === "string" && typeof vb === "string") {
        return dir * (va.localeCompare(vb));
      }
      return dir * (Number(va) - Number(vb));
    });
  }, [clients, clientSearch, dateRange, statusFilter, clientSortKey, clientSortDir]);

  function toggleClientSort(key: ClientSortKey) {
    setClientSortKey(key);
    setClientSortDir((d) => (clientSortKey === key && d === "asc" ? "desc" : "asc"));
  }

  function openEdit(client: Client) {
    setEditClient(client);
    setEditCredits(String(client.credits));
    setEditUserType(client.userType ?? "customer");
    setEditStatus((client.status ?? "active") === "pending" ? "pending" : "active");
    setEditCompanyId(client.companyId ?? null);
    setEditError(null);
  }

  function closeEdit() {
    setEditClient(null);
    setEditError(null);
  }

  function openChargeClient(client: Client) {
    setClientToCharge(client);
    setChargeAmount("50");
    setChargeClientError(null);
  }

  async function handleChargeClientSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientToCharge) return;
    const amount = Number(chargeAmount);
    if (!Number.isInteger(amount) || amount <= 0) {
      setChargeClientError("Enter a valid whole number greater than 0.");
      return;
    }
    setChargeClientError(null);
    setChargingClient(true);
    try {
      const newCredits = clientToCharge.credits + amount;
      const { client: updated } = await cmsApi.admin.updateClient(clientToCharge.id, { credits: newCredits });
      setClients((prev) => prev.map((c) => (c.id === updated.id ? { ...c, credits: updated.credits } : c)));
      addNotification({
        title: "Credits charged",
        message: `${amount} credit${amount === 1 ? "" : "s"} added to ${clientToCharge.username}.`,
        type: "success",
      });
      setClientToCharge(null);
      setChargeAmount("50");
    } catch (e) {
      setChargeClientError(e instanceof Error ? e.message : "Failed to charge credits.");
    } finally {
      setChargingClient(false);
    }
  }

  async function saveEdit() {
    if (!editClient) return;
    const credits = parseInt(editCredits, 10);
    if (Number.isNaN(credits) || credits < 0) {
      setEditError("Credits must be a non-negative number.");
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      const { client: updated } = await cmsApi.admin.updateClient(editClient.id, { credits, userType: editUserType, status: editStatus, companyId: editCompanyId });
      setClients((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
      closeEdit();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Failed to update.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!clientToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await cmsApi.admin.deleteClient(clientToDelete.id);
      setClients((prev) => prev.filter((c) => c.id !== clientToDelete.id));
      setClientToDelete(null);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete user.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateNewClient(e: React.FormEvent) {
    e.preventDefault();
    const username = newClientUsername.trim();
    const email = newClientEmail.trim().toLowerCase();
    const password = newClientPassword;
    const companyId = newClientCompanyId.trim() || undefined;
    if (!username) {
      setNewClientError("Username is required.");
      return;
    }
    if (!email) {
      setNewClientError("Email is required.");
      return;
    }
    if (password.length < 6) {
      setNewClientError("Password must be at least 6 characters.");
      return;
    }
    if (!companyId) {
      setNewClientError("Please select a company.");
      return;
    }
    setNewClientError(null);
    setCreatingNewClient(true);
    try {
      const result = await cmsApi.admin.createCompanyMember({ username, email, password, companyId });
      const newClient: Client = {
        id: result.user.id,
        email: result.user.email,
        username: result.user.username,
        companyId: result.user.companyId ?? null,
        companyName: result.user.companyName ?? null,
        credits: result.user.credits ?? 0,
        createdAt: result.user.createdAt,
        userType: "customer",
        status: (result.user.status === "active" ? "active" : "pending") as "active" | "pending",
        serverCount: 0,
        profileCount: 0,
      };
      setClients((prev) => [newClient, ...prev]);
      setShowNewClientModal(false);
      setNewClientUsername("");
      setNewClientEmail("");
      setNewClientPassword(DEFAULT_NEW_CLIENT_PASSWORD);
      setNewClientCompanyId(companies[0]?.id ?? "");
      setShowNewClientPassword(false);
      addNotification({
        type: "success",
        title: "Client created",
        message: `${result.user.username} has been added to ${result.user.companyName ?? "the company"}.`,
      });
    } catch (err) {
      setNewClientError(err instanceof Error ? err.message : "Failed to create client.");
    } finally {
      setCreatingNewClient(false);
    }
  }

  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  useEffect(() => {
    if (loading) showGlobalLoader("Loading clients");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  const selectedClient = selectedClientId ? clients.find((c) => c.id === selectedClientId) ?? null : null;
  const clientServers = selectedClientId ? serversByUserId.get(selectedClientId) ?? [] : [];
  const selectedClientApps = selectedClientId ? apps.filter((a) => a.userId === selectedClientId) : [];
  const selectedClientProfiles = selectedClientId ? profiles.filter((p) => p.userId === selectedClientId) : [];
  const selectedClientProfilesByAppId = useMemo(() => {
    const map = new Map<string, ProfileRow[]>();
    for (const profile of selectedClientProfiles) {
      if (!profile.appId) continue;
      const list = map.get(profile.appId) ?? [];
      list.push(profile);
      map.set(profile.appId, list);
    }
    return map;
  }, [selectedClientProfiles]);
  const selectedCompanyMembers = selectedClient?.companyName
    ? clients.filter((c) => c.companyName === selectedClient.companyName)
    : [];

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
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        {selectedClient ? (
          <>
            <button
              type="button"
              onClick={() => {
                setSelectedClientId(null);
              }}
              className="absolute left-0 inline-flex h-8 w-8 items-center justify-center rounded-md text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800"
              aria-label="Back to clients"
              title="Back to clients"
            >
              <IconArrowLeft className="h-5 w-5" />
            </button>
            <div className="mx-auto flex items-center gap-2">
              <IconUsers className="h-7 w-7 text-slate-600" />
              <h1 className="text-2xl font-semibold text-slate-800">Client Details — {selectedClient.username}</h1>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 shrink-0">
              <IconUsers className="w-7 h-7 text-slate-600" />
              <h1 className="text-2xl font-semibold text-slate-800">Clients</h1>
            </div>
            <div className="relative flex items-center justify-center flex-1 min-w-0 px-2">
              <div className="relative w-full max-w-xs">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="client-search"
                  type="search"
                  placeholder="Search by user..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  aria-label="Search clients"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="relative min-w-[7rem]">
                <IconCalendar className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  id="client-date-range-select"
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
              <div className="relative min-w-[7rem]">
                <select
                  id="client-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilterKey)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-8 text-sm text-slate-800 shadow-sm appearance-none focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  style={{
                    backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E\")",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 0.5rem center",
                    backgroundSize: "1.25rem 1.25rem",
                  }}
                  aria-label="Status filter"
                >
                  {STATUS_FILTERS.map(({ key, label }) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowNewClientModal(true);
                  setNewClientUsername("");
                  setNewClientEmail("");
                  setNewClientPassword(DEFAULT_NEW_CLIENT_PASSWORD);
                  setNewClientCompanyId(companies[0]?.id ?? "");
                  setShowNewClientPassword(false);
                  setNewClientError(null);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
              >
                <IconPlus className="h-4 w-4" />
                New client
              </button>
            </div>
          </>
        )}
      </div>

      {selectedClientId ? (
        /* Client details dashboard */
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wider text-slate-500">User Type</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {selectedClient?.userType === "admin" ? "Admin" : "Customer"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wider text-slate-500">Credits</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{selectedClient?.credits ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                {selectedClient?.userType === "admin" ? "Servers" : "Apps"}
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {selectedClient?.userType === "admin" ? clientServers.length : selectedClientApps.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wider text-slate-500">Profiles</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{selectedClientProfiles.length}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">User Info</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Username</p>
                <p className="text-sm font-medium text-slate-900">{selectedClient?.username}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Email</p>
                <p className="text-sm font-medium text-slate-900">{selectedClient?.email}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Company</p>
                <p className="text-sm font-medium text-slate-900">{selectedClient?.companyName ?? "—"}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Joined</p>
                <p className="text-sm font-medium text-slate-900">{selectedClient?.createdAt ? formatDate(selectedClient.createdAt) : "—"}</p>
              </div>
            </div>
          </div>

          {selectedClient?.userType === "admin" ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Company Info</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Company Name</p>
                    <p className="text-sm font-medium text-slate-900">{selectedClient.companyName ?? "No company"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Members</p>
                    <p className="text-sm font-medium text-slate-900">{selectedCompanyMembers.length}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Admins</p>
                    <p className="text-sm font-medium text-slate-900">
                      {selectedCompanyMembers.filter((m) => m.userType === "admin").length}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Company Members</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">User</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Email</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Type</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {selectedCompanyMembers.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-500">No company members found.</td>
                        </tr>
                      ) : (
                        selectedCompanyMembers.map((member) => (
                          <tr key={member.id}>
                            <td className="px-4 py-2.5 text-sm font-medium text-slate-900">{member.username}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{member.email}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{member.userType === "admin" ? "Admin" : "Customer"}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-500">{formatDate(member.createdAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Servers Info</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Server</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Serial</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Apps</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Profiles</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {clientServers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-500">No servers for this user.</td>
                        </tr>
                      ) : (
                        clientServers.map((server) => (
                          <tr key={server.id}>
                            <td className="px-4 py-2.5 text-sm font-medium text-slate-900">{server.name}</td>
                            <td className="px-4 py-2.5 text-sm font-mono text-slate-600">{server.serialNumber}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{server.appCount}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{server.profileCount}</td>
                            <td className="px-4 py-2.5 text-sm"><StatusBadge status={server.licensed ? "Licensed" : "Pending"} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Apps Info</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">App</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Serial</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Server</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Profiles</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Status</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {selectedClientApps.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-sm text-slate-500">No apps for this user.</td>
                        </tr>
                      ) : (
                        selectedClientApps.map((app) => (
                          <tr key={app.id}>
                            <td className="px-4 py-2.5 text-sm font-medium text-slate-900">{app.name}</td>
                            <td className="px-4 py-2.5 text-sm font-mono text-slate-600">{app.serialNumber}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{app.serverName ?? "—"}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{app.profileCount}</td>
                            <td className="px-4 py-2.5 text-sm"><StatusBadge status={app.licensed ? "Licensed" : "Pending"} /></td>
                            <td className="px-4 py-2.5 text-sm text-slate-500">{formatDateTime(app.createdAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Profiles Info</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Profile</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">App</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Server</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Charge</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {selectedClientProfiles.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-500">No profiles for this user.</td>
                        </tr>
                      ) : (
                        selectedClientProfiles.map((profile) => (
                          <tr key={profile.id}>
                            <td className="px-4 py-2.5 text-sm font-medium text-slate-900">{profile.name}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{profile.appName ?? "—"}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{profile.serverName ?? "—"}</td>
                            <td className="px-4 py-2.5 text-sm text-slate-600">{profile.charge}</td>
                            <td className="px-4 py-2.5 text-sm"><StatusBadge status={profile.active ? "Active" : "Inactive"} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">App Info</h2>
              </div>
              {selectedClientApps.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">No apps for this user.</div>
              ) : (
                <div className="mt-4 space-y-4">
                  {selectedClientApps.map((app) => {
                    const appProfiles = selectedClientProfilesByAppId.get(app.id) ?? [];
                    return (
                      <div key={app.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-slate-900">{app.name}</h3>
                          <StatusBadge status={app.licensed ? "Licensed" : "Pending"} />
                        </div>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-xs text-slate-500">Serial</p>
                            <p className="text-sm font-mono text-slate-700">{app.serialNumber}</p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-xs text-slate-500">Server</p>
                            <p className="text-sm font-medium text-slate-900">{app.serverName ?? "—"}</p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-xs text-slate-500">Created</p>
                            <p className="text-sm font-medium text-slate-900">{formatDateTime(app.createdAt)}</p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-xs text-slate-500">Profiles Added</p>
                            <p className="text-sm font-medium text-slate-900">{appProfiles.length}</p>
                          </div>
                        </div>
                        <div className="mt-4">
                          <p className="text-xs uppercase tracking-wider text-slate-500">Profiles In This App</p>
                          {appProfiles.length === 0 ? (
                            <p className="mt-2 text-sm text-slate-500">No profiles added to this app yet.</p>
                          ) : (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {appProfiles.map((profile) => (
                                <div key={profile.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                                  <span className="text-sm font-medium text-slate-800">{profile.name}</span>
                                  <StatusBadge status={profile.active ? "Active" : "Inactive"} />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* Client table */
        <>
          <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#f9fafb]">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <button type="button" onClick={() => toggleClientSort("username")} className="inline-flex items-center gap-1 group">
                        User
                        {clientSortKey === "username" ? (
                          clientSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />
                        ) : (
                          <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>
                        )}
                      </button>
                    </th>
                    <th className="w-28 min-w-[7rem] px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Company
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <button type="button" onClick={() => toggleClientSort("email")} className="inline-flex items-center gap-1 group">
                        Email
                        {clientSortKey === "email" ? (
                          clientSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />
                        ) : (
                          <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>
                        )}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <button type="button" onClick={() => toggleClientSort("credits")} className="inline-flex items-center gap-1 group">
                        Credits
                        {clientSortKey === "credits" ? (
                          clientSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />
                        ) : (
                          <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>
                        )}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <button type="button" onClick={() => toggleClientSort("userType")} className="inline-flex items-center gap-1 group">
                        User type
                        {clientSortKey === "userType" ? (
                          clientSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />
                        ) : (
                          <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>
                        )}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <button type="button" onClick={() => toggleClientSort("createdAt")} className="inline-flex items-center gap-1 group">
                        Joined
                        {clientSortKey === "createdAt" ? (
                          clientSortDir === "asc" ? <IconChevronUp className="w-4 h-4" /> : <IconChevronDown className="w-4 h-4" />
                        ) : (
                          <span className="text-slate-300 group-hover:text-slate-500"><IconChevronDown className="w-4 h-4" /></span>
                        )}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600 uppercase tracking-wider w-20 min-w-[5rem]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedClients.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        {clients.length === 0 ? "No clients yet." : "No clients match your search."}
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedClients.map((c) => (
                      <tr
                        key={c.id}
                        className="cursor-pointer border-b border-slate-100 bg-white hover:bg-slate-50/80"
                        onClick={() => setSelectedClientId(c.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedClientId(c.id);
                          }
                        }}
                      >
                        <td className="px-4 py-3 text-sm font-medium text-slate-900">{c.username}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">{c.companyName ?? "—"}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">{c.email}</td>
                        <td className="px-4 py-3 text-sm text-left text-slate-700">{c.credits}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.userType === "admin" ? "bg-indigo-100 text-indigo-800 border border-indigo-200" : "bg-slate-100 text-slate-700 border border-slate-200"}`}>
                            {c.userType === "admin" ? "Admin" : "Customer"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <StatusBadge status={(c.status ?? "active") === "pending" ? "Pending" : "Active"} />
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-500">{formatDate(c.createdAt)}</td>
                        <td className="px-4 py-2 text-center w-20" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openChargeClient(c);
                              }}
                              disabled={chargingClient}
                              className="inline-flex items-center justify-center p-2 rounded-lg border border-amber-300 bg-white text-amber-700 hover:bg-amber-50 hover:border-amber-400 disabled:opacity-50"
                              aria-label={`Charge credits for ${c.username}`}
                              title="Charge credits"
                            >
                              <IconCharge className="w-4 h-4 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEdit(c);
                              }}
                              className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400"
                              aria-label={`Edit ${c.username}`}
                              title="Edit client"
                            >
                              <IconPencil className="w-4 h-4 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setClientToDelete(c);
                              }}
                              className="inline-flex items-center justify-center p-2 rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 hover:border-red-400"
                              aria-label={`Delete ${c.username}`}
                              title="Delete client"
                            >
                              <IconTrash className="w-4 h-4 shrink-0" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Delete client confirmation modal */}
      {clientToDelete && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-client-title"
        >
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => { if (!deleting) { setClientToDelete(null); setDeleteError(null); } }}
            aria-hidden
          />
          <div className="relative z-10 mx-3 sm:mx-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="bg-indigo-600 px-4 py-3 sm:px-6 sm:py-4">
              <h2 id="delete-client-title" className="font-display text-lg font-bold text-white">
                Delete user?
              </h2>
            </div>
            <div className="p-4 sm:p-6">
              <p className="text-sm text-slate-600">
                Delete user <strong className="text-slate-800">{clientToDelete.username}</strong> ({clientToDelete.email})? This cannot be undone.
              </p>
              {deleteError && <p className="mt-2 text-sm text-red-600">{deleteError}</p>}
              <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={() => { if (!deleting) { setClientToDelete(null); setDeleteError(null); } }}
                  disabled={deleting}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                >
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charge client credits modal */}
      {clientToCharge && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="charge-client-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
            <h2 id="charge-client-title" className="text-lg font-semibold text-slate-800">Charge client credits</h2>
            <p className="mt-2 text-sm text-slate-600">
              Add credits to <strong className="text-slate-800">{clientToCharge.username}</strong>. Current balance: {clientToCharge.credits}.
            </p>
            <form onSubmit={handleChargeClientSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="charge-client-amount" className="block text-sm font-medium text-slate-700">Amount</label>
                <input
                  id="charge-client-amount"
                  type="number"
                  min={1}
                  step={1}
                  value={chargeAmount}
                  onChange={(e) => setChargeAmount(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  placeholder="Enter credits"
                />
              </div>
              {chargeClientError && <p className="text-sm text-red-600">{chargeClientError}</p>}
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => { if (!chargingClient) { setClientToCharge(null); setChargeClientError(null); } }}
                  disabled={chargingClient}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={chargingClient}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {chargingClient ? "Charging…" : "Charge"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit client modal */}
      {editClient && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-client-title"
          onClick={closeEdit}
        >
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 id="edit-client-title" className="text-lg font-semibold text-slate-900 mb-4">
              Edit client — {editClient.username}
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="edit-company" className="block text-sm font-medium text-slate-700 mb-1">
                  Company
                </label>
                <select
                  id="edit-company"
                  value={editCompanyId ?? ""}
                  onChange={(e) => setEditCompanyId(e.target.value === "" ? null : e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 appearance-none pr-9"
                  style={{
                    backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E\")",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 0.5rem center",
                    backgroundSize: "1.25rem 1.25rem",
                  }}
                >
                  <option value="">No company</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-user-type" className="block text-sm font-medium text-slate-700 mb-1">
                  User type
                </label>
                <select
                  id="edit-user-type"
                  value={editUserType}
                  onChange={(e) => setEditUserType(e.target.value as "admin" | "customer")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="customer">Customer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-status" className="block text-sm font-medium text-slate-700 mb-1">
                  Status
                </label>
                <select
                  id="edit-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as "active" | "pending")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                </select>
                <p className="mt-1 text-xs text-slate-500">Set to Active to approve a pending registration.</p>
              </div>
              <div>
                <label htmlFor="edit-credits" className="block text-sm font-medium text-slate-700 mb-1">
                  Credits
                </label>
                <input
                  id="edit-credits"
                  type="number"
                  min={0}
                  value={editCredits}
                  onChange={(e) => setEditCredits(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              {editError && (
                <p className="text-sm text-red-600">{editError}</p>
              )}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeEdit}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewClientModal && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="new-client-title">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
            <h2 id="new-client-title" className="text-lg font-semibold text-slate-800">Create new client</h2>
            <form onSubmit={handleCreateNewClient} className="mt-4 space-y-4">
              <div>
                <label htmlFor="new-client-company" className="block text-sm font-medium text-slate-700">Company</label>
                <select
                  id="new-client-company"
                  value={newClientCompanyId}
                  onChange={(e) => setNewClientCompanyId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  required
                >
                  <option value="">Select company…</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="new-client-username" className="block text-sm font-medium text-slate-700">Username</label>
                <input
                  id="new-client-username"
                  type="text"
                  value={newClientUsername}
                  onChange={(e) => setNewClientUsername(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  placeholder="Username"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="new-client-email" className="block text-sm font-medium text-slate-700">Email</label>
                <input
                  id="new-client-email"
                  type="email"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  placeholder="email@example.com"
                />
              </div>
              <div>
                <label htmlFor="new-client-password" className="block text-sm font-medium text-slate-700">Password</label>
                <div className="relative mt-1">
                  <input
                    id="new-client-password"
                    type={showNewClientPassword ? "text" : "password"}
                    value={newClientPassword}
                    onChange={(e) => setNewClientPassword(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Min 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewClientPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1"
                    aria-label={showNewClientPassword ? "Hide password" : "Show password"}
                  >
                    {showNewClientPassword ? <IconEyeSlash className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">Default password is FB@2026! — change if needed.</p>
              </div>
              {newClientError && <p className="text-sm text-red-600" role="alert">{newClientError}</p>}
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => { if (!creatingNewClient) { setShowNewClientModal(false); setNewClientError(null); } }}
                  disabled={creatingNewClient}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingNewClient || !newClientUsername.trim() || !newClientEmail.trim() || !newClientCompanyId.trim() || newClientPassword.length < 6}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {creatingNewClient ? "Creating…" : "Create client"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
