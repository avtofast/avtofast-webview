'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Swords, X } from 'lucide-react';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useT } from '@/i18n';
import { explainerFor } from '@/lib/explainers';
import { useExplainerOpening } from '@/hooks/useExplainerOpening';
import { ME_COLOR, RIVAL_COLOR } from '@/lib/battle';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button, IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Surface';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { OptionButton, OptionList, optionLetter } from '@/components/test/OptionButton';
import { ExplanationBody } from '@/components/test/ExplanationCard';
import type { Battle, BattleReviewItem, BattleSide } from '@/types/battle';
import { ArenaPage, Face, useRivalName } from './Arena';

export function Result({
  battle,
  busy,
  onAgain,
  onRematch,
  onClose,
}: {
  battle: Battle;
  busy: boolean;
  onAgain: () => void;
  onRematch: () => void;
  onClose: () => void;
}) {
  const { showToast } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();
  const nameOf = useRivalName();
  const [items, setItems] = useState<BattleReviewItem[] | null>(null);
  const [shown, setShown] = useState<number | null>(null);

  const { me, rival } = battle;
  const outcome = me.outcome ?? 'solo';
  const name = nameOf(rival?.name);
  const live = rival && !rival.replay;

  useEffect(() => {
    if (outcome === 'win') haptic('success');
  }, [outcome, haptic]);

  const open = (i: number) => {
    haptic('light');
    setShown(i);
    if (items) return;
    api
      .getBattleReview(battle.id)
      .then(setItems)
      .catch((err) => {
        console.warn('battle: review failed', err);
        setShown(null);
        showToast(t('battle.loadError'));
      });
  };

  const title = { win: t('battle.win'), lose: t('battle.lose'), draw: t('battle.draw'), solo: t('battle.soloDone') }[outcome];
  const tone = { win: 'text-success-text', lose: 'text-ink', draw: 'text-ink', solo: 'text-ink' }[outcome];
  const reasons = [
    outcome === 'solo' && !me.left ? t('battle.soloSaved') : '',
    me.left ? t('battle.leftLose') : rival?.left ? t('battle.leftWin', { name }) : '',
    rival && !me.left && !rival.left && me.right === rival.right && outcome === 'win' ? t('battle.byTimeWin') : '',
    rival && !me.left && !rival.left && me.right === rival.right && outcome === 'lose' ? t('battle.byTimeLose', { name }) : '',
    outcome === 'win' && live && me.points === 0 && me.right > 0 ? t('battle.capped') : '',
  ].filter(Boolean);

  return (
    <ArenaPage
      top={
        <IconButton label={t('common.close')} onClick={onClose} className="-ml-2.5">
          <X className="w-[22px] h-[22px]" />
        </IconButton>
      }
      footer={
        battle.rematch && live ? (
          <>
            <p className="type-caption font-semibold text-center text-ink animate-rise-in" role="status">
              {t('battle.rematchAsked', { name })}
            </p>
            <Button block icon={<Swords className="w-5 h-5" />} loading={busy} onClick={onRematch}>
              {t('battle.accept')}
            </Button>
            <Button block variant="secondary" disabled={busy} onClick={onAgain}>
              {t('battle.again')}
            </Button>
          </>
        ) : (
          <>
            <Button block icon={<Swords className="w-5 h-5" />} loading={busy} onClick={onAgain}>
              {t('battle.again')}
            </Button>
            {live && (
              <Button block variant="secondary" disabled={busy} onClick={onRematch}>
                <span className="truncate">{t('battle.rematch', { name })}</span>
              </Button>
            )}
          </>
        )
      }
    >
      <div className="flex flex-col items-center text-center">
        <h1 className={`type-display !text-[32px] ${tone} animate-pop`}>{title}</h1>
        <div className="flex items-start justify-center gap-5 mt-6 w-full">
          <Player side={me} name={t('battle.you')} color={ME_COLOR} winner={outcome === 'win'} />
          <div className="text-[52px] leading-[84px] font-bold tracking-[-0.04em] text-ink tnum">
            {me.right}
            <span className="text-muted">{rival ? ':' : '/'}</span>
            {rival ? rival.right : battle.total}
          </div>
          {rival && <Player side={rival} name={name} color={RIVAL_COLOR} winner={outcome === 'lose'} />}
        </div>
        {me.points > 0 && (
          <span className="mt-4 px-4 h-9 rounded-full bg-success-tint text-success-text text-[15px] font-semibold flex items-center tnum">{t('battle.plus', { n: me.points })}</span>
        )}
        {reasons.map((r) => (
          <p key={r} className="type-body text-body mt-3 max-w-sm">
            {r}
          </p>
        ))}
      </div>

      <Card className={`mt-5 grid gap-4 ${rival ? 'grid-cols-2' : ''}`}>
        <Marks side={me} name={t('battle.you')} color={ME_COLOR} total={battle.total} onOpen={open} />
        {rival && <Marks side={rival} name={name} color={RIVAL_COLOR} total={battle.total} onOpen={open} />}
      </Card>
      <p className="type-caption text-muted text-center mt-3">{t('battle.tapNumber')}</p>

      <Review items={items} index={shown} onGo={setShown} total={battle.total} />
    </ArenaPage>
  );
}

