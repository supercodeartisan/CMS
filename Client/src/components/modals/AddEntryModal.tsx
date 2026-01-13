import type { RefObject } from "react";
import { Field } from "../ui/Field";
import { PhoneField } from "../ui/PhoneField";
import { IconBuilding, IconUser, IconPhone, IconEnvelope } from "../ui/Icons";

export type AddEntryModalProps = {
  show: boolean;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  status: "active" | "inactive";
  setCompanyName: (v: string) => void;
  setContactName: (v: string) => void;
  setPhone: (v: string) => void;
  setEmail: (v: string) => void;
  setStatus: (v: "active" | "inactive") => void;
  companyInvalid: boolean;
  contactInvalid: boolean;
  phoneInvalid: boolean;
  emailInvalid: boolean;
  phoneError?: string;
  emailError?: string;
  error: string | null;
  onClearError: () => void;
  companyRef: RefObject<HTMLInputElement | null>;
  contactRef: RefObject<HTMLInputElement | null>;
  phoneRef: RefObject<HTMLInputElement | null>;
  emailRef: RefObject<HTMLInputElement | null>;
  onAdd: () => void;
  onClose: () => void;
  isAdding?: boolean;
};

const labelClass = "flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600";
const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 placeholder:text-slate-400 outline-none transition-shadow focus:ring-2 focus:border-[#2C8FF4] focus:ring-[#2C8FF4]/20";

export function AddEntryModal({
  show,
  companyName,
  contactName,
  phone,
  email,
  status,
  setCompanyName,
  setContactName,
  setPhone,
  setEmail,
  setStatus,
  companyInvalid,
  contactInvalid,
  phoneInvalid,
  emailInvalid,
  phoneError,
  emailError,
  error,
  onClearError,
  companyRef,
  contactRef,
  phoneRef,
  emailRef,
  onAdd,
  onClose,
  isAdding = false,
}: AddEntryModalProps) {
  const requiredFilled =
    contactName.trim() !== "" &&
    companyName.trim() !== "" &&
    email.trim() !== "";
  const noRequiredErrors = !contactInvalid && !companyInvalid && !emailInvalid;
  const canSubmit = requiredFilled && noRequiredErrors;

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="absolute inset-0 bg-black/60" onClick={() => !isAdding && onClose()} aria-hidden />
      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in overflow-hidden">
        <div className="bg-[#2C8FF4] px-4 py-3 sm:px-6 sm:py-4">
          <h3 className="font-display text-lg font-bold text-white">Add entry</h3>
        </div>
        <div className="p-4 sm:p-6">
          {error && (
            <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="space-y-2">
            <Field
              label="Contact name *"
              value={contactName}
              onChange={(v) => { setContactName(v); onClearError(); }}
              inputRef={contactRef}
              onEnter={() => phoneRef.current?.focus()}
              invalid={contactInvalid}
              icon={<IconUser />}
              variant="light"
            />
            <Field
              label="Company name *"
              value={companyName}
              onChange={(v) => { setCompanyName(v); onClearError(); }}
              inputRef={companyRef}
              onEnter={() => contactRef.current?.focus()}
              invalid={companyInvalid}
              icon={<IconBuilding />}
              variant="light"
            />
            <PhoneField
              label="Phone"
              value={phone}
              onChange={(v) => { setPhone(v); onClearError(); }}
              inputRef={phoneRef}
              onEnter={() => emailRef.current?.focus()}
              invalid={phoneInvalid}
              error={phoneError}
              icon={<IconPhone />}
              variant="light"
            />
            <Field
              label="Email *"
              value={email}
              onChange={(v) => { setEmail(v); onClearError(); }}
              inputRef={emailRef}
              onEnter={() => onAdd()}
              invalid={emailInvalid}
              error={emailError}
              icon={<IconEnvelope />}
              variant="light"
            />
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
                className={`${inputClass} mt-1.5`}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => onClose()}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => canSubmit && onAdd()}
              disabled={!canSubmit}
              className="rounded-xl bg-[#2C8FF4] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#2388e0] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#2C8FF4] inline-flex items-center justify-center gap-2 min-w-[100px]"
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
