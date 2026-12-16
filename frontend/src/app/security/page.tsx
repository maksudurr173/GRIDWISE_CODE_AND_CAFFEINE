"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { gridwiseApi } from "@/lib/api/client";
import { normalizeError } from "@/lib/api/errors";
import { SecurityEvent } from "@/types/gridwise";

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(() => {
    setLoading(true);
    setError(null);
    gridwiseApi
      .securityEvents()
      .then((res) => setEvents(res.events))
      .catch((err) => setError(normalizeError(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#20E6CF] font-medium mb-1">
            Sanitized Audit Trail
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-light text-[#F0F5F4]">
            Security <span className="font-semibold">Events</span>
          </h1>
          <p className="text-sm text-[#8EA3A1] mt-1">
            Audit events from{" "}
            <code className="text-xs text-[#20E6CF] bg-[#20E6CF]/10 px-1.5 py-0.5 rounded">
              GET /security/events
            </code>{" "}
            (Admin role only).
          </p>
        </div>
        <button
          type="button"
          onClick={fetchEvents}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium gw-btn-glass self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#20E6CF] ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#FF5C6C]/45 bg-[#FF5C6C]/10 text-sm text-[#FF8A96]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#FF5C6C] mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchEvents}
            className="px-3.5 py-1.5 rounded-lg bg-[#FF5C6C]/20 hover:bg-[#FF5C6C]/30 text-xs font-medium text-[#F0F5F4] self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <GlassPanel tier={1} className="p-6 space-y-3 animate-pulse">
          <div className="h-4 w-48 rounded bg-white/10" />
          <div className="h-10 w-full rounded bg-white/[0.06]" />
          <div className="h-10 w-full rounded bg-white/[0.06]" />
        </GlassPanel>
      ) : events.length === 0 ? (
        <GlassPanel tier={1} className="p-10 text-center max-w-xl mx-auto mt-6">
          <ShieldCheck className="w-8 h-8 text-[#20E6CF] mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-[#F0F5F4] mb-1">
            Clean Security Session
          </h2>
          <p className="text-sm text-[#8EA3A1]">
            No security events recorded in this backend session.
          </p>
        </GlassPanel>
      ) : (
        <GlassPanel tier={1} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase tracking-wider text-[#8EA3A1] bg-[#0B1417]/90 border-b border-white/[0.08]">
                <tr>
                  <th className="p-4">Time</th>
                  <th className="p-4">Severity</th>
                  <th className="p-4">Component</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">Req ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {events.map((ev, idx) => {
                  const sev = ev.severity.toLowerCase();
                  const badgeStyle =
                    sev === "critical" || sev === "error" || sev === "high"
                      ? "bg-[#FF5C6C]/15 text-[#FF5C6C] border-[#FF5C6C]/35"
                      : sev === "warning"
                      ? "bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35"
                      : "bg-[#20E6CF]/15 text-[#20E6CF] border-[#20E6CF]/35";
                  return (
                    <tr
                      key={`${ev.request_id}-${idx}`}
                      className="hover:bg-[#20E6CF]/[0.04] transition-colors"
                    >
                      <td className="p-4 text-xs text-[#8EA3A1] whitespace-nowrap tabular-nums">
                        {new Date(ev.timestamp).toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${badgeStyle}`}
                        >
                          {ev.severity}
                        </span>
                      </td>
                      <td className="p-4 text-[#F0F5F4]">{ev.component}</td>
                      <td className="p-4 text-[#F0F5F4]">{ev.reason}</td>
                      <td className="p-4 text-[#8EA3A1]">{ev.action}</td>
                      <td className="p-4 font-mono text-xs text-[#20E6CF]">{ev.request_id}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassPanel>
      )}
    </AppShell>
  );
}