function Player({ side, name, color, winner }: { side: BattleSide; name: string; color: string; winner: boolean }) {
  return (
    <div className="w-24 flex flex-col items-center">
      <Face name={side.name} color={color} size={84} ring={winner ? '#4ade80' : undefined} />
      <span className="mt-3 max-w-full truncate text-[15px] font-semibold text-ink">{name}</span>
    </div>
  );
}

function Marks({ side, name, color, total, onOpen }: { side: BattleSide; name: string; color: string; total: number; onOpen: (i: number) => void }) {
  const { t } = useT();
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <Face name={side.name} color={color} size={24} />
        <span className="truncate text-[14px] font-semibold text-ink">{name}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5 mt-3">
        {Array.from({ length: total }, (_, i) => {
          const mark = side.marks?.[i];
          return (
            <button
              key={i}
              type="button"
              onClick={() => onOpen(i)}
              aria-label={`${t('battle.question', { n: i + 1 })}. ${mark === '1' ? t('common.correct') : mark === '0' ? t('common.wrong') : t('battle.timeout')}`}
              className={`h-9 min-w-0 rounded-[9px] text-[13px] font-semibold tnum pressable focus-ring cursor-pointer ${
                mark === '1' ? 'bg-success text-white' : mark === '0' ? 'bg-danger text-white' : 'bg-surface-3 text-body'
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Review({ items, index, total, onGo }: { items: BattleReviewItem[] | null; index: number | null; total: number; onGo: (i: number | null) => void }) {
  const { t } = useT();
  const { haptic } = useTelegram();
  const [film, setFilm] = useState<string | null>(null);
  const item = index === null ? undefined : items?.[index];
  const question = item?.question;
  const right = question?.options.findIndex((o) => o.id === question.correctOptionId) ?? -1;
  const { openedFor, wrongPick } = useExplainerOpening();
  const wrong = question && item.choice !== question.correctOptionId ? wrongPick(question, item.choice) : undefined;
  const videoUrl = explainerFor(question, openedFor(question))?.videoUrl;
  const filmOpen = Boolean(question && film === question.id);
  const go = (i: number) => {
    haptic('selection');
    setFilm(null);
    onGo(i);
  };
  return (
    <BottomSheet
      isOpen={index !== null}
      onClose={() => {
        setFilm(null);
        onGo(null);
      }}
      title={index === null ? '' : t('battle.question', { n: index + 1 })}
      className="dark arena"
      headerExtra={
        index !== null && (
          <span className="flex">
            <IconButton label={t('common.prevQuestion')} disabled={index === 0} onClick={() => go(index - 1)}>
              <ChevronLeft className="w-5 h-5" />
            </IconButton>
            <IconButton label={t('common.nextQuestion')} disabled={index + 1 >= total} onClick={() => go(index + 1)}>
              <ChevronRight className="w-5 h-5" />
            </IconButton>
          </span>
        )
      }
      footer={
        videoUrl && !filmOpen ? (
          <Button variant="secondary" block icon={<Play className="w-[18px] h-[18px] fill-current" />} onClick={() => setFilm(question!.id)}>
            {t('explainer.watch')}
          </Button>
        ) : undefined
      }
    >
      {!question ? (
        <div className="skeleton h-64 rounded-card" />
      ) : (
        <div key={question.id} className="flex flex-col gap-4 animate-fade-in">
          {(question.imageUrl || videoUrl) && (
            <QuestionMediaViewer imageUrl={question.imageUrl} explainerUrl={videoUrl} explainerOpen={filmOpen} onExplainerEnd={() => setFilm(null)} />
          )}
          <p className="type-title text-ink selectable">{question.text}</p>
          <OptionList>
            {question.options.map((o, i) => (
              <OptionButton key={o.id} index={i} text={o.text} state={i === right ? 'correct' : o.id === item!.choice ? 'wrong' : 'dimmed'} disabled onClick={() => {}} />
            ))}
          </OptionList>
          {!item!.choice && <p className="type-caption text-muted">{t('battle.timeout')}</p>}
          {(question.explanation || wrong) && (
            <ExplanationBody correctLetter={right >= 0 ? optionLetter(right) : undefined} explanation={question.explanation} reference={question.reference} wrong={wrong} />
          )}
        </div>
      )}
    </BottomSheet>
  );
}
