"use client";

import React from "react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { CampusNodeId } from "@/components/3d-environment/types";
import { StoredScenarioRun } from "@/types/gridwise";

interface Props {
  run: StoredScenarioRun | null;
  selectedHour: number;
  selectedNode: CampusNodeId | null;
  onSelectNode: (node: CampusNodeId) => void;
}

export function MicrogridNetworkPanel({ run, selectedHour, selectedNode, onSelectNode }: Props) {
  const planRow = run?.result.hourly_plan[selectedHour];
  const inputRow = run?.input.hours[selectedHour];
  const maxDemand = run
    ? Math.max(...run.input.hours.map((h) => h.demand_kwh), 1)
    : 1;
  const maxSolar = run
    ? Math.max(...run.input.hours.map((h) => h.solar_kwh), 1)
    : 1;
  const peakGrid = run ? Math.max(run.result.peak_grid_kwh, 1) : 1;
  const battCap = run ? Math.max(run.input.battery.capacity_kwh, 1) : 1;

  const bars: {
    id: CampusNodeId;
    label: string;
    shortCode: string;
    value: number;
    max: number;
    unit: string;
    highLoad: boolean;
  }[] = [
    {
      id: "grid",
      label: "Utility Grid",
      shortCode: "G",
      value: planRow?.grid_kwh ?? 0,
      max: peakGrid,
      unit: "kWh",
      highLoad: planRow ? planRow.grid_kwh / peakGrid >= 0.8 : false,
    },
    {
      id: "solar",
      label: "Solar Array",
      shortCode: "S",
      value: planRow?.solar_used_kwh ?? 0,
      max: inputRow && inputRow.solar_kwh > 0 ? inputRow.solar_kwh : maxSolar,
      unit: "kWh",
      highLoad: false,
    },
    {
      id: "battery",
      label: "Battery Storage",
      shortCode: "B",
      value: planRow?.battery_energy_after_kwh ?? 0,
      max: battCap,
      unit: "kWh",
      highLoad: planRow?.battery_action === "discharge",
    },
    {
      id: "campus",
      label: "Campus Load",
      shortCode: "C",
      value: inputRow?.demand_kwh ?? 0,
      max: maxDemand,
      unit: "kWh",
      highLoad: inputRow ? inputRow.demand_kwh / maxDemand >= 0.85 : false,
    },
  ];

  const hexNodes: { id: CampusNodeId; label: string; code: string; pos: string; warm: boolean }[] = [
    { id: "grid", label: "Grid", code: "G", pos: "top-3 left-4", warm: bars[0].highLoad },
    { id: "solar", label: "Solar", code: "S", pos: "top-3 right-4", warm: false },
    { id: "battery", label: "Battery", code: "B", pos: "bottom-3 left-4", warm: bars[2].highLoad },
    { id: "campus", label: "Campus", code: "C", pos: "bottom-3 right-4", warm: bars[3].highLoad },
  ];

  return (
    <GlassPanel
      tier={1}
      mist
      delay={0.12}
      className="p-5 flex flex-col justify-between h-full"
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-medium text-[#F0F5F4]">
            Microgrid Network
          </h2>
          <span className="text-[11px] text-[#8EA3A1] tabular-nums">
            {run ? `Hr ${String(selectedHour).padStart(2, "0")}:00` : "Standby"}
          </span>
        </div>

        {/* Hexagonal Node Topology matching Reference */}
        <div className="relative h-56 w-full rounded-2xl gw-dot-grid border border-white/[0.06] bg-[#070e11]/60 overflow-hidden mb-5">
          <svg
            aria-hidden="true"
            viewBox="0 0 260 220"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {/* Outer dotted hexagon */}
            <polygon
              points="130,18 228,66 228,154 130,202 32,154 32,66"
              fill="none"
              stroke="rgba(32,230,207,0.22)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            {/* Inner hexagon around central dispatch bus */}
            <polygon
              points="130,72 164,91 164,129 130,148 96,129 96,91"
              fill="rgba(32,230,207,0.06)"
              stroke="rgba(32,230,207,0.38)"
              strokeWidth="1"
            />
            {/* Connecting lines from 4 nodes to center bus */}
            <path d="M 52 54 L 106 96" stroke="#20E6CF" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M 208 54 L 154 96" stroke="#20E6CF" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M 52 166 L 106 124" stroke="#20E6CF" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M 208 166 L 154 124" stroke="#20E6CF" strokeOpacity="0.45" strokeWidth="1.2" />
          </svg>

          {/* Central HiGHS Dispatch Bus Glowing Core */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-12 h-12 rounded-full border border-[#20E6CF]/40 bg-[#20E6CF]/10 flex items-center justify-center shadow-[0_0_28px_rgba(32,230,207,0.35)]">
              <div className="w-3.5 h-3.5 rounded-full bg-[#20E6CF] shadow-[0_0_14px_#20E6CF]" />
            </div>
          </div>

          {/* 4 Interactive Node Orbit Circles */}
          {hexNodes.map(({ id, label, code, pos, warm }) => {
            const active = selectedNode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectNode(id)}
                aria-label={`Select ${label} node in 3D view`}
                className={`absolute ${pos} flex flex-col items-center group`}
              >
                <span className="text-[10px] text-[#8EA3A1] mb-1 group-hover:text-[#F0F5F4] transition-colors">
                  {label}
                </span>
                <span
                  className={`w-11 h-11 rounded-full flex items-center justify-center font-display text-sm font-semibold border transition-all ${
                    active
                      ? "border-[#20E6CF] bg-[#20E6CF]/20 text-[#5CFFE0] shadow-[0_0_20px_rgba(32,230,207,0.45)]"
                      : warm
                      ? "border-[#F5A623]/45 bg-[#1a1610]/80 text-[#F5A623] hover:border-[#F5A623]"
                      : "border-[#20E6CF]/30 bg-[#0b191c]/85 text-[#F0F5F4] hover:border-[#20E6CF]"
                  }`}
                >
                  {code}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Dotted-Track Horizontal Progress Bars (Reference Aesthetic) */}
      <div className="space-y-4 relative z-10">
        {bars.map((bar) => {
          const pct = run ? Math.min(100, Math.max(0, (bar.value / Math.max(1, bar.max)) * 100)) : 0;
          const active = selectedNode === bar.id;
          return (
            <button
              key={bar.id}
              type="button"
              onClick={() => onSelectNode(bar.id)}
              className={`w-full text-left block rounded-lg p-1.5 -mx-1.5 transition-colors ${
                active ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#F0F5F4] font-medium">{bar.label}</span>
                <span className="text-[#8EA3A1] tabular-nums">
                  {run ? `${bar.value.toFixed(1)}/${bar.max.toFixed(0)} ${bar.unit}` : "—"}
                </span>
              </div>
              <div className="relative h-2 w-full rounded-full gw-dotted-track overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    bar.highLoad
                      ? "bg-gradient-to-r from-[#F5A623] to-[#FFBE4D] shadow-[0_0_12px_rgba(245,166,35,0.45)]"
                      : "bg-gradient-to-r from-[#00BFAF] to-[#20E6CF] shadow-[0_0_12px_rgba(32,230,207,0.45)]"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </GlassPanel>
  );
}
