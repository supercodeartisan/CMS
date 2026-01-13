import { useState, useEffect } from "react";
import { cmsApi, type User } from "../../api/cmsApi";
import { QRCodeSVG } from "qrcode.react";
/** Toast message for copy feedback */
function CopyToast({ show, message }: { show: boolean; message: string }) {
  if (!show) return null;
  return (
    <div
      className="fixed bottom-7 left-1/2 -translate-x-1/2 z-[110] flex items-center gap-2 rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm font-bold text-green-800 shadow-lg transition-all duration-300"
      role="status"
    >
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      {message}
    </div>
  );
}

const CREDIT_PACKS = [
  { id: 1, credits: 50, price: 50, bonus: null, popular: false, best: false, iid: "" },
  { id: 2, credits: 100, price: 95, bonus: null, popular: false, best: false, iid: "" },
  { id: 3, credits: 500, price: 450, bonus: null, popular: true, best: false, iid: "" },
  { id: 4, credits: 1000, price: 850, bonus: null, popular: false, best: true, iid: "" },
];

/** Crypto options for "Choose asset" step (code = NOWPayments pay_currency). */
const PAY_CURRENCIES: {
  code: string;
  name: string;
  ticker: string;
  network: string;
  icon: string;
  iconBg: string;
  iconColor: string;
}[] = [
    { code: "btc", name: "Bitcoin", ticker: "BTC", network: "Bitcoin network", icon: "₿", iconBg: "#FFF4E0", iconColor: "#F7931A" },
    { code: "eth", name: "Ethereum", ticker: "ETH", network: "ERC-20 network", icon: "Ξ", iconBg: "#EEF0FF", iconColor: "#627EEA" },
    { code: "usdttrc20", name: "USDT", ticker: "TRC20", network: "TRON network", icon: "₮", iconBg: "#E6FBF3", iconColor: "#26A17B" },
    { code: "usdterc20", name: "USDT", ticker: "ERC20", network: "Ethereum network", icon: "₮", iconBg: "#E6FBF3", iconColor: "#26A17B" },
    { code: "usdc", name: "USD Coin", ticker: "USDC", network: "Multiple networks", icon: "$", iconBg: "#EBF3FF", iconColor: "#2775CA" },
    { code: "trx", name: "TRON", ticker: "TRX", network: "TRON network", icon: "◈", iconBg: "#FEF0F0", iconColor: "#E84142" },
    { code: "bnb", name: "BNB", ticker: "BNB", network: "BNB Chain", icon: "◆", iconBg: "#FFF3E0", iconColor: "#F3BA2F" },
    { code: "ltc", name: "Litecoin", ticker: "LTC", network: "Litecoin network", icon: "Ł", iconBg: "#F5F5F5", iconColor: "#345D9D" },
    { code: "sol", name: "Solana", ticker: "SOL", network: "Solana network", icon: "◎", iconBg: "#E8F4FD", iconColor: "#00FFA3" },
    { code: "doge", name: "Dogecoin", ticker: "DOGE", network: "Dogecoin network", icon: "Ð", iconBg: "#FFF8E7", iconColor: "#C2A633" },
  ];

type CreditsDialogProps = {
  show: boolean;
  user: User | null;
  onClose: () => void;
};

type Step = "pack" | "currency" | "charge";

type ChargeDetails = {
  payment_id: string | number;
  pay_address: string;
  pay_amount: number;
  pay_currency: string;
  price_amount: number;
  price_currency: string;
  order_id: string;
};

