'use client';

import React from 'react';
import { LoaderCircle } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'success' | 'danger' | 'danger-soft' | 'inverse';
export type ButtonSize = 'lg' | 'md' | 'sm';

// One filled blue button per screen (Apple's single accent). Everything else
// is a neutral fill; success and danger are for the moments that really mean
// "you passed" or "you are leaving" — never decoration.
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-press',
  secondary: 'bg-surface-2 text-ink hover:bg-surface-3',
  ghost: 'bg-transparent text-body hover:bg-surface-2',
  success: 'bg-success text-white hover:brightness-95',
  danger: 'bg-danger text-white hover:brightness-95',
  'danger-soft': 'bg-danger-tint text-danger-text hover:brightness-[0.98]',
  inverse: 'bg-white text-brand hover:bg-white/90',
};

const sizes: Record<ButtonSize, string> = {
  lg: 'h-[52px] px-5 rounded-btn text-base gap-2',
  md: 'h-11 px-4 rounded-xl text-[15px] gap-2',
  sm: 'h-8 px-3 rounded-full text-[13px] gap-1.5',
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'lg',
  block = false,
  loading = false,
  icon,
  trailing,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold select-none whitespace-nowrap pressable focus-ring cursor-pointer disabled:cursor-default disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? <LoaderCircle className="w-[18px] h-[18px] animate-spin" /> : icon}
      {children}
      {trailing}
    </button>
  );
}

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'plain' | 'filled';
  size?: 'md' | 'lg';
}

// 44px minimum — Apple's touch target.
export function IconButton({ label, tone = 'plain', size = 'md', className = '', children, type = 'button', ...rest }: IconButtonProps) {
  const dims = size === 'lg' ? 'w-[52px] h-[52px] rounded-btn' : 'w-11 h-11 rounded-full';
  const fill = tone === 'filled' ? 'bg-surface-2 hover:bg-surface-3 text-ink' : 'text-body hover:bg-surface-2';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`shrink-0 inline-flex items-center justify-center pressable focus-ring cursor-pointer disabled:cursor-default disabled:opacity-35 ${dims} ${fill} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
