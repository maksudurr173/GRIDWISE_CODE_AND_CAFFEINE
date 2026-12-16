import React from "react";

export function GridWiseLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none group">
      <div className="relative w-8 h-8 flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-xl bg-[#20E6CF]/20 blur-md group-hover:bg-[#20E6CF]/35 transition-colors"
        />
        <svg
          width="30"
          height="30"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="relative shrink-0"
        >
          <path
            d="M6 12.5L16.5 6L29 13.5L18.5 20L6 12.5Z"
            fill="url(#gw-top)"
          />
          <path
            d="M11 22.5L21.5 16L30 21.5L19.5 29.5L11 22.5Z"
            fill="url(#gw-bot)"
            fillOpacity="0.88"
          />
          <defs>
            <linearGradient id="gw-top" x1="6" y1="6" x2="29" y2="20" gradientUnits="userSpaceOnUse">
              <stop stopColor="#5CFFE0" />
              <stop offset="1" stopColor="#20E6CF" />
            </linearGradient>
            <linearGradient id="gw-bot" x1="11" y1="16" x2="30" y2="29.5" gradientUnits="userSpaceOnUse">
              <stop stopColor="#20E6CF" />
              <stop offset="1" stopColor="#00BFAF" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      {!compact && (
        <span className="font-display text-lg font-semibold tracking-tight text-[#F0F5F4]">
          Grid<span className="text-[#20E6CF]">Wise</span>
        </span>
      )}
    </div>
  );
}
