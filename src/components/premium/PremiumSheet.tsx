'use client';

import React, { useEffect, useState } from 'react';
import { Clapperboard, Headphones, Languages } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Badge, ListGroup, Skeleton } from '@/components/ui/Surface';
import { api } from '@/services/api';
import { useT } from '@/i18n';
import type { Plan } from '@/types';

const money = (n: number) => Math.round(n).toLocaleString('ru-RU');

// What Premium is and what it costs, over the question that led here. Prices
// come from the server, where the admin panel edits them.
export function PremiumSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useT();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isOpen || plans) return;
    let live = true;
    api
      .getPlans()
      .then((p) => {
        if (!live) return;
        setPlans(p);
        setFailed(false);
      })
      .catch((err) => {
        console.warn('premium: plans failed', err);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [isOpen, plans]);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t('premium.title')}
      z="z-[75]"
      footer={
        // Paying is not built yet, so nothing here looks like a pay button.
        <div className="flex flex-col gap-2.5">
          <p className="type-caption text-muted text-center">{t('premium.paySoon')}</p>
          <Button variant="secondary" block onClick={onClose}>
            {t('premium.back')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="type-body text-body">{t('premium.lead')}</p>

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
          <ListGroup>
            {plans.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                    <span className="type-title text-ink">{t('premium.days', { n: p.durationDays })}</span>
                    {p.highlight && <Badge tone="brand">{t('premium.recommended')}</Badge>}
                  </div>
                  <div className="type-caption text-muted tnum">{t('premium.perDay', { price: money(p.priceUzs / p.durationDays) })}</div>
                </div>
                <div className="type-title text-ink tnum whitespace-nowrap">{t('premium.price', { price: money(p.priceUzs) })}</div>
              </div>
            ))}
          </ListGroup>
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
