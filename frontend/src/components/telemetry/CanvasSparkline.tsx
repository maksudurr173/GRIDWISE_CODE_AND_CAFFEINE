"use client";

import React, { useEffect, useRef } from "react";

interface CanvasSparklineProps {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
}

export function CanvasSparkline({
  values,
  color = "#20E6CF",
  width = 76,
  height = 24,
  fill = true,
  className = "",
}: CanvasSparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (values.length < 2) return;

    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(max - min, 0.001);
    const padY = 2.5;
    const plotH = height - padY * 2;
    const stepX = width / Math.max(values.length - 1, 1);

    ctx.beginPath();
    values.forEach((v, i) => {
      const x = i * stepX;
      const y = height - padY - ((v - min) / span) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    if (fill) {
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, `${color}40`);
      grad.addColorStop(1, `${color}00`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }, [values, color, width, height, fill]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}

interface MultiSeriesCanvasChartProps {
  series: { label: string; color: string; values: number[]; unit: string }[];
  labels: string[];
  width?: number;
  height?: number;
}

export function MultiSeriesCanvasChart({
  series,
  labels,
  width = 620,
  height = 220,
}: MultiSeriesCanvasChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const padL = 42;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const allVals = series.flatMap((s) => s.values);
    const maxVal = Math.max(...allVals, 1);

    // Subtle horizontal grid
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#899A99";
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";

    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      const val = maxVal * (1 - i / 4);
      ctx.fillText(val.toFixed(0), 4, y + 3);
    }

    // X labels
    const count = Math.max(labels.length, 1);
    const stride = Math.max(1, Math.floor(count / 6));
    labels.forEach((lbl, i) => {
      if (i % stride === 0 || i === count - 1) {
        const x = padL + (i / Math.max(count - 1, 1)) * plotW;
        ctx.fillText(lbl, Math.max(padL, x - 14), height - 8);
      }
    });

    // Plot each series
    series.forEach((s) => {
      if (s.values.length < 2) return;
      ctx.beginPath();
      s.values.forEach((v, i) => {
        const x = padL + (i / Math.max(s.values.length - 1, 1)) * plotW;
        const y = padT + plotH - (v / maxVal) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.stroke();
    });
  }, [series, labels, width, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", height }}
      className="block rounded-xl bg-[#05080A]/60 border border-white/[0.06]"
    />
  );
}
