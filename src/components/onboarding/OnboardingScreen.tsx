'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, Brain, Check, ExternalLink, LoaderCircle, Send, Target, TrendingUp } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { htmlLang, useT, type Lang } from '@/i18n';
import { api } from '@/services/api';
import { DEFAULT_DAILY, DEFAULT_WHEN, readGoal, writeGoal, type DailyId, type ExamWhenId } from '@/lib/goal';
import { GoalPicker } from '@/components/learning/GoalPicker';
import { Button } from '@/components/ui/Button';
import { Card, Notice } from '@/components/ui/Surface';
import { useTelegramSignIn } from './useTelegramSignIn';

type Step = 0 | 1 | 2;
const STEPS = 3;

// Each language names itself, so a learner who cannot read the other one
// still finds theirs.
const LANGUAGE_CARDS: { id: Lang; code: string; name: string; native: string }[] = [
  { id: 'uz', code: 'UZ', name: "O'zbekcha", native: "O'zbek tili, lotin yozuvi" },
  { id: 'oz', code: 'ЎЗ', name: 'Ўзбекча', native: 'Ўзбек тили, кирилл ёзуви' },
  { id: 'ru', code: 'RU', name: 'Русский', native: 'Русский язык' },
];

// The browser's front door, before any account exists: the language, the
// goal, then sign-in through Telegram (or a look around as a guest). The goal
// waits on the device and reaches the account right after sign-in. Inside
// Telegram the Mini App signs in by itself and never shows this.
export function OnboardingScreen() {
  const { completeLogin } = useApp();
  const { haptic } = useTelegram();
  const { t, lang, setLanguage } = useT();
  // Someone who already chose a goal here (and signed out, or whose session
  // ran out) goes straight to signing in; Back still reaches the rest.
  const [step, setStep] = useState<Step>(() => (readGoal() ? 2 : 0));
  const [when, setWhen] = useState<ExamWhenId>(() => readGoal()?.when ?? DEFAULT_WHEN);
  const [daily, setDaily] = useState<DailyId>(() => readGoal()?.daily ?? DEFAULT_DAILY);
  const signIn = useTelegramSignIn(completeLogin);

  const go = (next: Step) => {
    haptic('light');
    setStep(next);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  };

  const back = () => {
    if (step === 2 && signIn.stage !== 'choose') {
      signIn.cancel();
      return;
    }
    if (step > 0) go((step - 1) as Step);
  };

  const guest = () => {
    api.continueAsGuest();
    completeLogin();
  };

  return (
    <div className="min-h-dvh bg-canvas flex flex-col">
      <header className="w-full max-w-md mx-auto px-3 safe-top">
        <div className="h-14 grid grid-cols-[44px_1fr_44px] items-center">
          {step > 0 ? (
            <button
              type="button"
              onClick={back}
              aria-label={t('common.back')}
              title={t('common.back')}
              className="w-11 h-11 rounded-full flex items-center justify-center text-body hover:bg-surface-2 pressable focus-ring cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <span />
          )}
          <StepDots step={step} label={t('onb.step', { n: step + 1, total: STEPS })} />
          <span />
        </div>
      </header>

      <main key={step} className="flex-1 w-full max-w-md mx-auto px-5 pt-4 pb-10 flex flex-col justify-center gap-8 animate-rise-in">
        {step === 0 && (
          <>
            <div className="flex flex-col items-center text-center gap-4">
              <BrandIcon />
              <div>
                <h1 className="type-display text-ink">{t('onb.langTitle')}</h1>
                <p className="type-body text-muted mt-2">{t('onb.langWelcome')}</p>
              </div>
            </div>
            <div className="flex flex-col gap-3" role="radiogroup" aria-label={t('onb.langTitle')}>
              {LANGUAGE_CARDS.map((c) => {
                const active = lang === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    lang={htmlLang(c.id)}
                    onClick={() => {
                      haptic('selection');
                      setLanguage(c.id);
                    }}
                    className={`w-full min-h-[76px] px-4 py-3.5 rounded-card flex items-center gap-4 text-left pressable focus-ring cursor-pointer transition-colors ${
                      active ? 'bg-brand-tint shadow-[inset_0_0_0_2px_#2563EB]' : 'bg-surface shadow-card hover:shadow-float'
                    }`}
                  >
                    <span
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-[14px] font-bold tracking-[0.02em] ${
                        active ? 'bg-brand text-white' : 'bg-surface-2 text-ink'
                      }`}
                    >
                      {c.code}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block type-title text-ink">{c.name}</span>
                      <span className="block type-caption text-muted mt-0.5">{c.native}</span>
                    </span>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        active ? 'bg-brand text-white' : 'shadow-[inset_0_0_0_1.5px_var(--line-strong)]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
            <Button
              block
              trailing={<ArrowRight className="w-5 h-5" />}
              onClick={() => {
                // Continuing confirms the preselected language too.
                setLanguage(lang);
                go(1);
              }}
            >
              {t('common.continue')}
            </Button>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <h1 className="type-display text-ink">{t('goal.title')}</h1>
              <p className="type-body text-muted mt-1">{t('goal.subtitle')}</p>
            </div>
            <div className="flex flex-col gap-4">
              <GoalPicker when={when} daily={daily} onWhen={setWhen} onDaily={setDaily} />
            </div>
            <Button
              block
              trailing={<ArrowRight className="w-5 h-5" />}
              onClick={() => {
                writeGoal({ when, daily, saved: false });
                go(2);
              }}
            >
              {t('common.continue')}
            </Button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="flex flex-col items-center text-center gap-4">
              <BrandIcon />
              <div>
                <h1 className="type-display text-ink">{t('login.title')}</h1>
                <p className="type-body text-muted mt-2">{t('login.subtitle')}</p>
              </div>
            </div>

            {signIn.stage === 'choose' && (
              <>
                <Card className="flex flex-col gap-4">
                  <Point icon={Target}>{t('login.point1')}</Point>
                  <Point icon={Brain}>{t('login.point2')}</Point>
                  <Point icon={TrendingUp}>{t('login.point3')}</Point>
                </Card>
                <div className="flex flex-col items-center gap-3">
                  <Button block icon={<Send className="w-[18px] h-[18px]" />} onClick={signIn.start}>
                    {t('login.telegram')}
                  </Button>
                  <button
                    type="button"
                    onClick={guest}
                    className="h-10 px-3 rounded-full type-caption font-semibold text-muted hover:text-ink hover:bg-surface-2 cursor-pointer focus-ring"
                  >
                    {t('login.guest')}
                  </button>
                  <p className="-mt-2 type-caption text-faint text-center">{t('login.guestNote')}</p>
                </div>
              </>
            )}

            {signIn.stage === 'waiting' && (
              <Card float className="flex flex-col items-center text-center gap-5 !p-6">
                {!signIn.link ? (
                  <LoaderCircle className="w-8 h-8 animate-spin text-brand" />
                ) : signIn.phone ? (
                  <>
                    <span className="w-14 h-14 rounded-full bg-brand-tint text-brand-text flex items-center justify-center">
                      <Send className="w-7 h-7" />
                    </span>
                    <div>
                      <h2 className="type-h2 text-ink">{t('login.confirmTitle')}</h2>
                      <p className="type-body text-muted mt-1">{t('login.confirmText')}</p>
                    </div>
                    <Button
                      block
                      icon={<ExternalLink className="w-[18px] h-[18px]" />}
                      onClick={() => (window.location.href = signIn.link!.url)}
                    >
                      {t('login.openTelegram')}
                    </Button>
                  </>
                ) : (
                  <>
                    {signIn.qr && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={signIn.qr} alt={t('login.qrAlt')} width={220} height={220} className="rounded-xl" />
                    )}
                    <ol className="type-body text-body text-left flex flex-col gap-1.5 self-stretch">
                      <li>{t('login.step1')}</li>
                      <li>{t('login.step2')}</li>
                      <li>{t('login.step3')}</li>
                    </ol>
                    <a
                      href={signIn.link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="type-caption font-semibold text-brand-text hover:underline focus-ring rounded"
                    >
                      {t('login.desktop')}
                    </a>
                  </>
                )}
                {signIn.link && (
                  <span className="flex items-center gap-2 type-caption text-muted">
                    <LoaderCircle className="w-4 h-4 animate-spin" /> {t('login.waiting')}
                  </span>
                )}
              </Card>
            )}

            {(signIn.stage === 'expired' || signIn.stage === 'rejected' || signIn.stage === 'error') && (
              <Notice action={t('login.again')} onAction={signIn.start}>
                {signIn.stage === 'expired' ? t('login.expired') : signIn.stage === 'rejected' ? t('login.rejected') : t('login.error')}
              </Notice>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// Three dots, the current one drawn out into a pill.
function StepDots({ step, label }: { step: Step; label: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5" role="img" aria-label={label} title={label}>
      {Array.from({ length: STEPS }).map((_, i) => (
        <span
          key={i}
          className={`h-1.5 rounded-full transition-all duration-300 ease-out-soft ${
            i === step ? 'w-6 bg-brand' : i < step ? 'w-1.5 bg-brand' : 'w-1.5 bg-surface-3'
          }`}
        />
      ))}
    </div>
  );
}

function BrandIcon() {
  return (
    <span className="relative w-16 h-16 rounded-[20px] overflow-hidden shadow-float">
      <Image src="/brand/app-icon.png" alt="Avtofast" fill sizes="64px" className="object-cover" priority />
    </span>
  );
}

function Point({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 type-body text-body">
      <span className="w-8 h-8 rounded-full bg-surface-2 text-ink flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      {children}
    </div>
  );
}
