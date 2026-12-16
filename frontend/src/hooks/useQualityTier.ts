"use client";

import { useCallback, useEffect, useState } from "react";

export type QualityTier = "auto" | "low" | "medium" | "high";
export type ResolvedQualityTier = "low" | "medium" | "high";

const QUALITY_KEY = "gridwise_3d_quality_v2";
const GLASS_LITE_KEY = "gridwise_glass_lite_v2";
const REDUCE_MOTION_KEY = "gridwise_reduce_motion_v2";

export function detectHardwareTier(): ResolvedQualityTier {
  if (typeof window === "undefined") return "high";
  const isSmallScreen = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  if (isSmallScreen || cores <= 2) return "low";
  if (cores >= 6 && window.innerWidth >= 1024) return "high";
  return "medium";
}

function applyRootAttributes(glassLite: boolean, reduceMotion: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.glassLite = glassLite ? "true" : "false";
  document.documentElement.dataset.reduceMotion = reduceMotion ? "true" : "false";
}

export function useQualityTier() {
  const [quality, setQualityState] = useState<QualityTier>("auto");
  const [resolvedQuality, setResolvedQuality] = useState<ResolvedQualityTier>("high");
  const [glassLite, setGlassLiteState] = useState<boolean>(false);
  const [reduceMotionOverride, setReduceMotionState] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedQ = window.localStorage.getItem(QUALITY_KEY) as QualityTier | null;
      const q: QualityTier =
        savedQ === "auto" || savedQ === "low" || savedQ === "medium" || savedQ === "high"
          ? savedQ
          : "auto";
      setQualityState(q);
      setResolvedQuality(q === "auto" ? detectHardwareTier() : q);

      const savedGlass = window.localStorage.getItem(GLASS_LITE_KEY) === "true";
      const savedMotion = window.localStorage.getItem(REDUCE_MOTION_KEY) === "true";
      setGlassLiteState(savedGlass);
      setReduceMotionState(savedMotion);
      applyRootAttributes(savedGlass, savedMotion);
    } catch {
      setResolvedQuality(detectHardwareTier());
    }
  }, []);

  const setQuality = useCallback((tier: QualityTier) => {
    setQualityState(tier);
    const resolved = tier === "auto" ? detectHardwareTier() : tier;
    setResolvedQuality(resolved);
    try {
      window.localStorage.setItem(QUALITY_KEY, tier);
    } catch {
      // ignore
    }
    window.dispatchEvent(
      new CustomEvent("gridwise-quality-change", { detail: { tier, resolved } })
    );
  }, []);

  const setGlassLite = useCallback((enabled: boolean) => {
    setGlassLiteState(enabled);
    try {
      window.localStorage.setItem(GLASS_LITE_KEY, String(enabled));
    } catch {
      // ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.dataset.glassLite = enabled ? "true" : "false";
    }
    window.dispatchEvent(new CustomEvent("gridwise-glass-lite-change", { detail: enabled }));
  }, []);

  const setReduceMotionOverride = useCallback((enabled: boolean) => {
    setReduceMotionState(enabled);
    try {
      window.localStorage.setItem(REDUCE_MOTION_KEY, String(enabled));
    } catch {
      // ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.dataset.reduceMotion = enabled ? "true" : "false";
    }
    window.dispatchEvent(new CustomEvent("gridwise-reduce-motion-change", { detail: enabled }));
  }, []);

  useEffect(() => {
    const onQuality = (e: Event) => {
      const d = (e as CustomEvent<{ tier: QualityTier; resolved: ResolvedQualityTier }>).detail;
      if (d) {
        setQualityState(d.tier);
        setResolvedQuality(d.resolved);
      }
    };
    const onGlass = (e: Event) => {
      setGlassLiteState(Boolean((e as CustomEvent<boolean>).detail));
    };
    const onMotion = (e: Event) => {
      setReduceMotionState(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener("gridwise-quality-change", onQuality);
    window.addEventListener("gridwise-glass-lite-change", onGlass);
    window.addEventListener("gridwise-reduce-motion-change", onMotion);
    return () => {
      window.removeEventListener("gridwise-quality-change", onQuality);
      window.removeEventListener("gridwise-glass-lite-change", onGlass);
      window.removeEventListener("gridwise-reduce-motion-change", onMotion);
    };
  }, []);

  return {
    quality,
    resolvedQuality,
    setQuality,
    glassLite,
    setGlassLite,
    reduceMotionOverride,
    setReduceMotionOverride,
  };
}
