'use client';

import React from 'react';
import { ChevronRight, Search, TriangleAlert } from 'lucide-react';

// A resting card: white on the warm canvas, one soft tier (Airbnb), a
// hairline lift instead of a shadow in dark mode (Linear).
export function Card({
  className = '',
  padded = true,
  float = false,
  as: Tag = 'div',
  children,
  ...rest
}: React.HTMLAttributes<HTMLElement> & { padded?: boolean; float?: boolean; as?: 'div' | 'section' | 'article' }) {
  return (
    <Tag
      className={`bg-surface rounded-card ${float ? 'shadow-float' : 'shadow-card'} ${padded ? 'p-4 sm:p-5' : ''} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// Rows grouped on one card with inset hairlines (Linear's changelog row,
// Airbnb's amenity row). Rows themselves carry no border or shadow.
export function ListGroup({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`bg-surface rounded-card shadow-card overflow-hidden ${className}`}>
      <div className="divide-y divide-line [&>*]:relative">{children}</div>
    </div>
  );
}

interface RowProps {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

export function Row({ leading, title, subtitle, trailing, chevron, onClick, disabled, className = '' }: RowProps) {
  const body = (
    <>
      {leading}
      <div className="flex-1 min-w-0">
        <div className="type-title text-ink">{title}</div>
        {subtitle && <div className="type-caption text-muted mt-0.5">{subtitle}</div>}
      </div>
      {trailing}
      {chevron && <ChevronRight className="w-[18px] h-[18px] text-faint shrink-0" />}
    </>
  );
  const base = `w-full min-h-14 flex items-center gap-3 px-4 py-3 text-left ${className}`;
  if (!onClick) return <div className={base}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${base} transition-colors enabled:hover:bg-surface-2/60 enabled:active:bg-surface-2 enabled:cursor-pointer disabled:opacity-50 focus-ring`}
    >
      {body}
    </button>
  );
}

export type Tone = 'neutral' | 'brand' | 'success' | 'danger' | 'warning';

const badgeTones: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-body',
  brand: 'bg-brand-tint text-brand-text',
  success: 'bg-success-tint text-success-text',
  danger: 'bg-danger-tint text-danger-text',
  warning: 'bg-warning-tint text-warning-text',
};

export function Badge({ tone = 'neutral', icon, children, className = '' }: { tone?: Tone; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[12px] font-semibold tnum whitespace-nowrap ${badgeTones[tone]} ${className}`}>
      {icon}
      {children}
    </span>
  );
}

// Icon on a soft square — the one place a topic's own colour appears.
export function IconTile({ icon: Icon, color, size = 40 }: { icon: React.ComponentType<{ className?: string }>; color?: string; size?: number }) {
  return (
    <span
      className={`shrink-0 inline-flex items-center justify-center rounded-xl ${color ? '' : 'bg-surface-2 text-ink'}`}
      style={{ width: size, height: size, ...(color ? { backgroundColor: `${color}1A`, color } : {}) }}
    >
      <Icon className={size >= 48 ? 'w-6 h-6' : 'w-5 h-5'} />
    </span>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-end justify-between gap-3 px-1 mb-2.5">
      <h3 className="type-h2 text-ink">{title}</h3>
      {action && onAction && (
        <button type="button" onClick={onAction} className="type-caption font-semibold text-brand-text hover:underline cursor-pointer focus-ring rounded">
          {action}
        </button>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="type-display text-ink">{title}</h1>
        {subtitle && <p className="type-body text-muted mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Notice({ children, action, onAction }: { children: React.ReactNode; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-start gap-3 p-4 rounded-card bg-warning-tint text-warning-text" role="status">
      <TriangleAlert className="w-5 h-5 shrink-0 mt-px" />
      <div className="flex-1 type-caption font-medium">{children}</div>
      {action && onAction && (
        <button type="button" onClick={onAction} className="type-caption font-semibold underline underline-offset-2 cursor-pointer shrink-0">
          {action}
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-card ${className}`} aria-hidden />;
}

export function ProgressBar({ value, tone = 'brand', className = '', size = 'md' }: { value: number; tone?: 'brand' | 'success' | 'warning' | 'danger' | 'ink'; className?: string; size?: 'sm' | 'md' }) {
  const fill = { brand: 'bg-brand', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', ink: 'bg-ink' }[tone];
  return (
    <div
      className={`w-full ${size === 'sm' ? 'h-1' : 'h-1.5'} rounded-full bg-surface-2 overflow-hidden ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
    >
      <div className={`h-full rounded-full ${fill} transition-[width] duration-500 ease-out-soft`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

// Pill segmented control. The selected tab is lifted one surface step
// (Linear), not coloured.
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T;
  options: { id: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={`inline-flex p-1 rounded-full bg-surface-2 ${className}`} role="tablist" aria-label={label}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`flex-1 h-9 px-4 rounded-full text-[14px] font-semibold whitespace-nowrap transition-colors cursor-pointer focus-ring ${
              active ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// A number that carries the screen (Wise's hero figure): micro-label above,
// the figure in ink, a caption below.
export function BigStat({ label, value, caption, badge }: { label: string; value: React.ReactNode; caption?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="type-label text-muted">{label}</span>
        {badge}
      </div>
      <div className="type-number text-ink">{value}</div>
      {caption && <div className="type-caption text-muted">{caption}</div>}
    </div>
  );
}

// Inline stats separated by hairlines.
export function StatStrip({ items }: { items: { label: string; value: React.ReactNode; tone?: string }[] }) {
  return (
    <div className="grid divide-x divide-line" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it) => (
        <div key={it.label} className="px-2 first:pl-0 last:pr-0 text-center">
          <div className={`text-[20px] leading-7 font-semibold tracking-[-0.3px] tnum ${it.tone ?? 'text-ink'}`}>{it.value}</div>
          <div className="type-caption text-muted">{it.label}</div>
        </div>
      ))}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative w-full sm:w-72 shrink-0">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-faint pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-11 pl-10 pr-4 rounded-full bg-surface shadow-card text-[15px] text-ink placeholder:text-faint outline-none focus:shadow-[0_0_0_2px_#2563EB] transition-shadow select-text"
      />
    </label>
  );
}

export function Chip({ active, label, count, onClick }: { active: boolean; label: string; count?: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer pressable focus-ring ${
        active ? 'bg-ink text-canvas' : 'bg-surface text-body shadow-card hover:text-ink'
      }`}
    >
      {label}
      {count !== undefined && <span className={`tnum ${active ? 'opacity-70' : 'text-faint'}`}>{count}</span>}
    </button>
  );
}
