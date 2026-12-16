"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Coins,
  Database,
  FolderClock,
  Gauge,
  LayoutGrid,
  Settings,
  ShieldAlert,
  Sliders,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { GridWiseLogo } from "./GridWiseLogo";
import { DataExplorerDrawer } from "./shared/DataExplorerDrawer";
import { LiveTelemetryDock } from "./telemetry/LiveTelemetryDock";
import { gridwiseApi } from "@/lib/api/client";
import { loadActiveRun } from "@/lib/storage";
import { StoredScenarioRun } from "@/types/gridwise";
import { QualityTier, useQualityTier } from "@/hooks/useQualityTier";

export const NAV_ITEMS = [
  { href: "/overview", label: "Overview", shortLabel: "Home", icon: LayoutGrid },
  { href: "/optimize", label: "New Optimization", shortLabel: "Optimize", icon: Sliders },
  { href: "/results", label: "Results & Dispatch", shortLabel: "Results", icon: BarChart3 },
  { href: "/scenarios", label: "Saved Scenarios", shortLabel: "Scenarios", icon: FolderClock },
  { href: "/system", label: "System Status", shortLabel: "System", icon: Activity },
  { href: "/security", label: "Security Events", shortLabel: "Security", icon: ShieldAlert },
] as const;

interface AppShellProps {
  children: React.ReactNode;
  fullViewport?: boolean;
  activeRunOverride?: StoredScenarioRun | null;
}

