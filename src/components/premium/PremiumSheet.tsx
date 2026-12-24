'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CircleCheck, CircleX, Clapperboard, Headphones, Languages, LoaderCircle, Send } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Badge, ListGroup, Skeleton } from '@/components/ui/Surface';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api } from '@/services/api';
import { useT } from '@/i18n';
import { openPaymentPage, PROVIDERS, savePayment, storedPayment, takeReturnedPayment, type PendingPayment } from '@/lib/payment';
import type { PayProvider, PaymentStatus, PlanOffer } from '@/types';

const money = (n: number) => Math.round(n).toLocaleString('ru-RU');
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU');

const POLL_MS = 4000;

// What Premium is, what it costs and the way to buy it, over the screen that
// led here. Prices and ways to pay come from the server. The money is taken on
// the gateway's own page: no card number is ever typed into this app.
export function PremiumSheet() {
  const { premiumOpen: isOpen, openPremium, closePremium: onClose, explainerAccess, refreshAccess, session, logout, practiceRequest } = useApp();
  const { isTelegram, haptic } = useTelegram();
  const { t } = useT();
  const [offer, setOffer] = useState<PlanOffer | null>(null);
  const [failed, setFailed] = useState(false);
  const [planId, setPlanId] = useState<number | null>(null);
  const [provider, setProvider] = useState<PayProvider | null>(null);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  // The payment in progress, and how it ended.
  const [payment, setPayment] = useState<PendingPayment | null>(null);
  const [outcome, setOutcome] = useState<Exclude<PaymentStatus, 'pending'> | null>(null);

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

  const settle = useCallback(
    (status: PaymentStatus) => {
      if (status === 'pending') return;
      savePayment(null);
      setPayment(null);
      setOutcome(status);
      if (status === 'paid') {
        haptic('success');
        refreshAccess();
      }
    },
    [haptic, refreshAccess],
  );

  // Coming back: from the payment page, or to an app that was closed while
  // the money was on its way.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !session) return;
    resumed.current = true;
    const returned = takeReturnedPayment();
    const stored = storedPayment();
    const p = returned && returned !== stored?.id ? { id: returned, at: Date.now() } : stored;
    if (!p) return;
    savePayment(p);
    // Opening on mount, from the address or the device: an external input.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPayment(p);
    if (returned) return openPremium();
    api
      .getPayment(p.id)
      .then((r) => {
        settle(r.status);
        if (r.status === 'paid') openPremium();
      })
      .catch((err) => console.warn('premium: payment check failed', err));
  }, [session, openPremium, settle]);

  // While a payment is on its way, ask how it went: every few seconds with
  // the sheet open, and each time the learner returns to the app.
  const waitingId = payment?.id;
  useEffect(() => {
    if (!waitingId) return;
    let live = true;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      api
        .getPayment(waitingId)
        .then((r) => live && settle(r.status))
        .catch((err) => console.warn('premium: payment check failed', err));
    };
    const timer = isOpen ? setInterval(ask, POLL_MS) : undefined;
    if (isOpen) ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', ask);
    };
  }, [waitingId, isOpen, settle]);

  const plans = offer?.plans;
  const plan = plans?.find((p) => p.id === planId) ?? plans?.find((p) => p.highlight) ?? plans?.[0];
  const providers = offer?.providers ?? [];
  const way = provider ?? providers[0];
  const onSale = providers.length > 0 && Boolean(plan);
  const isGuest = session === 'guest';

  const pay = async () => {
    if (!plan || !way || starting) return;
    haptic('medium');
    setStarting(true);
    setStartFailed(false);
    try {
      const r = await api.startPayment(plan.id, way);
      const p = { id: r.id, url: r.checkoutUrl, at: Date.now() };
      savePayment(p);
      setPayment(p);
      openPaymentPage(r.checkoutUrl, isTelegram);
    } catch (err) {
      console.warn('premium: payment failed to start', err);
      setStartFailed(true);
    } finally {
      setStarting(false);
    }
  };

  const chooseAgain = () => {
    savePayment(null);
    setPayment(null);
    setOutcome(null);
  };

  const close = useCallback(() => {
    setOutcome(null);
    setStartFailed(false);
    onClose();
  }, [onClose]);

  if (payment || outcome) {
    const view = {
      waiting: { icon: <LoaderCircle className="w-8 h-8 animate-spin" />, tone: 'bg-brand-tint text-brand-text', title: t('premium.waitTitle'), text: t('premium.waitText') },
      paid: {
        icon: <CircleCheck className="w-8 h-8" />,
        tone: 'bg-success-tint text-success-text',
        title: t('premium.paidTitle'),
        text: explainerAccess?.premiumUntil ? t('premium.paidText', { date: shortDate(explainerAccess.premiumUntil) }) : t('premium.paidTextShort'),
      },
      cancelled: { icon: <CircleX className="w-8 h-8" />, tone: 'bg-danger-tint text-danger-text', title: t('premium.cancelledTitle'), text: t('premium.cancelledText') },
      refunded: { icon: <CircleX className="w-8 h-8" />, tone: 'bg-danger-tint text-danger-text', title: t('premium.cancelledTitle'), text: t('premium.refundedText') },
    }[outcome ?? 'waiting'];
    const url = payment?.url;
    return (
      <BottomSheet
        isOpen={isOpen}
        onClose={close}
        title={t('premium.title')}
        z="z-[75]"
        footer={
          <div className="flex flex-col gap-2.5">
            {outcome === 'paid' ? (
              <Button block onClick={close}>
                {t('common.continue')}
              </Button>
            ) : (
              <>
                {url && (
                  <Button block onClick={() => openPaymentPage(url, isTelegram)}>
                    {t('premium.openPage')}
                  </Button>
                )}
                <Button variant="secondary" block onClick={chooseAgain}>
                  {t('premium.chooseAgain')}
                </Button>
              </>
            )}
          </div>
        }
      >
        <div className="flex flex-col items-center text-center gap-3 py-6" role="status" aria-live="polite">
          <span className={`w-16 h-16 rounded-full flex items-center justify-center ${view.tone}`}>{view.icon}</span>
          <h3 className="type-h2 text-ink">{view.title}</h3>
          <p className="type-body text-body max-w-sm">{view.text}</p>
        </div>
      </BottomSheet>
    );
  }

  const lead =
    explainerAccess?.state === 'premium'
      ? explainerAccess.premiumUntil
        ? t('premium.leadActive', { date: shortDate(explainerAccess.premiumUntil) })
        : t('premium.leadForever')
      : explainerAccess?.state === 'trial'
        ? t('premium.leadTrial', { date: shortDate(explainerAccess.trialEndsAt) })
        : t('premium.lead');

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      title={t('premium.title')}
      z="z-[75]"
      footer={
        onSale && plan ? (
          <div className="flex flex-col gap-2.5">
            {isGuest ? (
              <>
                <p className="type-caption text-muted text-center">{t('premium.guest')}</p>
                <Button
                  block
                  icon={<Send className="w-[18px] h-[18px]" />}
                  onClick={() => {
                    close();
                    logout();
                  }}
                >
                  {t('profile.signIn')}
                </Button>
              </>
            ) : (
              <>
                <p className={`type-caption text-center ${startFailed ? 'text-danger-text' : 'text-muted'}`} role={startFailed ? 'alert' : undefined}>
                  {startFailed ? t('premium.startFailed') : t('premium.once')}
                </p>
                <Button block loading={starting} onClick={pay}>
                  {t('premium.pay', { price: money(plan.priceUzs) })}
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {/* Nothing is on sale: nothing here looks like a pay button. */}
            {offer && <p className="type-caption text-muted text-center">{t('premium.paySoon')}</p>}
            <Button variant="secondary" block onClick={close}>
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

        {onSale && !isGuest && (
          <div className="flex flex-col gap-2">
            <span className="type-caption text-muted px-1">{t('premium.chooseWay')}</span>
            <div role="radiogroup" aria-label={t('premium.chooseWay')} className="flex gap-2">
              {providers.map((w) => {
                const { name, logo, width, height, label } = PROVIDERS[w];
                return (
                  <button
                    key={w}
                    type="button"
                    role="radio"
                    aria-checked={w === way}
                    aria-label={name}
                    onClick={() => {
                      haptic('selection');
                      setProvider(w);
                    }}
                    className={`flex-1 h-14 rounded-xl border-2 bg-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-ring ${
                      w === way ? 'border-brand ring-2 ring-brand' : 'border-line hover:border-line-strong'
                    }`}
                  >
                    {/* The logos have black lettering: the tile stays white in the dark theme too. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logo} alt="" width={width} height={height} />
                    {label && <span className="text-[15px] sm:text-[17px] font-bold text-black">{name}</span>}
                  </button>
                );
              })}
            </div>
          </div>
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
