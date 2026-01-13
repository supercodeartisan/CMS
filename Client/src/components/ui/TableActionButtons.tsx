import { IconEye, IconPencil, IconTrash, IconCurrency } from "./Icons";

/** Shared row action buttons: View (circular), Edit (square), Delete (red square), optional Charge (credits). */
type TableActionButtonsProps = {
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onCharge?: () => void;
  viewLabel?: string;
  editLabel?: string;
  deleteLabel?: string;
  chargeLabel?: string;
  /** Smaller icons for nested tables (e.g. app/profile under server). Default "default" = w-4 h-4. */
  size?: "default" | "sm";
  disabled?: boolean;
};

const iconSize = { default: "w-4 h-4", sm: "h-3.5 w-3.5" };
const btnPadding = { default: "p-2", sm: "p-1.5" };

export function TableActionButtons({
  onView,
  onEdit,
  onDelete,
  onCharge,
  viewLabel = "View",
  editLabel = "Edit",
  deleteLabel = "Delete",
  chargeLabel = "Charge with credits",
  size = "default",
  disabled = false,
}: TableActionButtonsProps) {
  const ic = iconSize[size];
  const pad = btnPadding[size];
  return (
    <div className="flex items-center justify-center gap-1">
      {onView != null && (
        <button
          type="button"
          onClick={onView}
          className={`inline-flex items-center justify-center ${pad} rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400`}
          aria-label={viewLabel}
          title={viewLabel}
        >
          <IconEye className={ic} />
        </button>
      )}
      {onCharge != null && (
        <button
          type="button"
          onClick={onCharge}
          disabled={disabled}
          className={`inline-flex items-center justify-center ${pad} rounded-lg border border-amber-300 bg-white text-amber-700 hover:bg-amber-50 hover:border-amber-400 disabled:opacity-50`}
          aria-label={chargeLabel}
          title={chargeLabel}
        >
          <IconCurrency className={ic} />
        </button>
      )}
      {onEdit != null && (
        <button
          type="button"
          onClick={onEdit}
          disabled={disabled}
          className={`inline-flex items-center justify-center ${pad} rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400 disabled:opacity-50`}
          aria-label={editLabel}
          title={editLabel}
        >
          <IconPencil className={ic} />
        </button>
      )}
      {onDelete != null && (
        <button
          type="button"
          onClick={onDelete}
          disabled={disabled}
          className={`inline-flex items-center justify-center ${pad} rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 hover:border-red-400 disabled:opacity-50`}
          aria-label={deleteLabel}
          title={deleteLabel}
        >
          <IconTrash className={ic} />
        </button>
      )}
    </div>
  );
}