export function CreditsDialog({ show, user, onClose }: CreditsDialogProps) {
  const [step, setStep] = useState<Step>("pack");
  const [selected, setSelected] = useState(3);
  const [selectedCurrency, setSelectedCurrency] = useState(PAY_CURRENCIES[0]);
  const [chargeDetails, setChargeDetails] = useState<ChargeDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ show: boolean; message: string }>({ show: false, message: "" });
  const [chargeTimerSeconds, setChargeTimerSeconds] = useState(30 * 60); // 30 min when entering charge step

  // Countdown timer on Send deposit step (30 min)
  useEffect(() => {
    if (step !== "charge" || !chargeDetails) {
      setChargeTimerSeconds(30 * 60);
      return;
    }
    const id = setInterval(() => {
      setChargeTimerSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [step, chargeDetails]);

  if (!show) return null;

  const selectedCard = CREDIT_PACKS.find((c) => c.id === selected) ?? CREDIT_PACKS[0];
  const currentCredits = user?.credits ?? 0;

  const handleClose = () => {
    setStep("pack");
    setChargeDetails(null);
    onClose();
  };

  const copyToClipboard = (text: string, message: string) => {
    void navigator.clipboard.writeText(text);
    setToast({ show: true, message });
    setTimeout(() => setToast((t) => ({ ...t, show: false })), 2000);
  };

  const goToPayment = async () => {
    if (!user?.id || loading) return;
    setLoading(true);
    try {
      const res = await cmsApi.payments.createNowPayments({
        price_amount: selectedCard.price,
        price_currency: "usd",
        pay_currency: selectedCurrency.code,
      });
      if (res.paymentDetails?.pay_address) {
        setChargeDetails(res.paymentDetails);
        setStep("charge");
      }
    } catch {
      // Fallback: still show charge step if we have partial data, or stay on currency
    } finally {
      setLoading(false);
    }
  };

  const renderContent = () => {
    if (step === "pack") {
      return (
        <>
          <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Current balance</p>
            <p className="text-2xl font-bold text-amber-600">{currentCredits} credits</p>
          </div>
          <div className="w-full max-w-[640px] mx-auto mb-6">
            <div className="grid grid-cols-4 gap-6">
              {CREDIT_PACKS.map((c) => {
                const isSelected = selected === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelected(c.id)}
                    className={`
                    relative min-w-0 rounded-2xl border-2 p-4 text-left transition-all duration-200
                    focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2
                    ${isSelected ? "border-indigo-500 bg-indigo-600 text-white shadow-lg -translate-y-1" : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-md"}
                  `}
                >
                  {c.best && (
                    <div className="absolute -top-px -right-px w-12 h-12 overflow-hidden rounded-tr-2xl">
                      <span className="absolute top-1.5 -right-3 w-12 text-center text-[10px] font-bold text-white bg-gradient-to-br from-amber-500 to-red-500 py-0.5 rotate-45">★</span>
                    </div>
                  )}
                  {c.popular && (
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-500 to-red-500 text-white text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full whitespace-nowrap">
                      Most Popular
                    </div>
                  )}
                  <div className="text-center mb-3">
                    <span className={`text-2xl font-extrabold ${isSelected ? "text-white" : "text-slate-800"}`}>{c.credits}</span>
                    <p className={`text-[11px] font-medium uppercase tracking-wider mt-1 ${isSelected ? "text-white/80" : "text-slate-500"}`}>Credits</p>
                  </div>
                  {c.bonus ? (
                    <div className="text-center mb-3">
                      <span className={`inline-block text-[10px] font-bold px-2 py-1 rounded-full ${isSelected ? "bg-white/20 text-white border border-white/30" : "bg-emerald-100 text-emerald-700 border border-emerald-200"}`}>{c.bonus} More</span>
                    </div>
                  ) : (
                    <div className="h-7 mb-3" />
                  )}
                  <div className={`h-px mb-3 ${isSelected ? "bg-white/20" : "bg-slate-200"}`} />
                  <div className="text-center">
                    <span className={isSelected ? "text-white text-sm font-semibold" : "text-slate-700 text-sm font-semibold"}>US${c.price.toFixed(2)}</span>
                  </div>
                </button>
                );
              })}
            </div>
          </div>
          <div className="w-full max-w-[640px] mx-auto rounded-2xl border border-slate-200 bg-slate-50/80 p-6 flex flex-wrap items-center justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1.5">Selected Pack</p>
              <span className="text-3xl font-extrabold text-slate-900">{selectedCard.credits}</span>
              <span className="text-slate-600 text-sm ml-2">credits</span>
              {selectedCard.bonus && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full ml-2">{selectedCard.bonus} bonus</span>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1.5">Total</p>
              <p className="text-2xl font-extrabold text-slate-900">US${selectedCard.price.toFixed(2)}</p>
            </div>
            <button
              type="button"
              onClick={() => setStep("currency")}
              disabled={!user?.id}
              className="rounded-xl bg-indigo-600 px-8 py-4 text-white text-sm font-bold shadow-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              Pay US${selectedCard.price.toFixed(2)} →
            </button>
          </div>
        </>
      );
    }

    if (step === "currency") {
      return (
        <>
          {/* Stepper */}
          <div className="flex items-center gap-0 pt-5 px-6">
            <div className="flex items-center gap-[7px] text-[12.5px] font-medium text-[#3B5BDB]">
              <div className="w-5 h-5 rounded-full bg-[#3B5BDB] flex items-center justify-center text-[10px] font-semibold text-white font-mono">1</div>
              Choose asset
            </div>
            <div className="w-7 h-px bg-[#E4E6EA] mx-1.5" />
            <div className="flex items-center gap-[7px] text-[12.5px] font-medium text-[#9EA5B3]">
              <div className="w-5 h-5 rounded-full bg-[#E4E6EA] flex items-center justify-center text-[10px] font-semibold font-mono text-[#9EA5B3]">2</div>
              Send deposit
            </div>
          </div>

          {/* Amount */}
          <div className="flex items-baseline gap-1.5 pt-5 px-6">
            <span className="text-[30px] font-semibold text-[#111318] tracking-tight font-mono">
              {selectedCard.price.toFixed(2)}
            </span>
            <span className="text-sm font-medium text-[#6B7180]">USD</span>
          </div>

          {/* List label */}
          <div className="pt-4 px-6 pb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-[#9EA5B3]">
            Select currency
          </div>

          {/* Crypto list */}
          <div className="credits-crypto-list px-3 flex flex-col gap-0.5 max-h-[272px] overflow-y-auto">
            {PAY_CURRENCIES.map((c) => {
              const isSelected = selectedCurrency.code === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setSelectedCurrency(c)}
                  className={`w-full flex items-center gap-3 py-2.5 px-3 rounded-lg border-[1.5px] transition-all duration-[120ms] text-left ${isSelected
                      ? "bg-[#EEF2FF] border-[#3B5BDB]"
                      : "border-transparent hover:bg-[#F4F5F7]"
                    }`}
                >
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-base font-semibold flex-shrink-0"
                    style={{ background: c.iconBg, color: c.iconColor }}
                  >
                    {c.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-[#111318]">{c.name}</span>
                      <span
                        className={`text-[11px] font-medium font-mono px-1.5 py-0.5 rounded border tracking-wide ${isSelected
                            ? "bg-[#dce4ff] text-[#3B5BDB] border-transparent"
                            : "bg-[#F4F5F7] text-[#9EA5B3]"
                          }`}
                      >
                        {c.ticker}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#9EA5B3] mt-0.5">{c.network}</div>
                  </div>
                  <div
                    className={`w-[18px] h-[18px] rounded-full flex items-center justify-center flex-shrink-0 border-[1.5px] transition-all ${isSelected
                        ? "bg-[#3B5BDB] border-[#3B5BDB]"
                        : "border-[#CDD0D5]"
                      }`}
                  >
                    {isSelected && (
                      <svg width="9" height="9" viewBox="0 0 9 9" fill="none" className="text-white">
                        <path d="M1.5 4.5L3.5 6.5L7.5 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Divider */}
          <div className="h-px bg-[#E4E6EA] mx-6 my-3" />

          {/* Footer */}
          <div className="px-6 pb-6 flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-medium text-[#9EA5B3] mb-0.5">You will pay</div>
              <div className="text-[13.5px] font-medium text-[#111318]">
                US${selectedCard.price.toFixed(2)} with <span className="text-[#3B5BDB]">{selectedCurrency.ticker === "TRC20" || selectedCurrency.ticker === "ERC20" ? `${selectedCurrency.name} (${selectedCurrency.ticker})` : selectedCurrency.name}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={goToPayment}
              disabled={!user?.id || loading}
              className="flex items-center gap-[7px] h-[42px] px-[22px] bg-[#3B5BDB] text-white border-0 rounded-[10px] text-[13.5px] font-semibold hover:bg-[#2F4AC4] hover:-translate-y-px hover:shadow-[0_4px_12px_rgba(59,91,219,0.3)] active:translate-y-0 disabled:opacity-50 transition-all duration-[140ms] whitespace-nowrap"
            >
              {loading ? (
                <>
                  <span className="inline-block w-5 h-5 shrink-0 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-hidden />
                  Creating…
                </>
              ) : (
                <>
                  Next step
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="group-hover:translate-x-0.5 transition-transform">
                    <path d="M3 7H11M11 7L7.5 3.5M11 7L7.5 10.5" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </>
              )}
            </button>
          </div>
        </>
      );
    }

    if (step === "charge" && chargeDetails) {
      const d = chargeDetails;
      const paymentUri = d.pay_currency.toLowerCase() === "btc"
        ? `bitcoin:${d.pay_address}?amount=${d.pay_amount}`
        : d.pay_address;
      const amountStr = String(d.pay_amount);
      const currencyLabel = d.pay_currency.toUpperCase();
      const usdAmount = Number(d.price_amount).toFixed(2);
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 min-h-[340px]">
          {/* Left: QR panel */}
          <div className="bg-[#f5f4ff] border-r border-slate-200 p-7 flex flex-col items-center justify-center gap-5 relative overflow-hidden">
            <div className="absolute bottom-[-40px] left-[-40px] w-[140px] h-[140px] rounded-full bg-[radial-gradient(circle,rgba(99,88,238,0.1),transparent_70%)]" aria-hidden />
            <div className="bg-white rounded-2xl p-3.5 shadow-[0_2px_16px_rgba(79,70,229,0.1),0_1px_4px_rgba(0,0,0,0.05)] border border-indigo-200 relative z-10">
              <QRCodeSVG value={paymentUri} size={130} level="M" className="block" />
            </div>
            <div className="text-center relative z-10">
              <p className="font-mono text-[22px] font-medium text-slate-900 tracking-tight leading-none">
                {amountStr}<span className="text-[13px] text-indigo-600 ml-1">{currencyLabel}</span>
              </p>
              <p className="text-xs text-slate-400 mt-1 font-mono">≈ ${usdAmount}</p>
              <button
                type="button"
                onClick={() => copyToClipboard(amountStr, "Amount copied!")}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-500 transition-colors"
              >
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                Copy amount
              </button>
            </div>
          </div>
          {/* Right: details (first image reference) */}
          <div className="p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11.5px] font-bold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Waiting for payment
                </div>
                <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-500">
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {Math.floor(chargeTimerSeconds / 60)}:{(chargeTimerSeconds % 60).toString().padStart(2, "0")}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">SEND TO ADDRESS</p>
                <div className="bg-slate-50 border-[1.5px] border-slate-200 rounded-xl px-4 py-3">
                  <p className="font-mono text-[11.5px] text-slate-600 break-all leading-relaxed">{d.pay_address}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-sm">₿</div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900">Bitcoin</p>
                  <p className="text-[11px] text-slate-400">Send only BTC on this network</p>
                </div>
                <span className="shrink-0 rounded-md border border-amber-200 bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">BTC Network</span>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11.5px] text-amber-800 leading-snug">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                Only send BTC to this address. Sending any other asset may result in permanent loss.
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyToClipboard(d.pay_address, "Address copied!")}
              className="w-full rounded-xl bg-indigo-600 text-white text-sm font-extrabold py-3.5 px-4 flex items-center justify-center gap-2 shadow-[0_3px_14px_rgba(79,70,229,0.28)] hover:bg-indigo-700 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(79,70,229,0.38)] active:translate-y-0 transition-all"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copy address
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  const isCharge = step === "charge";

  // Pack step: original modal (second image) — don't change
  if (step === "pack") {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
        onClick={handleClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="credits-dialog-title"
      >
        <div
          className="relative w-full max-w-[960px] min-h-[520px] rounded-2xl border border-slate-200 bg-white shadow-2xl p-6 sm:p-8 my-6 max-h-[90vh] overflow-y-auto flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 mb-6">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">TOP UP BALANCE</p>
              <h2 id="credits-dialog-title" className="text-xl font-extrabold text-slate-900">
                Select Your Credit Pack
              </h2>
            </div>
            <button type="button" onClick={handleClose} className="shrink-0 p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Close">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          {renderContent()}
        </div>
        <CopyToast show={toast.show} message={toast.message} />
      </div>
    );
  }

  // Currency + Charge: same modal header style as Select Your Credit Pack (third image)
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-dialog-title"
    >
      <div
        className={`relative w-full rounded-2xl border border-slate-200 bg-white shadow-2xl my-6 overflow-hidden flex flex-col ${isCharge ? "max-w-[760px]" : "max-w-[480px]"}`}
        style={{ animation: "slideUp 0.22s cubic-bezier(0.22, 1, 0.36, 1)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-6 sm:px-8 pt-6 pb-0">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => (step === "charge" ? setStep("currency") : setStep("pack"))}
              className="shrink-0 p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center"
              aria-label="Back"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">TOP UP BALANCE</p>
              <h2 id="credits-dialog-title" className="text-xl font-extrabold text-slate-900">
                {step === "currency" ? "Choose asset" : "Send deposit"}
              </h2>
            </div>
          </div>
          <button type="button" onClick={handleClose} className="shrink-0 p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Close">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className={isCharge ? "" : "flex flex-col max-h-[90vh] overflow-y-auto px-6 sm:px-8 pb-6 sm:pb-8"}>
          {renderContent()}
        </div>

        {isCharge && (
          <div className="border-t border-slate-200 px-6 sm:px-8 py-3.5 flex justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl bg-slate-50 border-[1.5px] border-slate-200 text-slate-600 text-sm font-bold px-6 py-2.5 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 transition-colors"
            >
              Done
            </button>
          </div>
        )}
      </div>

      <CopyToast show={toast.show} message={toast.message} />
      <style>{`@keyframes slideUp { from { opacity: 0; transform: translateY(12px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
.credits-crypto-list::-webkit-scrollbar { width: 4px; }
.credits-crypto-list::-webkit-scrollbar-track { background: transparent; }
.credits-crypto-list::-webkit-scrollbar-thumb { background: #CDD0D5; border-radius: 99px; }`}</style>
    </div>
  );
}
