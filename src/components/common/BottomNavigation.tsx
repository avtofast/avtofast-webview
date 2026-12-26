'use client';

import React from 'react';
import { Home, BookOpen, Bot, FileCheck, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { TabType } from '@/types';
import { useT, type MessageKey } from '@/i18n';

export const NAV_ITEMS: { id: TabType; label: MessageKey; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'home', label: 'nav.home', icon: Home },
  { id: 'topics', label: 'nav.study', icon: BookOpen },
  { id: 'ai', label: 'nav.ai', icon: Bot },
  { id: 'exam', label: 'nav.exam', icon: FileCheck },
  { id: 'profile', label: 'nav.profile', icon: User },
];

// Frosted tab bar (Apple). The active tab gets a soft pill behind its icon
// (Material 3) and the brand colour — the only blue in the bar.
export function BottomNavigation() {
  const { activeTab, setActiveTab } = useApp();
  const { t } = useT();

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 frost border-t border-line safe-bottom" aria-label={t('nav.aria')}>
      <div className="flex items-stretch justify-around h-[60px] px-1">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              data-tour={item.id}
              aria-current={active ? 'page' : undefined}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none focus-ring rounded-xl ${
                active ? 'text-brand-text' : 'text-muted hover:text-ink'
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-14 h-7 rounded-full transition-colors duration-200 ${
                  active ? 'bg-brand-tint' : ''
                }`}
              >
                <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.3 : 1.8} />
                {item.id === 'ai' && <span className="absolute top-0.5 right-3 w-1.5 h-1.5 rounded-full bg-warning" aria-hidden />}
              </span>
              <span
                className={`max-w-full px-0.5 truncate text-[11px] leading-4 tracking-[-0.1px] ${active ? 'font-semibold' : 'font-medium'}`}
              >
                {t(item.label)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
