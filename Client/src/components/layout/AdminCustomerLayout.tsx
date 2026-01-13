import { NavLink, Outlet, useLocation } from "react-router-dom";
import { ProfileIcon, IconBuilding } from "../ui/Icons";

const navItems = [
  { to: "/companies", label: "Accounts", icon: IconBuilding, end: false },
  { to: "/profiles", label: "Profiles", icon: ProfileIcon, end: false },
];

function isProfilesSection(pathname: string) {
  return pathname === "/profiles" || pathname.startsWith("/profiles/");
}

function isCompaniesSection(pathname: string) {
  return pathname === "/companies" || pathname.startsWith("/companies/");
}

export function AdminCustomerLayout() {
  const location = useLocation();

  return (
    <div className="flex flex-1 min-h-0">
      <aside className="w-52 shrink-0 flex flex-col border-r border-slate-200 bg-white shadow-sm">
        <nav className="p-2 flex flex-col gap-0.5" aria-label="Admin sections">
          {navItems.map(({ to, label, icon: Icon, end }) => {
            const isProfiles = to === "/profiles";
            const isCompanies = to === "/companies";
            const active = isProfiles
              ? isProfilesSection(location.pathname)
              : isCompanies
                ? isCompaniesSection(location.pathname)
                : (end ? location.pathname === "/" : location.pathname.startsWith(to));
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={() =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                {label}
              </NavLink>
            );
          })}
        </nav>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
