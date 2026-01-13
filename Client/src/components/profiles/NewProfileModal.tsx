import { useState, useRef, useEffect } from "react";
import type { Profile, ProfileVisibility } from "../../api/cmsApi";

const PROFILE_CREATE_CREDITS = 50;

const AVATAR_PALETTE = [
  { bg: "#EEEDFE", color: "#4F46E5" },
  { bg: "#E1F5EE", color: "#0F6E56" },
  { bg: "#FAECE7", color: "#993C1D" },
  { bg: "#EEF0FF", color: "#3C3489" },
  { bg: "#E6F1FB", color: "#185FA5" },
  { bg: "#EAF3DE", color: "#3B6D11" },
];

function isValidImageSrc(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const s = url.trim();
  if (s.startsWith("data:image/") && s.includes(",")) return true;
  if (s.startsWith("http://") || s.startsWith("https://")) return true;
  return false;
}

function getInitials(username: string, email: string): string {
  if (username && username.trim()) {
    const parts = username.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return username.trim().slice(0, 2).toUpperCase();
  }
  if (email && email.trim()) {
    const local = email.split("@")[0];
    return local ? local.slice(0, 2).toUpperCase() : "??";
  }
  return "??";
}

export type NewProfileModalSaveExtra = { userId: string };

type Client = { id: string; username: string; email: string; isAdmin?: boolean };

type NewProfileModalProps = {
  show: boolean;
  editing: Profile | null;
  userCredits: number;
  onClose: () => void;
  onSave: (payload: { name: string; imageUrl: string | null; sourcePhotoBase64?: string | null; active: boolean; charge: number; visibility: ProfileVisibility }, extra?: NewProfileModalSaveExtra) => Promise<void>;
  isSaving: boolean;
  clients?: Client[];
  /** When false, visibility is read-only (only owner or admin/superadmin can change it). Default true. */
  canChangeVisibility?: boolean;
};

