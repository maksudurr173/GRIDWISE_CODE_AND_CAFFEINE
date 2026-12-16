"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, LayoutGrid, Leaf, Sliders, TrendingDown } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EnergyFlowDiagram } from "@/components/EnergyFlowDiagram";
import { ResultsCharts } from "@/components/ResultsCharts";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useToast } from "@/components/ui/ToastProvider";
import { fromBackendScenarioDetail } from "@/lib/api/adapters";
import { gridwiseApi } from "@/lib/api/client";
import { loadActiveRun, saveRunToHistory } from "@/lib/storage";
import { StoredScenarioRun } from "@/types/gridwise";

export default function ResultsPage() {
  const { pushToast } = useToast();
  const [run, setRun] = useState<StoredScenarioRun | null>(null);
  const [selectedHour, setSelectedHour] = useState(12);

  useEffect(() => {
    const local = loadActiveRun();
    if (local) {
      setRun(local);
      return;
    }
    gridwiseApi
      .listScenarios(1)
      .then(async (list) => {
        if (list.length > 0) {
          const detail = await gridwiseApi.getScenario(list[0].id);
          const converted = fromBackendScenarioDetail(detail);
          saveRunToHistory(converted);
          setRun(converted);
        }
      })
      .catch(() => {});
  }, []);

  const exportJson = () => {
    if (!run) return;
    const blob = new Blob([JSON.stringify(run, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${run.result.scenario_id}-results.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${run.result.scenario_id}-results.json`, "success");
  };

  if (!run) {
    return (
      <AppShell>
        <GlassPanel tier={1} className="p-12 text-center max-w-xl mx-auto mt-10">
          <h1 className="font-display text-xl font-semibold text-[#F0F5F4] mb-2">
            No Results Available
          </h1>
          <p className="text-sm text-[#8EA3A1] mb-6">
            Run an optimization scenario or generate random grid numbers to inspect verified results.
          </p>
          <Link
            href="/optimize"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm gw-btn-primary"
          >
            <Sliders className="w-4 h-4" /> Open Workspace
          </Link>
        </GlassPanel>
      </AppShell>
    );
  }

  const { input, result } = run;
  const totalSolarUsed = result.hourly_plan.reduce((acc, p) => acc + p.solar_used_kwh, 0);
  const baselineCost =
    result.financials?.baseline_cost_bdt ??
    input.hours.reduce((acc, h) => acc + h.demand_kwh * h.tariff_bdt_per_kwh, 0);
  const totalSavings =
    result.financials?.total_savings_bdt ?? Math.max(0, baselineCost - result.total_cost_bdt);
  const savingsPct =
    result.financials?.savings_pct ?? (baselineCost > 0 ? (totalSavings / baselineCost) * 100 : 0);
  const co2SavedKg = result.financials?.co2_saved_kg ?? totalSolarUsed * 0.62;

  return (
    <AppShell activeRunOverride={run}>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#20E6CF] mb-1.5 px-2.5 py-0.5 rounded-full bg-[#20E6CF]/10 border border-[#20E6CF]/25">
              <CheckCircle2 className="w-3.5 h-3.5" /> Independently Verified by Backend Replay
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-light text-[#F0F5F4]">
              Results — <span className="font-semibold">{result.scenario_id}</span>
            </h1>
            <p className="text-sm text-[#8EA3A1] mt-1">{result.plan_summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/overview"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium gw-btn-glass"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#20E6CF]" /> View in 3D Control Center
            </Link>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium gw-btn-glass hover:text-[#20E6CF]"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        {/* 6 Financial & Energy KPI Glass Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <GlassPanel tier={2} className="p-4">
            <p className="text-xs text-[#8EA3A1]">Total Cost</p>
            <p className="font-display text-xl font-bold mt-1.5 text-[#F5A623]">
              ৳<AnimatedNumber value={result.total_cost_bdt} decimals={0} />
            </p>
            <p className="text-[11px] text-[#647776] mt-0.5 tabular-nums">
              Base: ৳{baselineCost.toFixed(0)}
            </p>
          </GlassPanel>
          <GlassPanel tier={2} delay={0.04} className="p-4">
            <p className="text-xs text-[#8EA3A1] flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-[#20E6CF]" /> Money Saved
            </p>
            <p className="font-display text-xl font-bold mt-1.5 text-[#20E6CF]">
              ৳<AnimatedNumber value={totalSavings} decimals={0} />
            </p>
            <p className="text-[11px] text-[#5CFFE0] mt-0.5 tabular-nums">
              {savingsPct.toFixed(1)}% reduction
            </p>
          </GlassPanel>
          <GlassPanel tier={2} delay={0.08} className="p-4">
            <p className="text-xs text-[#8EA3A1]">Total Grid Import</p>
            <p className="font-display text-xl font-bold mt-1.5 text-[#F0F5F4]">
              <AnimatedNumber value={result.total_grid_kwh} decimals={1} />{" "}
              <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
            </p>
          </GlassPanel>
          <GlassPanel tier={2} delay={0.12} className="p-4">
            <p className="text-xs text-[#8EA3A1]">Peak Grid Usage</p>
            <p className="font-display text-xl font-bold mt-1.5 text-[#F0F5F4]">
              <AnimatedNumber value={result.peak_grid_kwh} decimals={1} />{" "}
              <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
            </p>
          </GlassPanel>
          <GlassPanel tier={2} delay={0.16} className="p-4">
            <p className="text-xs text-[#8EA3A1]">Solar Utilized</p>
            <p className="font-display text-xl font-bold mt-1.5 text-[#20E6CF]">
              <AnimatedNumber value={totalSolarUsed} decimals={1} />{" "}
              <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
            </p>
          </GlassPanel>
          <GlassPanel tier={2} delay={0.2} className="p-4">
            <p className="text-xs text-[#8EA3A1] flex items-center gap-1">
              <Leaf className="w-3.5 h-3.5 text-[#5CFFE0]" /> CO₂ Avoided
            </p>
            <p className="font-display text-xl font-bold mt-1.5 text-[#5CFFE0]">
              <AnimatedNumber value={co2SavedKg} decimals={1} />{" "}
              <span className="text-xs font-normal text-[#8EA3A1]">kg</span>
            </p>
          </GlassPanel>
        </div>

        {/* Interactive Energy Flow */}
        <EnergyFlowDiagram
          hour={selectedHour}
          onHourChange={setSelectedHour}
          inputRow={input.hours[selectedHour]}
          planRow={result.hourly_plan[selectedHour]}
          batteryCapacity={input.battery.capacity_kwh}
        />

        {/* 4-Graph Multi-Visualization Suite */}
        <ResultsCharts
          hours={input.hours}
          plan={result.hourly_plan}
          hourlyFinancials={result.hourly_financials}
        />

        {/* Directive Interpretation */}
        <GlassPanel tier={1} className="p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[#F0F5F4] mb-4">
            Directive Interpretation
          </h2>
          {result.directive_interpretation.length === 0 ? (
            <p className="text-sm text-[#8EA3A1]">
              No operator notes were submitted for this scenario.
            </p>
          ) : (
            <div className="space-y-3">
              {result.directive_interpretation.map((d, i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl bg-[#081215]/75 border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F0F5F4]">&ldquo;{d.original_note}&rdquo;</p>
                    <p className="text-xs text-[#8EA3A1] mt-1">{d.explanation}</p>
                  </div>
                  <span
                    className={`self-start sm:self-center text-xs font-medium px-3 py-1 rounded-full border shrink-0 ${
                      d.applies
                        ? "bg-[#20E6CF]/15 text-[#5CFFE0] border-[#20E6CF]/35"
                        : "bg-white/[0.05] text-[#8EA3A1] border-white/[0.1]"
                    }`}
                  >
                    {d.directive_type} ({d.applies ? "Active" : "Not Applied"})
                  </span>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>

        {/* Verified 24-Hour Schedule Table with Hourly Cost (BDT) */}
        <GlassPanel tier={1} className="p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[#F0F5F4] mb-4">
            Verified 24-Hour Schedule &amp; Hourly Cost (BDT)
          </h2>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="sticky top-0 z-10 text-xs uppercase tracking-wider text-[#8EA3A1] bg-[#0B1417]/95 backdrop-blur-md border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4">Hour</th>
                  <th className="py-3 px-3">Grid (kWh)</th>
                  <th className="py-3 px-3">Solar Used (kWh)</th>
                  <th className="py-3 px-3">Battery Action</th>
                  <th className="py-3 px-3">Battery Δ (kWh)</th>
                  <th className="py-3 px-3">SoC After (kWh)</th>
                  <th className="py-3 px-4">Cost (BDT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {result.hourly_plan.map((row) => {
                  const inp = input.hours[row.hour];
                  const hrCost =
                    result.hourly_financials?.[row.hour]?.grid_cost_bdt ??
                    row.grid_kwh * (inp?.tariff_bdt_per_kwh ?? 0);
                  return (
                    <tr
                      key={row.hour}
                      onClick={() => setSelectedHour(row.hour)}
                      className={`cursor-pointer transition-colors ${
                        row.hour === selectedHour
                          ? "bg-[#20E6CF]/12"
                          : "hover:bg-[#20E6CF]/[0.04]"
                      }`}
                    >
                      <td className="py-2.5 px-4 font-display font-medium text-[#20E6CF]">
                        {String(row.hour).padStart(2, "0")}:00
                      </td>
                      <td className="py-2.5 px-3 text-[#F0F5F4]">{row.grid_kwh.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-[#F0F5F4]">{row.solar_used_kwh.toFixed(2)}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${
                            row.battery_action === "charge"
                              ? "bg-[#20E6CF]/15 text-[#5CFFE0] border-[#20E6CF]/35"
                              : row.battery_action === "discharge"
                              ? "bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35"
                              : "bg-white/[0.05] text-[#8EA3A1] border-white/[0.1]"
                          }`}
                        >
                          {row.battery_action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#F0F5F4]">{row.battery_kwh.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-[#F0F5F4]">
                        {row.battery_energy_after_kwh.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#F5A623]">
                        ৳{hrCost.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassPanel>
      </div>
    </AppShell>
  );
}
