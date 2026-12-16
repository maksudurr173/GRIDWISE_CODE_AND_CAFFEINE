"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Database,
  Download,
  ExternalLink,
  FolderClock,
  LayoutGrid,
  Leaf,
  Loader2,
  Search,
  Shuffle,
  Sliders,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PortfolioCharts } from "@/components/charts/PortfolioCharts";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useToast } from "@/components/ui/ToastProvider";
import { fromBackendScenarioDetail } from "@/lib/api/adapters";
import { gridwiseApi } from "@/lib/api/client";
import { normalizeError } from "@/lib/api/errors";
import {
  deleteRunFromHistory,
  loadHistory,
  saveRunToHistory,
  setActiveRun,
} from "@/lib/storage";
import { PortfolioAnalyticsResponse, SavedScenarioSummary } from "@/types/gridwise";

export default function ScenariosPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [portfolio, setPortfolio] = useState<PortfolioAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [query, setQuery] = useState("");
  const [offlineFallback, setOfflineFallback] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const data = await gridwiseApi.analyticsSummary();
      setPortfolio(data);
      setOfflineFallback(false);
    } catch {
      // Fallback to device-local history if backend is offline
      const local = loadHistory();
      const mapped: SavedScenarioSummary[] = local.map((r) => ({
        id: r.id,
        scenario_id: r.result.scenario_id,
        created_at: r.timestamp,
        source: r.source || "local",
        weather: r.weather || "custom",
        total_grid_kwh: r.result.total_grid_kwh,
        total_cost_bdt: r.result.total_cost_bdt,
        baseline_cost_bdt: r.result.financials?.baseline_cost_bdt ?? r.result.total_cost_bdt,
        total_savings_bdt: r.result.financials?.total_savings_bdt ?? 0,
        savings_pct: r.result.financials?.savings_pct ?? 0,
        peak_grid_kwh: r.result.peak_grid_kwh,
        total_solar_used_kwh: r.result.hourly_plan.reduce((a, p) => a + p.solar_used_kwh, 0),
        total_demand_kwh: r.input.hours.reduce((a, h) => a + h.demand_kwh, 0),
        solar_share_pct: r.result.financials?.solar_share_pct ?? 0,
        co2_saved_kg: r.result.financials?.co2_saved_kg ?? 0,
      }));
      setPortfolio({
        total_runs: mapped.length,
        total_savings_bdt: mapped.reduce((a, s) => a + s.total_savings_bdt, 0),
        avg_cost_bdt:
          mapped.length > 0
            ? mapped.reduce((a, s) => a + s.total_cost_bdt, 0) / mapped.length
            : 0,
        avg_savings_pct:
          mapped.length > 0
            ? mapped.reduce((a, s) => a + s.savings_pct, 0) / mapped.length
            : 0,
        avg_solar_share_pct:
          mapped.length > 0
            ? mapped.reduce((a, s) => a + s.solar_share_pct, 0) / mapped.length
            : 0,
        total_co2_saved_kg: mapped.reduce((a, s) => a + s.co2_saved_kg, 0),
        best_scenario_id: mapped[0]?.scenario_id ?? null,
        scenarios: mapped,
      });
      setOfflineFallback(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const detail = await gridwiseApi.generateAndOptimize({
        weather: "random",
        scale: 1.0,
        include_directives: true,
      });
      saveRunToHistory(fromBackendScenarioDetail(detail));
      pushToast(
        `Saved ${detail.scenario_id} (Saved ৳${detail.total_savings_bdt.toFixed(0)} BDT).`,
        "success"
      );
      await fetchAll();
    } catch (err) {
      pushToast(normalizeError(err), "error");
    } finally {
      setGenerating(false);
    }
  };

  const openRun = async (id: string, destination: "/results" | "/overview") => {
    try {
      if (!offlineFallback) {
        const detail = await gridwiseApi.getScenario(id);
        const converted = fromBackendScenarioDetail(detail);
        saveRunToHistory(converted);
        setActiveRun(converted);
      } else {
        const local = loadHistory().find((r) => r.id === id);
        if (local) setActiveRun(local);
      }
      router.push(destination);
    } catch (err) {
      pushToast(normalizeError(err), "error");
    }
  };

  const downloadRun = async (id: string, scenarioId: string) => {
    try {
      const detail = offlineFallback
        ? loadHistory().find((r) => r.id === id)
        : await gridwiseApi.getScenario(id);
      if (!detail) return;
      const blob = new Blob([JSON.stringify(detail, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${scenarioId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast(`Downloaded ${scenarioId}.json`, "success");
    } catch (err) {
      pushToast(normalizeError(err), "error");
    }
  };

  const removeRun = async (id: string, scenarioId: string) => {
    try {
      if (!offlineFallback) {
        await gridwiseApi.deleteScenario(id);
      }
      deleteRunFromHistory(id);
      pushToast(`Deleted scenario ${scenarioId}.`, "info");
      await fetchAll();
    } catch (err) {
      pushToast(normalizeError(err), "error");
    }
  };

  const filtered = (portfolio?.scenarios ?? []).filter(
    (s) =>
      s.scenario_id.toLowerCase().includes(query.toLowerCase()) ||
      s.weather.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#20E6CF] font-medium mb-1 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              {offlineFallback ? "Local Browser Cache (Offline)" : "Backend SQLite Persistent Vault"}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-light text-[#F0F5F4]">
              Saved <span className="font-semibold">Scenarios &amp; Portfolio</span>
            </h1>
            <p className="text-sm text-[#8EA3A1] mt-1">
              Every generated and manual optimization run is stored persistently with full BDT cost
              &amp; savings analytics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating || offlineFallback}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs gw-btn-primary disabled:opacity-50"
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Shuffle className="w-3.5 h-3.5" />
              )}
              Generate Random Scenario
            </button>
            <Link
              href="/optimize"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium gw-btn-glass"
            >
              <Sliders className="w-3.5 h-3.5 text-[#20E6CF]" /> Manual Workspace
            </Link>
          </div>
        </div>

        {/* Portfolio Summary KPIs */}
        {portfolio && portfolio.total_runs > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <GlassPanel tier={2} className="p-4">
              <p className="text-xs text-[#8EA3A1]">Stored Verified Runs</p>
              <p className="font-display text-2xl font-bold text-[#F0F5F4] mt-1">
                <AnimatedNumber value={portfolio.total_runs} decimals={0} />
              </p>
            </GlassPanel>
            <GlassPanel tier={2} delay={0.05} className="p-4">
              <p className="text-xs text-[#8EA3A1] flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5 text-[#20E6CF]" /> Cumulative Money Saved
              </p>
              <p className="font-display text-2xl font-bold text-[#20E6CF] mt-1">
                ৳<AnimatedNumber value={portfolio.total_savings_bdt} decimals={0} />
              </p>
              <p className="text-[11px] text-[#5CFFE0] mt-0.5 tabular-nums">
                Avg {portfolio.avg_savings_pct.toFixed(1)}% saved per day
              </p>
            </GlassPanel>
            <GlassPanel tier={2} delay={0.1} className="p-4">
              <p className="text-xs text-[#8EA3A1]">Average Daily Cost</p>
              <p className="font-display text-2xl font-bold text-[#F5A623] mt-1">
                ৳<AnimatedNumber value={portfolio.avg_cost_bdt} decimals={0} />
              </p>
            </GlassPanel>
            <GlassPanel tier={2} delay={0.15} className="p-4">
              <p className="text-xs text-[#8EA3A1] flex items-center gap-1">
                <Leaf className="w-3.5 h-3.5 text-[#5CFFE0]" /> Total CO₂ Avoided
              </p>
              <p className="font-display text-2xl font-bold text-[#5CFFE0] mt-1">
                <AnimatedNumber value={portfolio.total_co2_saved_kg} decimals={1} />{" "}
                <span className="text-xs font-normal text-[#8EA3A1]">kg</span>
              </p>
            </GlassPanel>
          </div>
        )}

        {/* Multi-Scenario Cost vs Savings Comparison Chart */}
        {portfolio && portfolio.scenarios.length > 0 && (
          <PortfolioCharts scenarios={portfolio.scenarios} />
        )}

        {/* Search & Scenario List */}
        <div className="flex items-center justify-between gap-3">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-[#8EA3A1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by Scenario ID or weather…"
              className="w-full pl-9 pr-3 py-2 text-xs gw-input"
            />
          </div>
          <span className="text-xs text-[#8EA3A1] tabular-nums">{filtered.length} scenario(s)</span>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="gw-glass-2 p-5 h-20 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <GlassPanel tier={1} className="p-12 text-center max-w-xl mx-auto">
            <FolderClock className="w-8 h-8 text-[#20E6CF]/70 mx-auto mb-3" />
            <h2 className="font-display text-lg font-semibold text-[#F0F5F4] mb-1">
              No Matching Scenarios
            </h2>
            <p className="text-sm text-[#8EA3A1]">
              Generate a random scenario or run a custom optimization to store it here.
            </p>
          </GlassPanel>
        ) : (
          <div className="space-y-3">
            {filtered.map((run, idx) => (
              <GlassPanel
                key={run.id}
                tier={2}
                delay={Math.min(idx * 0.03, 0.2)}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-semibold text-[#F0F5F4]">
                      {run.scenario_id}
                    </p>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-[#20E6CF]/12 text-[#20E6CF] border border-[#20E6CF]/25">
                      {run.weather.replace("_", " ")}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-white/[0.06] text-[#8EA3A1] border border-white/[0.08]">
                      {run.source}
                    </span>
                  </div>
                  <p className="text-xs text-[#8EA3A1] tabular-nums">
                    {new Date(run.created_at).toLocaleString()} •{" "}
                    <span className="text-[#F5A623] font-medium">
                      ৳{run.total_cost_bdt.toFixed(0)} BDT
                    </span>{" "}
                    •{" "}
                    <span className="text-[#20E6CF] font-medium">
                      Saved ৳{run.total_savings_bdt.toFixed(0)} ({run.savings_pct.toFixed(1)}%)
                    </span>{" "}
                    • {run.total_grid_kwh.toFixed(1)} kWh grid • Solar {run.solar_share_pct.toFixed(1)}%
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openRun(run.id, "/overview")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium gw-btn-glass hover:text-[#20E6CF]"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" /> 3D View
                  </button>
                  <button
                    type="button"
                    onClick={() => openRun(run.id, "/results")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs gw-btn-primary"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Graphs &amp; Results
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadRun(run.id, run.scenario_id)}
                    aria-label={`Download ${run.scenario_id} JSON`}
                    title="Download JSON"
                    className="p-2 gw-btn-glass text-[#8EA3A1] hover:text-[#20E6CF]"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRun(run.id, run.scenario_id)}
                    aria-label={`Delete scenario ${run.scenario_id}`}
                    title="Delete Scenario"
                    className="p-2 rounded-xl border border-[#FF5C6C]/30 bg-[#FF5C6C]/10 text-[#FF5C6C] hover:bg-[#FF5C6C]/20 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </GlassPanel>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
