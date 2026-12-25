'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Clapperboard, Headphones, Languages, Send } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Badge, ListGroup, Skeleton } from '@/components/ui/Surface';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api } from '@/services/api';
import { useT } from '@/i18n';
import type { PlanOffer } from '@/types';

const money = (n: number) => Math.round(n).toLocaleString('ru-RU');
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU');

// Telegram opens its own links without leaving for a browser.
function openBot(url: string, isTelegram: boolean) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tg = isTelegram ? (window as any).Telegram?.WebApp : undefined;
  if (tg?.openTelegramLink) tg.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}

// What Premium is, what it costs and the way to buy it, over the screen that
// led here. The bot sells it: it hands out the card, takes the receipt, and
// an admin opens Premium after checking it. Prices come from the server.
export function PremiumSheet() {
  const { premiumOpen: isOpen, closePremium: onClose, explainerAccess, refreshAccess, session, practiceRequest } = useApp();
  const { isTelegram, haptic } = useTelegram();
  const { t } = useT();
  const [offer, setOffer] = useState<PlanOffer | null>(null);
  const [failed, setFailed] = useState(false);
  const [planId, setPlanId] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen || offer) return;
    let live = true;
    api
      .getPlans()
      .then((o) => {
        if (!live) return;
        setOffer(o);
        setFailed(false);
      })
      .catch((err) => {
        console.warn('premium: plans failed', err);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [isOpen, offer]);

  // Premium may have been opened while the learner was away in the bot.
  const wentToBot = useRef(false);
  useEffect(() => {
    const check = () => {
      if (wentToBot.current && document.visibilityState === 'visible') refreshAccess();
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [refreshAccess]);

  const plans = offer?.plans;
  const plan = plans?.find((p) => p.id === planId) ?? plans?.find((p) => p.highlight) ?? plans?.[0];
  const payUrl = offer?.payUrl;
  const onSale = Boolean(payUrl && plan);

  const lead =
    explainerAccess?.state === 'premium'
      ? explainerAccess.premiumUntil
        ? t('premium.leadActive', { date: shortDate(explainerAccess.premiumUntil) })
        : t('premium.leadForever')
      : explainerAccess?.state === 'locked'
        ? t('premium.leadUsed')
        : explainerAccess?.state === 'free' && !explainerAccess.daily
          ? t('premium.leadFree', { n: explainerAccess.freeLeft })
          : t('premium.leadDaily');

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t('premium.title')}
      z="z-[75]"
      footer={
        payUrl && plan ? (
          <div className="flex flex-col gap-2.5">
            <p className="type-caption text-muted text-center">{t(session === 'guest' ? 'premium.botGuest' : 'premium.botHow')}</p>
            <Button
              block
              icon={<Send className="w-[18px] h-[18px]" />}
              onClick={() => {
                haptic('medium');
                wentToBot.current = true;
                openBot(`${payUrl}_${plan.code}`, isTelegram);
              }}
            >
              {t('premium.payBot')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {/* Nothing is on sale: nothing here looks like a pay button. */}
            {offer && <p className="type-caption text-muted text-center">{t('premium.paySoon')}</p>}
            <Button variant="secondary" block onClick={onClose}>
              {practiceRequest ? t('premium.back') : t('common.close')}
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <p className="type-body text-body">{lead}</p>

        <ul className="flex flex-col gap-3">
          {(
            [
              [Clapperboard, 'premium.video'],
              [Headphones, 'premium.audio'],
              [Languages, 'premium.langs'],
            ] as const
          ).map(([Icon, key]) => (
            <li key={key} className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-brand-tint text-brand-text flex items-center justify-center shrink-0">
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <span className="text-[15px] font-medium text-ink leading-snug">{t(key)}</span>
            </li>
          ))}
        </ul>

        {plans ? (
          <div role={onSale ? 'radiogroup' : undefined} aria-label={onSale ? t('premium.choosePlan') : undefined}>
            <ListGroup>
              {plans.map((p) => {
                const chosen = onSale && p.id === plan?.id;
                const body = (
                  <>
                    {onSale && <Radio on={chosen} />}
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center flex-wrap gap-x-2 gap-y-1">
                        <span className="type-title text-ink">{t('premium.days', { n: p.durationDays })}</span>
                        {p.highlight && <Badge tone="brand">{t('premium.recommended')}</Badge>}
                      </span>
                      <span className="block type-caption text-muted tnum">{t('premium.perDay', { price: money(p.priceUzs / p.durationDays) })}</span>
                    </span>
                    <span className="type-title text-ink tnum whitespace-nowrap">{t('premium.price', { price: money(p.priceUzs) })}</span>
                  </>
                );
                const row = 'w-full flex items-center gap-3 px-4 py-3 text-left';
                return onSale ? (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => {
                      haptic('selection');
                      setPlanId(p.id);
                    }}
                    className={`${row} transition-colors hover:bg-surface-2/60 cursor-pointer focus-ring`}
                  >
                    {body}
                  </button>
                ) : (
                  <div key={p.id} className={row}>
                    {body}
                  </div>
                );
              })}
            </ListGroup>
          </div>
        ) : failed ? (
          <p className="type-caption text-muted">{t('premium.plansFailed')}</p>
        ) : (
          <Skeleton className="h-[204px] rounded-card" />
        )}

        <p className="type-caption text-muted">{t('premium.alwaysFree')}</p>
      </div>
    </BottomSheet>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center ${on ? 'bg-brand text-white' : 'border-2 border-line-strong'}`}>
      {on && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
    </span>
  );
}
