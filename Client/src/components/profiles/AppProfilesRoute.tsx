import { useCallback, useEffect, useState } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import { cmsApi, type User, type Profile, type App } from "../../api/cmsApi";
import { ProfilesPage } from "./ProfilesPage";

type AppProfilesRouteProps = {
  user: User;
  apps: App[];
  onViewAccount: () => void;
  onUserUpdated: (user: User) => void;
  onOpenCredits?: () => void;
  /** When set (e.g. customer view), back link goes here instead of apps/server. */
  backTo?: string;
  backLabel?: string;
};

export function AppProfilesRoute({
  user,
  apps,
  onViewAccount,
  onUserUpdated,
  onOpenCredits,
  backTo,
  backLabel,
}: AppProfilesRouteProps) {
  const { appId } = useParams<{ appId: string }>();
  const location = useLocation();
  const app = appId ? apps.find((a) => a.id === appId) ?? null : null;
  const navigationState = location.state as { fromServer?: boolean; serverId?: string } | null;
  const searchParams = new URLSearchParams(location.search);
  const serverIdFromQuery = searchParams.get("serverId") ?? undefined;
  const fromServerFromQuery = searchParams.get("fromServer") === "1";
  const serverId = navigationState?.serverId ?? serverIdFromQuery;
  const fromServer = navigationState?.fromServer === true || fromServerFromQuery;
  const backHref = backTo ?? (fromServer && serverId ? `/servers/${serverId}/apps` : "/apps");
  const backText = backLabel ?? (fromServer && serverId ? "Back to servers" : "Back to apps");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfiles = useCallback(async () => {
    if (!appId) return [];
    const list = await cmsApi.profiles.list({ appId });
    setProfiles(list.profiles);
    return list.profiles;
  }, [appId]);

  useEffect(() => {
    if (!appId) return;
    setLoading(true);
    loadProfiles()
      .catch(() => setProfiles([]))
      .finally(() => setLoading(false));
  }, [appId, loadProfiles]);

  const handleCreateProfile = useCallback(
    async (payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }) => {
      await cmsApi.profiles.create({ ...payload, appId: appId ?? undefined });
      const data = await cmsApi.auth.me();
      if (data?.user) onUserUpdated(data.user);
      await loadProfiles();
    },
    [appId, loadProfiles, onUserUpdated]
  );

  const handleUpdateProfile = useCallback(
    async (id: string, payload: { name: string; imageUrl: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }) => {
      await cmsApi.profiles.update(id, payload);
      await loadProfiles();
    },
    [loadProfiles]
  );

  const handleDeleteProfile = useCallback(
    async (id: string) => {
      if (!appId) return;
      await cmsApi.apps.removeProfile(appId, id);
      await loadProfiles();
    },
    [appId, loadProfiles]
  );

  const handleAddProfiles = useCallback(
    async (profileIds: string[]) => {
      if (!appId) return;
      await cmsApi.apps.addProfiles(appId, profileIds);
      await loadProfiles();
    },
    [appId, loadProfiles]
  );

  if (!appId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8">
        <p className="text-slate-600 mb-4">Invalid app.</p>
        <Link to={backTo ?? "/apps"} className="text-indigo-600 font-medium hover:underline">{backLabel ?? "Back to apps"}</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div className="shrink-0 px-4 sm:px-6 pt-2 pb-1">
        <Link
          to={backHref}
          className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {backText}
        </Link>
      </div>
      <ProfilesPage
        user={user}
        app={app}
        profiles={profiles}
        loading={loading}
        onRefresh={async () => { await loadProfiles(); }}
        onCreate={handleCreateProfile}
        onUpdate={handleUpdateProfile}
        onDelete={handleDeleteProfile}
        onAddProfiles={handleAddProfiles}
        onViewAccount={onViewAccount}
        onOpenCredits={onOpenCredits}
        onUserUpdated={onUserUpdated}
      />
    </div>
  );
}
