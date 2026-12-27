'use client';

import React from 'react';
import Image from 'next/image';
import { Flame, Moon, Sun, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { NAV_ITEMS } from './BottomNavigation';
import { useT } from '@/i18n';

export function Header() {
  const { activeTab, setActiveTab, dashboard, isDarkMode, toggleDarkMode, showToast } = useApp();
  const { user } = useTelegram();
  const { t } = useT();
  const streak = dashboard?.streakDays ?? 0;

  return (
    <header className="sticky top-0 z-40 frost border-b border-line safe-top">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-14 sm:h-16">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-ring rounded-xl"
            aria-label={t('header.homeAria')}
          >
            <span className="relative w-8 h-8">
              <Image src="/brand/icon.png" alt="" fill sizes="32px" className="object-cover" priority />
            </span>
            <span className="text-[19px] font-bold tracking-[-0.6px] text-ink">
              Avto<span className="text-brand-text">fast</span>
            </span>
          </button>

          {/* Tablet and desktop: the tabs live here instead of the bottom bar.
              A tablet has room for the words alone: Russian ones are long. */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-surface-2" aria-label={t('nav.aria')}>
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
                  className={`flex items-center gap-2 h-9 px-2.5 lg:px-4 rounded-full text-[14px] font-semibold whitespace-nowrap transition-colors cursor-pointer focus-ring ${
                    active ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Icon className={`hidden lg:block w-4 h-4 ${active ? 'text-brand-text' : ''}`} strokeWidth={active ? 2.3 : 2} />
                  {t(item.label)}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() =>
                showToast(streak > 0 ? t('header.streakToast', { n: streak }) : t('header.streakStart'))
              }
              className="flex items-center gap-1 h-9 pl-2.5 pr-3 rounded-full bg-surface shadow-card pressable focus-ring cursor-pointer"
              aria-label={t('header.streakAria', { n: streak })}
            >
              <Flame className={`w-4 h-4 ${streak > 0 ? 'text-streak fill-streak' : 'text-faint'}`} />
              <span className="text-[14px] font-semibold text-ink tnum">{streak}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? t('header.lightMode') : t('header.darkMode')}
              title={isDarkMode ? t('header.lightMode') : t('header.darkMode')}
              className="w-9 h-9 rounded-full flex items-center justify-center text-body hover:bg-surface-2 pressable focus-ring cursor-pointer"
            >
              {isDarkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {/* On a tablet the menu's own "Profil" is enough. */}
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label={t('nav.profile')}
              className="w-9 h-9 rounded-full bg-brand text-white text-[14px] font-semibold flex md:max-lg:hidden items-center justify-center pressable focus-ring cursor-pointer"
            >
              {user?.first_name ? user.first_name[0].toUpperCase() : <User className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
