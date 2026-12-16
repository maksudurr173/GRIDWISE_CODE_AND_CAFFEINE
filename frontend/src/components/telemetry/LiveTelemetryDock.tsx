"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Maximize2,
  RefreshCw,
  X,
} from "lucide-react";
import {
  getTelemetrySnapshot,
  pushScenarioHourSample,
  startTelemetryHeartbeat,
  stopTelemetryHeartbeat,
  subscribeTelemetry,
  triggerImmediateHealthCheck,
} from "@/stores/telemetryStore";
import { loadActiveRun } from "@/lib/storage";
import { CanvasSparkline, MultiSeriesCanvasChart } from "./CanvasSparkline";

function formatDelta(curr: number, prev: number | undefined, digits = 1): string {
  if (prev === undefined) return "0.0";
  const d = curr - prev;
  const sign = d > 0 ? "+" : "";
  return `${sign}${d.toFixed(digits)}`;
}

export function LiveTelemetryDock() {
  const snap = useSyncExternalStore(
    subscribeTelemetry,
    getTelemetrySnapshot,
    getTelemetrySnapshot
  );
  const [collapsed, setCollapsed] = useState(true);
  const [expandedModal, setExpandedModal] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    startTelemetryHeartbeat();
    const run = loadActiveRun();
    if (run && !snap.latest) {
      pushScenarioHourSample(run, 12);
    }
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      stopTelemetryHeartbeat();
      window.clearInterval(tick);
    };
  }, []);

  const secondsAgo =
    snap.lastHeartbeatAt !== null ? Math.max(0, Math.floor((nowMs - snap.lastHeartbeatAt) / 1000)) : null;

  const statusMeta = {
    live: {
      label: "Live",
      dot: "bg-[#20E6CF] shadow-[0_0_8px_#20E6CF]",
      text: "text-[#5CFFE0]",
    },
    reconnecting: {
      label: "Reconnecting",
      dot: "bg-[#F5A623] animate-pulse",
      text: "text-[#F5A623]",
    },
    stale: {
      label: "Stale",
      dot: "bg-[#F5A623]",
      text: "text-[#F5A623]",
    },
    offline: {
      label: "Offline",
      dot: "bg-[#FF5C6C]",
      text: "text-[#FF5C6C]",
    },
  }[snap.connection];

  const latest = snap.latest;
  const prev = snap.previous;

  const gridSeries = snap.samples.map((s) => s.gridKwh);
  const solarSeries = snap.samples.map((s) => s.solarKwh);
  const socSeries = snap.samples.map((s) => s.batterySocKwh);
  const costSeries = snap.samples.map((s) => s.hourlyCostBdt);

  const readouts = latest
    ? [
        {
          label: "Grid Import",
          value: latest.gridKwh.toFixed(1),
          unit: "kWh",
          delta: formatDelta(latest.gridKwh, prev?.gridKwh, 1),
          up: prev ? latest.gridKwh >= prev.gridKwh : true,
          color: "#F5A623",
          series: gridSeries,
        },
        {
          label: "Solar Used",
          value: latest.solarKwh.toFixed(1),
          unit: "kWh",
          delta: formatDelta(latest.solarKwh, prev?.solarKwh, 1),
          up: prev ? latest.solarKwh >= prev.solarKwh : true,
          color: "#20E6CF",
          series: solarSeries,
        },
        {
          label: "Battery SoC",
          value: latest.batterySocKwh.toFixed(1),
          unit: "kWh",
          delta: formatDelta(latest.batterySocKwh, prev?.batterySocKwh, 1),
          up: prev ? latest.batterySocKwh >= prev.batterySocKwh : true,
          color: "#7C8CFF",
          series: socSeries,
        },
        {
          label: "Hourly Spend",
          value: `৳${latest.hourlyCostBdt.toFixed(0)}`,
          unit: "BDT",
          delta: formatDelta(latest.hourlyCostBdt, prev?.hourlyCostBdt, 0),
          up: prev ? latest.hourlyCostBdt >= prev.hourlyCostBdt : true,
          color: "#FF5C6C",
          series: costSeries,
        },
      ]
    : [];

  return (
    <>
      <aside
        aria-label="Live Telemetry Dock"
        className="fixed bottom-16 lg:bottom-3 right-3 z-40 max-w-[calc(100vw-24px)]"
      >
        <div className="gw-glass-3 rounded-2xl border border-[#20E6CF]/25 shadow-[0_16px_44px_rgba(0,0,0,0.65)] overflow-hidden">
          {/* Compact Always-Visible Header Strip */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${statusMeta.dot}`} />
              <span className={`text-[11px] font-semibold ${statusMeta.text}`}>
                {statusMeta.label}
              </span>
              {snap.rttMs !== null && (
                <span className="text-[10px] font-mono text-[#899A99] tabular-nums">
                  {snap.rttMs}ms
                </span>
              )}
              {secondsAgo !== null && (
                <span className="hidden sm:inline text-[10px] text-[#899A99] tabular-nums">
                  • updated {secondsAgo}s ago
                </span>
              )}
              {collapsed && latest && (
                <span className="hidden md:inline-flex items-center gap-2 pl-2 ml-1 border-l border-white/[0.1] text-[11px] tabular-nums text-[#F0F5F4]">
                  <span>
                    <b className="text-[#20E6CF]">{String(latest.hour).padStart(2, "0")}:00</b>
                  </span>
                  <span>Grid {latest.gridKwh.toFixed(1)} kWh</span>
                  <span className="text-[#5CFFE0]">Solar {latest.solarKwh.toFixed(1)} kWh</span>
                  <span className="text-[#F5A623]">৳{latest.hourlyCostBdt.toFixed(0)}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={triggerImmediateHealthCheck}
                title="Refresh backend heartbeat"
                aria-label="Refresh backend heartbeat"
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#899A99] hover:text-[#F0F5F4] flex items-center justify-center transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpandedModal(true)}
                title="Expand live canvas telemetry chart"
                aria-label="Expand live canvas telemetry chart"
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#899A99] hover:text-[#20E6CF] flex items-center justify-center transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                title={collapsed ? "Expand telemetry readouts" : "Collapse to compact strip"}
                aria-label={collapsed ? "Expand telemetry readouts" : "Collapse telemetry dock"}
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#899A99] hover:text-[#F0F5F4] flex items-center justify-center transition-colors"
              >
                {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Expanded Readout Cards with Canvas Sparklines */}
          {!collapsed && (
            <div className="px-3.5 pb-3 pt-1 border-t border-white/[0.07]">
              {!latest ? (
                <p className="text-[11px] text-[#899A99] py-2">
                  Run or load a verified scenario to stream real hourly electricity &amp; BDT cost metrics.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-1.5">
                  {readouts.map((r) => (
                    <div
                      key={r.label}
                      className="rounded-xl bg-[#070E11]/80 border border-white/[0.07] px-2.5 py-2 flex flex-col justify-between gap-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-[#899A99]">{r.label}</span>
                        <span className="inline-flex items-center text-[10px] font-mono tabular-nums text-[#899A99]">
                          {r.up ? (
                            <ArrowUpRight className="w-3 h-3 text-[#20E6CF]" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3 text-[#F5A623]" />
                          )}
                          {r.delta}
                        </span>
                      </div>
                      <div className="flex items-end justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#F0F5F4] tabular-nums">
                          {r.value}{" "}
                          <span className="text-[10px] font-normal text-[#899A99]">{r.unit}</span>
                        </span>
                        <CanvasSparkline values={r.series} color={r.color} width={58} height={20} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {snap.totalSavingsBdt !== null && (
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#899A99]">
                  <span>
                    Scenario: <b className="text-[#F0F5F4]">{snap.activeScenarioId}</b>
                  </span>
                  <span className="text-[#5CFFE0] font-medium tabular-nums">
                    24h Saved: ৳{snap.totalSavingsBdt.toFixed(0)} BDT (
                    {(snap.savingsPct ?? 0).toFixed(1)}%)
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Full-Buffer High-FPS Canvas Telemetry Modal */}
      {expandedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Live Telemetry Stream"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl gw-glass-3 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 text-[#20E6CF]" />
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F0F5F4]">
                    Live Telemetry &amp; 24h Dispatch Stream
                  </h2>
                  <p className="text-xs text-[#899A99]">
                    High-FPS Canvas renderer • {snap.samples.length} verified sample(s) in ring buffer •
                    Backend {statusMeta.label} {snap.rttMs !== null ? `(${snap.rttMs}ms RTT)` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpandedModal(false)}
                aria-label="Close expanded telemetry"
                className="w-8 h-8 rounded-lg gw-btn-glass flex items-center justify-center text-[#899A99] hover:text-[#F0F5F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {snap.samples.length < 2 ? (
              <div className="py-10 text-center text-xs text-[#899A99]">
                Play the 24h simulation or scrub hours on the Overview dashboard to populate the live
                telemetry buffer.
              </div>
            ) : (
              <>
                <MultiSeriesCanvasChart
                  labels={snap.samples.map((s) => `${String(s.hour).padStart(2, "0")}:00`)}
                  series={[
                    { label: "Grid Import", color: "#F5A623", values: gridSeries, unit: "kWh" },
                    { label: "Solar Used", color: "#20E6CF", values: solarSeries, unit: "kWh" },
                    { label: "Battery SoC", color: "#7C8CFF", values: socSeries, unit: "kWh" },
                  ]}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#899A99]">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F5A623]" /> Grid Import (kWh)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#20E6CF]" /> Solar Used (kWh)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#7C8CFF]" /> Battery SoC (kWh)
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums">
                    Active Hour:{" "}
                    {latest ? `${String(latest.hour).padStart(2, "0")}:00` : "—"}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
