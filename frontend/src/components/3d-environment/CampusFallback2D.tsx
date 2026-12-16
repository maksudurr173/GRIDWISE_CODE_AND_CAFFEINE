"use client";

import React from "react";
import { BatteryCharging, Building2, Sun, Zap } from "lucide-react";
import { CampusNodeId, CampusTelemetrySnapshot } from "./types";

interface Props {
  telemetry: CampusTelemetrySnapshot | null;
  selectedNode: CampusNodeId | null;
  onSelectNode: (node: CampusNodeId) => void;
  reason?: string;
}

export function CampusFallback2D({ telemetry, selectedNode, onSelectNode, reason }: Props) {
  const nodes: {
    id: CampusNodeId;
    label: string;
    metric: string;
    icon: React.ComponentType<{ className?: string }>;
    pos: string;
  }[] = [
    {
      id: "solar",
      label: "Solar Array",
      metric: telemetry ? `${telemetry.solarUsedKwh.toFixed(1)} kWh` : "Standby",
      icon: Sun,
      pos: "top-[24%] left-[54%]",
    },
    {
      id: "campus",
      label: "Campus Load",
      metric: telemetry ? `${telemetry.demandKwh.toFixed(1)} kWh` : "Standby",
      icon: Building2,
      pos: "top-[32%] left-[38%]",
    },
    {
      id: "battery",
      label: "Battery Storage",
      metric: telemetry
        ? `${Math.round((telemetry.batterySocKwh / Math.max(1, telemetry.batteryCapacityKwh)) * 100)}% SoC`
        : "Standby",
      icon: BatteryCharging,
      pos: "top-[55%] left-[52%]",
    },
    {
      id: "grid",
      label: "Utility Grid",
      metric: telemetry ? `${telemetry.gridImportKwh.toFixed(1)} kWh` : "Standby",
      icon: Zap,
      pos: "top-[50%] left-[32%]",
    },
  ];

  return (
    <div className="relative w-full h-full min-h-[340px] flex items-center justify-center overflow-hidden bg-[#05080A]">
      <div
        aria-hidden="true"
        className="absolute inset-0 gw-dot-grid opacity-30"
      />
      <div
        aria-hidden="true"
        className="absolute w-[480px] h-[480px] rounded-full bg-[#20E6CF]/10 blur-[110px]"
      />
      <svg
        viewBox="0 0 600 400"
        className="w-full max-w-2xl opacity-70 pointer-events-none"
        aria-hidden="true"
      >
        <polygon
          points="300,60 510,170 300,290 90,170"
          fill="rgba(16,28,32,0.7)"
          stroke="rgba(32,230,207,0.35)"
          strokeWidth="1.5"
        />
        <line x1="210" y1="150" x2="360" y2="120" stroke="#20E6CF" strokeWidth="1.5" strokeDasharray="5 5" />
        <line x1="210" y1="150" x2="330" y2="230" stroke="#20E6CF" strokeWidth="1.5" strokeDasharray="5 5" />
        <line x1="210" y1="150" x2="180" y2="220" stroke="#7C8CFF" strokeWidth="1.5" strokeDasharray="5 5" />
      </svg>

      {nodes.map(({ id, label, metric, icon: Icon, pos }) => {
        const active = selectedNode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectNode(id)}
            className={`absolute ${pos} -translate-x-1/2 -translate-y-1/2 gw-glass-3 px-3.5 py-2 flex items-center gap-2 text-xs transition-all ${
              active ? "border-[#20E6CF] shadow-[0_0_24px_rgba(32,230,207,0.45)]" : "border-white/15"
            }`}
          >
            <Icon className="w-3.5 h-3.5 text-[#20E6CF]" />
            <div className="text-left">
              <p className="font-medium text-[#F0F5F4] leading-none">{label}</p>
              <p className="text-[11px] text-[#8EA3A1] tabular-nums mt-0.5">{metric}</p>
            </div>
          </button>
        );
      })}

      {reason && (
        <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[11px] text-[#8EA3A1] bg-black/50 px-3 py-1 rounded-full border border-white/10">
          2D Schematic Mode ({reason})
        </p>
      )}
    </div>
  );
}
