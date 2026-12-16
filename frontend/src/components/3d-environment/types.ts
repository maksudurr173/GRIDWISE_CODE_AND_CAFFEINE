export type CampusNodeId = "solar" | "battery" | "grid" | "campus";

export interface CampusTelemetrySnapshot {
  scenarioId: string;
  weather?: string;
  hour: number;
  demandKwh: number;
  maxDemandKwh: number;
  solarAvailableKwh: number;
  solarUsedKwh: number;
  maxSolarKwh: number;
  gridImportKwh: number;
  peakGridKwh: number;
  tariffBdt: number;
  batteryAction: "charge" | "discharge" | "idle";
  batteryDeltaKwh: number;
  batterySocKwh: number;
  batteryCapacityKwh: number;
  // Real verified hourly & daily money/cost telemetry (BDT)
  gridCostBdt: number;
  baselineCostBdt: number;
  solarSavingsBdt: number;
  cumulativeCostBdt: number;
  maxHourlyCostBdt: number;
  totalCostBdt: number;
  totalSavingsBdt: number;
  savingsPct: number;
}

export interface CameraControllerHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
}
