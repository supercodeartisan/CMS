import { useEffect, useRef } from "react";
import { Link, Routes, Route, Navigate } from "react-router-dom";
import type { User } from "../../api/cmsApi";
import { cmsApi } from "../../api/cmsApi";
import { AdminCustomerLayout } from "../layout/AdminCustomerLayout";
import { ProfilesTabPage } from "../profiles/ProfilesTabPage";
import { AdminCompaniesPage } from "../admin/AdminCompaniesPage";
import { UserMenu } from "../user/UserMenu";
import { NotificationBell } from "../notifications/NotificationBell";
import { IconCurrency } from "../ui/Icons";
import { useNotifications } from "../../context/NotificationContext";

export type AdminPageProps = {
  user: User;
  onLogout: () => void;
  onViewAccount: () => void;
  onUserUpdated: (user: User) => void;
};

const ADMIN_NOTIFICATIONS_POLL_MS = 30 * 1000;

export function AdminPage({
  user,
  onLogout,
  onViewAccount,
  onUserUpdated,
}: AdminPageProps) {
  const { addNotification } = useNotifications();
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    async function fetchAndPushAdminNotifications() {
      try {
        const data = await cmsApi.admin.notifications();
        for (const n of data.notifications) {
          if (seenIdsRef.current.has(n.id)) continue;
          seenIdsRef.current.add(n.id);
          addNotification({
            title: n.title,
            message: n.message,
            type: (n.type === "error" || n.type === "warning" || n.type === "success" ? n.type : "info") as
              | "info"
              | "success"
              | "warning"
              | "error",
          });
          await cmsApi.admin.markNotificationRead(n.id);
        }
      } catch {
        // ignore
      }
    }
    fetchAndPushAdminNotifications();
    const interval = setInterval(fetchAndPushAdminNotifications, ADMIN_NOTIFICATIONS_POLL_MS);
    return () => clearInterval(interval);
  }, [addNotification]);

  return (
    <>
      <header className="shrink-0 h-12 flex items-center justify-between px-2 sm:px-3 py-0 bg-indigo-600 shadow-md">
        <Link
          to="/"
          className="inline-flex items-center h-full px-1.5 py-1 rounded transition-colors"
          aria-label="Go to home"
        >
          <img
            src="/logo.png"
            alt="FaceBank"
            className="max-h-full w-auto object-contain object-left brightness-0 invert"
          />
        </Link>
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-amber-300"
            aria-label="Credits balance"
            title="Company credits"
          >
            <IconCurrency className="h-4 w-4 shrink-0" />
            <span>{user.credits ?? 0} credits</span>
          </span>
          <NotificationBell variant="dark" />
          <UserMenu user={user} onProfile={onViewAccount} onLogout={onLogout} />
        </div>
      </header>

      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Routes>
          <Route path="/" element={<AdminCustomerLayout />}>
            <Route index element={<Navigate to="/profiles" replace />} />
            <Route
              path="profiles"
              element={
                <ProfilesTabPage
                  user={user}
                  onViewAccount={onViewAccount}
                  onUserUpdated={onUserUpdated}
                  onOpenCredits={undefined}
                  compactPadding
                />
              }
            />
            <Route path="companies" element={<AdminCompaniesPage user={user} onUserUpdated={onUserUpdated} />} />
          </Route>
          <Route path="/admin" element={<Navigate to="/" replace />} />
          <Route path="/admin/*" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
