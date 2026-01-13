import { useState, useEffect, useRef } from "react";
import type { Event } from "../../global.d.ts";
import { aspireHttp } from "../../api/aspireHttp";
import { isValidEmail, isValidPhone } from "../../utils/validation";
import { Footer } from "../Footer";
import { JoinEntryPage } from "./JoinEntryPage";
import { useGlobalLoader } from "../../context/LoadingOverlayContext";

type PublicJoinViewProps = {
  slug: string;
};

export function PublicJoinView({ slug }: PublicJoinViewProps) {
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assetsReady, setAssetsReady] = useState(false);

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addEmailError, setAddEmailError] = useState<string | null>(null);
  const [showJoinSuccess, setShowJoinSuccess] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [consent, setConsent] = useState(false);

  const companyRef = useRef<HTMLInputElement>(null);
  const contactRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const { showGlobalLoader, hideGlobalLoader } = useGlobalLoader();
  const showLoader = loading || (!!event && !assetsReady);
  useEffect(() => {
    if (showLoader) showGlobalLoader("Loading");
    else hideGlobalLoader();
    return () => hideGlobalLoader();
  }, [showLoader, showGlobalLoader, hideGlobalLoader]);

  useEffect(() => {
    aspireHttp.events
      .getBySlug(slug)
      .then((ev) => {
        setEvent(ev);
        setError(null);
      })
      .catch(() => {
        setError("Event not found.");
        setEvent(null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!event) {
      setAssetsReady(false);
      return;
    }
    const urls = ["/join-page-bg.png", "/logo.png", "/welcome-image.png"];
    let cancelled = false;
    Promise.all(
      urls.map(
        (url) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = url;
          })
      )
    ).then(() => {
      if (!cancelled) setAssetsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [event]);

  const emailAlreadyExists = false; // Public page: we don't have entries list
  const companyInvalid = touched && !companyName.trim();
  const contactInvalid = touched && !contactName.trim();
  const phoneInvalid = touched && phone.trim() !== "" && !isValidPhone(phone);
  const emailInvalid =
    !!addEmailError ||
    (touched &&
    (!!(!email.trim() || !isValidEmail(email) || emailAlreadyExists)));
  const phoneError = phoneInvalid ? "Please enter a valid phone number." : undefined;
  const emailError = addEmailError
    ?? (emailInvalid
      ? email.trim() && isValidEmail(email) && emailAlreadyExists
        ? "This email is already registered for this event."
        : "Please enter a valid email address."
      : undefined);

  const canJoin =
    companyName.trim() &&
    contactName.trim() &&
    email.trim() &&
    isValidEmail(email) &&
    !emailAlreadyExists &&
    (!phone.trim() || isValidPhone(phone));

  async function handleJoin() {
    if (!event) return;
    setTouched(true);
    setAddError(null);
    setAddEmailError(null);
    if (!canJoin) return;
    setIsJoining(true);
    try {
      await aspireHttp.entries.addBySlug(slug, {
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        status: "active",
        consent: consent ? "Yes" : "No",
      });
      setShowJoinSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to join. Please try again.";
      if (msg === "This email is already registered for this event.") {
        setAddEmailError(msg);
        setAddError(null);
      } else {
        setAddError(msg);
        setAddEmailError(null);
      }
    } finally {
      setIsJoining(false);
    }
  }

  function onBack() {
    window.close();
  }

  function onAddAnother() {
    setShowJoinSuccess(false);
    setCompanyName("");
    setContactName("");
    setPhone("");
    setEmail("");
    setConsent(false);
    setTouched(false);
    setAddError(null);
    setAddEmailError(null);
  }

  if (loading) {
    return <div className="fixed inset-0 flex min-h-screen flex-col min-h-0" aria-busy="true" />;
  }

  if (error || !event) {
    return (
      <div className="fixed inset-0 flex min-h-screen flex-col items-center justify-center bg-[#FDFDF5] px-4">
        <p className="text-center text-slate-600">{error ?? "Event not found."}</p>
      </div>
    );
  }

  if (!assetsReady) {
    return <div className="fixed inset-0 flex min-h-screen flex-col min-h-0" style={{ background: "linear-gradient(180deg, #1a6bb5 0%, #2C8FF4 50%, #3d9cf7 100%)" }} aria-busy="true" />;
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-100 flex flex-col">
      <div className="flex shrink-0 w-full min-w-0">
        <header
          className="flex w-full min-w-0 max-w-full 2xl:w-[80%] 2xl:max-w-[80%] 2xl:mx-auto flex-col shadow-sm"
          style={{
            background: "linear-gradient(180deg, #1a6bb5 0%, #2C8FF4 50%, #3d9cf7 100%)",
          }}
        >
          <div className="flex items-center justify-center px-4 py-2 sm:px-6 sm:py-2.5 md:py-3 ipad-mini-portrait:py-2 ipad-mini-landscape:py-0.5 ipad-mini-landscape:px-3">
            <img
              src="/logo.png"
              alt="FaceBank"
              className="h-9 w-auto max-h-14 object-contain object-center sm:h-10 md:h-11 lg:h-12 ipad-mini-landscape:h-8 brightness-0 invert"
            />
          </div>
          <div className="h-px w-full min-w-full bg-white/20" aria-hidden />
        </header>
      </div>
      <div className="flex min-h-0 flex-1 min-w-0 w-full">
        <div className="w-full min-w-0 max-w-full 2xl:w-[80%] 2xl:max-w-[80%] 2xl:mx-auto h-full min-h-0 flex flex-col bg-slate-100 overflow-hidden">
          <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50 min-w-0">
            <JoinEntryPage
              event={event}
              companyName={companyName}
              contactName={contactName}
              phone={phone}
              email={email}
              setCompanyName={setCompanyName}
              setContactName={setContactName}
              setPhone={setPhone}
              setEmail={setEmail}
              companyInvalid={companyInvalid}
              contactInvalid={contactInvalid}
              phoneInvalid={phoneInvalid}
              emailInvalid={emailInvalid}
              phoneError={phoneError}
              emailError={emailError}
              error={addError}
              onClearError={() => { setAddError(null); setAddEmailError(null); }}
              companyRef={companyRef}
              contactRef={contactRef}
              phoneRef={phoneRef}
              emailRef={emailRef}
              onJoin={handleJoin}
              onBack={onBack}
              onAddAnother={onAddAnother}
              isSubmitting={isJoining}
              showJoinSuccess={showJoinSuccess}
              standalone
              consent={consent}
              setConsent={setConsent}
              consentInvalid={false}
            />
          </main>
        </div>
      </div>
      <Footer />
    </div>
  );
}
