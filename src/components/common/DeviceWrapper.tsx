'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';

export function DeviceWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col selection:bg-brand selection:text-white">
      <div className="w-full min-h-screen flex flex-col">{children}</div>
    </div>
  );
}

// The common page frame under the header: gutters, reading width, and room
// for what lies over its end: the tab bar on phones, a test left halfway.
export function Page({ children, width = 'max-w-5xl', className = '' }: { children: React.ReactNode; width?: string; className?: string }) {
  const { unfinished } = useApp();
  return (
    <div className={`w-full ${width} mx-auto flex flex-col gap-7 ${unfinished?.test ? 'pb-48 md:pb-28' : 'pb-28 md:pb-14'} pt-5 sm:pt-8 px-4 sm:px-6 lg:px-8 animate-rise-in ${className}`}>
      {children}
    </div>
  );
}
