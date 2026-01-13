import { Routes, Route, Navigate } from "react-router-dom";
import type { User } from "../../api/cmsApi";
import { AdminLayout } from "../admin/AdminLayout";
import { AdminDashboardPage } from "../admin/AdminDashboardPage";
import { AdminClientsPage } from "../admin/AdminClientsPage";
import { AdminProfilesPage } from "../admin/AdminProfilesPage";
import { AdminCompaniesPage } from "../admin/AdminCompaniesPage";

export type SuperadminPageProps = {
  user: User;
  onLogout: () => void;
  onViewAccount: () => void;
  onUserUpdated?: (user: User) => void;
};

export function SuperadminPage({ user, onLogout, onViewAccount, onUserUpdated }: SuperadminPageProps) {
  return (
    <Routes>
      <Route
        path="/admin"
        element={<AdminLayout user={user} onLogout={onLogout} onViewAccount={onViewAccount} />}
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="clients" element={<AdminClientsPage />} />
        <Route path="profiles" element={<AdminProfilesPage user={user} onUserUpdated={onUserUpdated} />} />
        <Route path="companies" element={<AdminCompaniesPage user={user} />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
