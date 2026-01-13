import type { Profile } from "../../api/cmsApi";

/**
 * Pro-rata refund when deleting a profile. Matches server getDeleteRefund logic.
 * Same calendar day (buy and delete today) = full refund; else (remaining / total) * charge.
 */
function getDeleteRefundPreview(profile: {
  charge: number;
  createdAt: string;
  nextPaymentAt: string | null;
}): number {
  const chargeAmount = Number(profile.charge) || 0;
  if (chargeAmount <= 0) return 0;

  const now = new Date();
  const created = profile.createdAt ? new Date(profile.createdAt) : null;
  const expiresAt = profile.nextPaymentAt ? new Date(profile.nextPaymentAt) : null;

  if (!expiresAt || expiresAt <= now) return 0;

  const toDate = (d: Date) => d.toISOString().slice(0, 10);
  if (created && toDate(created) === toDate(now)) return Math.round(chargeAmount);
  if (!created) return Math.round(chargeAmount);

  const totalMs = expiresAt.getTime() - created.getTime();
  const remainingMs = expiresAt.getTime() - now.getTime();
  if (totalMs <= 0) return 0;
  const refund = Math.round((remainingMs / totalMs) * chargeAmount);
  return Math.min(refund, Math.round(chargeAmount));
}

type DeleteProfileConfirmModalProps = {
  profile: Profile | null;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
  /** When true, action is "remove from app" (profile is unlinked, not deleted) */
  removeFromApp?: boolean;
};

export function DeleteProfileConfirmModal({
  profile,
  onClose,
  onConfirm,
  isDeleting,
  removeFromApp = false,
}: DeleteProfileConfirmModalProps) {
  if (!profile) return null;

  const refundCredits =
    !removeFromApp && profile.charge != null && profile.createdAt != null
      ? getDeleteRefundPreview(profile)
      : 0;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60"
        onClick={() => !isDeleting && onClose()}
        aria-hidden
      />
      <div
        className="relative z-10 mx-3 sm:mx-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-profile-title"
      >
        <div className="bg-indigo-600 px-4 py-3 sm:px-6 sm:py-4">
          <h2 id="delete-profile-title" className="font-display text-lg font-bold text-white">
            {removeFromApp ? "Remove from app?" : "Delete profile?"}
          </h2>
        </div>
        <div className="p-4 sm:p-6">
          <p className="text-sm text-slate-600">
            {removeFromApp ? (
              <>
                Remove profile <strong className="text-slate-800">{profile.name}</strong> from this app?
              </>
            ) : (
              <>
                Delete profile <strong className="text-slate-800">{profile.name}</strong>? This cannot be undone.
              </>
            )}
          </p>
          {!removeFromApp && refundCredits > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              Profile owner will receive <strong className="text-emerald-700">{refundCredits} credits</strong> back.
            </p>
          )}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => !isDeleting && onClose()}
              disabled={isDeleting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
            >
              {isDeleting ? (removeFromApp ? "Removing…" : "Deleting…") : (removeFromApp ? "Remove" : "Delete")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
