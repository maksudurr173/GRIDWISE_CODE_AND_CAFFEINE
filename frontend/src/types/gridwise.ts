export type DirectiveType =
  | "solar_reduction"
  | "minimum_battery_reserve"
  | "no_charge_window"
  | "no_discharge_window"
  | "max_grid_window"
  | "no_op";

export type WeatherPreset = "random" | "sunny" | "partly_cloudy" | "monsoon" | "heatwave";

export interface HourlyInputRow {
  hour: number;
  demand_kwh: number;
  solar_kwh: number;
  tariff_bdt_per_kwh: number;
}

export interface UIScenarioInput {
  scenario_id: string;
  hours: HourlyInputRow[];
  battery: {
    capacity_kwh: number;
    initial_energy_kwh: number;
    minimum_energy_kwh: number;
    max_charge_kwh_per_hour: number;
    max_discharge_kwh_per_hour: number;
  };
  operator_notes: string[];
}

export interface BackendOptimizeRequest {
  scenario_id: string;
  demand: number[];
  solar: number[];
  tariff: number[];
  battery: {
    capacity_kwh: number;
    max_charge_kwh: number;
    max_discharge_kwh: number;
    initial_energy_kwh: number;
    min_energy_kwh: number;
  };
  operator_notes: string[];
}

export interface InterpretedDirective {
  original_note: string;
  directive_type: DirectiveType;
  applies: boolean;
  start_hour: number | null;
  end_hour: number | null;
  value: number | null;
  explanation: string;
}

export interface HourlyPlanEntry {
  hour: number;
  grid_kwh: number;
  solar_used_kwh: number;
  battery_action: "charge" | "discharge" | "idle";
  battery_kwh: number;
  battery_energy_after_kwh: number;
}

export interface HourlyFinancialEntry {
  hour: number;
  demand_kwh: number;
  solar_available_kwh: number;
  tariff_bdt_per_kwh: number;
  grid_cost_bdt: number;
  baseline_cost_bdt: number;
  solar_savings_bdt: number;
  net_savings_bdt: number;
  cumulative_cost_bdt: number;
}

export interface FinancialSummary {
  total_demand_kwh: number;
  total_solar_available_kwh: number;
  total_solar_used_kwh: number;
  baseline_cost_bdt: number;
  optimized_cost_bdt: number;
  total_savings_bdt: number;
  savings_pct: number;
  avg_cost_per_kwh_bdt: number;
  peak_hour: number;
  peak_hour_cost_bdt: number;
  solar_share_pct: number;
  grid_share_pct: number;
  battery_throughput_kwh: number;
  co2_saved_kg: number;
}

export interface OptimizeResponse {
  scenario_id: string;
  directive_interpretation: InterpretedDirective[];
  hourly_plan: HourlyPlanEntry[];
  total_grid_kwh: number;
  total_cost_bdt: number;
  peak_grid_kwh: number;
  plan_summary: string;
  run_id?: string | null;
  weather?: string | null;
  financials?: FinancialSummary | null;
  hourly_financials?: HourlyFinancialEntry[];
}

export interface StoredScenarioRun {
  id: string;
  timestamp: string;
  source?: string;
  weather?: string;
  input: UIScenarioInput;
  result: OptimizeResponse;
}

export interface GenerateScenarioPayload {
  weather?: WeatherPreset;
  scale?: number;
  include_directives?: boolean;
  scenario_name?: string;
}

export interface GeneratedScenarioResponse {
  weather: string;
  request: BackendOptimizeRequest;
}

export interface SavedScenarioSummary {
  id: string;
  scenario_id: string;
  created_at: string;
  source: string;
  weather: string;
  total_grid_kwh: number;
  total_cost_bdt: number;
  baseline_cost_bdt: number;
  total_savings_bdt: number;
  savings_pct: number;
  peak_grid_kwh: number;
  total_solar_used_kwh: number;
  total_demand_kwh: number;
  solar_share_pct: number;
  co2_saved_kg: number;
}

export interface SavedScenarioDetail extends SavedScenarioSummary {
  input: BackendOptimizeRequest;
  result: OptimizeResponse;
}

export interface PortfolioAnalyticsResponse {
  total_runs: number;
  total_savings_bdt: number;
  avg_cost_bdt: number;
  avg_savings_pct: number;
  avg_solar_share_pct: number;
  total_co2_saved_kg: number;
  best_scenario_id: string | null;
  scenarios: SavedScenarioSummary[];
}

export interface SystemStatusResponse {
  status: string;
  llm_circuit_breaker: string;
  safe_mode: boolean;
  auth_enabled: boolean;
  solver: string;
  storage_engine?: string;
  saved_scenarios_count?: number;
  timestamp: string;
}

export interface SecurityEvent {
  timestamp: string;
  severity: string;
  component: string;
  reason: string;
  action: string;
  request_id: string;
}
