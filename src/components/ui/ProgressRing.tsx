'use client';

import React from 'react';

interface ProgressRingProps {
  progress: number; // 0 - 100
  size?: number;
  strokeWidth?: number;
  color?: string;
  showText?: boolean;
  // Replaces the percentage in the middle.
  label?: React.ReactNode;
  textClassName?: string;
}

export function ProgressRing({
  progress,
  size = 56,
  strokeWidth = 5,
  color = '#2563EB',
  showText = true,
  label,
  textClassName = 'text-[12px] font-semibold',
}: ProgressRingProps) {
  const p = Math.min(100, Math.max(0, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (p / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="var(--ring-track)" strokeWidth={strokeWidth} fill="transparent" />
        {p > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        )}
      </svg>
      {(showText || label) && (
        <span className={`absolute text-ink tnum ${textClassName}`}>{label ?? `${Math.round(p)}%`}</span>
      )}
    </div>
  );
}
