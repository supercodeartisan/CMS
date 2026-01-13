import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { cmsApi, type User, type Profile, type Server } from "../../api/cmsApi";
import { ProfilesPage } from "./ProfilesPage";

type ServerProfilesRouteProps = {
  user: User;
  servers: Server[];
  onViewAccount: () => void;
  onUserUpdated: (user: User) => void;
  onOpenCredits?: () => void;
};

export function ServerProfilesRoute({
  user,
  servers,
  onViewAccount,
  onUserUpdated,
  onOpenCredits,
}: ServerProfilesRouteProps) {
  const { serverId } = useParams<{ serverId: string }>();
  const server = serverId ? servers.find((s) => s.id === serverId) ?? null : null;
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfiles = useCallback(async () => {
    if (!serverId) return [];
    const list = await cmsApi.profiles.list({ serverId: serverId ?? undefined });
    setProfiles(list.profiles);
    return list.profiles;
  }, [serverId]);

  useEffect(() => {
    if (!serverId) return;
    setLoading(true);
    loadProfiles()
      .catch(() => setProfiles([]))
      .finally(() => setLoading(false));
  }, [serverId, loadProfiles]);

  const handleCreateProfile = useCallback(
    async (payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }) => {
      await cmsApi.profiles.create({ ...payload, serverId: serverId ?? undefined });
      const data = await cmsApi.auth.me();
      if (data?.user) onUserUpdated(data.user);
      await loadProfiles();
    },
    [serverId, loadProfiles, onUserUpdated]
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
      const res = await cmsApi.profiles.delete(id);
      await loadProfiles();
      return res;
    },
    [loadProfiles]
  );

  if (!serverId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8">
        <p className="text-slate-600 mb-4">Invalid server.</p>
        <Link to="/" className="text-indigo-600 font-medium hover:underline">Back to servers</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div className="shrink-0 px-4 sm:px-6 pt-2 pb-1">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to servers
        </Link>
      </div>
      <ProfilesPage
        user={user}
        server={server}
        profiles={profiles}
        loading={loading}
        onRefresh={async () => { await loadProfiles(); }}
        onCreate={handleCreateProfile}
        onUpdate={handleUpdateProfile}
        onDelete={handleDeleteProfile}
        onViewAccount={onViewAccount}
        onOpenCredits={onOpenCredits}
        onUserUpdated={onUserUpdated}
      />
    </div>
  );
}
