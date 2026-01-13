import { useState, useRef, useEffect } from "react";
import type { User } from "../../api/cmsApi";
import { useAvatarUrl } from "../../hooks/useAvatarUrl";

type UserMenuProps = {
  user: User;
  onProfile: () => void;
  onLogout: () => void;
  /** Use "light" for white/light headers (e.g. admin), "dark" for dark headers (e.g. customer) */
  variant?: "dark" | "light";
};

function UserIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );
}

export function UserMenu({ user, onProfile, onLogout, variant = "dark" }: UserMenuProps) {
  const { src: avatarSrc } = useAvatarUrl(user.avatarUrl);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isLight = variant === "light";

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [open]);

  const displayName = user.type === "superadmin" ? `${user.username} - Super Admin` : user.type === "admin" ? `${user.username} - Admin` : user.username;
  const triggerClass = isLight
    ? "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
    : "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/90 hover:bg-white/20 transition-colors";
  const iconClass = isLight ? "h-5 w-5 shrink-0 text-slate-600" : "h-5 w-5 shrink-0 text-white";
  const chevronClass = isLight ? "h-4 w-4 shrink-0 text-slate-500" : "h-4 w-4 shrink-0 text-white/70";

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={triggerClass}
        title={displayName}
      >
        {avatarSrc ? (
          <img src={avatarSrc} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        ) : (
          <UserIcon className={iconClass} />
        )}
        <span className="truncate max-w-[120px] sm:max-w-[180px]">{displayName}</span>
        <svg className={chevronClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg z-50">
          <button
            type="button"
            onClick={() => { setOpen(false); onProfile(); }}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
          >
            <UserIcon className="h-4 w-4 text-slate-500" />
            Profile
          </button>
          <button
            type="button"
            onClick={() => { setOpen(false); onLogout(); }}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
          >
            <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
