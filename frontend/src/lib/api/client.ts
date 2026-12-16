import {
  GeneratedScenarioResponse,
  GenerateScenarioPayload,
  OptimizeResponse,
  PortfolioAnalyticsResponse,
  SavedScenarioDetail,
  SavedScenarioSummary,
  SecurityEvent,
  SystemStatusResponse,
  UIScenarioInput,
} from "@/types/gridwise";
import { toBackendOptimizeRequest } from "./adapters";
import { ENDPOINTS } from "./endpoints";
import { ApiError } from "./errors";

async function requestJson<T>(url: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const hasBody = init?.body !== undefined && init?.body !== null;
  const headers: Record<string, string> = {
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
    ...((init?.headers as Record<string, string>) || {}),
  };

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers,
    });

    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        typeof body?.detail === "string"
          ? body.detail
          : Array.isArray(body?.detail)
          ? body.detail.map((d: { msg?: string }) => d.msg).join("; ")
          : `Request failed with status ${res.status}`;
      throw new ApiError(msg, res.status);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export const gridwiseApi = {
  health: () => requestJson<{ status: string }>(ENDPOINTS.health, { method: "GET" }, 5000),

  optimizeEnergy: (input: UIScenarioInput) =>
    requestJson<OptimizeResponse>(
      ENDPOINTS.optimize,
      {
        method: "POST",
        body: JSON.stringify(toBackendOptimizeRequest(input)),
      },
      25000
    ),

  generateScenario: (payload: GenerateScenarioPayload = {}) =>
    requestJson<GeneratedScenarioResponse>(
      ENDPOINTS.generateScenario,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      15000
    ),

  generateAndOptimize: (payload: GenerateScenarioPayload = {}) =>
    requestJson<SavedScenarioDetail>(
      ENDPOINTS.generateAndOptimize,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      25000
    ),

  listScenarios: (limit = 50) =>
    requestJson<SavedScenarioSummary[]>(`${ENDPOINTS.scenarios}?limit=${limit}`, { method: "GET" }),

  getScenario: (id: string) =>
    requestJson<SavedScenarioDetail>(ENDPOINTS.scenarioById(id), { method: "GET" }),

  deleteScenario: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(ENDPOINTS.scenarioById(id), { method: "DELETE" }),

  analyticsSummary: () =>
    requestJson<PortfolioAnalyticsResponse>(ENDPOINTS.analyticsSummary, { method: "GET" }),

  systemStatus: () => requestJson<SystemStatusResponse>(ENDPOINTS.systemStatus, { method: "GET" }),

  securityEvents: () =>
    requestJson<{ events: SecurityEvent[] }>(ENDPOINTS.securityEvents, { method: "GET" }),
};
