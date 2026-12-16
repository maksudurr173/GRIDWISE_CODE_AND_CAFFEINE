"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SavedScenarioSummary } from "@/types/gridwise";

interface Props {
  scenarios: SavedScenarioSummary[];
}

export function PortfolioCharts({ scenarios }: Props) {
  if (scenarios.length === 0) return null;

  const data = [...scenarios]
    .slice(0, 10)
    .reverse()
    .map((s) => ({
      name: s.scenario_id.length > 14 ? `${s.scenario_id.slice(0, 12)}…` : s.scenario_id,
      fullName: s.scenario_id,
      baseline: Number(s.baseline_cost_bdt.toFixed(0)),
      optimized: Number(s.total_cost_bdt.toFixed(0)),
      saved: Number(s.total_savings_bdt.toFixed(0)),
    }));

  return (
    <div className="gw-glass-1 p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
            Saved Scenarios — Cost vs. Savings Comparison (BDT)
          </h2>
          <p className="text-xs text-[#8EA3A1]">
            Comparing baseline grid cost, HiGHS optimized cost, and net BDT savings across stored runs.
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="portBase" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7C8CFF" stopOpacity={0.75} />
                <stop offset="100%" stopColor="#7C8CFF" stopOpacity={0.18} />
              </linearGradient>
              <linearGradient id="portOpt" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5A623" stopOpacity={0.92} />
                <stop offset="100%" stopColor="#F5A623" stopOpacity={0.22} />
              </linearGradient>
              <linearGradient id="portSaved" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#20E6CF" stopOpacity={0.92} />
                <stop offset="100%" stopColor="#20E6CF" stopOpacity={0.22} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#8EA3A1" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "#647776" }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: "rgba(32, 230, 207, 0.06)" }}
              contentStyle={{
                backgroundColor: "rgba(12, 22, 25, 0.94)",
                border: "1px solid rgba(32, 230, 207, 0.35)",
                borderRadius: "12px",
                fontSize: "12px",
                color: "#F0F5F4",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", color: "#8EA3A1" }} />
            <Bar dataKey="baseline" name="Baseline Cost (BDT)" fill="url(#portBase)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="optimized" name="Optimized Cost (BDT)" fill="url(#portOpt)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="saved" name="Money Saved (BDT)" fill="url(#portSaved)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
