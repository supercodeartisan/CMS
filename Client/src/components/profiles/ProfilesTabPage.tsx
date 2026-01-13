import { useCallback, useEffect, useState } from "react";
import { cmsApi, type User, type Profile } from "../../api/cmsApi";
import type { NewProfileModalSaveExtra } from "./NewProfileModal";
import { ProfilesPage } from "./ProfilesPage";

type ProfilesTabPageProps = {
  user: User;
  onViewAccount?: () => void;
  onUserUpdated?: (user: User) => void;
  onOpenCredits?: () => void;
  /** Use compact padding (e.g. when in admin layout). */
  compactPadding?: boolean;
};

export function ProfilesTabPage({ user, onViewAccount, onUserUpdated, onOpenCredits, compactPadding }: ProfilesTabPageProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<Array<{ id: string; username: string; email: string; isAdmin?: boolean }>>([]);

  const loadProfiles = useCallback(async () => {
    const list = await cmsApi.profiles.list();
    setProfiles(list.profiles);
    return list.profiles;
  }, []);

  useEffect(() => {
    setLoading(true);
    loadProfiles()
      .catch(() => setProfiles([]))
      .finally(() => setLoading(false));
  }, [loadProfiles]);

  const loadCompanyMembers = useCallback(() => {
    cmsApi.auth.companyMembers().then((r) => setClients(r.members.map((m) => ({ id: m.id, username: m.username, email: m.email, isAdmin: m.isAdmin })))).catch(() => setClients([]));
  }, []);

  useEffect(() => {
    if (user.type === "admin" || user.type === "superadmin") {
      loadCompanyMembers();
    }
  }, [user.type, loadCompanyMembers]);

  const handleCreateProfile = useCallback(
    async (payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }) => {
      await cmsApi.profiles.create(payload);
      const data = await cmsApi.auth.me();
      if (data?.user) onUserUpdated?.(data.user);
      await loadProfiles();
    },
    [loadProfiles, onUserUpdated]
  );

  const handleUpdateProfile = useCallback(
    async (id: string, payload: { name: string; imageUrl: string | null; active: boolean; charge: number; visibility: import("../../api/cmsApi").ProfileVisibility }, extra?: NewProfileModalSaveExtra) => {
      const isAdminOrSuperadmin = user.type === "admin" || user.type === "superadmin";
      if (isAdminOrSuperadmin && extra?.userId !== undefined) {
        await cmsApi.admin.updateProfile(id, { ...payload, userId: extra.userId });
      } else {
        await cmsApi.profiles.update(id, payload);
      }
      await loadProfiles();
    },
    [loadProfiles, user.type]
  );

  const handleDeleteProfile = useCallback(
    async (id: string) => {
      const res = await cmsApi.profiles.delete(id);
      await loadProfiles();
      return res;
    },
    [loadProfiles]
  );

  return (
    <ProfilesPage
      user={user}
      server={undefined}
      profiles={profiles}
      loading={loading}
      onRefresh={async () => { await loadProfiles(); }}
      onCreate={handleCreateProfile}
      onUpdate={handleUpdateProfile}
      onDelete={handleDeleteProfile}
      onViewAccount={onViewAccount}
      onOpenCredits={onOpenCredits}
      onUserUpdated={onUserUpdated}
      compactPadding={compactPadding}
      clients={user.type === "admin" || user.type === "superadmin" ? clients : undefined}
    />
  );
}
