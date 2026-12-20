'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTelegram } from '@/context/TelegramContext';
import { useT } from '@/i18n';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  // Accessible name when the title is not plain text.
  label?: string;
  // Shown above the body, beside the close button (e.g. prev/next arrows).
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  // From tablet width up the sheet becomes a centred dialog.
  dialogOnWide?: boolean;
  z?: string;
  // Extra classes on the overlay, e.g. md:hidden for a phone-only sheet.
  className?: string;
}

// A sheet from the bottom on phones (and in Telegram), a dialog on wide
// screens. Sits on the canvas colour so the white cards inside it read as
// cards, with a 28px top radius and the soft sheet shadow.
export function BottomSheet({
  isOpen,
  onClose,
  title,
  label,
  headerExtra,
  footer,
  children,
  dialogOnWide = true,
  z = 'z-[60]',
  className = '',
}: BottomSheetProps) {
  const { haptic } = useTelegram();
  const { t } = useT();

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const close = () => {
    haptic('light');
    onClose();
  };

  // Portalled to <body>: an animated (transformed) ancestor would otherwise
  // become the containing block and trap the fixed overlay inside it.
  return createPortal(
    <div
      className={`fixed inset-0 ${z} flex items-end justify-center ${dialogOnWide ? 'md:items-center md:p-6' : ''} ${className}`}
      role="dialog"
      aria-modal="true"
      aria-label={label ?? (typeof title === 'string' ? title : undefined)}
    >
      <button type="button" aria-label={t('common.close')} tabIndex={-1} onClick={close} className="absolute inset-0 bg-black/50 animate-fade-in cursor-default" />
      <div
        className={`relative w-full max-h-[88dvh] flex flex-col bg-canvas rounded-t-sheet shadow-sheet animate-sheet-up ${
          dialogOnWide ? 'md:max-w-xl md:rounded-sheet md:animate-rise-in' : ''
        }`}
      >
        <div className={`w-10 h-1.5 rounded-full bg-line-strong mx-auto mt-2.5 ${dialogOnWide ? 'md:hidden' : ''}`} />
        <div className="flex items-center gap-2 px-5 pt-2 pb-2 min-h-12">
          <div className="flex-1 min-w-0 type-h2 text-ink">{title}</div>
          {headerExtra}
          <button
            type="button"
            onClick={close}
            aria-label={t('common.close')}
            className="-mr-2 w-10 h-10 rounded-full flex items-center justify-center text-muted hover:bg-surface-2 pressable focus-ring cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer && <div className="px-5 pt-3 border-t border-line safe-bottom">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
