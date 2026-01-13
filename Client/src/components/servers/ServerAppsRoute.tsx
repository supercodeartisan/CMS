import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { cmsApi, type User, type App, type Server } from "../../api/cmsApi";
import { ServerAppsPage } from "./ServerAppsPage";

type ServerAppsRouteProps = {
  user: User;
  servers: Server[];
  apps: App[];
  onRefreshServers: () => Promise<void>;
  onRefreshApps: () => Promise<void>;
  onViewAccount: () => void;
};

export function ServerAppsRoute({
  user,
  servers,
  apps,
  onRefreshServers,
  onRefreshApps,
  onViewAccount,
}: ServerAppsRouteProps) {
  const { serverId } = useParams<{ serverId: string }>();
  const server = serverId
    ? servers.find((s) => s.id === serverId) ?? null
    : null;
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([onRefreshServers(), onRefreshApps()]);
    } finally {
      setLoading(false);
    }
  }, [onRefreshServers, onRefreshApps]);

  useEffect(() => {
    loadData();
  }, [serverId, loadData]);

  const handleAddApps = useCallback(
    async (appIds: string[]) => {
      if (!serverId) return;
      for (const appId of appIds) {
        await cmsApi.apps.update(appId, { serverId });
      }
      await loadData();
    },
    [serverId, loadData]
  );

  const handleRemoveApp = useCallback(
    async (appId: string) => {
      await cmsApi.apps.update(appId, { serverId: null });
      await loadData();
    },
    [loadData]
  );

  if (!serverId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8">
        <p className="text-slate-600 mb-4">Invalid server.</p>
        <Link
          to="/"
          className="text-indigo-600 font-medium hover:underline"
        >
          Back to servers
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div className="shrink-0 px-4 sm:px-6 pt-6 pb-1">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back to servers
        </Link>
      </div>
      <ServerAppsPage
        user={user}
        server={server}
        apps={apps}
        loading={loading}
        onRefresh={loadData}
        onAddApps={handleAddApps}
        onRemoveApp={handleRemoveApp}
        onViewAccount={onViewAccount}
      />
    </div>
  );
}
