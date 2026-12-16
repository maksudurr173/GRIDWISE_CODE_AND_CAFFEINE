"use client";

import { useEffect, useState } from "react";

const REDUCE_MOTION_KEY = "gridwise_reduce_motion_v2";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const compute = () => {
      let manual = false;
      try {
        manual = window.localStorage.getItem(REDUCE_MOTION_KEY) === "true";
      } catch {
        manual = false;
      }
      setReduced(mq.matches || manual);
    };

    compute();
    mq.addEventListener("change", compute);
    window.addEventListener("gridwise-reduce-motion-change", compute);
    return () => {
      mq.removeEventListener("change", compute);
      window.removeEventListener("gridwise-reduce-motion-change", compute);
    };
  }, []);

  return reduced;
}
