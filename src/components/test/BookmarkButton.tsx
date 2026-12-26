'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import { useT } from '@/i18n';

// Saves a question for later, or takes it off. 44px to the finger; the
// negative margins keep it from adding to the height of the line it is on.
export function BookmarkButton({ saved, onToggle, className = '' }: { saved: boolean; onToggle: () => void; className?: string }) {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={saved}
      aria-label={t('saved.action')}
      title={t('saved.action')}
      className={`shrink-0 w-11 h-11 -my-2 -mr-2.5 rounded-full inline-flex items-center justify-center pressable focus-ring cursor-pointer hover:bg-surface-2 ${
        saved ? 'text-brand-text' : 'text-muted'
      } ${className}`}
    >
      <Bookmark className={`w-[22px] h-[22px] ${saved ? 'fill-current' : ''}`} strokeWidth={1.9} />
    </button>
  );
}
