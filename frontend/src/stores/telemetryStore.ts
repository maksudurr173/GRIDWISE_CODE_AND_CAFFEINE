"use client";

import { gridwiseApi } from "@/lib/api/client";
import { StoredScenarioRun } from "@/types/gridwise";

export type ConnectionState = "live" | "reconnecting" | "stale" | "offline";

export interface TelemetrySample {
  timestamp: number;
  hour: number;
  gridKwh: number;
  solarKwh: number;
  demandKwh: number;
  batterySocKwh: number;
  hourlyCostBdt: number;
  tariffBdt: number;
  scenarioId: string;
}

export interface TelemetryState {
  connection: ConnectionState;
  rttMs: number | null;
  lastHeartbeatAt: number | null;
  consecutiveFailures: number;
  samples: TelemetrySample[];
  latest: TelemetrySample | null;
  previous: TelemetrySample | null;
  totalSavingsBdt: number | null;
  savingsPct: number | null;
  activeScenarioId: string | null;
}

const MAX_BUFFER = 60;
const HEARTBEAT_MS = 10_000;
const STALE_THRESHOLD_MS = 25_000;

let state: TelemetryState = {
  connection: "reconnecting",
  rttMs: null,
  lastHeartbeatAt: null,
  consecutiveFailures: 0,
  samples: [],
  latest: null,
  previous: null,
  totalSavingsBdt: null,
  savingsPct: null,
  activeScenarioId: null,
};

const listeners = new Set<() => void>();
let heartbeatTimer: number | null = null;
let subscriberCount = 0;

function emit() {
  listeners.forEach((fn) => fn());
}

async function pollHealth() {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    await gridwiseApi.health();
    const rtt = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0));
    state = {
      ...state,
      connection: "live",
      rttMs: rtt,
      lastHeartbeatAt: Date.now(),
      consecutiveFailures: 0,
    };
  } catch {
    const failures = state.consecutiveFailures + 1;
    const now = Date.now();
    const isStale = state.lastHeartbeatAt !== null && now - state.lastHeartbeatAt > STALE_THRESHOLD_MS;
    state = {
      ...state,
      consecutiveFailures: failures,
      connection: failures >= 3 ? "offline" : isStale ? "stale" : "reconnecting",
    };
  }
  emit();
}

export function startTelemetryHeartbeat() {
  if (typeof window === "undefined") return;
  subscriberCount += 1;
  if (heartbeatTimer === null) {
    void pollHealth();
    heartbeatTimer = window.setInterval(() => {
      if (!document.hidden) {
        void pollHealth();
      }
    }, HEARTBEAT_MS);
  }
}

export function stopTelemetryHeartbeat() {
  subscriberCount = Math.max(0, subscriberCount - 1);
  if (subscriberCount === 0 && heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

export function pushScenarioHourSample(run: StoredScenarioRun | null, hour: number) {
  if (!run) return;
  const planRow = run.result.hourly_plan[hour];
  const inputRow = run.input.hours[hour];
  if (!planRow || !inputRow) return;

  const hourlyFin = run.result.hourly_financials?.[hour];
  const hourlyCostBdt = hourlyFin
    ? hourlyFin.grid_cost_bdt
    : planRow.grid_kwh * inputRow.tariff_bdt_per_kwh;

  let baselineTotal = 0;
  for (let h = 0; h < 24; h++) {
    const inp = run.input.hours[h];
    if (inp) baselineTotal += inp.demand_kwh * inp.tariff_bdt_per_kwh;
  }
  const totalSavingsBdt =
    run.result.financials?.total_savings_bdt ?? Math.max(0, baselineTotal - run.result.total_cost_bdt);
  const savingsPct =
    run.result.financials?.savings_pct ??
    (baselineTotal > 0 ? (totalSavingsBdt / baselineTotal) * 100 : 0);

  const sample: TelemetrySample = {
    timestamp: Date.now(),
    hour,
    gridKwh: planRow.grid_kwh,
    solarKwh: planRow.solar_used_kwh,
    demandKwh: inputRow.demand_kwh,
    batterySocKwh: planRow.battery_energy_after_kwh,
    hourlyCostBdt,
    tariffBdt: inputRow.tariff_bdt_per_kwh,
    scenarioId: run.result.scenario_id,
  };

  // Seed buffer with 24h profile if switching to a new scenario
  let nextSamples = state.samples;
  if (state.activeScenarioId !== run.result.scenario_id || nextSamples.length === 0) {
    nextSamples = run.result.hourly_plan.slice(0, hour + 1).map((p, idx) => {
      const inp = run.input.hours[idx] || inputRow;
      const fin = run.result.hourly_financials?.[idx];
      return {
        timestamp: Date.now() - (hour - idx) * 1000,
        hour: p.hour,
        gridKwh: p.grid_kwh,
        solarKwh: p.solar_used_kwh,
        demandKwh: inp.demand_kwh,
        batterySocKwh: p.battery_energy_after_kwh,
        hourlyCostBdt: fin ? fin.grid_cost_bdt : p.grid_kwh * inp.tariff_bdt_per_kwh,
        tariffBdt: inp.tariff_bdt_per_kwh,
        scenarioId: run.result.scenario_id,
      };
    });
  } else {
    const last = nextSamples[nextSamples.length - 1];
    if (!last || last.hour !== sample.hour || Math.abs(last.gridKwh - sample.gridKwh) > 0.01) {
      nextSamples = [...nextSamples.slice(-(MAX_BUFFER - 1)), sample];
    }
  }

  state = {
    ...state,
    samples: nextSamples,
    previous: nextSamples.length >= 2 ? nextSamples[nextSamples.length - 2] : state.latest,
    latest: sample,
    totalSavingsBdt,
    savingsPct,
    activeScenarioId: run.result.scenario_id,
  };
  emit();
}

export function triggerImmediateHealthCheck() {
  void pollHealth();
}

export function subscribeTelemetry(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTelemetrySnapshot(): TelemetryState {
  return state;
}
