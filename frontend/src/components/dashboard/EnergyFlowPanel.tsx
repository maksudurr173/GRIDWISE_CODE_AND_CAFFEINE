"use client";

import React from "react";
import { BatteryCharging, Building2, Sun, Zap } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { CampusNodeId } from "@/components/3d-environment/types";
import { StoredScenarioRun } from "@/types/gridwise";

interface Props {
  run: StoredScenarioRun | null;
  selectedHour: number;
  selectedNode: CampusNodeId | null;
  onSelectNode: (node: CampusNodeId) => void;
}

export function EnergyFlowPanel({ run, selectedHour, selectedNode, onSelectNode }: Props) {
  const planRow = run?.result.hourly_plan[selectedHour];
  const inputRow = run?.input.hours[selectedHour];
  const capacity = run?.input.battery.capacity_kwh ?? 1;
  const socPct = planRow ? Math.round((planRow.battery_energy_after_kwh / Math.max(1, capacity)) * 100) : 0;

  const nodeBtn = (
    id: CampusNodeId,
    label: string,
    value: string,
    Icon: React.ComponentType<{ className?: string }>
  ) => {
    const active = selectedNode === id;
    return (
      <button
        type="button"
        onClick={() => onSelectNode(id)}
        className={`relative z-10 flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-all ${
          active
            ? "bg-[#122a2a]/90 border-[#20E6CF] shadow-[0_0_16px_rgba(32,230,207,0.35)]"
            : "bg-[#0c191c]/85 border-white/[0.12] hover:border-[#20E6CF]/45"
        }`}
      >
        <span className="w-6 h-6 rounded-lg bg-[#20E6CF]/12 flex items-center justify-center text-[#20E6CF] shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </span>
        <div className="leading-tight min-w-0">
          <p className="text-[10px] text-[#8EA3A1]">{label}</p>
          <p className="text-xs font-semibold text-[#F0F5F4] tabular-nums whitespace-nowrap">
            {value}
          </p>
        </div>
      </button>
    );
  };

  return (
    <GlassPanel tier={1} mist delay={0.2} className="p-4 sm:p-5 flex flex-col justify-between min-h-[215px]">
      <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
        <h2 className="font-display text-sm font-medium text-[#F0F5F4]">Energy Flow</h2>
        <span className="text-[11px] font-medium text-[#20E6CF] tabular-nums px-2 py-0.5 rounded-full bg-[#20E6CF]/10 border border-[#20E6CF]/25">
          {String(selectedHour).padStart(2, "0")}:00
        </span>
      </div>

      {!run || !planRow || !inputRow ? (
        <div className="flex-1 flex items-center justify-center text-xs text-[#8EA3A1] relative z-10">
          Awaiting verified optimization schedule.
        </div>
      ) : (
        <>
          {/* 4-Node Diamond Flow Layout matching reference */}
          <div className="relative py-1 flex flex-col items-center justify-center gap-2">
            {/* Glowing SVG connecting lines */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 112"
              className="absolute inset-0 w-full h-full pointer-events-none"
              preserveAspectRatio="none"
            >
              <path
                d="M 86 56 C 110 22, 130 22, 160 22 C 190 22, 210 22, 234 56"
                fill="none"
                stroke="#20E6CF"
                strokeWidth="1.5"
                strokeOpacity={planRow.solar_used_kwh > 0 ? 0.7 : 0.18}
              />
              <path
                d="M 86 56 C 110 90, 130 90, 160 90 C 190 90, 210 90, 234 56"
                fill="none"
                stroke="#20E6CF"
                strokeWidth="1.5"
                strokeOpacity={planRow.grid_kwh > 0 ? 0.65 : 0.18}
              />
            </svg>

            {/* Top node: Solar */}
            <div className="flex justify-center">
              {nodeBtn("solar", "Solar", `${planRow.solar_used_kwh.toFixed(1)} kWh`, Sun)}
            </div>

            {/* Middle row: Battery (left) + Campus (right) */}
            <div className="w-full flex items-center justify-between gap-2 px-1">
              {nodeBtn("battery", "Battery", `${socPct}%`, BatteryCharging)}
              {nodeBtn("campus", "Campus", `${inputRow.demand_kwh.toFixed(1)} kWh`, Building2)}
            </div>

            {/* Bottom node: Grid */}
            <div className="flex justify-center">
              {nodeBtn("grid", "Grid", `${planRow.grid_kwh.toFixed(1)} kWh`, Zap)}
            </div>
          </div>

          {/* 3-item Summary Footer matching reference */}
          <div className="mt-2 pt-2 border-t border-white/[0.06] grid grid-cols-3 gap-2 text-[10px] relative z-10">
            <div>
              <p className="text-[#8EA3A1] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#20E6CF]" /> Solar
              </p>
              <p className="text-[#F0F5F4] font-medium tabular-nums mt-0.5">
                {planRow.solar_used_kwh.toFixed(1)} kWh
              </p>
            </div>
            <div>
              <p className="text-[#8EA3A1] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C8CFF]" /> Storage
              </p>
              <p className="text-[#F0F5F4] font-medium tabular-nums mt-0.5">
                {socPct}% ({planRow.battery_action})
              </p>
            </div>
            <div>
              <p className="text-[#8EA3A1] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5CFFE0]" /> Demand
              </p>
              <p className="text-[#F0F5F4] font-medium tabular-nums mt-0.5">
                {inputRow.demand_kwh.toFixed(1)} kWh
              </p>
            </div>
          </div>
        </>
      )}
    </GlassPanel>
  );
}
