'use client';

import React from 'react';
import Image from 'next/image';
import { Flame, Moon, Sun, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { NAV_ITEMS } from './BottomNavigation';

export function Header() {
  const { activeTab, setActiveTab, dashboard, isDarkMode, toggleDarkMode, showToast } = useApp();
  const { user } = useTelegram();
  const streak = dashboard?.streakDays ?? 0;

  return (
    <header className="sticky top-0 z-40 frost border-b border-line safe-top">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-14 sm:h-16">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-ring rounded-xl"
            aria-label="Avtofast — bosh sahifa"
          >
            <span className="relative w-8 h-8 rounded-[10px] overflow-hidden">
              <Image src="/brand/app-icon.png" alt="" fill sizes="32px" className="object-cover" priority />
            </span>
            <span className="text-[19px] font-bold tracking-[-0.6px] text-ink">
              Avto<span className="text-brand-text">fast</span>
            </span>
          </button>

          {/* Tablet and desktop: the tabs live here instead of the bottom bar. */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-surface-2" aria-label="Asosiy menyu">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2 h-9 px-3.5 lg:px-4 rounded-full text-[14px] font-semibold transition-colors cursor-pointer focus-ring ${
                    active ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-brand-text' : ''}`} strokeWidth={active ? 2.3 : 2} />
                  {item.label}
                  {item.id === 'ai' && <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-label="tez kunda" />}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() =>
                showToast(streak > 0 ? `${streak} kun ketma-ket shug'ullanyapsiz!` : 'Bugun bitta test ishlab, seriyani boshlang!')
              }
              className="flex items-center gap-1 h-9 pl-2.5 pr-3 rounded-full bg-surface shadow-card pressable focus-ring cursor-pointer"
              aria-label={`Seriya: ${streak} kun`}
            >
              <Flame className={`w-4 h-4 ${streak > 0 ? 'text-streak fill-streak' : 'text-faint'}`} />
              <span className="text-[14px] font-semibold text-ink tnum">{streak}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? 'Kunduzgi rejim' : 'Tungi rejim'}
              title={isDarkMode ? 'Kunduzgi rejim' : 'Tungi rejim'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-body hover:bg-surface-2 pressable focus-ring cursor-pointer"
            >
              {isDarkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Profil"
              className="w-9 h-9 rounded-full bg-brand text-white text-[14px] font-semibold flex items-center justify-center pressable focus-ring cursor-pointer"
            >
              {user?.first_name ? user.first_name[0].toUpperCase() : <User className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
