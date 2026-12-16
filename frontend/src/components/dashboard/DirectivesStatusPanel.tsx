"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Sliders } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StoredScenarioRun } from "@/types/gridwise";

interface Props {
  run: StoredScenarioRun | null;
  selectedHour: number;
  onSelectHour: (hour: number) => void;
}

export function DirectivesStatusPanel({ run, selectedHour, onSelectHour }: Props) {
  const directives = run?.result.directive_interpretation ?? [];

  // Fallback to top 3 peak-load / battery-active hours if no operator notes were submitted
  const fallbackHours = run
    ? [...run.result.hourly_plan]
        .sort((a, b) => b.grid_kwh - a.grid_kwh)
        .slice(0, 3)
    : [];

  return (
    <GlassPanel tier={1} delay={0.08} className="p-4 sm:p-5 flex flex-col justify-between min-h-[215px]">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-sm font-medium text-[#F0F5F4] truncate">
            {directives.length > 0 ? "Operational Directives" : "Peak Dispatch Hours"}
          </h2>
        </div>
        <Link
          href={run ? "/results" : "/optimize"}
          title="Inspect full dispatch details"
          aria-label="Expand dispatch details"
          className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-[#8EA3A1] hover:text-[#20E6CF] hover:border-[#20E6CF]/40 transition-colors shrink-0"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {!run ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
          <Sliders className="w-5 h-5 text-[#20E6CF]/70 mb-2" />
          <p className="text-xs text-[#8EA3A1]">No verified directives yet.</p>
          <Link
            href="/optimize"
            className="mt-2 text-xs text-[#20E6CF] hover:underline font-medium"
          >
            Configure a scenario →
          </Link>
        </div>
      ) : directives.length > 0 ? (
        <div className="space-y-3">
          {directives.slice(0, 3).map((d, idx) => {
            const windowLabel =
              d.start_hour !== null && d.end_hour !== null
                ? `${String(d.start_hour).padStart(2, "0")}:00–${String(d.end_hour).padStart(2, "0")}:00`
                : "24h Scope";
            const inWindow =
              d.applies &&
              d.start_hour !== null &&
              d.end_hour !== null &&
              selectedHour >= d.start_hour &&
              selectedHour < d.end_hour;

            return (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[#F0F5F4] truncate">
                      {d.directive_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] text-[#647776]">|</span>
                    <span className="text-[11px] text-[#8EA3A1] tabular-nums shrink-0">
                      {windowLabel}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${
                      d.applies
                        ? inWindow
                          ? "bg-[#20E6CF]/20 text-[#5CFFE0] border-[#20E6CF]/45"
                          : "bg-[#20E6CF]/10 text-[#20E6CF] border-[#20E6CF]/30"
                        : "bg-white/[0.04] text-[#8EA3A1] border-white/[0.1]"
                    }`}
                  >
                    {d.applies ? (inWindow ? "Enforced Now" : "Active") : "No-Op"}
                  </span>
                </div>

                {/* Segmented progress indicator matching reference */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#8EA3A1] tabular-nums shrink-0">
                    {d.value !== null ? `${d.value}` : "Rule"}
                  </span>
                  <div className="flex-1 grid grid-cols-12 gap-1 h-1">
                    {Array.from({ length: 12 }).map((_, seg) => {
                      const hourStart = seg * 2;
                      const lit =
                        d.applies &&
                        (d.start_hour === null ||
                          d.end_hour === null ||
                          (hourStart + 2 > d.start_hour && hourStart < d.end_hour));
                      return (
                        <span
                          key={seg}
                          className={`rounded-full ${
                            lit ? "bg-[#20E6CF]" : "bg-white/[0.1]"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {fallbackHours.map((row) => {
            const pct = Math.min(100, (row.grid_kwh / Math.max(1, run.result.peak_grid_kwh)) * 100);
            const isSelected = row.hour === selectedHour;
            return (
              <button
                key={row.hour}
                type="button"
                onClick={() => onSelectHour(row.hour)}
                className={`w-full text-left space-y-1.5 rounded-lg p-1 -mx-1 transition-colors ${
                  isSelected ? "bg-[#20E6CF]/10" : "hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#20E6CF]" />
                    <span className="font-medium text-[#F0F5F4] tabular-nums">
                      Hour {String(row.hour).padStart(2, "0")}:00
                    </span>
                    <span className="text-[11px] text-[#8EA3A1] tabular-nums">
                      {row.grid_kwh.toFixed(1)} kWh
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.06] text-[#8EA3A1] border border-white/[0.08] capitalize">
                    {row.battery_action}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-1 h-1">
                  {Array.from({ length: 12 }).map((_, seg) => (
                    <span
                      key={seg}
                      className={`rounded-full ${
                        (seg + 1) * (100 / 12) <= pct ? "bg-[#20E6CF]" : "bg-white/[0.1]"
                      }`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </GlassPanel>
  );
}
