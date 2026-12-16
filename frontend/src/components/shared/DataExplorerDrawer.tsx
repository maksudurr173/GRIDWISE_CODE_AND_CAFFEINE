"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Database, ExternalLink, Search, X } from "lucide-react";
import { StoredScenarioRun } from "@/types/gridwise";

interface DataExplorerDrawerProps {
  open: boolean;
  onClose: () => void;
  activeRun: StoredScenarioRun | null;
  apiOnline: boolean | null;
}

interface LedgerRow {
  id: string;
  category: string;
  label: string;
  tier: "A" | "B" | "C" | "D";
  route: string;
  value: string;
}

export function DataExplorerDrawer({
  open,
  onClose,
  activeRun,
  apiOnline,
}: DataExplorerDrawerProps) {
  const [query, setQuery] = useState("");

  const rows: LedgerRow[] = useMemo(() => {
    const r = activeRun?.result;
    const inp = activeRun?.input;
    const totalSolar = r ? r.hourly_plan.reduce((a, p) => a + p.solar_used_kwh, 0) : null;
    const activeDirectives = r
      ? r.directive_interpretation.filter((d) => d.applies).length
      : null;

    return [
      { id: "L-001", category: "Shell & Navigation", label: "GRIDWISE Brand & Home", tier: "A", route: "/", value: "Active" },
      { id: "L-002", category: "Shell & Navigation", label: "Backend API Health", tier: "A", route: "/system", value: apiOnline === null ? "Checking" : apiOnline ? "Connected" : "Offline" },
      { id: "L-003", category: "Shell & Navigation", label: "Primary Route Navigation", tier: "A", route: "/overview", value: "6 workspace routes" },
      { id: "L-004", category: "Shell & Navigation", label: "Quality / Glass Lite / Motion", tier: "C", route: "/overview", value: "Configurable" },
      { id: "L-005", category: "Landing", label: "Hero & 4 Architecture Features", tier: "D", route: "/", value: "4 cards" },
      { id: "L-006", category: "Operational Overview", label: "Total Grid Energy", tier: "A", route: "/overview", value: r ? `${r.total_grid_kwh.toFixed(1)} kWh` : "—" },
      { id: "L-007", category: "Operational Overview", label: "Total Electricity Cost", tier: "A", route: "/overview", value: r ? `৳${r.total_cost_bdt.toFixed(2)} BDT` : "—" },
      { id: "L-008", category: "Operational Overview", label: "Peak Grid Import", tier: "A", route: "/overview", value: r ? `${r.peak_grid_kwh.toFixed(1)} kWh` : "—" },
      { id: "L-009", category: "Operational Overview", label: "Independent Verification Status", tier: "A", route: "/overview", value: r ? "Verified (24h Replay)" : "Pending" },
      { id: "L-010", category: "Operational Overview", label: "Latest Scenario & Summary", tier: "B", route: "/overview", value: r ? r.scenario_id : "None" },
      { id: "L-011", category: "Financial & Emissions", label: "24h Money Saved & CO₂ Avoided", tier: "A", route: "/overview", value: r?.financials ? `৳${r.financials.total_savings_bdt.toFixed(0)} BDT (${r.financials.savings_pct.toFixed(1)}%) • ${r.financials.co2_saved_kg.toFixed(1)} kg CO₂` : "—" },
      { id: "L-012", category: "Simulation & Generator", label: "Weather Preset & Randomize Grid", tier: "B", route: "/overview", value: r?.weather ? r.weather : "Ready" },
      { id: "L-013", category: "Simulation & Generator", label: "24h Animated Simulation Player", tier: "B", route: "/overview", value: "00:00 → 23:00" },
      { id: "L-014", category: "Optimization Workspace", label: "Sample Scenario Presets", tier: "D", route: "/optimize", value: "Built-in samples" },
      { id: "L-015", category: "Optimization Workspace", label: "Backend Randomize Numbers", tier: "D", route: "/optimize", value: "POST /scenarios/generate" },
      { id: "L-016", category: "Optimization Workspace", label: "Scenario ID Input", tier: "D", route: "/optimize", value: inp ? inp.scenario_id : "Editable" },
      { id: "L-017", category: "Optimization Workspace", label: "24h Demand / Solar / Tariff Grid", tier: "D", route: "/optimize", value: inp ? `${inp.hours.length} hours (72 cells)` : "24 rows" },
      { id: "L-018", category: "Optimization Workspace", label: "Battery Configuration Limits", tier: "D", route: "/optimize", value: inp ? `${inp.battery.capacity_kwh} kWh cap / ${inp.battery.minimum_energy_kwh} kWh min` : "5 parameters" },
      { id: "L-019", category: "Optimization Workspace", label: "Operator Directives (up to 3)", tier: "D", route: "/optimize", value: inp ? `${inp.operator_notes.filter((n) => n.trim()).length} note(s)` : "0–3 notes" },
      { id: "L-020", category: "Optimization Workspace", label: "HiGHS LP Solver Submission", tier: "D", route: "/optimize", value: "POST /optimize-energy" },
      { id: "L-021", category: "Results & Dispatch", label: "Verification Banner & Summary", tier: "D", route: "/results", value: r ? "Verified" : "—" },
      { id: "L-022", category: "Results & Dispatch", label: "Export Verified Run JSON", tier: "C", route: "/results", value: r ? `${r.scenario_id}-results.json` : "—" },
      { id: "L-023", category: "Results & Dispatch", label: "6 Summary KPI Cards", tier: "D", route: "/results", value: totalSolar !== null ? `Solar ${totalSolar.toFixed(1)} kWh` : "—" },
      { id: "L-024", category: "Results & Dispatch", label: "Interactive Energy Flow Diagram", tier: "B", route: "/results", value: r ? "24h flow" : "—" },
      { id: "L-025", category: "Results & Dispatch", label: "4-Graph Energy & Cost Suite", tier: "B", route: "/results", value: r ? "4 Recharts graphs" : "—" },
      { id: "L-026", category: "Results & Dispatch", label: "Directive Interpretation Audit", tier: "C", route: "/results", value: activeDirectives !== null ? `${activeDirectives} active` : "—" },
      { id: "L-027", category: "Results & Dispatch", label: "Verified 24-Hour Schedule Table", tier: "D", route: "/results", value: r ? `${r.hourly_plan.length} verified rows` : "—" },
      { id: "L-028", category: "Scenarios & Portfolio", label: "Portfolio Cost & Savings Analytics", tier: "D", route: "/scenarios", value: "GET /analytics/summary" },
      { id: "L-029", category: "Scenarios & Portfolio", label: "SQLite + Local Saved Scenarios", tier: "D", route: "/scenarios", value: "GET /scenarios" },
      { id: "L-030", category: "System & Security", label: "System Diagnostics Cards", tier: "D", route: "/system", value: "GET /system/status" },
      { id: "L-031", category: "System & Security", label: "Security Audit Events Table", tier: "D", route: "/security", value: "GET /security/events" },
    ];
  }, [activeRun, apiOnline]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.label.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.value.toLowerCase().includes(q)
    );
  }, [rows, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GRIDWISE Data Explorer"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end"
    >
      <div className="w-full max-w-lg h-full gw-glass-3 rounded-none sm:rounded-l-2xl border-l border-[#20E6CF]/25 flex flex-col">
        <div className="p-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#20E6CF]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
                Data Explorer — Parity Ledger
              </h2>
              <p className="text-[11px] text-[#899A99]">
                31 / 31 verified GRIDWISE outputs &amp; workflows mapped with live values
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Data Explorer"
            className="w-8 h-8 rounded-lg gw-btn-glass flex items-center justify-center text-[#899A99] hover:text-[#F0F5F4]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-white/[0.07]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#899A99] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ledger ID, metric, category, or value…"
              className="w-full gw-input pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#070E11]/75 border border-white/[0.07] px-3 py-2.5 flex items-center justify-between gap-3 hover:border-[#20E6CF]/30 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#20E6CF]">{item.id}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#899A99]">
                    Tier {item.tier}
                  </span>
                  <span className="text-[10px] text-[#899A99] truncate">{item.category}</span>
                </div>
                <p className="text-xs font-medium text-[#F0F5F4] mt-0.5 truncate">{item.label}</p>
                <p className="text-[11px] font-mono text-[#5CFFE0] tabular-nums mt-0.5 truncate">
                  {item.value}
                </p>
              </div>
              <Link
                href={item.route}
                onClick={onClose}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-[#20E6CF]/15 text-[11px] text-[#899A99] hover:text-[#20E6CF] transition-colors"
              >
                <span>{item.route}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
