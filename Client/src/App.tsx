import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LandingPage } from "./components/landing/LandingPage";
import { AuthView } from "./components/auth/AuthView";
import { CompanyRegisterPage } from "./components/auth/CompanyRegisterPage";
import { AccountDetailsModal } from "./components/user/AccountDetailsModal";
import { CreditsDialog } from "./components/user/CreditsDialog";
import { RefetchUserOnFocus } from "./components/user/RefetchUserOnFocus";
import { AdminPage } from "./components/app/AdminPage";
import { CustomerPage } from "./components/app/CustomerPage";
import { SuperadminPage } from "./components/app/SuperadminPage";
import { cmsApi, type User } from "./api/cmsApi";
import { CrownLoader } from "./components/ui/CrownLoader";
import { NotificationsProvider } from "./context/NotificationContext";
import { LoadingOverlayProvider } from "./context/LoadingOverlayContext";

const SESSION_USER_KEY = "cms_user";

function getStoredUser(): User | null {
  try {
    const raw = sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as User;
    return data?.id ? data : null;
  } catch {
    return null;
  }
}

function setStoredUser(user: User | null) {
  try {
    if (user) sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(SESSION_USER_KEY);
  } catch { /* ignore */ }
}

function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_USER_KEY);
  } catch { /* ignore */ }
}

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showCreditsModal, setShowCreditsModal] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored) {
      setAuthChecked(true);
      return;
    }
    setUser(stored);
    cmsApi.auth
      .me()
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setStoredUser(data.user);
        } else {
          clearSession();
          setUser(null);
        }
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
      setUser(null);
    };
    window.addEventListener("cms-unauthorized", onUnauthorized);
    return () => window.removeEventListener("cms-unauthorized", onUnauthorized);
  }, []);

  const handleSignup = useCallback(async (email: string, username: string, password: string, companyName: string, userType: "admin" | "customer", inviteCode?: string) => {
    setAuthError(null);
    const data = await cmsApi.auth.signup(email, username, password, companyName, userType, inviteCode);
    if (data?.user) {
      setUser(data.user);
      setStoredUser(data.user);
    }
    return data;
  }, []);

  const handleLogin = useCallback(async (username: string, password: string) => {
    setAuthError(null);
    const data = await cmsApi.auth.login(username, password);
    if (data?.user) {
      setUser(data.user);
      setStoredUser(data.user);
    }
  }, []);

  const handleLogout = useCallback(() => {
    cmsApi.auth.logout().catch(() => { });
    setUser(null);
    setAuthError(null);
    clearSession();
  }, []);

  if (!authChecked) {
    return (
      <div className="crown-loader-first-page">
        <CrownLoader message="Loading" showText={true} textLight />
      </div>
    );
  }

  if (!user) {
    return (
      <BrowserRouter>
        <LoadingOverlayProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/login"
              element={
                <AuthView
                  onSignup={handleSignup}
                  onLogin={handleLogin}
                  authError={authError}
                  clearError={() => setAuthError(null)}
                />
              }
            />
            <Route path="/register-company" element={<CompanyRegisterPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </LoadingOverlayProvider>
      </BrowserRouter>
    );
  }

  const isAdmin = user.type === "admin" || user.type === "superadmin";

  return (
    <BrowserRouter>
      <NotificationsProvider>
        <LoadingOverlayProvider>
          <RefetchUserOnFocus user={user} onUserUpdated={(u) => { setUser(u); setStoredUser(u); }} />
          <div className="fixed inset-0 flex flex-col overflow-hidden bg-slate-100">
            {user.type === "superadmin" ? (
              <SuperadminPage
                user={user}
                onLogout={handleLogout}
                onViewAccount={() => setShowAccountModal(true)}
                onUserUpdated={(u) => { setUser(u); setStoredUser(u); }}
              />
            ) : user.type === "admin" ? (
              <AdminPage
                user={user}
                onLogout={handleLogout}
                onViewAccount={() => setShowAccountModal(true)}
                onUserUpdated={(u) => { setUser(u); setStoredUser(u); }}
              />
            ) : (
              <CustomerPage
                user={user}
                onLogout={handleLogout}
                onViewAccount={() => setShowAccountModal(true)}
                onUserUpdated={(u) => { setUser(u); setStoredUser(u); }}
              />
            )}

            {showAccountModal && (
              <AccountDetailsModal
                user={user}
                onClose={() => setShowAccountModal(false)}
                onUserUpdated={(u) => { setUser(u); setStoredUser(u); }}
              />
            )}
            {isAdmin && (
              <CreditsDialog show={showCreditsModal} user={user} onClose={() => setShowCreditsModal(false)} />
            )}
          </div>
        </LoadingOverlayProvider>
      </NotificationsProvider>
    </BrowserRouter>
  );
}
