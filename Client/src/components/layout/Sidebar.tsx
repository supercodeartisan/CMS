import type { ReactNode } from "react";
import type { NavId } from "../../types";
import { IconCalendar } from "../ui/Icons";

export function NavIcon({
  active,
  onClick,
  title,
  label,
  showLabel,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  label?: string;
  showLabel?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`flex h-12 items-center gap-3 rounded-xl transition-all duration-200 ${showLabel ? "w-full min-w-0 justify-start px-3" : "h-12 w-12 justify-center"
        } ${active
          ? "bg-white/25 text-white shadow-lg shadow-black/10"
          : "text-white/85 hover:bg-white/15 hover:text-white"
        }`}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center">{children}</span>
      {showLabel && label != null && (
        <span className="truncate text-sm font-medium">{label}</span>
      )}
    </button>
  );
}

type SidebarProps = {
  activeNav: NavId;
  setActiveNav: (nav: NavId) => void;
  sidebarLabelsVisible: boolean;
  setSidebarLabelsVisible: (v: boolean | ((prev: boolean) => boolean)) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  userName?: string | null;
};

const sidebarStyle = {
  background: "linear-gradient(165deg, #1a6bb8 0%, #2C8FF4 40%, #155a9e 100%)",
  boxShadow: "4px 0 20px rgba(0,0,0,0.16), inset -1px 0 0 rgba(255,255,255,0.05)",
};

export function Sidebar({
  activeNav,
  setActiveNav,
  sidebarLabelsVisible,
  setSidebarLabelsVisible: _setSidebarLabelsVisible,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const onNav = (nav: NavId) => {
    setActiveNav(nav);
    onMobileClose();
  };

  const showLabels = sidebarLabelsVisible || mobileOpen;
  const navContent = (
    <>
      <nav className={`flex flex-col gap-2.5 px-3 pt-6 ${showLabels ? "items-stretch" : "items-center"}`}>
        <NavIcon
          active={activeNav === "events"}
          onClick={() => onNav("events")}
          title="Events"
          label="Events"
          showLabel={showLabels}
        >
          <IconCalendar />
        </NavIcon>
        {/* <NavIcon
          active={activeNav === "reports"}
          onClick={() => onNav("reports")}
          title="Reports"
          label="Reports"
          showLabel={showLabels}
        >
          <IconChart />
        </NavIcon> */}
      </nav>

      {/* <button
        type="button"
        onClick={() => setSidebarLabelsVisible((v) => !v)}
        className="absolute top-1/2 -right-3 z-20 flex h-8 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#2C8FF4] text-white shadow-md transition-all hover:bg-[#2388e0] hover:text-white hover:border-white/40 md:flex hidden"
        title={sidebarLabelsVisible ? "Collapse sidebar" : "Expand sidebar"}
        aria-label={sidebarLabelsVisible ? "Collapse sidebar" : "Expand sidebar"}
      > */}
      {/* <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          {sidebarLabelsVisible ? (
            <path strokeLinecap="round" strokeLinejoin="round" d="M14 6l-6 6 6 6" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6l6 6-6 6" />
          )}
        </svg>
      </button> */}

      <div className="mt-auto border-t border-white/10 px-3 pt-4 pb-5">
        <div className={`flex justify-center ${sidebarLabelsVisible ? "px-1" : "px-0"}`}>
          <span className="text-[10px] text-white/40">© {new Date().getFullYear()} Aspire</span>
        </div>
      </div>
    </>
  );

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden ${mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onMobileClose}
        aria-hidden
      />
      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-[280px] max-w-[85vw] flex-col transition-[transform,width] duration-200 ease-out md:relative md:z-auto md:h-auto md:translate-x-0 md:max-w-none ${sidebarLabelsVisible ? "md:w-44" : "md:w-16"
          } ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
        style={sidebarStyle}
      >
        {navContent}
      </aside>
    </>
  );
}
