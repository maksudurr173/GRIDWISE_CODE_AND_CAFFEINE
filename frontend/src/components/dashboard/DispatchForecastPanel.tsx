"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StoredScenarioRun } from "@/types/gridwise";

interface Props {
  run: StoredScenarioRun | null;
}

export function DispatchForecastPanel({ run }: Props) {
  // Group into 6 clean 4-hour blocks or show sampled 6 points so slim bars stay razor-sharp like reference
  const chartData = run
    ? run.result.hourly_plan
        .filter((_, idx) => idx % 4 === 0)
        .map((p) => {
          const inp = run.input.hours.find((h) => h.hour === p.hour);
          return {
            hour: `${String(p.hour).padStart(2, "0")}:00`,
            demand: Number((inp?.demand_kwh ?? 0).toFixed(1)),
            grid: Number(p.grid_kwh.toFixed(1)),
          };
        })
    : [];

  return (
    <GlassPanel tier={1} delay={0.14} className="p-4 sm:p-5 flex flex-col justify-between min-h-[215px]">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <h2 className="font-display text-sm font-medium text-[#F0F5F4]">
            24h Demand &amp; Grid Dispatch
          </h2>
          <div className="flex items-center gap-3 mt-1 text-[11px] text-[#8EA3A1]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#20E6CF]" /> Grid Import
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#7C8CFF]" /> Demand
            </span>
          </div>
        </div>
        <Link
          href={run ? "/results" : "/optimize"}
          title="Open full 24-hour charts"
          aria-label="Expand 24-hour charts"
          className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-[#8EA3A1] hover:text-[#20E6CF] hover:border-[#20E6CF]/40 transition-colors shrink-0"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {!run ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
          <BarChart3 className="w-5 h-5 text-[#7C8CFF]/70 mb-2" />
          <p className="text-xs text-[#8EA3A1]">Run an optimization to plot 24h dispatch.</p>
        </div>
      ) : (
        <div className="h-[138px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barGap={3} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="gwTealBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#20E6CF" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#20E6CF" stopOpacity={0.12} />
                </linearGradient>
                <linearGradient id="gwVioletBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7C8CFF" stopOpacity={0.85} />
                  <stop offset="100%" stopColor="#7C8CFF" stopOpacity={0.12} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="hour"
                tick={{ fontSize: 10, fill: "#8EA3A1" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#647776" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(32, 230, 207, 0.06)" }}
                contentStyle={{
                  backgroundColor: "rgba(12, 22, 25, 0.92)",
                  border: "1px solid rgba(32, 230, 207, 0.3)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#F0F5F4",
                }}
              />
              <Bar dataKey="grid" name="Grid Import (kWh)" fill="url(#gwTealBar)" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="demand" name="Demand (kWh)" fill="url(#gwVioletBar)" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </GlassPanel>
  );
}
