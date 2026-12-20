'use client';

import React from 'react';
import { BookOpenText, Bot, Brain, Target } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Badge, IconTile, ListGroup, Row, SectionHeader } from '@/components/ui/Surface';

// AI Ustoz is not switched on yet. Until it is, the tab says so plainly and
// points to what already teaches the "why" behind every answer: the official
// explanation shown after a mistake, practising those mistakes again, and
// the sign drill.
export function AIComingSoonScreen() {
  const { openStudy, startSignDrill } = useApp();

  return (
    <Page width="max-w-xl">
      <div className="flex flex-col items-center text-center gap-4 pt-6">
        <span className="w-20 h-20 rounded-[26px] bg-brand-tint text-brand-text flex items-center justify-center">
          <Bot className="w-10 h-10" strokeWidth={1.8} />
        </span>
        <Badge tone="warning">Tez kunda</Badge>
        <div>
          <h1 className="type-display text-ink">AI Ustoz</h1>
          <p className="type-body text-muted mt-2 max-w-sm mx-auto">
            Yo&apos;l harakati qoidalari bo&apos;yicha istalgan savolingizga rasmiy manbaga tayanib javob beradigan yordamchi tayyorlanmoqda.
          </p>
        </div>
      </div>

      <section>
        <SectionHeader title="Hozir nima yordam beradi" />
        <ListGroup>
          <Row
            leading={<IconTile icon={BookOpenText} color="#2563EB" />}
            title="Rasmiy izoh"
            subtitle="Har bir xato javobdan keyin «Nega?» tugmasi qoidaning o'zini ko'rsatadi"
          />
          <Row
            leading={<IconTile icon={Target} color="#DC2626" />}
            title="Xatolarni takrorlash"
            subtitle="Xato qilgan savollaringiz ertasi kuni qaytadi — shunday qilib ular esda qoladi"
          />
          <Row
            leading={<IconTile icon={Brain} color="#16A34A" />}
            title="Belgilarni yodlash"
            subtitle="Belgilar Leitner usulida kun ora takrorlanadi"
            chevron
            onClick={() => startSignDrill()}
          />
        </ListGroup>
      </section>

      <Button block onClick={() => openStudy('topics')}>
        Mavzularni o&apos;rganish
      </Button>
    </Page>
  );
}
