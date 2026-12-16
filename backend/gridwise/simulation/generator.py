import math
import random
from datetime import datetime, timezone
from gridwise.models import (
    BatteryConfig,
    FinancialSummary,
    HourlyFinancialEntry,
    HourlyPlanEntry,
    OptimizeRequest,
    WeatherPreset,
)

# Standard grid carbon intensity factor (kg CO2 per kWh offset by clean solar)
GRID_CO2_KG_PER_KWH = 0.62

WEATHER_PROFILES = {
    "sunny": {
        "label": "Sunny Clear-Sky",
        "solar_peak_range": (135.0, 175.0),
        "demand_mult": 1.02,
        "cloud_dip_prob": 0.08,
    },
    "partly_cloudy": {
        "label": "Partly Cloudy",
        "solar_peak_range": (95.0, 138.0),
        "demand_mult": 1.0,
        "cloud_dip_prob": 0.35,
    },
    "monsoon": {
        "label": "Monsoon Overcast",
        "solar_peak_range": (45.0, 82.0),
        "demand_mult": 0.94,
        "cloud_dip_prob": 0.55,
    },
    "heatwave": {
        "label": "Peak Heatwave",
        "solar_peak_range": (145.0, 185.0),
        "demand_mult": 1.24,
        "cloud_dip_prob": 0.05,
    },
}

# Realistic diurnal campus demand curve shape (00:00..23:00)
BASE_DEMAND_CURVE = [
    78, 74, 70, 68, 74, 88,
    112, 138, 166, 184, 196, 204,
    194, 188, 182, 176, 172, 186,
    205, 198, 172, 144, 118, 94,
]

# Bangladesh-style Time-of-Use tariff shape (BDT/kWh)
BASE_TARIFF_CURVE = [
    6.2, 6.2, 6.0, 6.0, 6.2, 6.5,
    7.4, 8.4, 9.0, 9.2, 9.5, 9.6,
    9.5, 9.2, 9.0, 8.8, 9.8, 13.8,
    15.2, 15.5, 14.2, 11.4, 7.8, 6.5,
]


def generate_random_scenario(
    weather: WeatherPreset = "random",
    scale: float = 1.0,
    include_directives: bool = True,
    scenario_name: str | None = None,
) -> tuple[str, OptimizeRequest]:
    chosen_weather = (
        random.choice(["sunny", "partly_cloudy", "monsoon", "heatwave"])
        if weather == "random"
        else weather
    )
    cfg = WEATHER_PROFILES[chosen_weather]

    demand: list[float] = []
    solar: list[float] = []
    tariff: list[float] = []

    solar_peak = random.uniform(*cfg["solar_peak_range"]) * scale
    demand_scale = cfg["demand_mult"] * scale * random.uniform(0.92, 1.08)
    tariff_mult = random.uniform(0.94, 1.12)

    for h in range(24):
        # Demand with realistic hourly noise
        d_val = BASE_DEMAND_CURVE[h] * demand_scale * random.uniform(0.91, 1.10)
        demand.append(round(max(25.0, d_val), 1))

        # Solar irradiance bell curve (06:00 to 18:00) with optional cloud transients
        if 6 <= h <= 18:
            angle = ((h - 6) / 12.0) * math.pi
            raw_solar = solar_peak * (math.sin(angle) ** 1.35)
            if random.random() < cfg["cloud_dip_prob"]:
                raw_solar *= random.uniform(0.45, 0.78)
            else:
                raw_solar *= random.uniform(0.92, 1.06)
            solar.append(round(max(0.0, raw_solar), 1))
        else:
            solar.append(0.0)

        # Tariff with slight market fluctuation
        t_val = BASE_TARIFF_CURVE[h] * tariff_mult * random.uniform(0.96, 1.05)
        tariff.append(round(max(4.5, t_val), 2))

    # Realistic battery configuration scaled to campus size
    capacity = round(random.uniform(200.0, 320.0) * scale, 1)
    min_energy = round(capacity * random.uniform(0.12, 0.20), 1)
    initial_energy = round(capacity * random.uniform(0.40, 0.56), 1)
    max_charge = round(capacity * random.uniform(0.22, 0.30), 1)
    max_discharge = round(capacity * random.uniform(0.22, 0.30), 1)

    battery = BatteryConfig(
        capacity_kwh=capacity,
        max_charge_kwh=max_charge,
        max_discharge_kwh=max_discharge,
        initial_energy_kwh=initial_energy,
        min_energy_kwh=min_energy,
    )

    notes: list[str] = []
    if include_directives:
        # Always pick safe, feasible directives guaranteed not to violate end-of-day neutrality
        safe_reserve = round(min(initial_energy - 5.0, max(min_energy + 10.0, capacity * 0.28)), 0)
        evening_peak_demand = max(demand[17:22])
        safe_grid_cap = round(max(evening_peak_demand + 25.0, evening_peak_demand * 1.15), 0)

        candidates = [
            f"Keep at least {int(safe_reserve)} kWh in the battery from 18:00 to 21:00.",
            f"Reduce solar availability by {random.choice([15, 20, 25, 30])}% between 1 PM and 4 PM.",
            f"Limit grid import to {int(safe_grid_cap)} kWh from 17:00 to 21:00.",
            "Do not charge the battery between 6 PM and 9 PM.",
        ]
        notes = random.sample(candidates, k=2)

    stamp = datetime.now(timezone.utc).strftime("%H%M%S")
    tag = chosen_weather.upper().replace("_", "-")
    if scenario_name and scenario_name.strip():
        clean_id = "".join(
            ch for ch in scenario_name.strip() if ch.isalnum() or ch in ("_", "-", ".", " ")
        )[:56]
        scenario_id = clean_id or f"GRID-{tag}-{stamp}"
    else:
        scenario_id = f"GRID-{tag}-{stamp}"

    req = OptimizeRequest(
        scenario_id=scenario_id,
        demand=demand,
        solar=solar,
        tariff=tariff,
        battery=battery,
        operator_notes=notes,
    )
    return chosen_weather, req


