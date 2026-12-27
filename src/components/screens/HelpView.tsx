'use client';

import React, { useEffect, useId, useState } from 'react';
import { ArrowLeft, ChevronDown, Send } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { Page } from '@/components/common/DeviceWrapper';
import { Button } from '@/components/ui/Button';
import { Card, Chip, PageHeader } from '@/components/ui/Surface';
import { HELP, SUPPORT_URL, type HelpEntry } from '@/lib/help';
import { openTelegramLink } from '@/lib/telegramLink';
import { useT } from '@/i18n';

// "Yordam": ready answers by section, and the way to write to the team for
// whoever did not find theirs.
export function HelpView({ onBack }: { onBack: () => void }) {
  const { unfinished } = useApp();
  const { isTelegram, haptic } = useTelegram();
  const { t } = useT();
  const [section, setSection] = useState(0);
  const [open, setOpen] = useState<HelpEntry | null>(null);

  // In braces: newer browsers return a promise here, which is no clean-up.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <Page width="max-w-2xl" className="!gap-5">
      <button
        type="button"
        onClick={onBack}
        className="self-start -ml-1 flex items-center gap-1.5 h-11 pl-2 pr-3 -my-1 rounded-full type-caption font-semibold text-body hover:bg-surface-2 pressable focus-ring cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('nav.profile')}
      </button>

      <PageHeader title={t('help.title')} subtitle={t('help.subtitle')} />

      <div className="flex flex-wrap gap-2">
        {HELP.map((s, i) => (
          <Chip
            key={s.title}
            active={i === section}
            label={t(s.title)}
            onClick={() => {
              haptic('selection');
              setSection(i);
              setOpen(null);
            }}
          />
        ))}
      </div>

      <div className="flex flex-col gap-2.5">
        {HELP[section].entries.map((entry) => (
          <Answer
            key={entry}
            question={t(`help.${entry}.q`)}
            answer={t(`help.${entry}.a`)}
            open={open === entry}
            onToggle={() => {
              haptic('light');
              setOpen(open === entry ? null : entry);
            }}
          />
        ))}
      </div>

      <p className="-mb-2 type-caption text-muted text-center">{t('help.writeHint')}</p>

      {/* Always at hand, unless a test left halfway has its bar there. */}
      <div className={unfinished?.test ? undefined : 'sticky z-20 above-nav'}>
        <Button
          block
          className="shadow-float"
          icon={<Send className="w-[18px] h-[18px] shrink-0" />}
          onClick={() => {
            haptic('medium');
            openTelegramLink(SUPPORT_URL, isTelegram);
          }}
        >
          {t('help.write')}
        </Button>
      </div>
    </Page>
  );
}

function Answer({ question, answer, open, onToggle }: { question: string; answer: string; open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <Card className="!p-0 overflow-hidden">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left type-title text-ink hover:bg-surface-2/60 transition-colors focus-ring rounded-card cursor-pointer"
        >
          {question}
          <ChevronDown className={`w-[18px] h-[18px] shrink-0 text-faint transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      <p id={id} hidden={!open} className="px-4 pb-4 -mt-0.5 type-body text-body whitespace-pre-line [overflow-wrap:anywhere]">
        {answer}
      </p>
    </Card>
  );
}
