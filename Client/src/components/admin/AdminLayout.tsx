import { useEffect, useRef } from "react";
import { Link, Outlet } from "react-router-dom";
import type { User } from "../../api/cmsApi";
import { cmsApi } from "../../api/cmsApi";
import { AdminSidebar } from "./AdminSidebar";
import { UserMenu } from "../user/UserMenu";
import { NotificationBell } from "../notifications/NotificationBell";
import { useNotifications } from "../../context/NotificationContext";

type AdminLayoutProps = {
  user: User;
  onLogout: () => void;
  onViewAccount: () => void;
};

const ADMIN_NOTIFICATIONS_POLL_MS = 30 * 1000;

export function AdminLayout({ user, onLogout, onViewAccount }: AdminLayoutProps) {
  const { addNotification } = useNotifications();
  const seenIdsRef = useRef<Set<string>>(new Set());
  const isSuperadmin = user?.type === "superadmin";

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
            type: (n.type === "error" || n.type === "warning" || n.type === "success" ? n.type : "info") as "info" | "success" | "warning" | "error",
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
    <div className="flex h-full min-h-0">
      <AdminSidebar user={user} />
      <div className={`flex-1 flex flex-col min-w-0 ${isSuperadmin ? "bg-slate-50" : "bg-slate-100"}`}>
        <header className={`shrink-0 h-12 flex items-center justify-between px-2 sm:px-3 py-0 shadow-md ${isSuperadmin ? "bg-white border-b border-slate-200" : "bg-indigo-600"}`}>
          <Link
            to="/admin"
            className="inline-flex items-center h-full px-1.5 py-1 rounded transition-colors"
            aria-label="Go to admin home"
          >
            <img
              src="/logo.png"
              alt="FaceBank"
              className={`max-h-full w-auto object-contain object-left ${isSuperadmin ? "" : "brightness-0 invert"}`}
            />
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell variant={isSuperadmin ? "light" : "dark"} />
            <UserMenu user={user} onProfile={onViewAccount} onLogout={onLogout} variant={isSuperadmin ? "light" : "dark"} />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
