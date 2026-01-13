import { useState } from "react";
import { Link } from "react-router-dom";

const BRAND = "FACEBANK";

const CREDITS = [
  { id: 1, credits: 50, price: 50, bonus: null, popular: false, best: false },
  { id: 2, credits: 100, price: 95, bonus: null, popular: false, best: false },
  { id: 3, credits: 500, price: 450, bonus: null, popular: true, best: false },
  { id: 4, credits: 1000, price: 850, bonus: null, popular: false, best: true },
];

export function LandingPage() {
  const [selectedCredit, setSelectedCredit] = useState(3);

  const selectedCard = CREDITS.find((c) => c.id === selectedCredit) ?? CREDITS[0];

  return (
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-slate-900 text-slate-100">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-[100] flex items-center justify-between px-4 sm:px-8 md:px-12 py-4 bg-slate-900/80 backdrop-blur-xl border-b border-indigo-500/20">
        <div className="font-bold text-xl text-indigo-400 tracking-widest">{BRAND}</div>
        <ul className="hidden md:flex items-center gap-8 list-none">
          <li>
            <a href="#features" className="text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Features
            </a>
          </li>
          <li>
            <a href="#how" className="text-sm font-medium text-slate-400 hover:text-white transition-colors">
              How It Works
            </a>
          </li>
          <li>
            <a href="#pricing" className="text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Pricing
            </a>
          </li>
          <li>
            <a href="#contact" className="text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Contact
            </a>
          </li>
        </ul>
        <Link
          to="/login"
          className="rounded-lg bg-indigo-600 text-white font-bold text-sm px-5 py-2.5 hover:bg-indigo-500 transition-all hover:scale-[1.02]"
        >
          GET STARTED
        </Link>
      </nav>

      {/* Hero */}
      <section className="min-h-screen flex flex-col items-center justify-center text-center relative pt-24 pb-16 px-4 sm:px-6 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[60%] w-[700px] h-[700px] rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage: `
              linear-gradient(rgba(99,102,241,0.06) 1px, transparent 1px),
              linear-gradient(90deg, rgba(99,102,241,0.06) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
            maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
          }}
        />

        <div
          className="inline-flex items-center gap-2 border border-indigo-500/30 bg-indigo-500/10 rounded-full px-4 py-1.5 text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-7 animate-[fadeDown_0.6s_ease_both]"
          style={{ animationName: "fadeDown" }}
        >
          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
          AI-Powered Face Tool
        </div>

        <h1 className="font-bold text-4xl sm:text-5xl md:text-7xl lg:text-[100px] leading-[0.95] tracking-tight mb-6">
          <span className="block">ACE EVERY</span>
          <span className="text-indigo-400">MOMENT</span>
          <span className="block">WITH FACE AI</span>
        </h1>

        <p className="max-w-[580px] mx-auto text-slate-400 text-base sm:text-lg leading-relaxed mb-10">
          FaceBank's Face Synthesis technology creates a seamless, confident presence — perfect lip-sync, zero lag.
          One GPU. Unlimited power for your entire company.
        </p>

        {/* How it works */}
        <section id="how" className="py-20 sm:py-24 px-4 sm:px-8 md:px-12 max-w-[1200px] mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-stretch">
            <div className="flex flex-col h-full text-left">
              <p className="text-indigo-400 text-xs font-bold tracking-[0.2em] uppercase mb-4">Simple Process</p>
              <h2 className="font-bold text-4xl sm:text-5xl md:text-[62px] leading-tight tracking-tight mb-6 sm:mb-8">
                SWAP FACES IN
                <br />
                <span className="text-indigo-400">2 EASY STEPS</span>
              </h2>
              {[
                {
                  num: "01",
                  title: "Select Your Target Face",
                  text: "Pick the face from your bank or upload the one you'd like to swap with. FaceBank handles single and group call formats.",
                },
                {
                  num: "02",
                  title: "Go Live — Instantly",
                  text: "Hit Generate and your synthesized face goes live in seconds. Perfect lip sync is guaranteed — just speak naturally and let the AI do the rest.",
                },
              ].map((s) => (
                <div
                  key={s.num}
                  className="flex gap-5 py-4 sm:py-5 border-b border-white/5 last:border-0"
                >
                  <div className="shrink-0 w-9 h-9 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-xs font-bold">
                    {s.num}
                  </div>
                  <div className="text-left">
                    <h4 className="font-semibold text-base mb-1.5">{s.title}</h4>
                    <p className="text-slate-400 text-sm leading-relaxed">{s.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-3xl border border-indigo-500/20 bg-slate-800/50 p-2 sm:p-4 relative overflow-hidden h-full">
              <div
                className="absolute -top-1/2 -left-1/2 w-[200%] h-[200%] pointer-events-none"
                style={{
                  background: "radial-gradient(circle at 60% 40%, rgba(99,102,241,0.06), transparent 60%)",
                }}
              />
              <div className="relative w-full h-full min-h-[360px] sm:min-h-[390px] rounded-2xl overflow-hidden bg-slate-900 border border-indigo-500/20">
                <video
                  src="/Football_Clip.mp4"
                  className="w-full h-full object-cover"
                  controls
                  loop
                  muted
                  playsInline
                  title="Face synthesis preview"
                />
              </div>
            </div>
          </div>
        </section>
      </section>

      {/* Features */}
      <section id="features" className="py-20 sm:py-24 px-4 sm:px-8 md:px-12 max-w-[1200px] mx-auto">
        <p className="text-indigo-400 text-xs font-bold tracking-[0.2em] uppercase mb-4">Powerful Features</p>
        <h2 className="font-bold text-4xl sm:text-5xl md:text-[62px] leading-tight tracking-tight mb-12">
          WORLD'S MOST <span className="text-indigo-400">ADVANCED</span>
          <br />
          LIVE FACE TOOL
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-12">
          {[
            {
              icon: "🎭",
              title: "Face Synthesis (FS)",
              desc: "Real-time face replacement with flawless lip-sync and occlusion handling. No mouth mismatch, no delay — looks indistinguishable on camera.",
            },
            {
              icon: "👁️",
              title: "Gaze Stabilization",
              badge: "Soon",
              desc: "Refer to notes or GPT prompts during calls while maintaining natural eye contact. Unlock this feature based on user demand.",
            },
            {
              icon: "📋",
              title: "Auto Session Logging",
              badge: "Planned",
              desc: "Automatic session recording with AI-assisted transcription and response coaching. Review every answer and improve over time.",
            },
            {
              icon: "⚡",
              title: "GPU Efficiency",
              desc: "One RTX 3060 supports 4+ simultaneous users. No personal GPU required — company members share a single server seamlessly.",
            },
            {
              icon: "🔒",
              title: "Ironclad Privacy",
              desc: "Your face data, session footage, and personal information stay encrypted and protected. Zero data retention after session ends.",
            },
            {
              icon: "🎬",
              title: "HD Video Quality",
              desc: "Output streams at full HD resolution. Your synthesized face looks crisp, natural, and professional in even the most competitive video calls.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-indigo-500/20 bg-slate-800/50 p-8 transition-all hover:border-indigo-500/50 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-500/10"
            >
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-2xl mb-5">
                {f.icon}
              </div>
              <h3 className="text-lg font-bold mb-2 flex items-center gap-2">
                {f.title}
                {f.badge && (
                  <span className="inline-block bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {f.badge}
                  </span>
                )}
              </h3>
              <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* GPU section */}
      <section className="py-20 sm:py-24 px-4 sm:px-8 md:px-12 max-w-[1200px] mx-auto">
        <div className="rounded-[28px] border border-indigo-500/20 bg-slate-800/50 p-8 sm:p-12 md:p-14 grid md:grid-cols-2 gap-12 md:gap-14 items-center relative overflow-hidden">
          <div
            className="absolute right-0 top-0 w-80 h-80 rounded-full pointer-events-none -translate-y-1/2 translate-x-1/4"
            style={{
              background: "radial-gradient(circle, rgba(99,102,241,0.08), transparent 70%)",
            }}
          />
          <div className="relative">
            <p className="text-indigo-400 text-xs font-bold tracking-[0.2em] uppercase mb-4">Infrastructure</p>
            <h2 className="font-bold text-4xl sm:text-5xl leading-tight tracking-tight mb-6">
              ONE GPU.
              <br />
              <span className="text-indigo-400">UNLIMITED</span>
              <br />
              POTENTIAL.
            </h2>
            <ul className="space-y-3 mt-6">
              {[
                "Swap faces for 4+ users simultaneously from a single RTX 3060",
                "Your content and personal data protected by end-to-end encryption",
                "No local GPU required — cloud server handles all the heavy lifting",
                "Scales with your company as you grow",
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-slate-300 text-sm sm:text-base">
                  <span className="text-indigo-400 font-bold shrink-0">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4 relative">
            {[
              { num: "4+", label: "Concurrent Users per GPU" },
              { num: "6GB", label: "Min GPU Recommended" },
              { num: "0ms", label: "Perceived Lip Lag" },
              { num: "100%", label: "Data Encrypted" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-indigo-500/20 bg-slate-900 p-6 text-center"
              >
                <div className="font-bold text-3xl sm:text-4xl text-indigo-400">{s.num}</div>
                <div className="text-slate-400 text-xs font-medium mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 sm:py-24 px-4 sm:px-8 md:px-12 max-w-[1200px] mx-auto text-center">
        <p className="text-indigo-400 text-xs font-bold tracking-[0.2em] uppercase mb-4">Pay As You Go</p>
        <h2 className="font-bold text-4xl sm:text-5xl md:text-[62px] leading-tight tracking-tight mb-4">
          SELECT YOUR
          <br />
          <span className="text-indigo-400">CREDIT PACK</span>
        </h2>
        <p className="text-slate-400 text-base sm:text-lg max-w-[540px] mx-auto mb-12">
          Upload more profiles — earn more free credits.
        </p>

        <div className="max-w-[780px] mx-auto">
          <div className="grid grid-cols-4 gap-8">
            {CREDITS.map((c) => {
              const isSelected = c.id === selectedCredit;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCredit(c.id)}
                  className={`relative min-w-0 rounded-2xl p-6 text-center transition-all duration-200 cursor-pointer ${isSelected
                    ? "bg-gradient-to-br from-indigo-900/80 to-slate-800 border-2 border-indigo-500 -translate-y-2 shadow-xl shadow-indigo-500/20"
                    : "bg-white/5 border-2 border-white/10 hover:-translate-y-1 hover:border-white/20"
                    }`}
                >
                  {c.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-500 to-red-500 text-white text-[9px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider whitespace-nowrap">
                      Most Popular
                    </div>
                  )}
                  {c.best && (
                    <div className="absolute top-0 right-0 w-14 h-14 overflow-hidden rounded-tr-2xl">
                      <span className="absolute top-1.5 -right-3 bg-gradient-to-br from-amber-500 to-red-500 text-white text-[10px] w-14 text-center py-1 rotate-45">
                        ★
                      </span>
                    </div>
                  )}
                  <div className={`font-bold text-3xl ${isSelected ? "text-white" : "text-slate-200"}`}>{c.credits}</div>
                  <div className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider mt-1">Credits</div>
                  {c.bonus ? (
                    <div className="my-3 inline-block px-2 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-[10px] font-bold">
                      {c.bonus} More
                    </div>
                  ) : (
                    <div className="h-7 my-3" />
                  )}
                  <div className="h-px bg-white/10 my-3" />
                  <div className={`text-sm font-semibold ${isSelected ? "text-white" : "text-slate-200"}`}>
                    US${c.price.toFixed(2)}
                  </div>
                  {isSelected && (
                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-t bg-indigo-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Checkout panel */}
          <div className="mt-8 rounded-2xl border border-indigo-500/20 bg-slate-800/50 p-7 sm:p-9 flex flex-wrap items-center justify-between gap-6 relative overflow-hidden">
            <div className="relative">
              <p className="text-slate-400 text-[11px] font-bold uppercase tracking-widest mb-1.5">Selected Pack</p>
              <div className="flex items-baseline gap-2">
                <span className="font-bold text-4xl text-white">{selectedCard.credits}</span>
                <span className="text-slate-400 text-sm">credits</span>
                {selectedCard.bonus && (
                  <span className="ml-1 text-indigo-400 text-xs font-bold bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 rounded-full">
                    {selectedCard.bonus} bonus
                  </span>
                )}
              </div>
            </div>
            <div className="text-right relative">
              <p className="text-slate-400 text-[11px] font-bold uppercase tracking-widest mb-1.5">Total</p>
              <div className="font-bold text-4xl text-white">US${selectedCard.price.toFixed(2)}</div>
              <p className="text-slate-400 text-xs mt-1">${(selectedCard.price / selectedCard.credits).toFixed(2)} per credit</p>
            </div>
            <Link
              to="/login"
              className="rounded-xl bg-indigo-600 text-slate-900 font-bold text-base px-9 py-4 hover:bg-indigo-500 transition-all hover:-translate-y-0.5 shadow-lg shadow-indigo-500/25 whitespace-nowrap"
            >
              Pay US${selectedCard.price.toFixed(2)} →
            </Link>
          </div>
        </div>

        <p className="text-slate-500 text-xs mt-5">🔒 Secure payment · Credits never expire · Instant delivery</p>
      </section>

      {/* Footer */}
      <footer className="border-t border-indigo-500/20 mt-20 py-14 px-4 sm:px-8 md:px-12 max-w-[1200px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <div className="font-bold text-xl text-indigo-400 tracking-widest">{BRAND}</div>
          <p className="text-slate-400 text-sm mt-3 max-w-[260px] leading-relaxed">
            AI-powered face synthesis for modern video performance. Built with cutting-edge technology and a
            commitment to privacy.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-bold text-white mb-4 tracking-wider">Platform</h4>
          <a href="#features" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Face Synthesis
          </a>
          <a href="#features" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Gaze Stabilization
          </a>
          <a href="#features" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Session Logger
          </a>
          <a href="#features" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Templates
          </a>
        </div>
        <div>
          <h4 className="text-sm font-bold text-white mb-4 tracking-wider">Resources</h4>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Documentation
          </a>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Case Studies
          </a>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Blog
          </a>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            API
          </a>
        </div>
        <div>
          <h4 className="text-sm font-bold text-white mb-4 tracking-wider">Company</h4>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            About Us
          </a>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Careers
          </a>
          <a href="#contact" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Contact
          </a>
          <a href="#" className="block text-slate-400 text-sm mb-2 hover:text-indigo-400 transition-colors">
            Privacy Policy
          </a>
        </div>
      </footer>
      <div className="border-t border-indigo-500/20 py-6 px-4 sm:px-8 md:px-12 flex flex-wrap items-center justify-between gap-4 text-slate-400 text-sm max-w-[1200px] mx-auto">
        <span>© 2026 FaceBank. All rights reserved.</span>
        <span className="text-indigo-400">Built for the next generation of video calls.</span>
      </div>

      <style>{`
        @keyframes fadeDown {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
