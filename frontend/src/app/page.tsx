import Link from "next/link";
import { ArrowRight, BatteryCharging, CheckCircle2, Cpu, ShieldCheck, Sparkles, Sun } from "lucide-react";
import { GridWiseLogo } from "@/components/GridWiseLogo";

const FEATURES = [
  {
    icon: Cpu,
    title: "Natural-Language Operational Directives",
    body: "Translate up to three operator notes into strictly validated constraints across six allowlisted directive types.",
  },
  {
    icon: Sun,
    title: "Deterministic HiGHS Linear Optimization",
    body: "Minimize 24-hour campus electricity cost while balancing solar generation, dynamic tariffs, and battery storage.",
  },
  {
    icon: CheckCircle2,
    title: "Independent Schedule Verification",
    body: "Every dispatch schedule is replayed hour-by-hour to verify energy conservation, battery bounds, and end-of-day neutrality.",
  },
  {
    icon: ShieldCheck,
    title: "Security-First Boundaries",
    body: "Prompt-injection guardrails, strict Pydantic validation, role-based access, and zero direct hardware actuation.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen text-[#F0F5F4] flex flex-col overflow-hidden">
      {/* Ambient teal glow orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full bg-[#20E6CF]/10 blur-[130px]"
      />

      <header className="relative z-20 px-4 sm:px-6 lg:px-8 pt-4">
        <div className="max-w-7xl mx-auto h-16 px-5 rounded-2xl gw-glass-2 flex items-center justify-between">
          <GridWiseLogo />
          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              href="/overview"
              className="text-sm text-[#8EA3A1] hover:text-[#F0F5F4] transition-colors"
            >
              Control Center
            </Link>
            <Link
              href="/optimize"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm gw-btn-primary"
            >
              Launch Workspace <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        <section className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#20E6CF]/35 bg-[#20E6CF]/10 text-[#5CFFE0] text-xs font-medium mb-6">
              <BatteryCharging className="w-3.5 h-3.5 text-[#20E6CF]" />
              Campus Energy Decision-Support Platform
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight leading-[1.08]">
              Intelligent Energy.{" "}
              <span className="font-semibold text-[#20E6CF]">Optimized Every Hour.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[#8EA3A1] max-w-xl leading-relaxed">
              GridWise combines natural-language operational instructions with deterministic HiGHS
              linear programming and independent physical verification to plan 24-hour campus
              electricity dispatch.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/optimize"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm gw-btn-primary"
              >
                <Sparkles className="w-4 h-4" /> New Optimization <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/overview"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium gw-btn-glass"
              >
                Open 3D Control Center
              </Link>
            </div>
          </div>

          <div className="gw-glass-1 gw-teal-mist p-6 sm:p-8">
            <div className="relative z-10">
              <p className="text-xs uppercase tracking-widest text-[#20E6CF] font-medium mb-5">
                Verified Optimization Pipeline
              </p>
              <ol className="space-y-3 text-sm">
                {[
                  "24-Hour Demand, Solar & Tariff Profile",
                  "Up to 3 Natural-Language Operator Directives",
                  "Guardrailed Structured Directive Compilation",
                  "HiGHS Linear Programming Dispatch Solver",
                  "Independent 24-Hour Physical Replay & Audit",
                ].map((step, i) => (
                  <li
                    key={step}
                    className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#070f12]/75 border border-white/[0.08]"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#20E6CF]/15 border border-[#20E6CF]/35 text-[#20E6CF] font-display font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      0{i + 1}
                    </span>
                    <span className="text-[#F0F5F4]">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 pb-20">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="gw-glass-2 p-5 hover:border-[#20E6CF]/30 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-[#20E6CF]/12 border border-[#20E6CF]/25 flex items-center justify-center text-[#20E6CF] mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-display text-base font-semibold text-[#F0F5F4] mb-2">{title}</h2>
                <p className="text-sm text-[#8EA3A1] leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/[0.07] py-6 px-4 text-center text-xs text-[#647776]">
        GridWise — Decision-Support Energy Optimization Platform. Does not directly actuate physical
        electrical equipment.
      </footer>
    </div>
  );
}
