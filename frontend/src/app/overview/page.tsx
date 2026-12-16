"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DirectivesStatusPanel } from "@/components/dashboard/DirectivesStatusPanel";
import { DispatchForecastPanel } from "@/components/dashboard/DispatchForecastPanel";
import { EnergyFlowPanel } from "@/components/dashboard/EnergyFlowPanel";
import { MicrogridNetworkPanel } from "@/components/dashboard/MicrogridNetworkPanel";
import {
  CameraControllerHandle,
  CampusNodeId,
  CampusTelemetrySnapshot,
} from "@/components/3d-environment/types";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useToast } from "@/components/ui/ToastProvider";
import { useQualityTier } from "@/hooks/useQualityTier";
import { pushScenarioHourSample } from "@/stores/telemetryStore";
import { fromBackendScenarioDetail } from "@/lib/api/adapters";
import { gridwiseApi } from "@/lib/api/client";
import { normalizeError } from "@/lib/api/errors";
import { loadActiveRun, loadHistory, saveRunToHistory, setActiveRun } from "@/lib/storage";
import { SavedScenarioSummary, StoredScenarioRun, WeatherPreset } from "@/types/gridwise";

const CampusScene3D = dynamic(
  () => import("@/components/3d-environment/CampusScene3D").then((m) => m.CampusScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#05080A]">
        <div className="w-11 h-11 rounded-full border-2 border-[#20E6CF]/20 border-t-[#20E6CF] animate-spin" />
        <p className="mt-3 text-xs text-[#8EA3A1]">Loading 3D Campus Environment…</p>
      </div>
    ),
  }
);

