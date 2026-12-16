"use client";

import React, { useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface GlassPanelProps {
  children: React.ReactNode;
  tier?: 1 | 2 | 3;
  mist?: boolean;
  sheen?: boolean;
  className?: string;
  delay?: number;
}

export function GlassPanel({
  children,
  tier = 1,
  mist = false,
  sheen = true,
  className = "",
  delay = 0,
}: GlassPanelProps) {
  const reduced = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!sheen || reduced || !panelRef.current) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        const el = panelRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 100;
        const y = ((clientY - rect.top) / Math.max(rect.height, 1)) * 100;
        el.style.setProperty("--mx", `${x.toFixed(1)}%`);
        el.style.setProperty("--my", `${y.toFixed(1)}%`);
      });
    },
    [sheen, reduced]
  );

  const tierClass =
    tier === 1 ? "gw-glass-1" : tier === 2 ? "gw-glass-2" : "gw-glass-3";

  return (
    <motion.div
      ref={panelRef}
      onMouseMove={handleMouseMove}
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? 0 : 0.35,
        delay: reduced ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`${tierClass} ${mist ? "gw-teal-mist" : ""} ${
        sheen && !reduced ? "gw-specular-sheen" : ""
      } ${className}`}
    >
      {children}
    </motion.div>
  );
}
