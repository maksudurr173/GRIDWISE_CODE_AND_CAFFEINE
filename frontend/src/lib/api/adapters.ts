import {
  BackendOptimizeRequest,
  SavedScenarioDetail,
  StoredScenarioRun,
  UIScenarioInput,
} from "@/types/gridwise";

export function toBackendOptimizeRequest(ui: UIScenarioInput): BackendOptimizeRequest {
  const sorted = [...ui.hours].sort((a, b) => a.hour - b.hour);
  return {
    scenario_id: ui.scenario_id.trim() || "CAMPUS-01",
    demand: sorted.map((h) => Number(h.demand_kwh) || 0),
    solar: sorted.map((h) => Number(h.solar_kwh) || 0),
    tariff: sorted.map((h) => Number(h.tariff_bdt_per_kwh) || 0),
    battery: {
      capacity_kwh: Number(ui.battery.capacity_kwh),
      max_charge_kwh: Number(ui.battery.max_charge_kwh_per_hour),
      max_discharge_kwh: Number(ui.battery.max_discharge_kwh_per_hour),
      initial_energy_kwh: Number(ui.battery.initial_energy_kwh),
      min_energy_kwh: Number(ui.battery.minimum_energy_kwh),
    },
    operator_notes: ui.operator_notes
      .map((n) => n.trim())
      .filter((n) => n.length > 0)
      .slice(0, 3),
  };
}

export function fromBackendOptimizeRequest(req: BackendOptimizeRequest): UIScenarioInput {
  return {
    scenario_id: req.scenario_id,
    hours: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      demand_kwh: Number(req.demand[hour] ?? 0),
      solar_kwh: Number(req.solar[hour] ?? 0),
      tariff_bdt_per_kwh: Number(req.tariff[hour] ?? 0),
    })),
    battery: {
      capacity_kwh: req.battery.capacity_kwh,
      initial_energy_kwh: req.battery.initial_energy_kwh,
      minimum_energy_kwh: req.battery.min_energy_kwh,
      max_charge_kwh_per_hour: req.battery.max_charge_kwh,
      max_discharge_kwh_per_hour: req.battery.max_discharge_kwh,
    },
    operator_notes: req.operator_notes ?? [],
  };
}

export function fromBackendScenarioDetail(detail: SavedScenarioDetail): StoredScenarioRun {
  return {
    id: detail.id,
    timestamp: detail.created_at,
    source: detail.source,
    weather: detail.weather,
    input: fromBackendOptimizeRequest(detail.input),
    result: detail.result,
  };
}
