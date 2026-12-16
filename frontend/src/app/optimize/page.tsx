"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BatteryCharging,
  ChevronDown,
  Loader2,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useToast } from "@/components/ui/ToastProvider";
import { fromBackendOptimizeRequest } from "@/lib/api/adapters";
import { gridwiseApi } from "@/lib/api/client";
import { normalizeError } from "@/lib/api/errors";
import { SAMPLE_SCENARIOS } from "@/lib/samples";
import { saveRunToHistory } from "@/lib/storage";
import { UIScenarioInput, WeatherPreset } from "@/types/gridwise";

export default function OptimizeWorkspacePage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [scenario, setScenario] = useState<UIScenarioInput>(() =>
    structuredClone(SAMPLE_SCENARIOS[0].data)
  );
  const [weather, setWeather] = useState<WeatherPreset>("random");
  const [randomizing, setRandomizing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateHour = (
    hour: number,
    field: "demand_kwh" | "solar_kwh" | "tariff_bdt_per_kwh",
    value: string
  ) => {
    const num = Math.max(0, Number(value) || 0);
    setScenario((prev) => ({
      ...prev,
      hours: prev.hours.map((row) => (row.hour === hour ? { ...row, [field]: num } : row)),
    }));
  };

  const updateBattery = (field: keyof UIScenarioInput["battery"], value: string) => {
    const num = Math.max(0, Number(value) || 0);
    setScenario((prev) => ({
      ...prev,
      battery: { ...prev.battery, [field]: num },
    }));
  };

  const updateNote = (index: number, value: string) => {
    setScenario((prev) => {
      const notes = [...prev.operator_notes];
      while (notes.length < 3) notes.push("");
      notes[index] = value;
      return { ...prev, operator_notes: notes };
    });
  };

  const handleRandomize = async () => {
    if (randomizing) return;
    setRandomizing(true);
    setError(null);
    try {
      const generated = await gridwiseApi.generateScenario({
        weather,
        scale: 1.0,
        include_directives: true,
      });
      setScenario(fromBackendOptimizeRequest(generated.request));
      pushToast(
        `Generated fresh ${generated.weather.replace("_", " ")} 24h numbers (${generated.request.scenario_id}).`,
        "info"
      );
    } catch (err) {
      const msg = normalizeError(err);
      setError(msg);
      pushToast(msg, "error");
    } finally {
      setRandomizing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (scenario.battery.minimum_energy_kwh > scenario.battery.capacity_kwh) {
      setError("Minimum battery reserve cannot exceed battery capacity.");
      return;
    }
    if (
      scenario.battery.initial_energy_kwh < scenario.battery.minimum_energy_kwh ||
      scenario.battery.initial_energy_kwh > scenario.battery.capacity_kwh
    ) {
      setError("Initial battery energy must be between minimum reserve and capacity.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await gridwiseApi.optimizeEnergy(scenario);
      saveRunToHistory({
        id: result.run_id || `${result.scenario_id}-${Date.now()}`,
        timestamp: new Date().toISOString(),
        source: "manual",
        weather: result.weather || "custom",
        input: scenario,
        result,
      });
      pushToast(`Verified & saved 24h dispatch for ${result.scenario_id}.`, "success");
      router.push("/results");
    } catch (err) {
      const msg = normalizeError(err);
      setError(msg);
      pushToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const notes = [0, 1, 2].map((i) => scenario.operator_notes[i] ?? "");

  return (
    <AppShell>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#20E6CF] font-medium mb-1">
              HiGHS LP Dispatch Solver + Random Generator
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-light text-[#F0F5F4]">
              Optimization <span className="font-semibold">Workspace</span>
            </h1>
            <p className="text-sm text-[#8EA3A1] mt-1">
              Generate randomized 24h grid numbers from the backend or edit any hourly demand,
              solar, tariff, and battery parameter directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative inline-flex items-center">
              <select
                aria-label="Weather preset for random profile"
                value={weather}
                onChange={(e) => setWeather(e.target.value as WeatherPreset)}
                className="appearance-none gw-btn-glass pl-3 pr-7 h-9 text-xs font-medium text-[#F0F5F4] cursor-pointer"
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
              onClick={handleRandomize}
              disabled={randomizing}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs gw-btn-primary disabled:opacity-60"
            >
              {randomizing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Shuffle className="w-3.5 h-3.5" />
              )}
              Randomize Numbers
            </button>

            {SAMPLE_SCENARIOS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => {
                  setScenario(structuredClone(s.data));
                  setError(null);
                  pushToast(`Loaded preset: ${s.name}`, "info");
                }}
                className="h-9 px-3 text-xs font-medium gw-btn-glass"
              >
                {s.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setScenario(structuredClone(SAMPLE_SCENARIOS[0].data));
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium gw-btn-glass text-[#8EA3A1] hover:text-[#F0F5F4]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 p-4 rounded-2xl border border-[#FF5C6C]/45 bg-[#FF5C6C]/10 text-[#FF8A96] text-sm"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#FF5C6C]" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <GlassPanel tier={1} mist className="p-5 sm:p-6 space-y-4">
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#20E6CF]" />
                <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
                  Scenario &amp; Directives
                </h2>
              </div>

              <div>
                <label
                  htmlFor="scenario-id-input"
                  className="block text-xs font-medium text-[#8EA3A1] mb-1.5"
                >
                  Scenario ID
                </label>
                <input
                  id="scenario-id-input"
                  type="text"
                  value={scenario.scenario_id}
                  onChange={(e) => setScenario((p) => ({ ...p, scenario_id: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2.5 text-sm gw-input"
                />
              </div>

              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8EA3A1]">
                  Operator Directives (Max 3)
                </h3>
                {notes.map((note, idx) => (
                  <div key={idx}>
                    <label htmlFor={`directive-note-${idx}`} className="sr-only">
                      Operator Directive {idx + 1}
                    </label>
                    <input
                      id={`directive-note-${idx}`}
                      type="text"
                      value={note}
                      onChange={(e) => updateNote(idx, e.target.value)}
                      placeholder={
                        idx === 0
                          ? "e.g., Keep at least 60 kWh in the battery from 18:00 to 21:00."
                          : idx === 1
                          ? "e.g., Reduce solar availability by 50% between 1 PM and 4 PM."
                          : "e.g., Limit grid import to 150 kWh from 17:00 to 21:00."
                      }
                      className="w-full px-3.5 py-2.5 text-sm gw-input placeholder:text-[#4A5857]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </GlassPanel>

          <GlassPanel tier={1} delay={0.06} className="lg:col-span-2 p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-5">
              <BatteryCharging className="w-4 h-4 text-[#20E6CF]" />
              <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
                Battery Storage Configuration
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { key: "capacity_kwh", label: "Capacity (kWh)" },
                { key: "initial_energy_kwh", label: "Initial Energy (kWh)" },
                { key: "minimum_energy_kwh", label: "Minimum Reserve (kWh)" },
                { key: "max_charge_kwh_per_hour", label: "Max Charge (kWh/h)" },
                { key: "max_discharge_kwh_per_hour", label: "Max Discharge (kWh/h)" },
              ].map(({ key, label }) => (
                <div key={key} className="gw-glass-2 p-3.5">
                  <label
                    htmlFor={`battery-${key}`}
                    className="block text-xs font-medium text-[#8EA3A1] mb-2"
                  >
                    {label}
                  </label>
                  <input
                    id={`battery-${key}`}
                    type="number"
                    step="0.1"
                    min="0"
                    value={scenario.battery[key as keyof UIScenarioInput["battery"]]}
                    onChange={(e) =>
                      updateBattery(key as keyof UIScenarioInput["battery"], e.target.value)
                    }
                    className="w-full px-3 py-2 text-sm tabular-nums gw-input"
                  />
                </div>
              ))}
            </div>
          </GlassPanel>
        </div>

        <GlassPanel tier={1} delay={0.12} className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
              24-Hour Energy &amp; Tariff Profile
            </h2>
            <span className="text-xs text-[#8EA3A1] tabular-nums">24 Hourly Intervals</span>
          </div>

          <div className="overflow-x-auto max-h-[460px] overflow-y-auto rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm text-left">
              <thead className="sticky top-0 z-10 text-xs uppercase tracking-wider text-[#8EA3A1] bg-[#0B1417]/95 backdrop-blur-md border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4">Hour</th>
                  <th className="py-3 px-3">Demand (kWh)</th>
                  <th className="py-3 px-3">Solar Available (kWh)</th>
                  <th className="py-3 px-4">Tariff (BDT/kWh)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {scenario.hours.map((row) => (
                  <tr key={row.hour} className="hover:bg-[#20E6CF]/[0.04] transition-colors">
                    <td className="py-2 px-4 font-display tabular-nums font-medium text-[#20E6CF]">
                      {String(row.hour).padStart(2, "0")}:00
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        aria-label={`Demand at hour ${row.hour}`}
                        value={row.demand_kwh}
                        onChange={(e) => updateHour(row.hour, "demand_kwh", e.target.value)}
                        className="w-28 sm:w-32 px-2.5 py-1.5 tabular-nums text-sm gw-input"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        aria-label={`Solar available at hour ${row.hour}`}
                        value={row.solar_kwh}
                        onChange={(e) => updateHour(row.hour, "solar_kwh", e.target.value)}
                        className="w-28 sm:w-32 px-2.5 py-1.5 tabular-nums text-sm gw-input"
                      />
                    </td>
                    <td className="py-2 px-4">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        aria-label={`Tariff at hour ${row.hour}`}
                        value={row.tariff_bdt_per_kwh}
                        onChange={(e) =>
                          updateHour(row.hour, "tariff_bdt_per_kwh", e.target.value)
                        }
                        className="w-28 sm:w-32 px-2.5 py-1.5 tabular-nums text-sm gw-input"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-7 py-3.5 text-sm gw-btn-primary disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Solving &amp; Saving…
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> Run Optimization &amp; Save
              </>
            )}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
