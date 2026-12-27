'use client';

import React, { useState } from 'react';
import { Brain, Check, CircleCheck, CircleQuestionMark, Compass, Crown, Flame, Languages, LogOut, Moon, Send, Snowflake, Star, Target, Trophy, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useSignDrillStats } from '@/hooks/useSignDrillStats';
import { HelpView } from '@/components/screens/HelpView';
import { Page } from '@/components/common/DeviceWrapper';
import { Badge, BigStat, Card, IconTile, ListGroup, ProgressBar, Row, SectionHeader, StatStrip } from '@/components/ui/Surface';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { shortDate } from '@/components/premium/PremiumSheet';
import { setSnow, useSnow } from '@/lib/snow';
import { setTour } from '@/lib/tour';
import { htmlLang, LANGS, LANGUAGE_NAMES, useT } from '@/i18n';

function CreditLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 focus-ring rounded">
      {children}
    </a>
  );
}

// The state of a row that turns something on or off; the row takes the tap.
function Switch({ on }: { on: boolean }) {
  return (
    <span
      role="switch"
      aria-checked={on}
      className={`w-[51px] h-[31px] rounded-full p-0.5 transition-colors duration-200 shrink-0 ${on ? 'bg-success' : 'bg-surface-3'}`}
    >
      <span
        className={`block w-[27px] h-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-transform duration-200 ease-out-soft ${
          on ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </span>
  );
}

export function ProfileScreen() {
  const { dashboard, isDarkMode, toggleDarkMode, startSignDrill, startPractice, showToast, session, logout, changeLanguage, explainerAccess, openPremium, setActiveTab, helpOpen, openHelp, closeHelp } = useApp();
  const { user, isTelegram, haptic } = useTelegram();
  const snow = useSnow();
  const { t, lang } = useT();
  const [langOpen, setLangOpen] = useState(false);
  const signs = useSignDrillStats();
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || t('profile.defaultName');
  const score = dashboard?.readinessScore ?? 0;

  if (helpOpen) return <HelpView onBack={closeHelp} />;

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
            {dashboard && (
              <Badge tone="brand" icon={<Star className="w-3 h-3 fill-current" />}>
                {t('profile.level', { level: dashboard.level, xp: dashboard.xp })}
              </Badge>
            )}
            {isTelegram ? (
              <Badge>Telegram</Badge>
            ) : session === 'web' ? (
              <Badge>{t('profile.browser')}</Badge>
            ) : session === 'guest' ? (
              <Badge tone="warning">{t('profile.guest')}</Badge>
            ) : null}
          </div>
        </div>
      </div>

      {/* Readiness — the one number that matters */}
      <Card float className="flex flex-col gap-5 !p-5 sm:!p-6">
        <BigStat
          label={t('learn.readiness')}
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
          caption={score >= 90 ? t('profile.readyCaption') : t('profile.notReadyCaption')}
        />
        <ProgressBar value={score} tone={score >= 90 ? 'success' : 'brand'} />
        <div className="pt-4 border-t border-line">
          <StatStrip
            items={[
              { label: t('stat.accuracy'), value: dashboard ? `${dashboard.accuracyPercent}%` : '—' },
              {
                label: t('stat.streak'),
                value: (
                  <span className="inline-flex items-center gap-1">
                    <Flame className={`w-[18px] h-[18px] ${dashboard?.streakDays ? 'text-streak fill-streak' : 'text-faint'}`} />
                    {dashboard?.streakDays ?? 0}
                  </span>
                ),
              },
              { label: t('stat.exams'), value: dashboard?.completedMockExams ?? '—' },
            ]}
          />
        </div>
      </Card>

      <ListGroup>
        <Row
          leading={<IconTile icon={Crown} color="#D97706" />}
          title={t('premium.title')}
          subtitle={
            explainerAccess?.state === 'premium'
              ? explainerAccess.premiumUntil
                ? t('premium.rowActive', { date: shortDate(explainerAccess.premiumUntil) })
                : t('premium.rowForever')
              : explainerAccess?.state === 'free'
                ? explainerAccess.daily
                  ? t('explainer.freeDaily')
                  : t('explainer.freeLeft', { n: explainerAccess.freeLeft })
                : t('premium.rowLocked')
          }
          chevron
          onClick={openPremium}
        />
      </ListGroup>

      {/* Learning */}
      <section>
        <SectionHeader title={t('profile.learning')} />
        <ListGroup>
          <Row
            leading={<IconTile icon={Brain} color="#2563EB" />}
            title={t('signs.title')}
            subtitle={signs ? t('profile.signsLearned', { learned: signs.learned, total: signs.total }) : t('common.loading')}
            trailing={signs && signs.due > 0 ? <Badge tone="warning">{t('unit.reviewsShort', { n: signs.due })}</Badge> : undefined}
            chevron
            onClick={() => startSignDrill()}
          />
          <Row
            leading={<IconTile icon={Target} color="#DC2626" />}
            title={t('profile.mistakes')}
            subtitle={dashboard?.dueMistakeCount ? t('profile.mistakesWaiting', { n: dashboard.dueMistakeCount }) : t('profile.noMistakes')}
            chevron
            onClick={() =>
              dashboard?.dueMistakeCount
                ? startPractice({ kind: 'mistakes' })
                : showToast(t('profile.mistakesToast'))
            }
          />
          <Row
            leading={<IconTile icon={dashboard && dashboard.dailyGoal.completed >= dashboard.dailyGoal.target ? CircleCheck : Trophy} color="#16A34A" />}
            title={t('profile.dailyGoal')}
            subtitle={dashboard ? t('profile.dailyGoalText', { n: dashboard.dailyGoal.target }) : '—'}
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
        <SectionHeader title={t('profile.settings')} />
        <ListGroup>
          <Row
            leading={<IconTile icon={Languages} />}
            title={t('profile.language')}
            subtitle={LANGUAGE_NAMES[lang]}
            chevron
            onClick={() => setLangOpen(true)}
          />
          <Row
            leading={<IconTile icon={Moon} />}
            title={t('profile.darkMode')}
            subtitle={isDarkMode ? t('profile.on') : t('profile.off')}
            onClick={toggleDarkMode}
            trailing={<Switch on={isDarkMode} />}
          />
          {snow.winter && (
            <Row
              leading={<IconTile icon={Snowflake} />}
              title={t('profile.snow')}
              subtitle={snow.on ? t('profile.on') : t('profile.off')}
              onClick={() => {
                haptic('light');
                setSnow(!snow.on);
              }}
              trailing={<Switch on={snow.on} />}
            />
          )}
          <Row
            leading={<IconTile icon={Compass} />}
            title={t('profile.tour')}
            subtitle={t('profile.tourText')}
            chevron
            onClick={() => {
              setActiveTab('home');
              setTour('replay');
            }}
          />
        </ListGroup>
      </section>

      {/* Help */}
      <section>
        <SectionHeader title={t('help.title')} />
        <ListGroup>
          <Row
            leading={<IconTile icon={CircleQuestionMark} color="#2563EB" />}
            title={t('help.row')}
            subtitle={t('help.rowText')}
            chevron
            onClick={openHelp}
          />
        </ListGroup>
      </section>

      {/* Browser sessions: how you are signed in, and the way out */}
      {!isTelegram && session && (
        <section>
          <SectionHeader title={t('profile.account')} />
          <ListGroup>
            {session === 'guest' ? (
              <Row
                leading={<IconTile icon={Send} color="#2563EB" />}
                title={t('profile.signIn')}
                subtitle={t('profile.signInText')}
                chevron
                onClick={logout}
              />
            ) : (
              <Row
                leading={<IconTile icon={LogOut} color="#DC2626" />}
                title={t('profile.logout')}
                subtitle={t('profile.logoutText')}
                onClick={logout}
              />
            )}
          </ListGroup>
        </section>
      )}

      {/* The car in the filmed explanations is CC BY: its author has to be named. */}
      <p className="px-1 type-caption text-muted">
        {t('profile.carModel')}:{' '}
        <CreditLink href="https://sketchfab.com/3d-models/chevrolet-cobalt-ltz-6bbacfcb4c224acda978f5ee74554b58">Chevrolet Cobalt LTZ</CreditLink>,{' '}
        <CreditLink href="https://sketchfab.com/uzbek_supra">uzb_rx7</CreditLink>,{' '}
        <CreditLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</CreditLink>
      </p>

      <BottomSheet isOpen={langOpen} onClose={() => setLangOpen(false)} title={t('profile.languageSheet')}>
        <div className="flex flex-col gap-3">
          <ListGroup>
            {LANGS.map((l) => (
              <Row
                key={l}
                title={<span lang={htmlLang(l)}>{LANGUAGE_NAMES[l]}</span>}
                trailing={
                  l === lang ? (
                    <span className="w-6 h-6 rounded-full bg-brand text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" strokeWidth={3} />
                    </span>
                  ) : undefined
                }
                onClick={() => {
                  setLangOpen(false);
                  changeLanguage(l);
                }}
              />
            ))}
          </ListGroup>
          <p className="type-caption text-muted px-1">{t('profile.languageHint')}</p>
        </div>
      </BottomSheet>
    </Page>
  );
}
