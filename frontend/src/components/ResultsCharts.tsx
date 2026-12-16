"use client";

import React, { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HourlyFinancialEntry, HourlyInputRow, HourlyPlanEntry } from "@/types/gridwise";

interface Props {
  hours: HourlyInputRow[];
  plan: HourlyPlanEntry[];
  hourlyFinancials?: HourlyFinancialEntry[];
}

const TOOLTIP_STYLE = {
  backgroundColor: "rgba(12, 22, 25, 0.94)",
  border: "1px solid rgba(32, 230, 207, 0.35)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "#F0F5F4",
  boxShadow: "0 12px 30px rgba(0,0,0,0.55)",
};

type ChartTab = "all" | "energy" | "money";

export function ResultsCharts({ hours, plan, hourlyFinancials }: Props) {
  const [tab, setTab] = useState<ChartTab>("all");

  let runningCost = 0;
  const merged = plan.map((p) => {
    const inp = hours.find((h) => h.hour === p.hour);
    const fin = hourlyFinancials?.find((f) => f.hour === p.hour);
    const demand = inp?.demand_kwh ?? 0;
    const tariff = inp?.tariff_bdt_per_kwh ?? 0;
    const gridCost = fin ? fin.grid_cost_bdt : Number((p.grid_kwh * tariff).toFixed(2));
    const baselineCost = fin ? fin.baseline_cost_bdt : Number((demand * tariff).toFixed(2));
    runningCost = Number((runningCost + gridCost).toFixed(2));

    return {
      hour: `${String(p.hour).padStart(2, "0")}:00`,
      demand,
      solarUsed: p.solar_used_kwh,
      gridImport: p.grid_kwh,
      batterySoc: p.battery_energy_after_kwh,
      tariff,
      gridCost,
      baselineCost,
      savingsBdt: Number(Math.max(0, baselineCost - gridCost).toFixed(2)),
      cumulativeCost: fin ? fin.cumulative_cost_bdt : runningCost,
    };
  });

  const totalSolar = plan.reduce((a, p) => a + p.solar_used_kwh, 0);
  const totalGrid = plan.reduce((a, p) => a + p.grid_kwh, 0);
  const totalDischarge = plan.reduce(
    (a, p) => a + (p.battery_action === "discharge" ? p.battery_kwh : 0),
    0
  );
  const mixData = [
    { name: "Solar Used", value: Number(totalSolar.toFixed(1)), color: "#20E6CF" },
    { name: "Grid Import", value: Number(totalGrid.toFixed(1)), color: "#7C8CFF" },
    { name: "Battery Discharge", value: Number(totalDischarge.toFixed(1)), color: "#F5A623" },
  ].filter((d) => d.value > 0);

  const showEnergy = tab === "all" || tab === "energy";
  const showMoney = tab === "all" || tab === "money";

  return (
    <div className="space-y-4">
      {/* Interactive Graph Filter Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
          24-Hour Telemetry &amp; Financial Analytics
        </h2>
        <div className="inline-flex p-1 rounded-xl bg-[#0B1417]/80 border border-white/[0.08]">
          {(
            [
              { id: "all", label: "All 4 Graphs" },
              { id: "energy", label: "Energy & Battery" },
              { id: "money", label: "Money & Cost (BDT)" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                tab === item.id
                  ? "bg-[#20E6CF] text-[#041312] shadow-[0_0_14px_rgba(32,230,207,0.35)]"
                  : "text-[#8EA3A1] hover:text-[#F0F5F4]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. 24-Hour Dispatch Area Chart */}
        {showEnergy && (
          <div className="gw-glass-1 p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-[#F0F5F4] mb-4">
              24-Hour Dispatch: Demand, Solar &amp; Grid Import (kWh)
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={merged} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gwDemandGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C8CFF" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#7C8CFF" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gwGridGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#20E6CF" stopOpacity={0.42} />
                      <stop offset="95%" stopColor="#20E6CF" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gwSolarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F5A623" stopOpacity={0.42} />
                      <stop offset="95%" stopColor="#F5A623" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#8EA3A1" }} interval={3} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#647776" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#8EA3A1" }} />
                  <Area type="monotone" dataKey="demand" name="Demand (kWh)" stroke="#7C8CFF" strokeWidth={2} fill="url(#gwDemandGrad)" />
                  <Area type="monotone" dataKey="gridImport" name="Grid Import (kWh)" stroke="#20E6CF" strokeWidth={2} fill="url(#gwGridGrad)" />
                  <Area type="monotone" dataKey="solarUsed" name="Solar Used (kWh)" stroke="#F5A623" strokeWidth={2} fill="url(#gwSolarGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 2. Hourly Money Cost vs Baseline & Cumulative BDT Spend */}
        {showMoney && (
          <div className="gw-glass-1 p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-[#F0F5F4] mb-4">
              Hourly Cost vs. Baseline &amp; Cumulative Spend (BDT)
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={merged} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gwCostBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F5A623" stopOpacity={0.92} />
                      <stop offset="100%" stopColor="#F5A623" stopOpacity={0.2} />
                    </linearGradient>
                    <linearGradient id="gwBaseBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7C8CFF" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="#7C8CFF" stopOpacity={0.12} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#8EA3A1" }} interval={3} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#647776" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: "#20E6CF" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#8EA3A1" }} />
                  <Bar yAxisId="left" dataKey="baselineCost" name="Baseline Cost (BDT)" fill="url(#gwBaseBar)" radius={[3, 3, 0, 0]} />
                  <Bar yAxisId="left" dataKey="gridCost" name="Optimized Cost (BDT)" fill="url(#gwCostBar)" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="cumulativeCost" name="Cumulative Spend (BDT)" stroke="#20E6CF" strokeWidth={2.2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 3. Battery SoC & Dynamic Tariff Composed Chart */}
        {showEnergy && (
          <div className="gw-glass-1 p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-[#F0F5F4] mb-4">
              Battery State of Charge (kWh) &amp; Electricity Tariff (BDT/kWh)
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={merged} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gwSocBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#20E6CF" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#20E6CF" stopOpacity={0.18} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#8EA3A1" }} interval={3} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#647776" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#F5A623" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#8EA3A1" }} />
                  <Bar yAxisId="left" dataKey="batterySoc" name="Battery SoC (kWh)" fill="url(#gwSocBar)" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="stepAfter" dataKey="tariff" name="Tariff (BDT/kWh)" stroke="#F5A623" strokeWidth={2.2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 4. Energy Source Mix & Hourly Savings Donut */}
        {showMoney && (
          <div className="gw-glass-1 p-5 sm:p-6">
            <h3 className="font-display text-sm font-semibold text-[#F0F5F4] mb-4">
              24-Hour Energy Source Mix (kWh Share)
            </h3>
            <div className="h-72 w-full flex flex-col sm:flex-row items-center justify-center gap-4">
              <div className="w-full sm:w-3/5 h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={mixData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={4}
                      stroke="rgba(5,8,10,0.9)"
                      strokeWidth={2}
                    >
                      {mixData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-2/5 space-y-3 text-xs">
                {mixData.map((entry) => {
                  const total = mixData.reduce((acc, m) => acc + m.value, 0) || 1;
                  const pct = ((entry.value / total) * 100).toFixed(1);
                  return (
                    <div key={entry.name} className="gw-glass-2 p-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[#F0F5F4]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: entry.color }}
                        />
                        {entry.name}
                      </span>
                      <span className="font-display font-semibold tabular-nums text-[#F0F5F4]">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