export default function OverviewPage() {
  const { resolvedQuality: quality } = useQualityTier();
  const { pushToast } = useToast();

  const [run, setRun] = useState<StoredScenarioRun | null>(null);
  const [backendList, setBackendList] = useState<SavedScenarioSummary[]>([]);
  const [localHistory, setLocalHistory] = useState<StoredScenarioRun[]>([]);
  const [selectedHour, setSelectedHour] = useState<number>(12);
  const [selectedNode, setSelectedNode] = useState<CampusNodeId | null>("grid");
  const [panelsVisible, setPanelsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [weather, setWeather] = useState<WeatherPreset>("random");
  const [generating, setGenerating] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const cameraCtrlRef = useRef<CameraControllerHandle>(null);

  // Sync with backend SQLite on mount; auto-load latest verified scenario if local is empty
  useEffect(() => {
    const localActive = loadActiveRun();
    const localAll = loadHistory();
    if (localActive) setRun(localActive);
    setLocalHistory(localAll);

    let mounted = true;
    gridwiseApi
      .listScenarios(20)
      .then(async (items) => {
        if (!mounted) return;
        setBackendList(items);
        if (!localActive && items.length > 0) {
          const detail = await gridwiseApi.getScenario(items[0].id);
          if (!mounted) return;
          const converted = fromBackendScenarioDetail(detail);
          saveRunToHistory(converted);
          setRun(converted);
          setLocalHistory(loadHistory());
        }
      })
      .catch(() => {
        // Offline gracefully falls back to localStorage
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Feed real hourly dispatch & BDT cost sample to persistent Live Telemetry Dock
  useEffect(() => {
    if (run) {
      pushScenarioHourSample(run, selectedHour);
    }
  }, [run, selectedHour]);

  // 24-hour animated simulation playback
  useEffect(() => {
    if (!playing || !run) return;
    const timer = window.setInterval(() => {
      setSelectedHour((h) => (h + 1) % 24);
    }, 1150);
    return () => window.clearInterval(timer);
  }, [playing, run]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if blocked
    }
  };

  const handleGenerateRandom = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const detail = await gridwiseApi.generateAndOptimize({
        weather,
        scale: 1.0,
        include_directives: true,
      });
      const converted = fromBackendScenarioDetail(detail);
      saveRunToHistory(converted);
      setRun(converted);
      setLocalHistory(loadHistory());
      gridwiseApi
        .listScenarios(20)
        .then(setBackendList)
        .catch(() => {});
      pushToast(
        `Generated & solved ${converted.result.scenario_id} — Saved ৳${detail.total_savings_bdt.toFixed(0)} BDT (${detail.savings_pct.toFixed(1)}%).`,
        "success"
      );
    } catch (err) {
      pushToast(normalizeError(err), "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleScenarioSwitch = async (id: string) => {
    const localFound = localHistory.find((r) => r.id === id);
    if (localFound) {
      setActiveRun(localFound);
      setRun(localFound);
      return;
    }
    try {
      const detail = await gridwiseApi.getScenario(id);
      const converted = fromBackendScenarioDetail(detail);
      saveRunToHistory(converted);
      setRun(converted);
      setLocalHistory(loadHistory());
    } catch (err) {
      pushToast(normalizeError(err), "error");
    }
  };

  const telemetry: CampusTelemetrySnapshot | null = useMemo(() => {
    if (!run) return null;
    const planRow = run.result.hourly_plan[selectedHour];
    const inputRow = run.input.hours[selectedHour];
    if (!planRow || !inputRow) return null;

    const maxDemand = Math.max(...run.input.hours.map((h) => h.demand_kwh), 1);
    const maxSolar = Math.max(...run.input.hours.map((h) => h.solar_kwh), 1);

    // Compute exact hourly & cumulative BDT spend from backend financials or exact formula
    const hourlyFin = run.result.hourly_financials?.[selectedHour];
    let cumulativeCost = 0;
    let baselineTotal = 0;
    let maxHourlyCost = 1;
    for (let h = 0; h < 24; h++) {
      const p = run.result.hourly_plan[h];
      const inp = run.input.hours[h];
      if (!p || !inp) continue;
      const c = p.grid_kwh * inp.tariff_bdt_per_kwh;
      const b = inp.demand_kwh * inp.tariff_bdt_per_kwh;
      baselineTotal += b;
      if (c > maxHourlyCost) maxHourlyCost = c;
      if (h <= selectedHour) cumulativeCost += c;
    }

    const gridCostBdt = hourlyFin
      ? hourlyFin.grid_cost_bdt
      : planRow.grid_kwh * inputRow.tariff_bdt_per_kwh;
    const baselineCostBdt = hourlyFin
      ? hourlyFin.baseline_cost_bdt
      : inputRow.demand_kwh * inputRow.tariff_bdt_per_kwh;
    const solarSavingsBdt = hourlyFin
      ? hourlyFin.solar_savings_bdt
      : planRow.solar_used_kwh * inputRow.tariff_bdt_per_kwh;

    const totalSavingsBdt =
      run.result.financials?.total_savings_bdt ??
      Math.max(0, baselineTotal - run.result.total_cost_bdt);
    const savingsPct =
      run.result.financials?.savings_pct ??
      (baselineTotal > 0 ? (totalSavingsBdt / baselineTotal) * 100 : 0);

    return {
      scenarioId: run.result.scenario_id,
      weather: run.weather || run.result.weather || undefined,
      hour: selectedHour,
      demandKwh: inputRow.demand_kwh,
      maxDemandKwh: maxDemand,
      solarAvailableKwh: inputRow.solar_kwh,
      solarUsedKwh: planRow.solar_used_kwh,
      maxSolarKwh: maxSolar,
      gridImportKwh: planRow.grid_kwh,
      peakGridKwh: Math.max(run.result.peak_grid_kwh, 1),
      tariffBdt: inputRow.tariff_bdt_per_kwh,
      batteryAction: planRow.battery_action,
      batteryDeltaKwh: planRow.battery_kwh,
      batterySocKwh: planRow.battery_energy_after_kwh,
      batteryCapacityKwh: run.input.battery.capacity_kwh,
      gridCostBdt,
      baselineCostBdt,
      solarSavingsBdt,
      cumulativeCostBdt: hourlyFin ? hourlyFin.cumulative_cost_bdt : cumulativeCost,
      maxHourlyCostBdt: maxHourlyCost,
      totalCostBdt: run.result.total_cost_bdt,
      totalSavingsBdt,
      savingsPct,
    };
  }, [run, selectedHour]);

  const switcherOptions = useMemo(() => {
    const map = new Map<string, string>();
    backendList.forEach((b) => map.set(b.id, b.scenario_id));
    localHistory.forEach((l) => {
      if (!map.has(l.id)) map.set(l.id, l.result.scenario_id);
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [backendList, localHistory]);

  return (
    <AppShell fullViewport activeRunOverride={run}>
      <div
        ref={stageRef}
        className="relative w-full min-h-[calc(100vh-64px)] lg:h-[calc(100vh-64px)] lg:overflow-hidden flex flex-col"
      >
        {/* 3D HERO CANVAS LAYER */}
        <div className="relative h-[360px] sm:h-[430px] lg:absolute lg:inset-0 lg:h-full w-full z-0">
          <CampusScene3D
            ref={cameraCtrlRef}
            telemetry={telemetry}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
            quality={quality}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(5,8,10,0.72)_100%)]"
          />
        </div>

        {/* FLOATING HUD LAYER */}
        <div className="relative z-10 flex-1 w-full max-w-[1720px] mx-auto px-3 sm:px-5 lg:px-7 py-3 lg:py-4 flex flex-col justify-between gap-4 lg:pointer-events-none pb-24 md:pb-6">
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-h-0">
            {/* LEFT HERO COLUMN */}
            <div className="lg:col-span-4 xl:col-span-3 flex flex-col justify-between gap-4 lg:h-full lg:pointer-events-none">
              <div className="space-y-3.5 lg:pointer-events-auto">
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl xl:text-[40px] font-light tracking-tight leading-[1.08] text-[#F0F5F4]">
                    Smart Energy
                    <br />
                    <span className="font-normal">Infrastructure</span>
                  </h1>
                  <p className="mt-2 text-xs sm:text-sm text-[#8EA3A1] max-w-xs leading-relaxed">
                    Randomized 24h campus profiles solved by HiGHS with live 3D cost &amp; dispatch
                    telemetry.
                  </p>
                </div>

                {/* Hour Selector + Play/Pause 24h Simulation + Scenario Switcher */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative inline-flex items-center">
                    <Clock className="w-3.5 h-3.5 text-[#20E6CF] absolute left-3 pointer-events-none" />
                    <select
                      aria-label="Inspect dispatch hour"
                      value={selectedHour}
                      onChange={(e) => {
                        setPlaying(false);
                        setSelectedHour(Number(e.target.value));
                      }}
                      disabled={!run}
                      className="appearance-none gw-btn-glass pl-8 pr-7 h-9 text-xs font-medium text-[#F0F5F4] tabular-nums cursor-pointer disabled:opacity-50"
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h} className="bg-[#0B1417] text-[#F0F5F4]">
                          {String(h).padStart(2, "0")}:00
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#8EA3A1] absolute right-2 pointer-events-none" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    disabled={!run}
                    aria-label={playing ? "Pause 24-hour simulation" : "Play 24-hour simulation"}
                    title={playing ? "Pause 24h Playback" : "Play 24h Simulation in 3D"}
                    className={`h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-all disabled:opacity-45 ${
                      playing
                        ? "bg-[#20E6CF] text-[#041312] shadow-[0_0_16px_rgba(32,230,207,0.4)]"
                        : "gw-btn-glass text-[#F0F5F4]"
                    }`}
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-[#20E6CF]" />}
                    <span>{playing ? "Pause" : "24h Sim"}</span>
                  </button>

                  {switcherOptions.length > 0 && run && (
                    <div className="relative inline-flex items-center">
                      <select
                        aria-label="Switch saved scenario"
                        value={run.id}
                        onChange={(e) => handleScenarioSwitch(e.target.value)}
                        className="appearance-none gw-btn-glass pl-3 pr-7 h-9 text-xs font-medium text-[#F0F5F4] max-w-[160px] truncate cursor-pointer"
                      >
                        {switcherOptions.map((item) => (
                          <option
                            key={item.id}
                            value={item.id}
                            className="bg-[#0B1417] text-[#F0F5F4]"
                          >
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#8EA3A1] absolute right-2 pointer-events-none" />
                    </div>
                  )}
                </div>

                {/* One-Click Random Backend Generator Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative inline-flex items-center">
                    <select
                      aria-label="Select weather preset for random generation"
                      value={weather}
                      onChange={(e) => setWeather(e.target.value as WeatherPreset)}
                      className="appearance-none gw-btn-glass pl-3 pr-7 h-9 text-xs font-medium text-[#8EA3A1] hover:text-[#F0F5F4] cursor-pointer"
                    >
                      <option value="random" className="bg-[#0B1417]">Weather: Random</option>
                      <option value="sunny" className="bg-[#0B1417]">Sunny Clear</option>
                      <option value="partly_cloudy" className="bg-[#0B1417]">Partly Cloudy</option>
                      <option value="monsoon" className="bg-[#0B1417]">Monsoon</option>
                      <option value="heatwave" className="bg-[#0B1417]">Heatwave</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#8EA3A1] absolute right-2 pointer-events-none" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateRandom}
                    disabled={generating}
                    className="h-9 px-3.5 text-xs gw-btn-primary inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {generating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Shuffle className="w-3.5 h-3.5" />
                    )}
                    <span>{generating ? "Generating…" : "Randomize Grid"}</span>
                  </button>
                </div>
              </div>

              {/* Camera Controls + Verified Insight Card */}
              <div className="flex items-end gap-3 lg:pointer-events-auto">
                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => cameraCtrlRef.current?.zoomIn()}
                    aria-label="Zoom in 3D scene"
                    title="Zoom In"
                    className="w-10 h-10 rounded-full gw-btn-glass flex items-center justify-center text-[#F0F5F4] hover:text-[#20E6CF]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraCtrlRef.current?.zoomOut()}
                    aria-label="Zoom out 3D scene"
                    title="Zoom Out"
                    className="w-10 h-10 rounded-full gw-btn-glass flex items-center justify-center text-[#F0F5F4] hover:text-[#20E6CF]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                    title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                    className="w-10 h-10 rounded-full gw-btn-glass flex items-center justify-center text-[#F0F5F4] hover:text-[#20E6CF]"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraCtrlRef.current?.resetView()}
                    aria-label="Reset 3D camera view"
                    title="Reset Camera"
                    className="w-10 h-10 rounded-full gw-btn-glass flex items-center justify-center text-[#8EA3A1] hover:text-[#20E6CF]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelsVisible((v) => !v)}
                    aria-label={panelsVisible ? "Hide dashboard panels" : "Show dashboard panels"}
                    title={panelsVisible ? "Hide HUD Panels" : "Show HUD Panels"}
                    className="hidden lg:flex w-10 h-10 rounded-full gw-btn-glass items-center justify-center text-[#8EA3A1] hover:text-[#20E6CF]"
                  >
                    {panelsVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {panelsVisible && (
                  <GlassPanel tier={2} mist className="p-4 max-w-[265px]">
                    <div className="relative z-10 space-y-2">
                      <span className="w-7 h-7 rounded-lg bg-[#20E6CF]/15 border border-[#20E6CF]/35 text-[#20E6CF] flex items-center justify-center">
                        <Sparkles className="w-3.5 h-3.5" />
                      </span>
                      {run ? (
                        <>
                          <p className="text-xs text-[#F0F5F4] leading-relaxed">
                            {run.result.plan_summary}
                          </p>
                          <Link
                            href="/results"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#20E6CF] hover:underline"
                          >
                            Open 4-graph analytics <ArrowRight className="w-3 h-3" />
                          </Link>
                        </>
                      ) : (
                        <>
                          <p className="text-xs text-[#F0F5F4] leading-relaxed">
                            Click <strong>Randomize Grid</strong> above to generate and solve a
                            fresh 24-hour microgrid schedule on the backend.
                          </p>
                          <Link
                            href="/optimize"
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#20E6CF] hover:underline"
                          >
                            Or configure manually <ArrowRight className="w-3 h-3" />
                          </Link>
                        </>
                      )}
                    </div>
                  </GlassPanel>
                )}
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-5 xl:col-span-6" />

            {/* RIGHT TALL GLASS PANEL */}
            {panelsVisible && (
              <div className="lg:col-span-3 lg:h-full lg:pointer-events-auto">
                <MicrogridNetworkPanel
                  run={run}
                  selectedHour={selectedHour}
                  selectedNode={selectedNode}
                  onSelectNode={setSelectedNode}
                />
              </div>
            )}
          </div>

          {/* BOTTOM ROW: Three Wide Glass Panels */}
          {panelsVisible && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:pointer-events-auto">
              <div className="lg:col-span-3">
                <DirectivesStatusPanel
                  run={run}
                  selectedHour={selectedHour}
                  onSelectHour={setSelectedHour}
                />
              </div>
              <div className="lg:col-span-4">
                <DispatchForecastPanel run={run} />
              </div>
              <div className="md:col-span-2 lg:col-span-5">
                <EnergyFlowPanel
                  run={run}
                  selectedHour={selectedHour}
                  selectedNode={selectedNode}
                  onSelectNode={setSelectedNode}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
