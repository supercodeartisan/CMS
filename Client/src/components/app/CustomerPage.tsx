import { Link, Routes, Route, Navigate } from "react-router-dom";
import type { User } from "../../api/cmsApi";
import { ProfilesTabPage } from "../profiles/ProfilesTabPage";
import { UserMenu } from "../user/UserMenu";
import { IconCurrency } from "../ui/Icons";
import { NotificationBell } from "../notifications/NotificationBell";

export type CustomerPageProps = {
  user: User;
  onLogout: () => void;
  onViewAccount: () => void;
  onUserUpdated: (user: User) => void;
};

export function CustomerPage({
  user,
  onLogout,
  onViewAccount,
  onUserUpdated,
}: CustomerPageProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0 w-full">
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
            title="Company credits (only admin can purchase)"
          >
            <IconCurrency className="h-4 w-4 shrink-0" />
            <span>{user.credits ?? 0} credits</span>
          </span>
          <NotificationBell variant="dark" />
          <UserMenu user={user} onProfile={onViewAccount} onLogout={onLogout} />
        </div>
      </header>

      <main className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden w-full">
        <Routes>
          <Route
            path="/"
            element={
              <ProfilesTabPage
                user={user}
                onViewAccount={onViewAccount}
                onUserUpdated={onUserUpdated}
                onOpenCredits={undefined}
              />
            }
          />
          <Route
            path="profiles"
            element={
              <ProfilesTabPage
                user={user}
                onViewAccount={onViewAccount}
                onUserUpdated={onUserUpdated}
                onOpenCredits={undefined}
              />
            }
          />
          <Route path="/admin" element={<Navigate to="/" replace />} />
          <Route path="/admin/*" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