def compute_financials(
    req: OptimizeRequest,
    plan: list[HourlyPlanEntry],
    optimized_cost_bdt: float,
) -> tuple[FinancialSummary, list[HourlyFinancialEntry]]:
    hourly: list[HourlyFinancialEntry] = []
    cumulative_cost = 0.0
    baseline_cost_total = 0.0
    total_demand = 0.0
    total_solar_avail = 0.0
    total_solar_used = 0.0
    total_grid = 0.0
    battery_throughput = 0.0
    peak_hour = 0
    peak_hour_cost = -1.0

    for h, entry in enumerate(plan):
        dem = req.demand[h]
        sol_avail = req.solar[h]
        tar = req.tariff[h]

        grid_cost = round(entry.grid_kwh * tar, 2)
        baseline_cost = round(dem * tar, 2)
        solar_savings = round(entry.solar_used_kwh * tar, 2)
        net_savings = round(baseline_cost - grid_cost, 2)
        cumulative_cost = round(cumulative_cost + grid_cost, 2)

        baseline_cost_total += baseline_cost
        total_demand += dem
        total_solar_avail += sol_avail
        total_solar_used += entry.solar_used_kwh
        total_grid += entry.grid_kwh
        battery_throughput += entry.battery_kwh

        if grid_cost > peak_hour_cost:
            peak_hour_cost = grid_cost
            peak_hour = h

        hourly.append(
            HourlyFinancialEntry(
                hour=h,
                demand_kwh=round(dem, 2),
                solar_available_kwh=round(sol_avail, 2),
                tariff_bdt_per_kwh=round(tar, 2),
                grid_cost_bdt=grid_cost,
                baseline_cost_bdt=baseline_cost,
                solar_savings_bdt=solar_savings,
                net_savings_bdt=net_savings,
                cumulative_cost_bdt=cumulative_cost,
            )
        )

    baseline_cost_total = round(baseline_cost_total, 2)
    total_savings = round(max(0.0, baseline_cost_total - optimized_cost_bdt), 2)
    savings_pct = round((total_savings / baseline_cost_total) * 100.0, 2) if baseline_cost_total > 0 else 0.0
    avg_cost_per_kwh = round(optimized_cost_bdt / total_demand, 2) if total_demand > 0 else 0.0
    solar_share = round((total_solar_used / total_demand) * 100.0, 1) if total_demand > 0 else 0.0
    grid_share = round((total_grid / total_demand) * 100.0, 1) if total_demand > 0 else 0.0
    co2_saved = round(total_solar_used * GRID_CO2_KG_PER_KWH, 2)

    summary = FinancialSummary(
        total_demand_kwh=round(total_demand, 2),
        total_solar_available_kwh=round(total_solar_avail, 2),
        total_solar_used_kwh=round(total_solar_used, 2),
        baseline_cost_bdt=baseline_cost_total,
        optimized_cost_bdt=round(optimized_cost_bdt, 2),
        total_savings_bdt=total_savings,
        savings_pct=savings_pct,
        avg_cost_per_kwh_bdt=avg_cost_per_kwh,
        peak_hour=peak_hour,
        peak_hour_cost_bdt=round(max(0.0, peak_hour_cost), 2),
        solar_share_pct=solar_share,
        grid_share_pct=grid_share,
        battery_throughput_kwh=round(battery_throughput, 2),
        co2_saved_kg=co2_saved,
    )
    return summary, hourly