export function AppShell({
  children,
  fullViewport = false,
  activeRunOverride,
}: AppShellProps) {
  const pathname = usePathname();
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [storedRun, setStoredRun] = useState<StoredScenarioRun | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const {
    quality,
    resolvedQuality,
    setQuality,
    glassLite,
    setGlassLite,
    reduceMotionOverride,
    setReduceMotionOverride,
  } = useQualityTier();
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    gridwiseApi
      .health()
      .then(() => mounted && setApiOnline(true))
      .catch(() => mounted && setApiOnline(false));
    setStoredRun(loadActiveRun());
    return () => {
      mounted = false;
    };
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const activeRun = activeRunOverride !== undefined ? activeRunOverride : storedRun;
  const totalSolar = activeRun
    ? activeRun.result.hourly_plan.reduce((acc, p) => acc + p.solar_used_kwh, 0)
    : null;

  const topMetrics = [
    {
      label: "Total Grid",
      value: activeRun ? `${activeRun.result.total_grid_kwh.toFixed(1)} kWh` : "—",
      icon: Zap,
    },
    {
      label: "Total Cost",
      value: activeRun ? `৳${activeRun.result.total_cost_bdt.toFixed(0)} BDT` : "—",
      icon: Coins,
    },
    {
      label: "Peak Grid",
      value: activeRun ? `${activeRun.result.peak_grid_kwh.toFixed(1)} kWh` : "—",
      icon: Gauge,
    },
    {
      label: "Solar Used",
      value: totalSolar !== null ? `${totalSolar.toFixed(1)} kWh` : "—",
      icon: Sun,
    },
  ];

  return (
    <div
      className={
        fullViewport
          ? "relative min-h-screen w-full text-[#F0F5F4] flex flex-col"
          : "relative min-h-screen w-full text-[#F0F5F4] flex flex-col pb-24 lg:pb-16"
      }
    >
      {/* Floating Transparent Top Bar */}
      <header className="sticky top-0 z-40 w-full px-3 sm:px-5 lg:px-7 pt-3 pb-2 pointer-events-none">
        <div className="max-w-[1720px] mx-auto flex items-center justify-between gap-3">
          {/* Left: Brand + Pill Nav Group */}
          <div className="flex items-center gap-3 sm:gap-5 pointer-events-auto">
            <Link
              href="/"
              className="shrink-0 focus-visible:ring-2 focus-visible:ring-[#20E6CF] rounded-xl px-1 py-0.5"
              aria-label="GridWise Home"
            >
              <GridWiseLogo />
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1.5 p-1 rounded-2xl bg-[#0D1619]/75 border border-white/[0.08] backdrop-blur-xl shadow-lg"
            >
              {NAV_ITEMS.map(({ href, label, shortLabel, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    title={label}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    className={`group relative inline-flex items-center gap-2 h-9 rounded-xl text-xs font-medium transition-all ${
                      active
                        ? "px-3.5 bg-white/[0.1] text-[#F0F5F4] border border-white/[0.12] shadow-inner"
                        : "w-9 justify-center text-[#8EA3A1] hover:text-[#F0F5F4] hover:bg-white/[0.06]"
                    }`}
                  >
                    {active ? (
                      <span className="w-6 h-6 -ml-1.5 rounded-lg bg-[#20E6CF] text-[#041312] flex items-center justify-center shadow-[0_0_16px_rgba(32,230,207,0.45)]">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                    {active && <span className="pr-0.5">{shortLabel}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center: 4 Compact Headline Metrics (Real Verified Run Only) */}
          <div
            aria-label="Active scenario headline metrics"
            className="hidden xl:flex items-center gap-6 px-4 py-1.5 rounded-2xl bg-[#0B1215]/45 backdrop-blur-md border border-white/[0.05] pointer-events-auto"
          >
            {topMetrics.map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex items-start gap-2">
                <Icon className="w-3.5 h-3.5 text-[#20E6CF] mt-0.5 shrink-0 opacity-90" />
                <div className="leading-tight">
                  <p className="text-[11px] text-[#8EA3A1]">{label}</p>
                  <p className="font-display text-sm font-medium text-[#F0F5F4] tabular-nums mt-0.5">
                    {value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Sparkle Action + Data Explorer + Quality/Settings + API Status */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <Link
              href="/optimize"
              title="Run New Optimization"
              aria-label="Run New Optimization"
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#20E6CF] to-[#00BFAF] text-[#041312] flex items-center justify-center shadow-[0_0_22px_rgba(32,230,207,0.4)] hover:brightness-110 active:scale-95 transition-all"
            >
              <Sparkles className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => setExplorerOpen(true)}
              title="Open Data Explorer (All 31 Parity Ledger Outputs)"
              aria-label="Open Data Explorer"
              className="w-10 h-10 rounded-xl gw-btn-glass flex items-center justify-center text-[#8EA3A1] hover:text-[#20E6CF]"
            >
              <Database className="w-4 h-4" />
            </button>

            <div className="relative" ref={settingsRef}>
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                aria-label="3D Graphics & Performance Settings"
                aria-expanded={settingsOpen}
                title="3D Quality, Glass Lite & Motion Settings"
                className="w-10 h-10 rounded-xl gw-btn-glass flex items-center justify-center text-[#8EA3A1] hover:text-[#F0F5F4]"
              >
                <Settings className="w-4 h-4" />
              </button>

              {settingsOpen && (
                <div className="absolute right-0 mt-2 w-72 gw-glass-3 p-4 z-50 space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#F0F5F4]">3D Render Quality</p>
                      <span className="text-[10px] font-mono uppercase text-[#20E6CF]">
                        {quality === "auto" ? `Auto (${resolvedQuality})` : quality}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8EA3A1] mt-0.5">
                      Controls pixel ratio, shadows, SMAA &amp; selective bloom.
                    </p>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(["auto", "high", "medium", "low"] as QualityTier[]).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setQuality(tier)}
                        className={`py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${
                          quality === tier
                            ? "bg-[#20E6CF] text-[#041312] shadow-[0_0_12px_rgba(32,230,207,0.35)]"
                            : "bg-white/[0.05] text-[#8EA3A1] hover:text-[#F0F5F4] hover:bg-white/[0.1]"
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>

                  {/* Glass Lite & Reduce Motion toggles */}
                  <div className="pt-2.5 border-t border-white/[0.08] space-y-2">
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[#8EA3A1]">Glass Lite (no blur)</span>
                      <input
                        type="checkbox"
                        checked={glassLite}
                        onChange={(e) => setGlassLite(e.target.checked)}
                        className="accent-[#20E6CF] w-4 h-4 rounded"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="text-[#8EA3A1]">Reduce Motion</span>
                      <input
                        type="checkbox"
                        checked={reduceMotionOverride}
                        onChange={(e) => setReduceMotionOverride(e.target.checked)}
                        className="accent-[#20E6CF] w-4 h-4 rounded"
                      />
                    </label>
                  </div>

                  <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs">
                    <span className="text-[#8EA3A1]">Backend API</span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          apiOnline === null
                            ? "bg-[#8EA3A1]"
                            : apiOnline
                            ? "bg-[#20E6CF] shadow-[0_0_8px_#20E6CF]"
                            : "bg-[#FF5C6C]"
                        }`}
                      />
                      {apiOnline === null ? "Checking" : apiOnline ? "Connected" : "Offline"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/system"
              title="Backend API Health & System Diagnostics"
              className="hidden sm:inline-flex items-center gap-2 h-10 px-3.5 rounded-xl gw-btn-glass text-xs font-medium"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  apiOnline === null
                    ? "bg-[#8EA3A1]"
                    : apiOnline
                    ? "bg-[#20E6CF] shadow-[0_0_8px_#20E6CF]"
                    : "bg-[#FF5C6C]"
                }`}
              />
              <span className="text-[#8EA3A1]">API</span>
              <span className="text-[#F0F5F4]">
                {apiOnline === null ? "Checking" : apiOnline ? "Online" : "Offline"}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {fullViewport ? (
        <main className="flex-1 w-full">{children}</main>
      ) : (
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8">
          {children}
        </main>
      )}

      {/* Persistent Tier-A Live Telemetry Dock */}
      <LiveTelemetryDock />

      {/* Glass Data Explorer Drawer (All 31 Parity Ledger Items) */}
      <DataExplorerDrawer
        open={explorerOpen}
        onClose={() => setExplorerOpen(false)}
        activeRun={activeRun}
        apiOnline={apiOnline}
      />

      {/* Mobile Bottom Navigation Bar (>=44px touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2 pb-2 pt-1.5 bg-[#05080A]/90 backdrop-blur-xl border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-6 gap-1">
          {NAV_ITEMS.map(({ href, shortLabel, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[10px] font-medium transition-colors ${
                  active
                    ? "bg-[#20E6CF]/15 text-[#20E6CF]"
                    : "text-[#8EA3A1] hover:text-[#F0F5F4]"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-full px-0.5">{shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
