"use client";

import React from "react";
import { BatteryCharging, Building2, Sun, Zap } from "lucide-react";
import { HourlyInputRow, HourlyPlanEntry } from "@/types/gridwise";

interface Props {
  hour: number;
  onHourChange: (h: number) => void;
  inputRow: HourlyInputRow;
  planRow: HourlyPlanEntry;
  batteryCapacity: number;
}

export function EnergyFlowDiagram({
  hour,
  onHourChange,
  inputRow,
  planRow,
  batteryCapacity,
}: Props) {
  const socPct = Math.min(
    100,
    Math.max(0, (planRow.battery_energy_after_kwh / Math.max(1, batteryCapacity)) * 100)
  );

  return (
    <div className="gw-glass-1 gw-teal-mist p-5 sm:p-6">
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display text-base font-semibold text-[#F0F5F4]">
            Interactive Hourly Energy Flow
          </h3>
          <p className="text-xs text-[#8EA3A1]">
            Scrub across hours 00:00–23:00 to inspect verified power dispatch.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-display text-sm font-semibold tabular-nums px-3 py-1 rounded-xl bg-[#20E6CF]/15 border border-[#20E6CF]/35 text-[#20E6CF]">
            Hour {String(hour).padStart(2, "0")}:00
          </span>
          <input
            type="range"
            min={0}
            max={23}
            value={hour}
            onChange={(e) => onHourChange(Number(e.target.value))}
            aria-label="Select hour"
            className="w-40 accent-[#20E6CF] cursor-pointer"
          />
        </div>
      </div>

      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="gw-glass-2 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#20E6CF] mb-2">
            <Sun className="w-4 h-4" /> Solar Used
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums text-[#F0F5F4]">
            {planRow.solar_used_kwh.toFixed(1)}{" "}
            <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
          </p>
          <p className="text-xs text-[#8EA3A1] mt-1 tabular-nums">
            Available: {inputRow.solar_kwh.toFixed(1)} kWh
          </p>
        </div>

        <div className="gw-glass-2 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#7C8CFF] mb-2">
            <Zap className="w-4 h-4" /> Grid Import
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums text-[#F0F5F4]">
            {planRow.grid_kwh.toFixed(1)}{" "}
            <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
          </p>
          <p className="text-xs text-[#8EA3A1] mt-1 tabular-nums">
            Tariff: {inputRow.tariff_bdt_per_kwh.toFixed(2)} BDT/kWh
          </p>
        </div>

        <div className="gw-glass-2 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#5CFFE0] mb-2 capitalize">
            <BatteryCharging className="w-4 h-4" /> Battery ({planRow.battery_action})
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums text-[#F0F5F4]">
            {planRow.battery_kwh.toFixed(1)}{" "}
            <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
          </p>
          <div className="mt-2 h-2 w-full rounded-full gw-dotted-track overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                planRow.battery_action === "discharge"
                  ? "bg-gradient-to-r from-[#F5A623] to-[#FFBE4D]"
                  : "bg-gradient-to-r from-[#00BFAF] to-[#20E6CF]"
              }`}
              style={{ width: `${socPct}%` }}
            />
          </div>
          <p className="text-xs text-[#8EA3A1] mt-1 tabular-nums">
            SoC after hour: {planRow.battery_energy_after_kwh.toFixed(1)} / {batteryCapacity} kWh
          </p>
        </div>

        <div className="gw-glass-2 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#F0F5F4] mb-2">
            <Building2 className="w-4 h-4 text-[#20E6CF]" /> Campus Demand
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums text-[#F0F5F4]">
            {inputRow.demand_kwh.toFixed(1)}{" "}
            <span className="text-xs font-normal text-[#8EA3A1]">kWh</span>
          </p>
          <p className="text-xs text-[#8EA3A1] mt-1">100% met via verified dispatch</p>
        </div>
      </div>
    </div>
  );
}
