'use client';

import React from 'react';
import { Brain, CircleCheck, Flame, Moon, Star, Target, Trophy, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useSignDrillStats } from '@/hooks/useSignDrillStats';
import { Page } from '@/components/common/DeviceWrapper';
import { Badge, BigStat, Card, IconTile, ListGroup, ProgressBar, Row, SectionHeader, StatStrip } from '@/components/ui/Surface';

export function ProfileScreen() {
  const { dashboard, isDarkMode, toggleDarkMode, startSignDrill, startPractice, showToast } = useApp();
  const { user, isTelegram } = useTelegram();
  const signs = useSignDrillStats();
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || "Avtofast o'quvchisi";
  const score = dashboard?.readinessScore ?? 0;

  return (
    <Page width="max-w-2xl">
      {/* Identity */}
      <div className="flex items-center gap-4">
        <span className="w-16 h-16 rounded-full bg-brand text-white text-[26px] font-semibold flex items-center justify-center shrink-0">
          {user?.first_name ? user.first_name[0].toUpperCase() : <User className="w-7 h-7" />}
        </span>
        <div className="min-w-0">
          <h1 className="type-h1 text-ink truncate">{name}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            {user?.username && <span className="type-caption text-muted">@{user.username}</span>}
            {dashboard && <Badge tone="brand" icon={<Star className="w-3 h-3 fill-current" />}>{dashboard.level}-daraja · {dashboard.xp} XP</Badge>}
            {isTelegram && <Badge>Telegram</Badge>}
          </div>
        </div>
      </div>

      {/* Readiness — the one number that matters */}
      <Card float className="flex flex-col gap-5 !p-5 sm:!p-6">
        <BigStat
          label="Imtihonga tayyorlik"
          value={
            dashboard ? (
              <>
                {score}
                <span className="text-[32px] text-muted tracking-[-0.02em]">%</span>
              </>
            ) : (
              '—'
            )
          }
          caption={score >= 90 ? 'Haqiqiy imtihonga tayyorsiz' : "Mavzularni tugatib, 3 ta sinov imtihonini topshiring"}
        />
        <ProgressBar value={score} tone={score >= 90 ? 'success' : 'brand'} />
        <div className="pt-4 border-t border-line">
          <StatStrip
            items={[
              { label: 'Aniqlik', value: dashboard ? `${dashboard.accuracyPercent}%` : '—' },
              {
                label: 'Seriya',
                value: (
                  <span className="inline-flex items-center gap-1">
                    <Flame className={`w-[18px] h-[18px] ${dashboard?.streakDays ? 'text-streak fill-streak' : 'text-faint'}`} />
                    {dashboard?.streakDays ?? 0}
                  </span>
                ),
              },
              { label: 'Imtihonlar', value: dashboard?.completedMockExams ?? '—' },
            ]}
          />
        </div>
      </Card>

      {/* Learning */}
      <section>
        <SectionHeader title="O'rganish" />
        <ListGroup>
          <Row
            leading={<IconTile icon={Brain} color="#2563EB" />}
            title="Yo'l belgilari"
            subtitle={signs ? `${signs.learned} / ${signs.total} ta belgi o'rganildi` : 'Yuklanmoqda…'}
            trailing={signs && signs.due > 0 ? <Badge tone="warning">{signs.due} takrorlash</Badge> : undefined}
            chevron
            onClick={() => startSignDrill()}
          />
          <Row
            leading={<IconTile icon={Target} color="#DC2626" />}
            title="Xatolarni takrorlash"
            subtitle={dashboard?.dueMistakeCount ? `${dashboard.dueMistakeCount} ta savol kutmoqda` : "Hozircha takrorlanadigan xato yo'q"}
            chevron
            onClick={() =>
              dashboard?.dueMistakeCount
                ? startPractice({ kind: 'mistakes' })
                : showToast("Xato qilingan savollar ertasi kuni shu yerda paydo bo'ladi.")
            }
          />
          <Row
            leading={<IconTile icon={dashboard && dashboard.dailyGoal.completed >= dashboard.dailyGoal.target ? CircleCheck : Trophy} color="#16A34A" />}
            title="Bugungi maqsad"
            subtitle={dashboard ? `${dashboard.dailyGoal.target} ta savol ishlash` : '—'}
            trailing={
              dashboard ? (
                <span className="type-title text-ink tnum shrink-0">
                  {dashboard.dailyGoal.completed}
                  <span className="text-muted">/{dashboard.dailyGoal.target}</span>
                </span>
              ) : undefined
            }
          />
        </ListGroup>
      </section>

      {/* Settings */}
      <section>
        <SectionHeader title="Sozlamalar" />
        <ListGroup>
          <Row
            leading={<IconTile icon={Moon} />}
            title="Tungi rejim"
            subtitle={isDarkMode ? 'Yoqilgan' : "O'chirilgan"}
            onClick={toggleDarkMode}
            trailing={
              <span
                role="switch"
                aria-checked={isDarkMode}
                className={`w-[51px] h-[31px] rounded-full p-0.5 transition-colors duration-200 shrink-0 ${isDarkMode ? 'bg-success' : 'bg-surface-3'}`}
              >
                <span
                  className={`block w-[27px] h-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-transform duration-200 ease-out-soft ${
                    isDarkMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            }
          />
        </ListGroup>
      </section>
    </Page>
  );
}
