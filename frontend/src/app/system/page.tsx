"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, AlertCircle, CheckCircle2, Database, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { gridwiseApi } from "@/lib/api/client";
import { normalizeError } from "@/lib/api/errors";
import { SystemStatusResponse } from "@/types/gridwise";

export default function SystemStatusPage() {
  const [data, setData] = useState<SystemStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(() => {
    setLoading(true);
    setError(null);
    gridwiseApi
      .systemStatus()
      .then((res) => setData(res))
      .catch((err) => setError(normalizeError(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#20E6CF] font-medium mb-1">
            Runtime Diagnostics
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-light text-[#F0F5F4]">
            System <span className="font-semibold">Status</span>
          </h1>
          <p className="text-sm text-[#8EA3A1] mt-1">
            Operational diagnostics from{" "}
            <code className="text-xs text-[#20E6CF] bg-[#20E6CF]/10 px-1.5 py-0.5 rounded">
              GET /system/status
            </code>{" "}
            (Operator &amp; Admin).
          </p>
        </div>
        <button
          type="button"
          onClick={fetchStatus}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium gw-btn-glass self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#20E6CF] ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#FF5C6C]/45 bg-[#FF5C6C]/10 text-sm text-[#FF8A96] mb-6"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#FF5C6C] mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchStatus}
            className="px-3.5 py-1.5 rounded-lg bg-[#FF5C6C]/20 hover:bg-[#FF5C6C]/30 text-xs font-medium text-[#F0F5F4] self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="gw-glass-2 p-5 animate-pulse space-y-3">
              <div className="h-3 w-24 rounded bg-white/10" />
              <div className="h-6 w-36 rounded bg-white/15" />
            </div>
          ))}
        </div>
      ) : (
        data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Status", value: data.status, highlight: data.status === "operational" },
              {
                label: "LLM Circuit Breaker",
                value: data.llm_circuit_breaker,
                highlight: data.llm_circuit_breaker === "closed",
              },
              {
                label: "Safe Mode",
                value: data.safe_mode ? "Enabled" : "Disabled",
                highlight: !data.safe_mode,
              },
              {
                label: "Authentication",
                value: data.auth_enabled ? "Enforced" : "Dev Bypass",
                highlight: data.auth_enabled,
              },
              { label: "Solver Engine", value: data.solver, highlight: true },
              {
                label: "Storage Engine",
                value: data.storage_engine || "SQLite",
                highlight: true,
                isDb: true,
              },
              {
                label: "Saved Scenarios",
                value: String(data.saved_scenarios_count ?? 0),
                highlight: true,
                isDb: true,
              },
              {
                label: "Last Checked",
                value: new Date(data.timestamp).toLocaleString(),
                highlight: false,
              },
            ].map((item, idx) => (
              <GlassPanel key={item.label} tier={2} delay={idx * 0.04} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[#8EA3A1]">{item.label}</p>
                  {item.isDb ? (
                    <Database className="w-4 h-4 text-[#20E6CF]" />
                  ) : item.highlight ? (
                    <CheckCircle2 className="w-4 h-4 text-[#20E6CF]" />
                  ) : (
                    <Activity className="w-4 h-4 text-[#647776]" />
                  )}
                </div>
                <p className="font-display text-lg font-semibold text-[#F0F5F4] mt-2 capitalize tabular-nums">
                  {item.value}
                </p>
              </GlassPanel>
            ))}
          </div>
        )
      )}
    </AppShell>
  );
}
