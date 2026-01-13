import { useState, useEffect, useRef } from "react";
import type { Entry } from "../../global.d.ts";
import { isValidEmail, isValidPhone } from "../../utils/validation";
import { Field } from "../ui/Field";
import { PhoneField } from "../ui/PhoneField";
import { IconBuilding, IconUser, IconPhone, IconEnvelope } from "../ui/Icons";

const labelClass = "flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600";
const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 placeholder:text-slate-400 outline-none transition-shadow focus:ring-2 focus:border-[#2C8FF4] focus:ring-[#2C8FF4]/20";

export type EditEntryModalProps = {
  entry: Entry | null;
  otherEntriesInEvent: Entry[];
  onSave: (entry: Entry) => void;
  onClose: () => void;
  isSaving: boolean;
};

export function EditEntryModal({
  entry,
  otherEntriesInEvent,
  onSave,
  onClose,
  isSaving,
}: EditEntryModalProps) {
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [touched, setTouched] = useState(false);
  const contactRef = useRef<HTMLInputElement>(null);
  const companyRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (entry) {
      setCompanyName(entry.companyName);
      setContactName(entry.contactName);
      setPhone(entry.phone ?? "");
      setEmail(entry.email);
      setStatus((entry.status as "active" | "inactive") ?? "active");
      setTouched(false);
    }
  }, [entry]);

  if (!entry) return null;

  const emailTrimmed = email.trim().toLowerCase();
  const emailAlreadyInEvent =
    emailTrimmed !== "" &&
    otherEntriesInEvent.some((e) => e.email.toLowerCase() === emailTrimmed);

  const companyInvalid = touched && !companyName.trim();
  const contactInvalid = touched && !contactName.trim();
  const phoneInvalid = phone.trim() !== "" && !isValidPhone(phone);
  const emailInvalid =
    touched &&
    (!email.trim() || !isValidEmail(email) || emailAlreadyInEvent);

  const phoneError = phoneInvalid ? "Please enter a valid phone number." : undefined;

  const emailError = emailInvalid
    ? email.trim() && isValidEmail(email) && emailAlreadyInEvent
      ? "This email is already registered for this event."
      : "Please enter a valid email address."
    : undefined;

  const canSave =
    companyName.trim() !== "" &&
    contactName.trim() !== "" &&
    email.trim() !== "" &&
    isValidEmail(email) &&
    !emailAlreadyInEvent &&
    (phone.trim() === "" || isValidPhone(phone));

  function handleSave() {
    setTouched(true);
    if (!canSave) return;
    if (!entry) return;
    const base: Entry = {
      id: entry.id,
      eventId: entry.eventId,
      companyName: entry.companyName,
      contactName: entry.contactName,
      phone: entry.phone,
      email: entry.email,
      status: entry.status,
      consent: entry.consent ?? undefined,
      createdAt: entry.createdAt,
    };
    onSave({
      ...base,
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      status,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="absolute inset-0 bg-transparent" onClick={() => !isSaving && onClose()} aria-hidden />
      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in overflow-hidden">
        <div className="bg-[#2C8FF4] px-4 py-3 sm:px-6 sm:py-4">
          <h3 className="font-display text-lg font-bold text-white">Edit entry</h3>
          <p className="mt-1 text-sm text-white/90">Update participant details.</p>
        </div>
        <div className="p-4 sm:p-6">
          <div className="space-y-2">
            <Field
              label="Contact name *"
              value={contactName}
              onChange={(v) => setContactName(v)}
              inputRef={contactRef}
              onEnter={() => companyRef.current?.focus()}
              invalid={contactInvalid}
              icon={<IconUser />}
              variant="light"
            />
            <Field
              label="Company name *"
              value={companyName}
              onChange={(v) => setCompanyName(v)}
              inputRef={companyRef}
              onEnter={() => contactRef.current?.focus()}
              invalid={companyInvalid}
              icon={<IconBuilding />}
              variant="light"
            />
            <PhoneField
              label="Phone"
              value={phone}
              onChange={(v) => setPhone(v)}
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
              onChange={(v) => setEmail(v)}
              inputRef={emailRef}
              onEnter={() => handleSave()}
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
              onClick={handleSave}
              disabled={!canSave}
              className="rounded-xl bg-[#2C8FF4] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#2388e0] disabled:opacity-50 inline-flex items-center justify-center gap-2 min-w-[88px]"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
