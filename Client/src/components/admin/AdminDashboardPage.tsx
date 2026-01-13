import { useEffect, useState } from "react";
import { cmsApi } from "../../api/cmsApi";
import { IconDashboard } from "../ui/Icons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { DashboardAreaChart } from "./DashboardAreaChart";
import { RecentProfilesTable, type ProfileRow } from "./RecentProfilesTable";
import { ChargeDischargeTable, type ChargeDischargeRow } from "./ChargeDischargeTable";

type Stats = {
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
};

function TrendUpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 011.414 1.414l5.03 5.03" />
    </svg>
  );
}

function TrendDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6l9 6.75 4.306-4.307a11.95 11.95 0 011.414-1.414l5.03-5.03" />
    </svg>
  );
}

type MetricCardConfig = {
  key: keyof Stats;
  label: string;
  comparison: (value: number, stats: Stats) => string;
  trend: "up" | "down" | "neutral";
  trendLabel: (value: number, stats: Stats) => string;
};

const metricCards: MetricCardConfig[] = [
  {
    key: "totalClients",
    label: "Total clients",
    comparison: (v) => `You have ${v.toLocaleString()} registered client${v === 1 ? "" : "s"}`,
    trend: "up",
    trendLabel: () => "Total",
  },
  {
    key: "totalTeams",
    label: "Companies",
    comparison: (v) => `You have ${v.toLocaleString()} ${v === 1 ? "company" : "companies"}`,
    trend: "up",
    trendLabel: () => "Total",
  },
];

export function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [series, setSeries] = useState<{
    clients: { month: Array<{ period: string; label: string; count: number }>; week: Array<{ period: string; label: string; count: number }> };
    profiles: { month: Array<{ period: string; label: string; count: number }>; week: Array<{ period: string; label: string; count: number }> };
  } | null>(null);
  const [recentProfiles, setRecentProfiles] = useState<ProfileRow[]>([]);
  const [transactions, _setTransactions] = useState<ChargeDischargeRow[]>([]);
  const [clientTimeframe, setClientTimeframe] = useState<"month" | "week">("month");
  const [profileTimeframe, setProfileTimeframe] = useState<"month" | "week">("month");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      cmsApi.admin.dashboard(),
      cmsApi.admin.dashboardSeries(),
      cmsApi.admin.profiles(),
    ])
      .then(([dashboardStats, seriesData, profilesData]) => {
        setStats(dashboardStats);
        setSeries({ clients: seriesData.clients, profiles: seriesData.profiles });
        setRecentProfiles(
          profilesData.profiles.map((p) => ({
            id: p.id,
            name: p.name,
            active: p.active,
            charge: p.charge,
            createdAt: p.createdAt,
            serverName: p.serverName,
            appName: p.appName ?? null,
            username: p.username,
            userEmail: p.userEmail,
          }))
        );
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  useEffect(() => {
    if (loading) showGlobalLoader("Loading dashboard");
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
      <div className="flex items-center gap-2">
        <IconDashboard className="w-7 h-7 text-slate-600" />
        <h1 className="text-2xl font-semibold text-slate-800">Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metricCards.map(({ key, label, comparison, trend, trendLabel }) => {
          const value = stats ? stats[key] : 0;
          const comparisonText = stats ? comparison(value, stats) : "";
          const pillText = stats ? trendLabel(value, stats) : "";
          const pillPositive = trend === "up";
          const pillNegative = trend === "down";
          return (
            <div
              key={key}
              className="rounded-lg bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.08)] border border-slate-100"
            >
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-bold text-slate-900">{value.toLocaleString()}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${pillPositive
                    ? "bg-sky-100 text-sky-700"
                    : pillNegative
                      ? "bg-amber-100 text-amber-700"
                      : "bg-slate-100 text-slate-600"
                    }`}
                >
                  {pillPositive && <TrendUpIcon className="w-3.5 h-3.5" />}
                  {pillNegative && <TrendDownIcon className="w-3.5 h-3.5" />}
                  {pillText}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-500">{comparisonText}</p>
            </div>
          );
        })}
        <div className="rounded-lg bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.08)] border border-slate-100">
          <p className="text-sm font-medium text-slate-500">Profiles status</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{(stats?.totalProfiles ?? 0).toLocaleString()}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2.5 py-0.5 text-xs font-medium">
              Total
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-700 px-2.5 py-0.5 text-xs font-medium">
              <TrendUpIcon className="w-3.5 h-3.5" />
              {(stats?.activeProfiles ?? 0).toLocaleString()} active
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 px-2.5 py-0.5 text-xs font-medium">
              <TrendDownIcon className="w-3.5 h-3.5" />
              {(stats?.inactiveProfiles ?? 0).toLocaleString()} inactive
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {(stats?.activeProfiles ?? 0).toLocaleString()} active and {(stats?.inactiveProfiles ?? 0).toLocaleString()} inactive
          </p>
        </div>
      </div>

      {/* Two graphs on one row */}
      {series && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <DashboardAreaChart
            chartId="clients"
            title="Clients"
            data={clientTimeframe === "month" ? series.clients.month : series.clients.week}
            series1Name="Total clients"
            series2Name="Added"
            timeframe={clientTimeframe}
            onTimeframeChange={setClientTimeframe}
            series1Color="#fcd34d"
            series2Color="#f59e0b"
          />
          <DashboardAreaChart
            chartId="profiles"
            title="Profiles"
            data={profileTimeframe === "month" ? series.profiles.month : series.profiles.week}
            series1Name="Total profiles"
            series2Name="Added"
            timeframe={profileTimeframe}
            onTimeframeChange={setProfileTimeframe}
            series1Color="#c4b5fd"
            series2Color="#7c3aed"
          />
        </div>
      )}

      {/* Recent Profiles (left) and Charge & Discharge table (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <RecentProfilesTable profiles={recentProfiles} />
        <ChargeDischargeTable transactions={transactions} />
      </div>
    </div>
  );
}
