import { NavLink } from "react-router-dom";
import type { User } from "../../api/cmsApi";
import { IconDashboard, IconUsers, IconBuilding, ProfileIcon } from "../ui/Icons";

const superadminNavItems = [
  { to: "/admin", end: true, label: "Dashboard", icon: IconDashboard },
  { to: "/admin/companies", end: false, label: "Companies", icon: IconBuilding },
  { to: "/admin/clients", end: false, label: "Clients", icon: IconUsers },
  { to: "/admin/profiles", end: false, label: "Profiles", icon: ProfileIcon },
];

const adminNavItems = [
  { to: "/admin/companies", end: false, label: "Companies", icon: IconBuilding },
  { to: "/admin/profiles", end: false, label: "Profiles", icon: ProfileIcon },
];

export function AdminSidebar({ user }: { user: User }) {
  const isSuperadmin = user?.type === "superadmin";
  const navItems = isSuperadmin ? superadminNavItems : adminNavItems;

  return (
    <aside className="w-52 shrink-0 flex flex-col border-r border-slate-200 bg-white shadow-sm">
      <nav className="p-2 flex flex-col gap-0.5" aria-label="Admin sections">
        {navItems.map(({ to, end, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`
            }
          >
            <Icon className="w-5 h-5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
