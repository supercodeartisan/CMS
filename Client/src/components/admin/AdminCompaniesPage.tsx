import { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import type { User } from "../../api/cmsApi";
import { cmsApi } from "../../api/cmsApi";
import { formatDateTime } from "../../utils/format";
import { TableActionButtons } from "../ui/TableActionButtons";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";
import { useNotifications } from "../../context/NotificationContext";
import { IconArrowLeft, IconCharge, IconWalletCollect, IconBuilding, IconPlus, IconShuffle, IconCopy, IconEye, IconEyeSlash } from "../ui/Icons";

type Company = {
  id: string;
  name: string;
  adminName: string;
  adminEmail: string;
  active: boolean;
  inviteCode: string | null;
  createdAt: string;
  memberCount: number;
};

type CompanyMember = {
  id: string;
  companyId?: string | null;
  companyName?: string;
  email: string;
  username: string;
  userType?: "admin" | "customer";
  status?: "active" | "pending";
  credits?: number;
  createdAt: string;
};

type AdminCompaniesPageProps = {
  user: User;
  onUserUpdated?: (user: User) => void;
};

type CompanySummaryCardProps = {
  companyName: string;
  totalUsers: number;
  activeUsers: number;
};

function CompanySummaryCard({ companyName, totalUsers, activeUsers }: CompanySummaryCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">Company</h3>
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:gap-4">
          <div className="sm:border-r sm:border-slate-200 sm:pr-4 sm:min-w-0">
            <p className="text-sm text-slate-700 truncate" title={companyName}>
              Company {companyName}
            </p>
          </div>
          <div className="sm:flex-1 min-w-0 text-sm text-slate-700">
            <span>{totalUsers} total</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span className="font-medium text-emerald-600">{activeUsers} active</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AdminCompaniesPage({ user, onUserUpdated }: AdminCompaniesPageProps) {
  const canManageCompanies = user?.type === "superadmin";
  const canApproveUsers = user?.type === "admin" || user?.type === "superadmin";
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [selectedCompanyName, setSelectedCompanyName] = useState("");
  const [companyMembers, setCompanyMembers] = useState<CompanyMember[]>([]);
  const [companyUsers, setCompanyUsers] = useState<CompanyMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [editCompanyId, setEditCompanyId] = useState<string | null>(null);
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editAdminName, setEditAdminName] = useState("");
  const [editAdminEmail, setEditAdminEmail] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editMember, setEditMember] = useState<CompanyMember | null>(null);
  const [editMemberUsername, setEditMemberUsername] = useState("");
  const [editMemberEmail, setEditMemberEmail] = useState("");
  const [editMemberActive, setEditMemberActive] = useState(true);
  const [editMemberSaving, setEditMemberSaving] = useState(false);
  const [editMemberError, setEditMemberError] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<CompanyMember | null>(null);
  const [deletingMember, setDeletingMember] = useState(false);
  const [deleteMemberError, setDeleteMemberError] = useState<string | null>(null);
  const [memberToCharge, setMemberToCharge] = useState<CompanyMember | null>(null);
  const [chargeAmount, setChargeAmount] = useState("50");
  const [chargingMember, setChargingMember] = useState(false);
  const [chargeMemberError, setChargeMemberError] = useState<string | null>(null);
  const [memberToFund, setMemberToFund] = useState<CompanyMember | null>(null);
  const [fundAmount, setFundAmount] = useState("50");
  const [fundingMember, setFundingMember] = useState(false);
  const [fundMemberError, setFundMemberError] = useState<string | null>(null);
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [createCompanyError, setCreateCompanyError] = useState<string | null>(null);
  const DEFAULT_ACCOUNT_PASSWORD = "FB@2026!";
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccountUsername, setNewAccountUsername] = useState("");
  const [newAccountEmail, setNewAccountEmail] = useState("");
  const [newAccountPassword, setNewAccountPassword] = useState(DEFAULT_ACCOUNT_PASSWORD);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [createAccountError, setCreateAccountError] = useState<string | null>(null);
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  const { addNotification } = useNotifications();

  const loadCompanyMembers = useCallback(async (companyId: string, companyName: string) => {
    setMembersLoading(true);
    setMembersError(null);
    setSelectedCompanyId(companyId);
    setSelectedCompanyName(companyName);
    try {
      const data = await cmsApi.admin.companyMembers(companyId);
      setCompanyMembers(
        (data.members || []).map((m) => ({
          ...m,
          companyId,
          companyName,
        }))
      );
    } catch (e) {
      setMembersError(e instanceof Error ? e.message : "Failed to load company clients.");
      setCompanyMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (canManageCompanies) {
        const companiesData = await cmsApi.admin.companies();
        setCompanies(companiesData.companies);
        setCompanyUsers([]);
      } else {
        const usersData = await cmsApi.admin.companyPendingUsers();
        setCompanies([]);
        setCompanyUsers(
          (usersData.users || []).map((u) => ({
            id: u.id,
            companyId: u.companyId,
            companyName: u.companyName,
            email: u.email,
            username: u.username,
            userType: u.userType,
            status: u.status === "pending" ? "pending" : "active",
            credits: Number(u.credits ?? 0),
            createdAt: u.createdAt,
          }))
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, [canManageCompanies]);

  useEffect(() => {
    if (canApproveUsers) loadData();
  }, [canApproveUsers, loadData]);

  const handleToggleActive = async (company: Company) => {
    setActionLoading((prev) => ({ ...prev, [company.id]: true }));
    try {
      await cmsApi.admin.updateCompany(company.id, { active: !company.active });
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update active.");
    } finally {
      setActionLoading((prev) => ({ ...prev, [company.id]: false }));
    }
  };

  const openEditModal = (company: Company) => {
    setEditCompanyId(company.id);
    setEditCompanyName(company.name ?? "");
    setEditAdminName(company.adminName ?? "");
    setEditAdminEmail(company.adminEmail ?? "");
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCompanyId) return;
    setEditError(null);
    setEditSaving(true);
    try {
      await cmsApi.admin.updateCompany(editCompanyId, {
        name: editCompanyName.trim() || undefined,
        adminName: editAdminName.trim() || undefined,
        adminEmail: editAdminEmail.trim() || undefined,
      });
      setEditCompanyId(null);
      await loadData();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Failed to update.");
    } finally {
      setEditSaving(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCompanyName.trim();
    if (!name) {
      setCreateCompanyError("Company name is required.");
      return;
    }
    setCreateCompanyError(null);
    setCreatingCompany(true);
    try {
      const created = await cmsApi.admin.createCompany(name);
      setCompanies((prev) => [created, ...prev]);
      setShowAddCompany(false);
      setNewCompanyName("");
    } catch (e) {
      setCreateCompanyError(e instanceof Error ? e.message : "Failed to create company.");
    } finally {
      setCreatingCompany(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = newAccountUsername.trim();
    const email = newAccountEmail.trim().toLowerCase();
    const password = newAccountPassword;
    if (!username) {
      setCreateAccountError("Username is required.");
      return;
    }
    if (!email) {
      setCreateAccountError("Email is required.");
      return;
    }
    if (password.length < 6) {
      setCreateAccountError("Password must be at least 6 characters.");
      return;
    }
    setCreateAccountError(null);
    setCreatingAccount(true);
    const isSuperadminCreatingForCompany = canManageCompanies && selectedCompanyId;
    try {
      const result = await cmsApi.admin.createCompanyMember({
        username,
        email,
        password,
        ...(isSuperadminCreatingForCompany ? { companyId: selectedCompanyId! } : {}),
      });
      const newMember: CompanyMember = {
        id: result.user.id,
        companyId: result.user.companyId ?? undefined,
        companyName: result.user.companyName ?? undefined,
        email: result.user.email,
        username: result.user.username,
        userType: "customer",
        status: (result.user.status === "active" ? "active" : "pending") as "active" | "pending",
        credits: result.user.credits ?? 0,
        createdAt: result.user.createdAt,
      };
      if (isSuperadminCreatingForCompany) {
        setCompanyMembers((prev) => [newMember, ...prev]);
      } else {
        setCompanyUsers((prev) => [newMember, ...prev]);
      }
      setShowAddAccount(false);
      setNewAccountUsername("");
      setNewAccountEmail("");
      setNewAccountPassword(DEFAULT_ACCOUNT_PASSWORD);
      setShowAccountPassword(false);
      addNotification({
        type: "success",
        title: "Account created",
        message: `${result.user.username} has been added${isSuperadminCreatingForCompany ? ` to ${selectedCompanyName}` : " to your company"}.`,
      });
    } catch (e) {
      setCreateAccountError(e instanceof Error ? e.message : "Failed to create account.");
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleShuffleCode = async (company: Company) => {
    setActionLoading((prev) => ({ ...prev, [company.id]: true }));
    try {
      const updated = await cmsApi.admin.updateCompany(company.id, { shuffleCode: true });
      setCompanies((prev) => prev.map((c) => (c.id === company.id ? { ...c, inviteCode: updated.inviteCode } : c)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to shuffle code.");
    } finally {
      setActionLoading((prev) => ({ ...prev, [company.id]: false }));
    }
  };

  const handleConfirmDelete = async () => {
    if (!companyToDelete) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await cmsApi.admin.deleteCompany(companyToDelete.id);
      setCompanyToDelete(null);
      await loadData();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete.");
    } finally {
      setDeleting(false);
    }
  };

  const handleApproveMember = async (id: string) => {
    setActionLoading((prev) => ({ ...prev, [id]: true }));
    try {
      await cmsApi.admin.approveCompanyPendingUser(id);
      if (canManageCompanies && selectedCompanyId) {
        await loadCompanyMembers(selectedCompanyId, selectedCompanyName);
      } else {
        await loadData();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to approve user.");
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleRejectMember = async (id: string) => {
    setActionLoading((prev) => ({ ...prev, [id]: true }));
    try {
      await cmsApi.admin.rejectCompanyPendingUser(id);
      if (canManageCompanies && selectedCompanyId) {
        await loadCompanyMembers(selectedCompanyId, selectedCompanyName);
      } else {
        await loadData();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to reject user.");
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  const openEditMemberModal = (member: CompanyMember) => {
    setEditMember(member);
    setEditMemberUsername(member.username ?? "");
    setEditMemberEmail(member.email ?? "");
    setEditMemberActive((member.status ?? "active") === "active");
    setEditMemberError(null);
  };

  const handleEditMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMember) return;
    setEditMemberError(null);
    setEditMemberSaving(true);
    try {
      await cmsApi.admin.updateClient(editMember.id, {
        username: editMemberUsername.trim() || undefined,
        email: editMemberEmail.trim() || undefined,
        status: editMemberActive ? "active" : "pending",
      });
      setEditMember(null);
      if (canManageCompanies && selectedCompanyId) {
        await loadCompanyMembers(selectedCompanyId, selectedCompanyName);
      } else {
        await loadData();
      }
    } catch (e) {
      setEditMemberError(e instanceof Error ? e.message : "Failed to update member.");
    } finally {
      setEditMemberSaving(false);
    }
  };

  const handleConfirmDeleteMember = async () => {
    if (!memberToDelete) return;
    setDeleteMemberError(null);
    setDeletingMember(true);
    try {
      await cmsApi.admin.deleteClient(memberToDelete.id);
      setMemberToDelete(null);
      if (canManageCompanies && selectedCompanyId) {
        await loadCompanyMembers(selectedCompanyId, selectedCompanyName);
      } else {
        await loadData();
      }
    } catch (e) {
      setDeleteMemberError(e instanceof Error ? e.message : "Failed to delete member.");
    } finally {
      setDeletingMember(false);
    }
  };

  const openChargeMemberModal = (member: CompanyMember) => {
    setMemberToCharge(member);
    setChargeAmount("50");
    setChargeMemberError(null);
  };

  const openFundMemberModal = (member: CompanyMember) => {
    setMemberToFund(member);
    setFundAmount("50");
    setFundMemberError(null);
  };

  const handleFundMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToFund) return;
    const amount = Number(fundAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) {
      setFundMemberError("Enter a valid whole number greater than 0.");
      return;
    }

    setFundMemberError(null);
    setFundingMember(true);
    try {
      const fundedMemberName = memberToFund.username;
      const result = await cmsApi.admin.fundCompanyMemberCredits(memberToFund.id, amount);
      const updatedMemberCredits = Number(result.member?.credits ?? 0);
      const updatedActorCredits = Number(result.actorCredits ?? (user.credits ?? 0));

      setCompanyUsers((prev) =>
        prev.map((m) =>
          m.id === memberToFund.id ? { ...m, credits: updatedMemberCredits } : m
        )
      );
      setCompanyMembers((prev) =>
        prev.map((m) =>
          m.id === memberToFund.id ? { ...m, credits: updatedMemberCredits } : m
        )
      );

      if (onUserUpdated) {
        onUserUpdated({
          ...user,
          credits: updatedActorCredits,
        });
      }

      addNotification({
        type: "success",
        title: "Credits collected",
        message: `${amount} credit${amount === 1 ? "" : "s"} collected from ${fundedMemberName}.`,
      });

      setMemberToFund(null);
      setFundAmount("50");
    } catch (e) {
      setFundMemberError(e instanceof Error ? e.message : "Failed to collect credits.");
    } finally {
      setFundingMember(false);
    }
  };

  const handleChargeMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToCharge) return;
    const amount = Number(chargeAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) {
      setChargeMemberError("Enter a valid whole number greater than 0.");
      return;
    }

    setChargeMemberError(null);
    setChargingMember(true);
    try {
      const chargedMemberName = memberToCharge.username;
      const result = await cmsApi.admin.chargeCompanyMemberCredits(memberToCharge.id, amount);
      const updatedMemberCredits = Number(result.member?.credits ?? 0);
      const updatedActorCredits = Number(result.actorCredits ?? (user.credits ?? 0));

      setCompanyUsers((prev) =>
        prev.map((m) =>
          m.id === memberToCharge.id ? { ...m, credits: updatedMemberCredits } : m
        )
      );
      setCompanyMembers((prev) =>
        prev.map((m) =>
          m.id === memberToCharge.id ? { ...m, credits: updatedMemberCredits } : m
        )
      );

      if (onUserUpdated) {
        onUserUpdated({
          ...user,
          credits: updatedActorCredits,
        });
      }

      addNotification({
        type: "success",
        title: "Credits charged",
        message: `${amount} credit${amount === 1 ? "" : "s"} sent to ${chargedMemberName}.`,
      });

      setMemberToCharge(null);
      setChargeAmount("50");
    } catch (e) {
      setChargeMemberError(e instanceof Error ? e.message : "Failed to charge credits.");
    } finally {
      setChargingMember(false);
    }
  };

  useEffect(() => {
    if (!selectedCompanyId) return;
    const selectedCompany = companies.find((c) => c.id === selectedCompanyId);
    if (!selectedCompany) {
      setSelectedCompanyId(null);
      setSelectedCompanyName("");
      setCompanyMembers([]);
      setMembersError(null);
      return;
    }
    if (selectedCompany.name !== selectedCompanyName) setSelectedCompanyName(selectedCompany.name);
  }, [companies, selectedCompanyId, selectedCompanyName]);

  useEffect(() => {
    if (loading) showGlobalLoader("Loading companies");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [loading, showGlobalLoader, hideGlobalLoader]);

  if (!canApproveUsers) {
    return (
      <div className="flex flex-1 flex-col min-h-0 p-4 sm:p-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Company</h2>
          <p className="mt-2 text-sm">
            Company approvals and company management are available for admin accounts.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="flex flex-1 min-h-0 p-4 sm:p-6" aria-busy="true" />;
  }

  const showingSelectedCompanyPage = canManageCompanies && !!selectedCompanyId;

  if (!canManageCompanies) {
    const visibleCompanyUsers = companyUsers.filter((m) => (m.userType ?? "customer") === "customer");
    const companyNameForCard = companyUsers[0]?.companyName || "Your company";
    const totalUsers = visibleCompanyUsers.length;
    const activeUsers = visibleCompanyUsers.filter((m) => (m.status ?? "active") === "active").length;

    return (
      <div className="flex flex-1 flex-col min-h-0 p-4 sm:p-6 overflow-auto">
        <div className="space-y-6">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}

          <CompanySummaryCard
            companyName={companyNameForCard}
            totalUsers={totalUsers}
            activeUsers={activeUsers}
          />

          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-800">Company members</h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddAccount(true);
                  setNewAccountUsername("");
                  setNewAccountEmail("");
                  setNewAccountPassword(DEFAULT_ACCOUNT_PASSWORD);
                  setShowAccountPassword(false);
                  setCreateAccountError(null);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
              >
                <IconPlus className="h-4 w-4" />
                Add account
              </button>
            </div>
            {visibleCompanyUsers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500 text-sm">
                No members found.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Username</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Email</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Role</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Status</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Credit</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Registered at</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleCompanyUsers.map((member) => {
                      const isPending = (member.status ?? "active") === "pending";
                      const canChargeMember = member.userType === "customer" && member.id !== user.id;
                      return (
                        <tr key={member.id} className="bg-white hover:bg-slate-50">
                          <td className="px-4 py-3 text-sm text-slate-700">{member.username}</td>
                          <td className="px-4 py-3 text-sm text-slate-700">{member.email}</td>
                          <td className="px-4 py-3 text-sm text-slate-700 capitalize">{member.userType || "customer"}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPending ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-emerald-100 text-emerald-800 border border-emerald-200"}`}>
                              {isPending ? "Pending" : "Active"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-slate-700">{member.credits ?? 0}</td>
                          <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(member.createdAt)}</td>
                          <td className="px-4 py-3 text-left">
                            <div className="flex items-center gap-2">
                              {isPending && member.userType === "customer" ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleApproveMember(member.id)}
                                    disabled={!!actionLoading[member.id]}
                                    className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
                                  >
                                    {actionLoading[member.id] ? "…" : "Approve"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRejectMember(member.id)}
                                    disabled={!!actionLoading[member.id]}
                                    className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 hover:border-red-400 disabled:opacity-60"
                                  >
                                    {actionLoading[member.id] ? "…" : "Reject"}
                                  </button>
                                </>
                              ) : (
                                <>
                                  {canChargeMember && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openChargeMemberModal(member)}
                                        disabled={chargingMember}
                                        className="inline-flex items-center justify-center rounded-lg border border-amber-300 bg-white p-1.5 text-amber-700 hover:bg-amber-50 hover:border-amber-400 disabled:opacity-50"
                                        aria-label="Charge credits"
                                        title="Charge credits"
                                      >
                                        <IconCharge className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openFundMemberModal(member)}
                                        disabled={fundingMember}
                                        className="inline-flex items-center justify-center rounded-lg border border-emerald-300 bg-white p-1.5 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-400 disabled:opacity-50"
                                        aria-label="Collect credits from member"
                                        title="Collect credits from member"
                                      >
                                        <IconWalletCollect className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  )}
                                  <TableActionButtons
                                    onEdit={() => openEditMemberModal(member)}
                                    onDelete={() => setMemberToDelete(member)}
                                    size="sm"
                                    disabled={!!actionLoading[member.id] || deletingMember}
                                  />
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {memberToCharge && createPortal(
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="charge-member-title">
              <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
                <h2 id="charge-member-title" className="text-lg font-semibold text-slate-800">Charge member credits</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Transfer credits from your account to <strong className="text-slate-800">{memberToCharge.username}</strong>.
                </p>
                <form onSubmit={handleChargeMemberSubmit} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="charge-amount" className="block text-sm font-medium text-slate-700">Amount</label>
                    <input
                      id="charge-amount"
                      type="number"
                      min={1}
                      step={1}
                      value={chargeAmount}
                      onChange={(e) => setChargeAmount(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      placeholder="Enter credits"
                    />
                  </div>
                  {chargeMemberError && <p className="text-sm text-red-600">{chargeMemberError}</p>}
                  <div className="flex gap-3 justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => { if (!chargingMember) { setMemberToCharge(null); setChargeMemberError(null); } }}
                      disabled={chargingMember}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={chargingMember}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {chargingMember ? "Charging…" : "Charge"}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

          {memberToFund && createPortal(
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="fund-member-title">
              <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
                <h2 id="fund-member-title" className="text-lg font-semibold text-slate-800">Collect credits from member</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Transfer credits from <strong className="text-slate-800">{memberToFund.username}</strong> to your account. Member balance: <strong>{memberToFund.credits ?? 0}</strong> credits.
                </p>
                <form onSubmit={handleFundMemberSubmit} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="fund-amount" className="block text-sm font-medium text-slate-700">Amount</label>
                    <input
                      id="fund-amount"
                      type="number"
                      min={1}
                      step={1}
                      max={memberToFund.credits ?? 0}
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      placeholder="Enter credits"
                    />
                  </div>
                  {fundMemberError && <p className="text-sm text-red-600">{fundMemberError}</p>}
                  <div className="flex gap-3 justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => { if (!fundingMember) { setMemberToFund(null); setFundMemberError(null); } }}
                      disabled={fundingMember}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={fundingMember}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {fundingMember ? "Collecting…" : "Collect"}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

          {editMember && createPortal(
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="edit-member-title">
              <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
                <h2 id="edit-member-title" className="text-lg font-semibold text-slate-800">Edit company member</h2>
                <form onSubmit={handleEditMemberSubmit} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="edit-member-username" className="block text-sm font-medium text-slate-700">Username</label>
                    <input
                      id="edit-member-username"
                      type="text"
                      value={editMemberUsername}
                      onChange={(e) => setEditMemberUsername(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-member-email" className="block text-sm font-medium text-slate-700">Email</label>
                    <input
                      id="edit-member-email"
                      type="email"
                      value={editMemberEmail}
                      onChange={(e) => setEditMemberEmail(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <span className="block text-sm font-medium text-slate-700">Status</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editMemberActive}
                      onClick={() => setEditMemberActive((v) => !v)}
                      className={`mt-2 relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 ${editMemberActive ? "bg-emerald-600" : "bg-slate-300"
                        }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition ${editMemberActive ? "translate-x-5" : "translate-x-0"
                          }`}
                      />
                    </button>
                    <p className="mt-1 text-xs text-slate-500">
                      {editMemberActive ? "Active" : "Inactive"}
                    </p>
                  </div>
                  {editMemberError && <p className="text-sm text-red-600">{editMemberError}</p>}
                  <div className="flex gap-3 justify-end pt-2">
                    <button type="button" onClick={() => { setEditMember(null); setEditMemberError(null); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
                    <button type="submit" disabled={editMemberSaving} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60">
                      {editMemberSaving ? "Saving…" : "Save"}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}

          {memberToDelete && createPortal(
            <div className="fixed inset-0 z-[200] flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="delete-member-title">
              <div className="absolute inset-0 bg-black/60" onClick={() => { if (!deletingMember) { setMemberToDelete(null); setDeleteMemberError(null); } }} aria-hidden />
              <div className="relative z-10 mx-3 sm:mx-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
                <div className="bg-indigo-600 px-4 py-3 sm:px-6 sm:py-4">
                  <h2 id="delete-member-title" className="font-display text-lg font-bold text-white">Delete company member?</h2>
                </div>
                <div className="p-4 sm:p-6">
                  <p className="text-sm text-slate-600">
                    Delete <strong className="text-slate-800">{memberToDelete.username}</strong> from your company?
                  </p>
                  {deleteMemberError && <p className="mt-2 text-sm text-red-600">{deleteMemberError}</p>}
                  <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
                    <button type="button" onClick={() => { if (!deletingMember) { setMemberToDelete(null); setDeleteMemberError(null); } }} disabled={deletingMember} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
                    <button type="button" onClick={handleConfirmDeleteMember} disabled={deletingMember} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60">
                      {deletingMember ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}

          {showAddAccount && createPortal(
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="add-account-title">
              <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
                <h2 id="add-account-title" className="text-lg font-semibold text-slate-800">Create new account</h2>
                <form onSubmit={handleCreateAccount} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="new-account-username" className="block text-sm font-medium text-slate-700">Username</label>
                    <input
                      id="new-account-username"
                      type="text"
                      value={newAccountUsername}
                      onChange={(e) => setNewAccountUsername(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      placeholder="Username"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label htmlFor="new-account-email" className="block text-sm font-medium text-slate-700">Email</label>
                    <input
                      id="new-account-email"
                      type="email"
                      value={newAccountEmail}
                      onChange={(e) => setNewAccountEmail(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      placeholder="email@example.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-account-password" className="block text-sm font-medium text-slate-700">Password</label>
                    <div className="relative mt-1">
                      <input
                        id="new-account-password"
                        type={showAccountPassword ? "text" : "password"}
                        value={newAccountPassword}
                        onChange={(e) => setNewAccountPassword(e.target.value)}
                        className="block w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                        placeholder="Min 6 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccountPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1"
                        aria-label={showAccountPassword ? "Hide password" : "Show password"}
                      >
                        {showAccountPassword ? (
                          <IconEyeSlash className="h-4 w-4" />
                        ) : (
                          <IconEye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">Default password is FB@2026! — change if needed.</p>
                  </div>
                  {createAccountError && <p className="text-sm text-red-600" role="alert">{createAccountError}</p>}
                  <div className="flex gap-3 justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => { if (!creatingAccount) { setShowAddAccount(false); setShowAccountPassword(false); setCreateAccountError(null); } }}
                      disabled={creatingAccount}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingAccount || !newAccountUsername.trim() || !newAccountEmail.trim() || newAccountPassword.length < 6}
                      className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                    >
                      {creatingAccount ? "Creating…" : "Create account"}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0 p-4 sm:p-6 overflow-auto">
      <div className={showingSelectedCompanyPage ? "space-y-6" : "space-y-8"}>
        <div className="relative flex items-center min-h-9 mb-4">
          {!showingSelectedCompanyPage && (
            <div className="flex items-center justify-between gap-4 w-full flex-wrap">
              <div className="flex items-center gap-2 shrink-0">
                <IconBuilding className="w-7 h-7 text-slate-600" />
                <h1 className="text-2xl font-semibold text-slate-800">Companies</h1>
              </div>
              {canManageCompanies && (
                <button
                  type="button"
                  onClick={() => { setShowAddCompany(true); setNewCompanyName(""); setCreateCompanyError(null); }}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
                >
                  <IconPlus className="h-4 w-4" />
                  Add company
                </button>
              )}
            </div>
          )}
          {showingSelectedCompanyPage && (
            <button
              type="button"
              onClick={() => {
                setSelectedCompanyId(null);
                setSelectedCompanyName("");
                setCompanyMembers([]);
                setMembersError(null);
              }}
              className="absolute left-0 inline-flex h-8 w-8 items-center justify-center rounded-md text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800"
              aria-label="Return to companies page"
              title="Return to companies page"
            >
              <IconArrowLeft className="h-5 w-5" />
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        {canManageCompanies && !showingSelectedCompanyPage && (
          <section>
            {companies.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500 text-sm">
                No companies yet. Click &quot;Add company&quot; to create one.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Company name</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Admin name</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Admin email</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Active</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Code</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Members</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {companies.map((company) => (
                      <tr
                        key={company.id}
                        className={`bg-white hover:bg-slate-50 cursor-pointer ${selectedCompanyId === company.id ? "bg-sky-50/60" : ""}`}
                        onClick={() => loadCompanyMembers(company.id, company.name)}
                      >
                        <td className="px-4 py-3 text-sm font-medium text-slate-800">{company.name}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">{company.adminName || "—"}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">{company.adminEmail || "—"}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={company.active}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleActive(company);
                            }}
                            disabled={!!actionLoading[company.id]}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 disabled:opacity-60 ${company.active ? "bg-sky-600" : "bg-slate-200"
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition ${company.active ? "translate-x-5" : "translate-x-1"
                                }`}
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-left" onClick={(e) => e.stopPropagation()}>
                          {(() => {
                            const hasAdmin = Boolean((company.adminName ?? "").trim() || (company.adminEmail ?? "").trim());
                            if (hasAdmin) return <span className="text-slate-400">—</span>;
                            return (
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-medium text-slate-800 tabular-nums">{company.inviteCode ?? "—"}</span>
                                {company.inviteCode && (
                                  <button
                                    type="button"
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      try {
                                        await navigator.clipboard.writeText(company.inviteCode!);
                                      } catch {
                                        // Copy failed silently
                                      }
                                    }}
                                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50"
                                    aria-label="Copy code"
                                    title="Copy code"
                                  >
                                    <IconCopy className="h-4 w-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleShuffleCode(company)}
                                  disabled={!!actionLoading[company.id]}
                                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50"
                                  aria-label="Shuffle code"
                                  title="Shuffle code"
                                >
                                  <IconShuffle className="h-4 w-4" />
                                </button>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600">{company.memberCount}</td>
                        <td className="px-4 py-3 text-left" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-start gap-1">
                            <TableActionButtons
                              onEdit={() => openEditModal(company)}
                              onDelete={() => setCompanyToDelete(company)}
                              disabled={!!actionLoading[company.id]}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {canManageCompanies && showingSelectedCompanyPage && (
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-slate-800">Company members</h2>
              <button
                type="button"
                onClick={() => {
                  setShowAddAccount(true);
                  setNewAccountUsername("");
                  setNewAccountEmail("");
                  setNewAccountPassword(DEFAULT_ACCOUNT_PASSWORD);
                  setShowAccountPassword(false);
                  setCreateAccountError(null);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
              >
                <IconPlus className="h-4 w-4" />
                Add account
              </button>
            </div>
            {membersLoading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500 text-sm">
                Loading company members...
              </div>
            ) : membersError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
                {membersError}
              </div>
            ) : (
              <div className="space-y-6">
                <CompanySummaryCard
                  companyName={selectedCompanyName}
                  totalUsers={companyMembers.length}
                  activeUsers={companyMembers.filter((m) => (m.status ?? "active") === "active").length}
                />

                <section>
                  {companyMembers.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500 text-sm">
                      No members found for this company.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                      <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                          <tr>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Username</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Email</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Role</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Status</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Credit</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Registered at</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-slate-600 uppercase">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {companyMembers.map((member) => {
                            const isPending = (member.status ?? "active") === "pending";
                            const canChargeMember = member.userType === "customer" && member.id !== user.id;
                            return (
                              <tr key={member.id} className="bg-white hover:bg-slate-50">
                                <td className="px-4 py-3 text-sm text-slate-700">{member.username}</td>
                                <td className="px-4 py-3 text-sm text-slate-700">{member.email}</td>
                                <td className="px-4 py-3 text-sm text-slate-700 capitalize">{member.userType || "customer"}</td>
                                <td className="px-4 py-3">
                                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPending ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-emerald-100 text-emerald-800 border border-emerald-200"}`}>
                                    {isPending ? "Pending" : "Active"}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-sm font-medium text-slate-700">{member.credits ?? 0}</td>
                                <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(member.createdAt)}</td>
                                <td className="px-4 py-3 text-left">
                                  <div className="flex items-center gap-2">
                                    {isPending && member.userType === "customer" ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleApproveMember(member.id)}
                                          disabled={!!actionLoading[member.id]}
                                          className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
                                        >
                                          {actionLoading[member.id] ? "…" : "Approve"}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRejectMember(member.id)}
                                          disabled={!!actionLoading[member.id]}
                                          className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 hover:border-red-400 disabled:opacity-60"
                                        >
                                          {actionLoading[member.id] ? "…" : "Reject"}
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        {canChargeMember && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => openChargeMemberModal(member)}
                                              disabled={chargingMember}
                                              className="inline-flex items-center justify-center rounded-lg border border-amber-300 bg-white p-1.5 text-amber-700 hover:bg-amber-50 hover:border-amber-400 disabled:opacity-50"
                                              aria-label="Charge credits"
                                              title="Charge credits"
                                            >
                                              <IconCharge className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => openFundMemberModal(member)}
                                              disabled={fundingMember}
                                              className="inline-flex items-center justify-center rounded-lg border border-emerald-300 bg-white p-1.5 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-400 disabled:opacity-50"
                                              aria-label="Collect credits from member"
                                              title="Collect credits from member"
                                            >
                                              <IconWalletCollect className="h-3.5 w-3.5" />
                                            </button>
                                          </>
                                        )}
                                        <TableActionButtons
                                          onEdit={() => openEditMemberModal(member)}
                                          onDelete={() => setMemberToDelete(member)}
                                          size="sm"
                                          disabled={!!actionLoading[member.id] || deletingMember}
                                        />
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </section>
        )}

        {editMember && createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="edit-member-title">
            <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
              <h2 id="edit-member-title" className="text-lg font-semibold text-slate-800">Edit company member</h2>
              <form onSubmit={handleEditMemberSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="edit-member-username" className="block text-sm font-medium text-slate-700">Username</label>
                  <input
                    id="edit-member-username"
                    type="text"
                    value={editMemberUsername}
                    onChange={(e) => setEditMemberUsername(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label htmlFor="edit-member-email" className="block text-sm font-medium text-slate-700">Email</label>
                  <input
                    id="edit-member-email"
                    type="email"
                    value={editMemberEmail}
                    onChange={(e) => setEditMemberEmail(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <span className="block text-sm font-medium text-slate-700">Status</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editMemberActive}
                    onClick={() => setEditMemberActive((v) => !v)}
                    className={`mt-2 relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 ${editMemberActive ? "bg-emerald-600" : "bg-slate-300"
                      }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition ${editMemberActive ? "translate-x-5" : "translate-x-0"
                        }`}
                    />
                  </button>
                  <p className="mt-1 text-xs text-slate-500">
                    {editMemberActive ? "Active" : "Inactive"}
                  </p>
                </div>
                {editMemberError && <p className="text-sm text-red-600">{editMemberError}</p>}
                <div className="flex gap-3 justify-end pt-2">
                  <button type="button" onClick={() => { setEditMember(null); setEditMemberError(null); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
                  <button type="submit" disabled={editMemberSaving} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60">
                    {editMemberSaving ? "Saving…" : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {memberToDelete && createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="delete-member-title">
            <div className="absolute inset-0 bg-black/60" onClick={() => { if (!deletingMember) { setMemberToDelete(null); setDeleteMemberError(null); } }} aria-hidden />
            <div className="relative z-10 mx-3 sm:mx-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="bg-indigo-600 px-4 py-3 sm:px-6 sm:py-4">
                <h2 id="delete-member-title" className="font-display text-lg font-bold text-white">Delete company member?</h2>
              </div>
              <div className="p-4 sm:p-6">
                <p className="text-sm text-slate-600">
                  Delete <strong className="text-slate-800">{memberToDelete.username}</strong> from this company?
                </p>
                {deleteMemberError && <p className="mt-2 text-sm text-red-600">{deleteMemberError}</p>}
                <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
                  <button type="button" onClick={() => { if (!deletingMember) { setMemberToDelete(null); setDeleteMemberError(null); } }} disabled={deletingMember} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
                  <button type="button" onClick={handleConfirmDeleteMember} disabled={deletingMember} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60">
                    {deletingMember ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {memberToCharge && createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="charge-member-title">
            <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
              <h2 id="charge-member-title" className="text-lg font-semibold text-slate-800">Charge member credits</h2>
              <p className="mt-2 text-sm text-slate-600">
                Transfer credits from your account to <strong className="text-slate-800">{memberToCharge.username}</strong>.
              </p>
              <form onSubmit={handleChargeMemberSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="charge-amount-sa" className="block text-sm font-medium text-slate-700">Amount</label>
                  <input
                    id="charge-amount-sa"
                    type="number"
                    min={1}
                    step={1}
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Enter credits"
                  />
                </div>
                {chargeMemberError && <p className="text-sm text-red-600">{chargeMemberError}</p>}
                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => { if (!chargingMember) { setMemberToCharge(null); setChargeMemberError(null); } }}
                    disabled={chargingMember}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={chargingMember}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {chargingMember ? "Charging…" : "Charge"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {memberToFund && createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="fund-member-title">
            <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
              <h2 id="fund-member-title" className="text-lg font-semibold text-slate-800">Collect credits from member</h2>
              <p className="mt-2 text-sm text-slate-600">
                Transfer credits from <strong className="text-slate-800">{memberToFund.username}</strong> to your account. Member balance: <strong>{memberToFund.credits ?? 0}</strong> credits.
              </p>
              <form onSubmit={handleFundMemberSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="fund-amount-sa" className="block text-sm font-medium text-slate-700">Amount</label>
                  <input
                    id="fund-amount-sa"
                    type="number"
                    min={1}
                    step={1}
                    max={memberToFund.credits ?? 0}
                    value={fundAmount}
                    onChange={(e) => setFundAmount(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Enter credits"
                  />
                </div>
                {fundMemberError && <p className="text-sm text-red-600">{fundMemberError}</p>}
                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => { if (!fundingMember) { setMemberToFund(null); setFundMemberError(null); } }}
                    disabled={fundingMember}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={fundingMember}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {fundingMember ? "Collecting…" : "Collect"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {/* Edit company modal — portaled so overlay covers whole app (sidebar + header) */}
        {editCompanyId && createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-company-title"
          >
            <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
              <h2 id="edit-company-title" className="text-lg font-semibold text-slate-800">Edit company</h2>
              <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="edit-company-name" className="block text-sm font-medium text-slate-700">Company name</label>
                  <input
                    id="edit-company-name"
                    type="text"
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Company name"
                  />
                </div>
                <div>
                  <label htmlFor="edit-admin-name" className="block text-sm font-medium text-slate-700">Admin name</label>
                  <input
                    id="edit-admin-name"
                    type="text"
                    value={editAdminName}
                    onChange={(e) => setEditAdminName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label htmlFor="edit-admin-email" className="block text-sm font-medium text-slate-700">Admin email</label>
                  <input
                    id="edit-admin-email"
                    type="email"
                    value={editAdminEmail}
                    onChange={(e) => setEditAdminEmail(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Optional"
                  />
                </div>
                {editError && (
                  <p className="text-sm text-red-600" role="alert">{editError}</p>
                )}
                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => { setEditCompanyId(null); setEditError(null); }}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    {editSaving ? "Saving…" : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {/* Delete company confirmation modal — portaled so overlay covers whole app */}
        {companyToDelete && createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-company-title"
          >
            <div
              className="absolute inset-0 bg-black/60"
              onClick={() => { if (!deleting) { setCompanyToDelete(null); setDeleteError(null); } }}
              aria-hidden
            />
            <div className="relative z-10 mx-3 sm:mx-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              <div className="bg-indigo-600 px-4 py-3 sm:px-6 sm:py-4">
                <h2 id="delete-company-title" className="font-display text-lg font-bold text-white">
                  Delete company?
                </h2>
              </div>
              <div className="p-4 sm:p-6">
                <p className="text-sm text-slate-600">
                  Delete company <strong className="text-slate-800">{companyToDelete.name}</strong>? The company admin account will be deleted and other members will be unassigned. This cannot be undone.
                </p>
                {deleteError && <p className="mt-2 text-sm text-red-600">{deleteError}</p>}
                <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
                  <button
                    type="button"
                    onClick={() => { if (!deleting) { setCompanyToDelete(null); setDeleteError(null); } }}
                    disabled={deleting}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
                    className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                  >
                    {deleting ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Add company modal — name only; created without admin, status pending (active=0) */}
        {showAddCompany && createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-company-title"
          >
            <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
              <h2 id="add-company-title" className="text-lg font-semibold text-slate-800">Add company</h2>
              <p className="mt-1 text-sm text-slate-600">Create a company without an admin. It will be pending until you set admin details and activate it.</p>
              <form onSubmit={handleCreateCompany} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="new-company-name" className="block text-sm font-medium text-slate-700">Company name</label>
                  <input
                    id="new-company-name"
                    type="text"
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    placeholder="Company name"
                    autoFocus
                  />
                </div>
                {createCompanyError && <p className="text-sm text-red-600" role="alert">{createCompanyError}</p>}
                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => { if (!creatingCompany) { setShowAddCompany(false); setCreateCompanyError(null); } }}
                    disabled={creatingCompany}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingCompany || !newCompanyName.trim()}
                    className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    {creatingCompany ? "Creating…" : "Create"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {/* Add account modal — when superadmin is viewing a company's members */}
        {showAddAccount && createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="add-account-title-sa">
            <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
              <h2 id="add-account-title-sa" className="text-lg font-semibold text-slate-800">Create new account</h2>
              <form onSubmit={handleCreateAccount} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="new-account-username-sa" className="block text-sm font-medium text-slate-700">Username</label>
                  <input id="new-account-username-sa" type="text" value={newAccountUsername} onChange={(e) => setNewAccountUsername(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500" placeholder="Username" autoFocus />
                </div>
                <div>
                  <label htmlFor="new-account-email-sa" className="block text-sm font-medium text-slate-700">Email</label>
                  <input id="new-account-email-sa" type="email" value={newAccountEmail} onChange={(e) => setNewAccountEmail(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500" placeholder="email@example.com" />
                </div>
                <div>
                  <label htmlFor="new-account-password-sa" className="block text-sm font-medium text-slate-700">Password</label>
                  <div className="relative mt-1">
                    <input id="new-account-password-sa" type={showAccountPassword ? "text" : "password"} value={newAccountPassword} onChange={(e) => setNewAccountPassword(e.target.value)} className="block w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-slate-800 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500" placeholder="Min 6 characters" />
                    <button type="button" onClick={() => setShowAccountPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1" aria-label={showAccountPassword ? "Hide password" : "Show password"}>
                      {showAccountPassword ? <IconEyeSlash className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Default password is FB@2026! — change if needed.</p>
                </div>
                {createAccountError && <p className="text-sm text-red-600" role="alert">{createAccountError}</p>}
                <div className="flex gap-3 justify-end pt-2">
                  <button type="button" onClick={() => { if (!creatingAccount) { setShowAddAccount(false); setShowAccountPassword(false); setCreateAccountError(null); } }} disabled={creatingAccount} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
                  <button type="submit" disabled={creatingAccount || !newAccountUsername.trim() || !newAccountEmail.trim() || newAccountPassword.length < 6} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60">{creatingAccount ? "Creating…" : "Create account"}</button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      </div>
    </div>
  );
}