export function NewProfileModal({
  show,
  editing,
  userCredits,
  onClose,
  onSave,
  isSaving,
  clients,
  canChangeVisibility = true,
}: NewProfileModalProps) {
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [_imageFileName, setImageFileName] = useState("");
  const [active, setActive] = useState(true);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedVisibleToIds, setSelectedVisibleToIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const infoFieldsRef = useRef<HTMLDivElement>(null);
  const photoBoxRef = useRef<HTMLDivElement>(null);
  const isAdminCreate = !editing && (clients?.length ?? 0) > 0;
  const showOwnerSelectorWhenEditing = Boolean(editing && clients !== undefined);
  const showVisibilitySection = canChangeVisibility && (clients?.length ?? 0) > 0;

  const ownerId = (editing?.userId ?? selectedClientId) || "";
  const membersWithStyle = (clients ?? [])
    .filter((c) => c.id !== ownerId)
    .map((c, i) => {
      const palette = AVATAR_PALETTE[(i + 1) % AVATAR_PALETTE.length];
      const displayName = c.username?.trim() || c.email?.trim() || "—";
      return {
        id: c.id,
        name: displayName,
        role: c.isAdmin ? "Admin" : "Member",
        initials: getInitials(c.username ?? "", c.email ?? ""),
        bg: palette.bg,
        color: palette.color,
      };
    });
  const ownerClient = ownerId ? (clients ?? []).find((c) => c.id === ownerId) : null;
  const ownerMemberWithStyle = ownerClient
    ? {
      id: ownerClient.id,
      name: ownerClient.username?.trim() || ownerClient.email?.trim() || "—",
      role: ownerClient.isAdmin ? "Admin (Owner)" : "Owner",
      initials: getInitials(ownerClient.username ?? "", ownerClient.email ?? ""),
      bg: AVATAR_PALETTE[0].bg,
      color: AVATAR_PALETTE[0].color,
    }
    : null;
  useEffect(() => {
    if (show) {
      const owner = editing?.userId ?? (clients?.length ? (clients[0]?.id ?? "") : "");
      if (editing) {
        setName(editing.name);
        setImageUrl(editing.imageUrl ?? "");
        setImageFileName("");
        setActive(editing.active);
        setSelectedClientId(clients?.some((c) => c.id === editing.userId) ? editing.userId : (clients?.[0]?.id ?? editing.userId ?? ""));
        const vis = editing.visibility;
        if (vis === "all" || !vis) {
          setSelectedVisibleToIds(new Set((clients ?? []).filter((c) => c.id !== editing.userId).map((c) => c.id)));
        } else if (Array.isArray(vis)) {
          setSelectedVisibleToIds(new Set(vis.filter((id) => id !== editing.userId)));
        } else {
          setSelectedVisibleToIds(new Set((clients ?? []).filter((c) => c.id !== editing.userId).map((c) => c.id)));
        }
      } else {
        setName("");
        setImageUrl("");
        setImageFileName("");
        setActive(true);
        setSelectedClientId(clients?.length ? (clients[0]?.id ?? "") : "");
        setSelectedVisibleToIds(new Set((clients ?? []).filter((c) => c.id !== owner).map((c) => c.id)));
      }
      setMemberSearch("");
      setError(null);
      setShowConfirm(false);
      setTimeout(() => nameRef.current?.focus(), 80);
    }
  }, [show, editing, clients]);

  const readImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }
    setError(null);
    setImageFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setImageUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) readImageFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const handlePhotoClick = () => {
    if (editing) {
      fileInputRef.current?.click();
      return;
    }
    fileInputRef.current?.click();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const nameTrim = name.trim();
    if (!nameTrim) {
      setError("Name is required.");
      nameRef.current?.focus();
      return;
    }
    if (!editing) {
      if (!imageUrl.trim()) {
        setError("Please choose an image.");
        return;
      }
      if (isAdminCreate) {
        if (!selectedClientId.trim()) {
          setError("Please select an owner (client).");
          return;
        }
        await doSave(nameTrim, selectedClientId);
        return;
      }
      if (userCredits < PROFILE_CREATE_CREDITS) {
        setError(`Insufficient credits. Creating a profile costs ${PROFILE_CREATE_CREDITS} credits. You have ${userCredits}.`);
        return;
      }
      setShowConfirm(true);
      return;
    }
    const editOwnerId = showOwnerSelectorWhenEditing && selectedClientId.trim() ? selectedClientId.trim() : undefined;
    await doSave(nameTrim, undefined, editOwnerId);
  };

  const doSave = async (nameTrim: string, createForUserId?: string, editOwnerUserId?: string) => {
    setError(null);
    try {
      const effectiveOwnerId = editing?.userId ?? createForUserId ?? editOwnerUserId ?? selectedClientId ?? "";
      const idsExceptOwner = (clients ?? []).filter((c) => c.id !== effectiveOwnerId).map((c) => c.id);
      const isAllSelected =
        idsExceptOwner.length > 0 &&
        selectedVisibleToIds.size === idsExceptOwner.length &&
        idsExceptOwner.every((id) => selectedVisibleToIds.has(id));
      const visibility: ProfileVisibility = isAllSelected ? "all" : [...selectedVisibleToIds, effectiveOwnerId].filter(Boolean);
      const payload = {
        name: nameTrim,
        imageUrl: imageUrl.trim() || null,
        ...(!editing && { sourcePhotoBase64: imageUrl.trim() || null }),
        active,
        charge: PROFILE_CREATE_CREDITS,
        visibility,
      };
      if (createForUserId) {
        await onSave(payload, { userId: createForUserId });
      } else if (editing && editOwnerUserId !== undefined) {
        await onSave(payload, { userId: editOwnerUserId });
      } else {
        await onSave(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    }
  };

  const handleConfirmPay = () => {
    const nameTrim = name.trim();
    if (!nameTrim || !imageUrl.trim()) return;
    setShowConfirm(false);
    doSave(nameTrim, undefined);
  };

  const toggleVisibleTo = (id: string) => {
    setSelectedVisibleToIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredMembers = memberSearch.trim()
    ? membersWithStyle.filter((m) => m.name.toLowerCase().includes(memberSearch.trim().toLowerCase()))
    : membersWithStyle;

  const allMemberIdsExceptOwner = membersWithStyle.map((m) => m.id);
  const isAllSelected = allMemberIdsExceptOwner.length > 0 && selectedVisibleToIds.size === allMemberIdsExceptOwner.length;

  const handleToggleAll = () => {
    if (isAllSelected) {
      setSelectedVisibleToIds(new Set());
    } else {
      setSelectedVisibleToIds(new Set(allMemberIdsExceptOwner));
    }
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center animate-fade-in p-6">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => !isSaving && !showConfirm && onClose()}
        aria-hidden
      />
      <div className="relative z-10 w-full max-w-[620px] rounded-2xl bg-white shadow-[0_8px_48px_rgba(0,0,0,0.18)] overflow-hidden animate-scale-in">
        {showConfirm ? (
          <>
            <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-4">
              <h2 className="text-lg font-bold text-white">Charge with credits</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-600">
                Create <strong className="text-slate-800">{name.trim()}</strong> using your credit balance.
              </p>
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Charge amount</span>
                  <span className="font-semibold text-slate-900">{PROFILE_CREATE_CREDITS} credits</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Your balance</span>
                  <span className="font-semibold text-slate-900">{userCredits} credits</span>
                </div>
              </div>
              {error && (
                <p className="mt-4 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2" role="alert">
                  {error}
                </p>
              )}
              <div className="flex gap-3 pt-4 justify-end">
                <button
                  type="button"
                  onClick={() => { setShowConfirm(false); setError(null); }}
                  disabled={isSaving}
                  className="rounded-lg border border-[#e0e0e0] bg-white px-6 py-2.5 text-sm font-medium text-[#555] hover:bg-[#f5f5f5] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPay}
                  disabled={isSaving}
                  className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                >
                  {isSaving ? "Saving…" : "Pay & create"}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-7 pt-5 pb-4 border-b border-[#ebebeb]">
              <span className="text-base font-semibold text-[#111]">
                {editing ? "Edit profile" : "New profile"}
              </span>
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="w-8 h-8 rounded-full bg-[#f2f2f2] border-none flex items-center justify-center text-[15px] text-[#666] cursor-pointer hover:bg-[#e5e5e5] disabled:opacity-50"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="px-7 pt-6 pb-5">
                {/* Top row: photo height fills to match Name/Owner/Status/Charge column */}
                <div className="flex gap-6 items-stretch mb-6">
                  <div
                    ref={photoBoxRef}
                    {...(editing
                      ? {}
                      : {
                        role: "button",
                        tabIndex: 0,
                        onClick: handlePhotoClick,
                        onKeyDown: (e: React.KeyboardEvent) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handlePhotoClick();
                          }
                        },
                        onDrop: handleDrop,
                        onDragOver: handleDragOver,
                      })}
                    className={`w-[200px] flex-shrink-0 rounded-xl overflow-hidden bg-[#f0f0f0] border-[1.5px] border-dashed border-[#ccc] flex items-center justify-center relative min-h-[180px] ${editing ? "cursor-default" : "cursor-pointer group"}`}
                  >
                    {isValidImageSrc(imageUrl) ? (
                      <img src={imageUrl} alt="Profile" className="w-full h-full object-cover block" />
                    ) : (
                      <span className="text-sm text-[#999]">No image</span>
                    )}
                    {!editing && (
                      <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity rounded-[10px]">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                        <span className="text-xs font-medium text-white">Change photo</span>
                      </div>
                    )}
                  </div>

                  <div ref={infoFieldsRef} className="flex-1 min-w-0 max-w-[320px] flex flex-col gap-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#999] mb-1.5">
                        Name
                      </label>
                      <input
                        ref={nameRef}
                        type="text"
                        value={name}
                        onChange={(e) => { setName(e.target.value); setError(null); }}
                        className="w-full py-2 px-3 text-sm text-[#111] border border-[#e0e0e0] rounded-lg bg-white outline-none focus:border-[#4F46E5] focus:shadow-[0_0_0_3px_rgba(79,70,229,0.08)] transition-[border-color,box-shadow]"
                        placeholder="Profile name"
                      />
                    </div>
                    {(isAdminCreate || showOwnerSelectorWhenEditing || (editing && (editing.ownerUsername ?? editing.ownerEmail))) && (
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#999] mb-1.5">
                          Owner
                        </label>
                        {showOwnerSelectorWhenEditing ? (
                          <select
                            value={selectedClientId}
                            onChange={(e) => { setSelectedClientId(e.target.value); setError(null); }}
                            disabled={(clients?.length ?? 0) === 0}
                            className="w-full py-2 px-3 text-sm text-[#111] border border-[#e0e0e0] rounded-lg bg-white outline-none focus:border-[#4F46E5] focus:shadow-[0_0_0_3px_rgba(79,70,229,0.08)] disabled:opacity-70"
                          >
                            <option value="">{(clients?.length ?? 0) === 0 ? "Loading…" : "Select client…"}</option>
                            {clients?.map((c) => (
                              <option key={c.id} value={c.id}>
                                {[c.username || c.email, c.isAdmin ? " (Admin)" : ""].filter(Boolean).join("")}
                              </option>
                            ))}
                          </select>
                        ) : isAdminCreate ? (
                          <select
                            value={selectedClientId}
                            onChange={(e) => { setSelectedClientId(e.target.value); setError(null); }}
                            className="w-full py-2 px-3 text-sm text-[#111] border border-[#e0e0e0] rounded-lg bg-white outline-none focus:border-[#4F46E5] focus:shadow-[0_0_0_3px_rgba(79,70,229,0.08)]"
                            required
                          >
                            <option value="">Select client…</option>
                            {clients?.map((c) => (
                              <option key={c.id} value={c.id}>
                                {[c.username || c.email, c.isAdmin ? " (Admin)" : ""].filter(Boolean).join("")}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="py-2 px-3 text-sm text-[#444] bg-[#f7f7f7] border border-[#ebebeb] rounded-lg">
                            {editing?.ownerUsername ?? editing?.ownerEmail ?? "—"}
                          </div>
                        )}
                      </div>
                    )}
                    {/* Status row: active/inactive switcher for both create and edit (edit shows "Inactive (expired)" when expired) */}
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#999] mb-1.5">
                        Status
                      </label>
                      {editing && editing.nextPaymentAt && new Date(editing.nextPaymentAt) <= new Date() ? (
                        <div className="py-2 px-3 text-sm text-[#444] bg-[#f7f7f7] border border-[#ebebeb] rounded-lg">
                          Inactive (expired)
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5 py-2 px-3 bg-[#f7f7f7] border border-[#ebebeb] rounded-lg">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            onClick={() => setActive(!active)}
                            className="relative w-9 h-5 rounded-full flex-shrink-0 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-[#4F46E5] focus:ring-offset-2"
                            style={{ background: active ? "#4F46E5" : "#ccc" }}
                          >
                            <span
                              className="absolute top-[3px] w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-[left] duration-200"
                              style={{ left: active ? "19px" : "3px" }}
                            />
                          </button>
                          <span className="text-sm text-[#111]">{active ? "Active" : "Inactive"}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#999] mb-1.5">Charge</label>
                      <div className="py-2 px-3 text-sm font-semibold text-[#444] bg-[#f7f7f7] border border-[#ebebeb] rounded-lg">
                        {PROFILE_CREATE_CREDITS} credits
                      </div>
                    </div>
                  </div>
                </div>

                {/* Visible to team members */}
                {showVisibilitySection && (
                  <>
                    <div className="h-px bg-[#ebebeb] my-1 mb-5" />
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#999] mb-2.5">
                      Visible to team members
                    </div>
                    {canChangeVisibility ? (
                      <>
                        <div className="flex items-center gap-2 py-2 px-3 border border-[#e0e0e0] rounded-lg bg-white mb-2 focus-within:border-[#4F46E5] focus-within:shadow-[0_0_0_3px_rgba(79,70,229,0.08)]">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#bbb" strokeWidth="2.5">
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.35-4.35" />
                          </svg>
                          <input
                            type="text"
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            placeholder="Search members..."
                            className="border-none outline-none text-[13px] text-[#111] bg-transparent w-full placeholder:text-[#bbb]"
                          />
                        </div>
                        <div className="border border-[#e0e0e0] rounded-[10px] overflow-hidden max-h-[192px] overflow-y-auto">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={handleToggleAll}
                            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleToggleAll(); } }}
                            className={`flex items-center gap-3 py-2.5 px-3.5 cursor-pointer border-b border-[#f2f2f2] hover:bg-[#fafafa] ${isAllSelected ? "bg-[#f3f2ff]" : ""}`}
                          >
                            <div className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 bg-[#4F46E5]/15 text-[#4F46E5]">
                              All
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-[#222]">All team members</div>
                              <div className="text-xs text-[#aaa]">Visible to everyone</div>
                            </div>
                            <div
                              className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center flex-shrink-0 ${isAllSelected ? "bg-[#4F46E5] border-[#4F46E5]" : "border-[#d0d0d0] bg-white"}`}
                              aria-hidden
                            >
                              {isAllSelected && (
                                <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                                  <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              )}
                            </div>
                          </div>
                          {ownerMemberWithStyle && (!memberSearch.trim() || ownerMemberWithStyle.name.toLowerCase().includes(memberSearch.trim().toLowerCase())) && (
                            <div
                              className="flex items-center gap-3 py-2.5 px-3.5 border-b border-[#f2f2f2] bg-[#f3f2ff] cursor-default"
                              aria-disabled
                            >
                              <div
                                className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0"
                                style={{ background: ownerMemberWithStyle.bg, color: ownerMemberWithStyle.color }}
                              >
                                {ownerMemberWithStyle.initials}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-[#222]">{ownerMemberWithStyle.name}</div>
                                <div className="text-xs text-[#aaa]">{ownerMemberWithStyle.role}</div>
                              </div>
                              <div
                                className="w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center flex-shrink-0 bg-[#4F46E5] border-[#4F46E5] opacity-80"
                                aria-hidden
                              >
                                <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                                  <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </div>
                            </div>
                          )}
                          {filteredMembers.map((m) => (
                            <div
                              key={m.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleVisibleTo(m.id)}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleVisibleTo(m.id); } }}
                              className={`flex items-center gap-3 py-2.5 px-3.5 cursor-pointer border-b border-[#f2f2f2] last:border-b-0 hover:bg-[#fafafa] ${selectedVisibleToIds.has(m.id) ? "bg-[#f3f2ff]" : ""}`}
                            >
                              <div
                                className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0"
                                style={{ background: m.bg, color: m.color }}
                              >
                                {m.initials}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-[#222]">{m.name}</div>
                                <div className="text-xs text-[#aaa]">{m.role}</div>
                              </div>
                              <div
                                className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center flex-shrink-0 ${selectedVisibleToIds.has(m.id) ? "bg-[#4F46E5] border-[#4F46E5]" : "border-[#d0d0d0] bg-white"}`}
                                aria-hidden
                              >
                                {selectedVisibleToIds.has(m.id) && (
                                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                                    <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5 items-center min-h-[34px] mt-3">
                          {ownerMemberWithStyle && (
                            <span
                              className="inline-flex items-center gap-1 py-1 pl-2 pr-2.5 rounded-full text-xs font-medium opacity-90"
                              style={{ background: ownerMemberWithStyle.bg }}
                            >
                              <span
                                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold"
                                style={{ background: `${ownerMemberWithStyle.color}22`, color: ownerMemberWithStyle.color }}
                              >
                                {ownerMemberWithStyle.initials}
                              </span>
                              <span style={{ color: ownerMemberWithStyle.color }}>{ownerMemberWithStyle.name}</span>
                              <span className="text-[10px] text-[#888] ml-0.5">(Owner)</span>
                            </span>
                          )}
                          {selectedVisibleToIds.size === 0 && !ownerMemberWithStyle ? (
                            <span className="text-[13px] text-[#ccc]">No members selected</span>
                          ) : selectedVisibleToIds.size > 0 ? (
                            [...selectedVisibleToIds].map((id) => {
                              const m = membersWithStyle.find((x) => x.id === id);
                              if (!m) return null;
                              return (
                                <span
                                  key={m.id}
                                  className="inline-flex items-center gap-1 py-1 pl-2 pr-2.5 rounded-full text-xs font-medium"
                                  style={{ background: m.bg }}
                                >
                                  <span
                                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold"
                                    style={{ background: `${m.color}22`, color: m.color }}
                                  >
                                    {m.initials}
                                  </span>
                                  <span style={{ color: m.color }}>{m.name}</span>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => { e.stopPropagation(); toggleVisibleTo(m.id); }}
                                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleVisibleTo(m.id); } }}
                                    className="cursor-pointer opacity-50 hover:opacity-100 text-[13px] ml-0.5"
                                    style={{ color: m.color }}
                                    aria-label={`Remove ${m.name}`}
                                  >
                                    ✕
                                  </span>
                                </span>
                              );
                            })
                          ) : null}
                        </div>
                      </>
                    ) : null}
                  </>
                )}

                {/* When user cannot edit visibility, don't show the list */}
                {!canChangeVisibility && (editing?.visibility !== undefined || (clients?.length ?? 0) > 0) && (
                  <>
                    <div className="h-px bg-[#ebebeb] my-1 mb-5" />
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#999] mb-1.5">Visibility</div>
                    <div className="py-2 px-3 text-sm text-[#444] bg-[#f7f7f7] border border-[#ebebeb] rounded-lg">
                      {editing?.visibility === "all" || (Array.isArray(editing?.visibility) && editing.visibility.length === 0)
                        ? "All team members"
                        : Array.isArray(editing?.visibility)
                          ? `Selected (${editing.visibility.length})`
                          : "All team members"}
                    </div>
                  </>
                )}

                {error && (
                  <p className="mt-4 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2" role="alert">
                    {error}
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 px-7 py-4 pt-3.5 border-t border-[#ebebeb]">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSaving}
                  className="py-2.5 px-5 text-sm font-medium rounded-lg border border-[#e0e0e0] bg-white text-[#555] hover:bg-[#f5f5f5] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="py-2.5 px-7 text-sm font-semibold rounded-lg border-none bg-[#4F46E5] text-white hover:bg-[#4338CA] disabled:opacity-50"
                >
                  {isSaving ? "Saving…" : editing ? "Save" : "Create"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
