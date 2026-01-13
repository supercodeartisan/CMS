import type { RefObject } from "react";
import type { Event } from "../../global.d.ts";
import { Field } from "../ui/Field";
import { PhoneField } from "../ui/PhoneField";
import { IconBuilding, IconUser, IconPhone, IconEnvelope, IconArrowLeft } from "../ui/Icons";
import { formatDrawOrDrawnDate } from "../../utils/format";

export type JoinEntryPageProps = {
  event: Event;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  setCompanyName: (v: string) => void;
  setContactName: (v: string) => void;
  setPhone: (v: string) => void;
  setEmail: (v: string) => void;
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
  onJoin: () => Promise<unknown>;
  onBack: () => void;
  onAddAnother?: () => void;
  isSubmitting: boolean;
  showJoinSuccess?: boolean;
  standalone?: boolean;
  consent?: boolean;
  setConsent?: (v: boolean) => void;
  consentInvalid?: boolean;
};

export function JoinEntryPage({
  event,
  companyName,
  contactName,
  phone,
  email,
  setCompanyName,
  setContactName,
  setPhone,
  setEmail,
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
  onJoin,
  onBack,
  onAddAnother,
  isSubmitting,
  showJoinSuccess = false,
  standalone = false,
  consent = false,
  setConsent,
  consentInvalid = false,
}: JoinEntryPageProps) {
  const primary = "#2C8FF4";

  if (showJoinSuccess) {
    return (
      <div className="flex w-full flex-1 flex-col min-h-0">
        <div
          className="flex-1 flex flex-col justify-center min-h-0 overflow-y-auto relative"
          style={{
            backgroundImage: "url(/join-page-bg.png)",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        >
          <div className="relative z-10 flex flex-col items-stretch w-full min-w-0 p-3 sm:p-4 md:p-5 xl:p-6 xl:pr-16 xl:pt-24 overflow-x-hidden">
            {!standalone && (
              <button
                type="button"
                onClick={onBack}
                className="mb-4 flex h-10 w-10 items-center justify-center rounded-full border text-slate-600 transition-colors hover:opacity-90 hover:bg-[#2C8FF4]/10"
                style={{ borderColor: primary, color: primary }}
                aria-label="Back to events"
              >
                <IconArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="w-full max-w-full sm:max-w-md ml-0 sm:ml-auto rounded-2xl border border-slate-200/80 bg-white/95 backdrop-blur-sm p-3 shadow-xl sm:p-4 flex flex-col items-center text-center min-w-0">
              <p
                className="text-xl sm:text-2xl font-semibold text-slate-800 mb-6"
              >
                You&apos;ve joined this event. Good luck!
              </p>
              <img
                src="/welcome-image.png"
                alt="Welcome"
                className="w-full object-contain rounded-lg shadow-lg"
              />
              {!standalone && (
                <button
                  type="button"
                  onClick={onBack}
                  className="mt-8 rounded-xl border-2 px-6 py-2.5 text-sm font-bold text-white hover:opacity-95 transition-opacity"
                  style={{ borderColor: primary, backgroundColor: primary }}
                >
                  Back to events
                </button>
              )}
              {standalone && onAddAnother && (
                <button
                  type="button"
                  onClick={onAddAnother}
                  className="mt-8 rounded-xl border-2 px-6 py-2.5 text-sm font-bold text-white hover:opacity-95 transition-opacity"
                  style={{ borderColor: primary, backgroundColor: primary }}
                >
                  Add another entry
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const eventDetailsMobile = (
    <div
      className="flex flex-col justify-center text-center lg-landscape:hidden pt-1 pb-5 sm:pt-2 sm:pb-6 md:pt-6 md:pb-10 portrait:pt-1 portrait-sm:pb-5 portrait-md:pt-3 portrait-md:pb-8 ipad-mini-portrait:pt-3 ipad-mini-portrait:pb-6 ipad-air-portrait:pt-4 ipad-air-portrait:pb-6 ipad-portrait:pt-5 ipad-portrait:pb-8 shrink-0 px-1 min-w-0"
      style={{ textShadow: "2px 2px 3px rgba(0,0,0,0.6), 1px 1px 2px rgba(0,0,0,0.5)" }}
    >
      <h2
        className="font-display font-extrabold text-white uppercase tracking-tight leading-tight max-w-lg mx-auto break-words text-2xl sm:text-3xl md:text-4xl lg:text-5xl ipad-portrait:text-5xl ipad-portrait:leading-tight"
        style={{ textShadow: "2px 2px 3px rgba(0,0,0,0.6), 1px 1px 2px rgba(0,0,0,0.5)" }}
      >
        {event.name}
      </h2>
      {event.description && (
        <p
          className="mt-2 sm:mt-3 md:mt-5 font-display font-semibold text-white max-w-lg mx-auto break-words text-base sm:text-lg md:text-xl lg:text-2xl ipad-portrait:text-2xl ipad-portrait:mt-4"
          style={{
            textShadow: "2px 2px 3px rgba(0,0,0,0.6), 1px 1px 2px rgba(0,0,0,0.5)",
          }}
        >
          {event.description}
        </p>
      )}
      {event.scheduledAt && (
        <p
          className="mt-2 sm:mt-3 md:mt-5 font-display font-extrabold text-white text-sm sm:text-base md:text-lg lg:text-xl ipad-portrait:text-xl ipad-portrait:mt-4"
          style={{
            textShadow: "2px 2px 3px rgba(0,0,0,0.6), 1px 1px 2px rgba(0,0,0,0.5)",
          }}
        >
          {formatDrawOrDrawnDate(event.scheduledAt, true)}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex w-full flex-1 flex-col min-h-0">
      <div
        className="flex-1 flex min-h-0 flex-col items-start overflow-y-auto relative"
        style={{
          backgroundImage: "url(/join-page-bg.png)",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div className="absolute inset-0 z-[1] pointer-events-none hidden lg-landscape:block">
          <div
            className="absolute left-20 lg-landscape:left-36 2xl:left-56 top-24 lg-landscape:top-28 2xl:top-52 web-landscape:top-80 ipad-landscape:top-44 lg-landscape-short:left-40 lg-landscape-short:top-36 device-landscape:left-40 device-landscape:top-32 max-w-xl text-center"
            style={{ textShadow: "2px 2px 3px rgba(0,0,0,0.6), 1px 1px 2px rgba(0,0,0,0.5)" }}
          >
            <h2
              className="font-display font-extrabold text-white uppercase tracking-tight leading-tight lg-landscape-short:!text-2xl device-landscape:!text-3xl"
              style={{ fontSize: "clamp(1.5rem, 2vw + 1rem, 3rem)" }}
            >
              {event.name}
            </h2>
            {event.description && (
              <p
                className="mt-3 lg-landscape:mt-4 font-display font-semibold text-white max-w-lg mx-auto lg-landscape-short:!text-base device-landscape:!text-lg"
                style={{ fontSize: "clamp(1rem, 1vw + 0.85rem, 1.5rem)" }}
              >
                {event.description}
              </p>
            )}
            {event.scheduledAt && (
              <p
                className="mt-3 lg-landscape:mt-4 font-display font-extrabold text-white lg-landscape-short:!text-sm device-landscape:!text-base"
                style={{ fontSize: "clamp(0.875rem, 0.5vw + 0.8rem, 1.125rem)" }}
              >
                {formatDrawOrDrawnDate(event.scheduledAt, true)}
              </p>
            )}
          </div>
        </div>

        <div className="relative z-10 flex w-full min-w-0 flex-col items-start pt-6 px-3 pb-4 sm:pt-8 sm:px-4 sm:pb-5 md:pt-20 md:px-5 md:pb-6 portrait:pt-4 portrait-sm:pt-6 portrait-md:pt-8 tablet-portrait:flex-1 tablet-portrait:min-h-0 tablet-portrait:pt-8 tablet-portrait:pb-6 ipad-mini-portrait:flex-1 ipad-mini-portrait:min-h-0 ipad-mini-portrait:pt-6 ipad-mini-portrait:pb-5 ipad-air-portrait:flex-1 ipad-air-portrait:min-h-0 ipad-air-portrait:pt-8 ipad-air-portrait:pb-4 ipad-portrait:flex-1 ipad-portrait:min-h-0 ipad-portrait:pb-10 lg-landscape:p-4 lg-landscape:pr-12 lg-landscape:pt-12 lg-landscape:pb-3 web-landscape:pt-64 web-landscape:pb-10 ipad-landscape:pt-24 ipad-landscape:pb-4 ipad-mini-landscape:p-4 ipad-mini-landscape:pr-12 ipad-mini-landscape:pt-12 ipad-mini-landscape:pb-3 lg-landscape-short:p-3 lg-landscape-short:pt-6 lg-landscape-short:pb-3 lg-landscape-short:pr-8 device-landscape:p-4 device-landscape:pr-12 device-landscape:pt-12 device-landscape:pb-3 overflow-x-hidden">
          {!standalone && (
            <button
              type="button"
              onClick={onBack}
              className="mb-3 sm:mb-4 flex h-10 w-10 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border transition-colors hover:opacity-90 hover:bg-[#2C8FF4]/10 touch-manipulation"
              style={{ borderColor: primary, color: primary }}
              aria-label="Back to events"
            >
              <IconArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex w-full flex-col lg-landscape:block min-h-0 min-w-0 tablet-portrait:mt-auto ipad-mini-portrait:mt-auto ipad-air-portrait:mt-auto ipad-portrait:mt-auto">
            {eventDetailsMobile}
            <div className="w-full max-w-full portrait:max-w-xl portrait:mx-auto ipad-portrait:max-w-3xl ipad-portrait:px-10 ipad-portrait:pt-8 ipad-portrait:pb-10 ipad-mini-portrait:max-w-lg ipad-mini-portrait:px-2.5 ipad-mini-portrait:pt-2 ipad-mini-portrait:pb-2 lg-landscape:max-w-md ipad-landscape:max-w-lg ipad-mini-landscape:max-w-md web-landscape:max-w-lg web-landscape:px-5 web-landscape:pt-5 web-landscape:pb-4 web-landscape:mt-48 device-landscape:max-w-md device-landscape:mt-5 device-landscape:max-h-[calc(100vh-5rem)] device-landscape:overflow-y-auto lg-landscape:max-h-[calc(100vh-5rem)] lg-landscape:overflow-y-auto lg-landscape:flex lg-landscape:flex-col lg-landscape:min-h-0 lg-landscape-short:max-h-[calc(100vh-2rem)] lg-landscape-short:overflow-hidden lg-landscape-short:px-3.5 lg-landscape-short:pt-3 lg-landscape-short:pb-2.5 lg-landscape-short:mt-4 ml-0 lg-landscape:ml-auto rounded-2xl border border-slate-200/80 bg-white/95 backdrop-blur-sm px-3 pt-3 pb-2.5 sm:px-4 sm:pt-3 sm:pb-3 md:px-6 md:pt-6 md:pb-5 lg-landscape:px-4 lg-landscape:pt-4 lg-landscape:pb-3 ipad-landscape:px-5 ipad-landscape:pt-4 ipad-landscape:pb-3 ipad-mini-landscape:px-4 ipad-mini-landscape:pt-4 ipad-mini-landscape:pb-3 device-landscape:px-4 device-landscape:pt-4 device-landscape:pb-3 air-mini-landscape:max-w-xs air-mini-landscape:px-2.5 air-mini-landscape:pt-2 air-mini-landscape:pb-2 air-mini-landscape:mt-4 shadow-xl min-w-0 self-center lg-landscape:self-auto mt-3 sm:mt-4 md:mt-8 ipad-mini-portrait:mt-2 lg-landscape:mt-4 ipad-landscape:mt-14 ipad-mini-landscape:mt-4">
              <div className="flex justify-center">
                <div
                  className="inline-block border-b pb-0 w-fit max-w-full min-w-0"
                  style={{ borderColor: primary }}
                >
                  <img
                    src="/logo.png"
                    alt="FaceBank"
                    className="h-12 w-auto max-w-full object-contain object-center sm:h-14 md:h-20 ipad-portrait:h-20 ipad-mini-portrait:h-14 lg-landscape:h-12 ipad-mini-landscape:h-12 lg-landscape-short:h-8 device-landscape:h-12 air-mini-landscape:h-9 block leading-none shrink-0"
                  />
                </div>
              </div>

              {error && (
                <div
                  className="mt-3 rounded-lg border border-red-500/50 bg-red-50 px-3 py-2 text-sm ipad-portrait:text-base ipad-portrait:py-3 text-red-700"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="mt-4 sm:mt-5 md:mt-6 lg-landscape:mt-3 ipad-landscape:mt-5 ipad-landscape:space-y-4 ipad-mini-landscape:mt-3 ipad-mini-landscape:space-y-2 lg-landscape-short:mt-1.5 lg-landscape-short:space-y-0.5 device-landscape:mt-3 device-landscape:space-y-2 air-mini-landscape:mt-2 air-mini-landscape:space-y-1 space-y-1.5 md:space-y-5 ipad-mini-portrait:mt-2 ipad-mini-portrait:space-y-1.5 ipad-portrait:mt-6 ipad-portrait:space-y-5 ipad-portrait:[&_input]:py-4 ipad-portrait:[&_input]:text-lg ipad-portrait:[&_input]:px-5 ipad-portrait:[&_label]:text-sm ipad-portrait:[&_label]:[&_svg]:w-5 ipad-portrait:[&_label]:[&_svg]:h-5 lg-landscape:[&_input]:py-2 lg-landscape:[&_input]:px-3 lg-landscape:[&_input]:text-sm lg-landscape:[&_label]:text-[10px] lg-landscape:[&_label]:[&_svg]:w-3.5 lg-landscape:[&_label]:[&_svg]:h-3.5 ipad-landscape:[&_input]:py-2 ipad-landscape:[&_input]:px-3 ipad-landscape:[&_input]:text-sm ipad-landscape:[&_label]:text-[10px] ipad-landscape:[&_label]:[&_svg]:w-3.5 ipad-landscape:[&_label]:[&_svg]:h-3.5 ipad-mini-landscape:[&_input]:py-2 ipad-mini-landscape:[&_input]:px-2.5 ipad-mini-landscape:[&_input]:text-sm ipad-mini-landscape:[&_label]:text-[10px] ipad-mini-landscape:[&_label]:[&_svg]:w-3.5 ipad-mini-landscape:[&_label]:[&_svg]:h-3.5 device-landscape:[&_input]:py-2 device-landscape:[&_input]:px-2.5 device-landscape:[&_input]:text-sm device-landscape:[&_label]:text-[10px] air-mini-landscape:[&_input]:py-1.5 air-mini-landscape:[&_input]:px-2 air-mini-landscape:[&_input]:text-xs air-mini-landscape:[&_label]:text-[10px] air-mini-landscape:[&_label]:[&_svg]:w-3 air-mini-landscape:[&_label]:[&_svg]:h-3 lg-landscape-short:[&_input]:py-1.5 lg-landscape-short:[&_input]:px-2 lg-landscape-short:[&_input]:text-xs lg-landscape-short:[&_label]:text-[10px] lg-landscape:space-y-2">
                <Field
                  label="Contact name *"
                  value={contactName}
                  onChange={(v) => {
                    setContactName(v);
                    onClearError();
                  }}
                  inputRef={contactRef}
                  onEnter={() => phoneRef.current?.focus()}
                  invalid={contactInvalid}
                  icon={<IconUser />}
                  variant="light"
                />
                <Field
                  label="Company name *"
                  value={companyName}
                  onChange={(v) => {
                    setCompanyName(v);
                    onClearError();
                  }}
                  inputRef={companyRef}
                  onEnter={() => contactRef.current?.focus()}
                  invalid={companyInvalid}
                  icon={<IconBuilding />}
                  variant="light"
                />
                <PhoneField
                  label="Phone"
                  value={phone}
                  onChange={(v) => {
                    setPhone(v);
                    onClearError();
                  }}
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
                  onChange={(v) => {
                    setEmail(v);
                    onClearError();
                  }}
                  inputRef={emailRef}
                  onEnter={() => onJoin()}
                  invalid={emailInvalid}
                  error={emailError}
                  icon={<IconEnvelope />}
                  variant="light"
                />
              </div>

              {setConsent != null && (
                <label
                  className={`mt-3 sm:mt-4 md:mt-6 ipad-mini-portrait:mt-2 lg-landscape:mt-3 ipad-landscape:mt-5 ipad-landscape:py-3 ipad-landscape:px-3 ipad-landscape:text-sm ipad-mini-landscape:mt-3 ipad-mini-landscape:py-2 ipad-mini-landscape:px-2.5 ipad-mini-landscape:text-sm ipad-portrait:mt-6 ipad-portrait:py-4 ipad-portrait:px-4 ipad-portrait:text-base lg-landscape-short:mt-2 lg-landscape-short:py-2 lg-landscape-short:px-2.5 lg-landscape-short:text-xs device-landscape:mt-3 device-landscape:py-2 device-landscape:px-2.5 device-landscape:text-sm air-mini-landscape:mt-2 air-mini-landscape:py-1.5 air-mini-landscape:px-2 air-mini-landscape:text-xs flex cursor-pointer select-none items-start gap-2 rounded-lg border py-2 pr-2 pl-2 md:py-3 md:px-3 ipad-mini-portrait:py-1.5 ipad-mini-portrait:px-2 ipad-mini-portrait:text-sm lg-landscape:py-2 lg-landscape:px-2.5 transition-colors min-h-[44px] lg-landscape:min-h-0 touch-manipulation ${consentInvalid
                    ? "border-red-300 bg-red-50/90 text-red-800"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300"
                    }`}
                >
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border border-slate-300 focus:ring-2 focus:ring-[#2C8FF4]/25 focus:ring-offset-0 mt-1"
                    style={{ accentColor: primary }}
                  />
                  <span className="block w-full min-w-0 text-sm sm:text-base lg-landscape:text-sm ipad-portrait:text-base leading-relaxed text-inherit text-justify break-words">
                    I consent to Aspire Fundraising collecting and using my personal information to contact me about its services and industry updates via email, phone and SMS.
                    <br />
                    I understand I can withdraw consent at any time.
                  </span>
                </label>
              )}

              <div className="mt-5 md:mt-6 ipad-mini-portrait:mt-4 lg-landscape:mt-4 ipad-landscape:mt-4 ipad-mini-landscape:mt-4 device-landscape:mt-4 air-mini-landscape:mt-4 ipad-portrait:mt-6 lg-landscape-short:mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center sm:items-center sm:gap-3 shrink-0">
                {!standalone && (
                  <button
                    type="button"
                    onClick={onBack}
                    disabled={isSubmitting}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-3 min-h-[44px] ipad-portrait:px-6 ipad-portrait:py-4 ipad-portrait:min-h-[52px] ipad-portrait:text-base lg-landscape:py-2.5 lg-landscape:min-h-[40px] ipad-landscape:py-2 ipad-landscape:min-h-[36px] ipad-mini-landscape:py-2.5 ipad-mini-landscape:min-h-[40px] device-landscape:py-2.5 device-landscape:min-h-[40px] air-mini-landscape:py-2 air-mini-landscape:min-h-[36px] air-mini-landscape:text-xs lg-landscape-short:py-1.5 lg-landscape-short:min-h-[32px] lg-landscape-short:text-xs text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 touch-manipulation"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onJoin()}
                  disabled={isSubmitting}
                  className="rounded-full border-0 min-h-[56px] w-full sm:w-auto ipad-portrait:min-h-[64px] ipad-portrait:text-xl lg-landscape:min-h-[52px] lg-landscape:text-lg ipad-landscape:min-h-[48px] ipad-mini-landscape:min-h-[50px] device-landscape:min-h-[50px] air-mini-landscape:min-h-[48px] lg-landscape-short:min-h-[44px] text-xl font-bold text-white uppercase tracking-wide hover:opacity-95 disabled:opacity-50 transition-opacity touch-manipulation flex items-center justify-center px-9 py-4 ipad-portrait:px-11 ipad-portrait:py-5 lg-landscape:px-8 lg-landscape:py-3 ipad-landscape:px-8 ipad-landscape:py-3 device-landscape:px-8 device-landscape:py-3 air-mini-landscape:px-7 air-mini-landscape:py-2.5 lg-landscape-short:px-7 lg-landscape-short:py-2.5"
                  style={{
                    background: `linear-gradient(180deg, rgba(255,255,255,0.12) 0%, transparent 50%, rgba(0,0,0,0.08) 100%), ${primary}`,
                    boxShadow: "0 4px 14px rgba(0,0,0,0.15)",
                  }}
                  title={isSubmitting ? "Joining…" : "Join Now"}
                  aria-label={isSubmitting ? "Joining…" : "Join Now"}
                >
                  {isSubmitting ? "Joining…" : "Join Now"}
                </button>
              </div>
            </div>
            <div className="shrink-0 w-full h-5 md:h-6 ipad-mini-portrait:h-4 tablet-portrait:h-6 ipad-portrait:h-6 ipad-air-portrait:h-0 lg-landscape:h-4 ipad-landscape:h-4 ipad-mini-landscape:h-4 device-landscape:h-4 air-mini-landscape:h-4 lg-landscape-short:h-3" aria-hidden />
          </div>
        </div>
      </div>
    </div>
  );
}
