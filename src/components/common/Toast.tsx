'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';

export function Toast() {
  const { toastMessage } = useApp();

  if (!toastMessage) return null;

  return (
    <div className="fixed top-3 inset-x-0 z-[80] flex justify-center px-4 pointer-events-none safe-top" role="status" aria-live="polite">
      <div className="max-w-md px-4 py-2.5 rounded-full bg-ink text-canvas text-[14px] font-medium shadow-float animate-rise-in">
        {toastMessage}
      </div>
    </div>
  );
}
