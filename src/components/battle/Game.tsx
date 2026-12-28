'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, Swords, WifiOff } from 'lucide-react';
import { api, ApiError, resolveMediaUrl } from '@/services/api';
import { useTelegram } from '@/context/TelegramContext';
import { useT } from '@/i18n';
import { useNow } from '@/hooks/useNow';
import { ANSWER_MS, ME_COLOR, REVEAL_MS, RIVAL_COLOR } from '@/lib/battle';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { QuestionMediaViewer } from '@/components/ui/QuestionMediaViewer';
import { OptionButton, OptionList, OptionState } from '@/components/test/OptionButton';
import { QuestionLayout, QuestionText, QUESTION_BODY_PAD, QUESTION_PAGE_WIDTH } from '@/components/test/QuestionLayout';
import type { Question } from '@/types';
import type { Battle, BattleSide } from '@/types/battle';
import { ArenaPage, Face, useRivalName } from './Arena';

// Both players and a countdown, while the pictures load.
export function Versus({ battle, questions }: { battle: Battle; questions?: Question[] }) {
  const { t } = useT();
  const { haptic } = useTelegram();
  const nameOf = useRivalName();
  const now = useNow(100);
  const left = Math.max(1, Math.ceil((battle.startsAt - now) / 1000));
  const count = left <= 3 ? left : null;

  useEffect(() => {
    if (count) haptic('light');
  }, [count, haptic]);

  // Fetched before they are asked, so that no one waits for a picture on
  // their own time.
  useEffect(() => {
    questions?.forEach((q) => {
      if (q.imageUrl) new Image().src = resolveMediaUrl(q.imageUrl);
    });
  }, [questions]);

  const { me, rival } = battle;
  return (
    <ArenaPage center>
      <div className="flex flex-col items-center text-center">
        <div className="w-full flex items-start justify-center gap-6">
          <Player side={me} name={t('battle.you')} color={ME_COLOR} />
          {rival && <span className="text-[26px] font-bold text-muted mt-8">VS</span>}
          {rival && <Player side={rival} name={nameOf(rival.name)} color={RIVAL_COLOR} note={rival.replay ? t('battle.replayMark') : undefined} />}
        </div>
        <div className="h-28 mt-8 flex items-center justify-center" role="timer">
          {count ? (
            <span key={count} className="arena-count text-[88px] leading-none font-bold tracking-[-0.04em] text-ink tnum">
              {count}
            </span>
          ) : (
            <span className="type-h2 text-body">{t('battle.getReady')}</span>
          )}
        </div>
      </div>
    </ArenaPage>
  );
}

function Player({ side, name, color, note }: { side: BattleSide; name: string; color: string; note?: string }) {
  return (
    <div className="w-28 flex flex-col items-center">
      <Face name={side.name} color={color} size={96} ring="rgba(255,255,255,.16)" />
      <span className="mt-4 max-w-full truncate type-title text-ink">{name}</span>
      {note && <span className="type-caption text-muted">{note}</span>}
    </div>
  );
}

// The question the learner is on, and the rival's progress next to it.
export function Game({
  battle,
  questions,
  offline,
  onBattle,
  onHold,
  onGiveUp,
}: {
  battle: Battle;
  questions: Question[];
  offline: boolean;
  onBattle: (b: Battle) => void;
  // Keeps the result back for so long: the last answer is to be seen first.
  onHold: (ms: number) => void;
  onGiveUp: () => void;
}) {
  const { haptic } = useTelegram();
  const { t } = useT();
  const nameOf = useRivalName();
  const now = useNow();
  const [index, setIndex] = useState(battle.me.answered);
  const [openedAt, setOpenedAt] = useState(battle.openedAt);
  // null while the question is open; '' when the time ran out.
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState<string>();
  const [asking, setAsking] = useState(false);
  const scroller = useRef<HTMLDivElement | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const goTo = useCallback((b: Battle) => {
    setIndex(b.me.answered);
    setOpenedAt(b.openedAt);
    setPicked(null);
    setCorrect(undefined);
    scroller.current?.scrollTo({ top: 0 });
  }, []);

  // The app slept, or the page was opened again: the server has gone on, and
  // the question on the screen is not the open one any more.
  const behind = battle.me.answered > index + (picked === null ? 0 : 1);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (behind) goTo(battle);
  }, [behind, battle, goTo]);

  const question = questions[index];
  const id = battle.id;

  const answer = useCallback(
    async (choiceId: string) => {
      if (picked !== null || !question) return;
      setPicked(choiceId);
      if (choiceId) haptic('light');
      const last = index + 1 === battle.total;
      while (alive.current) {
        try {
          if (last) onHold(15_000);
          const res = await api.answerBattle(id, index, choiceId);
          if (!alive.current) return;
          if (last) onHold(REVEAL_MS);
          setCorrect(res.correctChoiceId);
          haptic(res.mark === '1' ? 'success' : 'error');
          if (!last) onBattle(res.battle);
          await new Promise((done) => setTimeout(done, REVEAL_MS));
          if (!alive.current) return;
          if (last) onBattle(res.battle);
          else goTo(res.battle);
          return;
        } catch (err) {
          console.warn('battle: answer not sent', err);
          if (err instanceof ApiError && err.status === 409) {
            // Not the open question: take what the server says.
            const b = await api.getBattle(id).catch(() => null);
            if (b && alive.current) {
              onBattle(b);
              goTo(b);
              return;
            }
          }
          await new Promise((done) => setTimeout(done, 1000));
        }
      }
    },
    [picked, question, id, index, battle.total, haptic, onBattle, onHold, goTo],
  );

  const remaining = Math.max(0, Math.min(ANSWER_MS, openedAt + ANSWER_MS - now));
  const { me, rival } = battle;
  const done = me.finished;
  const over = remaining === 0 && !me.finished;
  useEffect(() => {
    // Time run out is an answer too, and the clock is what gives it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (over) void answer('');
  }, [over, answer]);

  // Keyboard: 1–9 to answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || asking || !/^[1-9]$/.test(e.key)) return;
      const option = question?.options[Number(e.key) - 1];
      if (option) void answer(option.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, answer, asking]);

  const stateOf = (optionId: string): OptionState => {
    if (picked === null) return 'idle';
    if (correct === undefined) return optionId === picked ? 'selected' : 'dimmed';
    if (optionId === correct) return 'correct';
    return optionId === picked ? 'wrong' : 'dimmed';
  };

  const name = nameOf(rival?.name);
  const lead = rival ? rival.answered - me.answered : 0;
  const status = offline
    ? t('battle.offline')
    : !rival || done
      ? ''
      : rival.left
        ? t('battle.rivalLeft', { name })
        : rival.finished
          ? t('battle.rivalDone', { name })
          : lead > 0
            ? t('battle.ahead', { name, n: lead })
            : lead < 0
              ? t('battle.behind', { name, n: -lead })
              : t('battle.even');

  return (
    <>
      <header className="shrink-0 safe-top">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 h-[72px] flex items-center gap-2.5`}>
          <Side side={me} name={t('battle.you')} color={ME_COLOR} bar="#3b82f6" total={battle.total} />
          {done ? <Swords className="w-7 h-7 mx-3 shrink-0 text-muted" aria-hidden /> : <Clock ms={picked !== null ? null : remaining} />}
          {rival ? <Side side={rival} name={name} color={RIVAL_COLOR} bar="#ea8a0c" total={battle.total} right /> : <span className="flex-1" />}
        </div>
      </header>

      <div ref={scroller} data-question-scroll className="flex-1 overflow-y-auto overscroll-contain no-scrollbar">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} ${QUESTION_BODY_PAD} mx-auto ${done ? 'min-h-full flex flex-col items-center justify-center text-center' : ''}`}>
          {done ? (
            <div className="animate-rise-in flex flex-col items-center" role="status">
              {rival && <Face name={rival.name} color={RIVAL_COLOR} size={84} ring="rgba(255,255,255,.16)" />}
              <h2 className="type-h1 text-ink mt-6">{t('battle.youDone')}</h2>
              {rival && (
                <p className="type-body text-muted mt-1.5 tnum">
                  {t('battle.waitRival', { name })} · {rival.answered}/{battle.total}
                </p>
              )}
            </div>
          ) : question ? (
            <div key={question.id} className="animate-rise-in">
              <QuestionLayout media={question.imageUrl ? <QuestionMediaViewer imageUrl={question.imageUrl} /> : null}>
                <QuestionText eyebrow={t('battle.question', { n: index + 1 })}>{question.text}</QuestionText>
                <OptionList>
                  {question.options.map((o, i) => (
                    <OptionButton key={o.id} index={i} text={o.text} state={stateOf(o.id)} disabled={picked !== null} onClick={() => answer(o.id)} />
                  ))}
                </OptionList>
              </QuestionLayout>
            </div>
          ) : null}
        </div>
      </div>

      <footer className="shrink-0 safe-bottom">
        <div className={`w-full ${QUESTION_PAGE_WIDTH} mx-auto px-4 pt-1 min-h-11 flex items-center gap-3`}>
          <p className={`flex-1 min-w-0 type-caption flex items-center gap-1.5 ${offline ? 'text-warning-text' : 'text-muted'}`} role="status">
            {offline && <WifiOff className="w-4 h-4 shrink-0" />}
            {status}
          </p>
          <button
            type="button"
            onClick={() => {
              haptic('light');
              setAsking(true);
            }}
            className="shrink-0 -mr-2 h-11 px-2 flex items-center gap-1.5 type-caption font-semibold text-muted hover:text-ink cursor-pointer focus-ring rounded-xl"
          >
            <LogOut className="w-4 h-4" />
            {t('common.exit')}
          </button>
        </div>
      </footer>

      <BottomSheet
        isOpen={asking}
        onClose={() => setAsking(false)}
        title={t('battle.giveUpAsk')}
        className="dark arena"
        footer={
          <div className="flex gap-2.5">
            <Button block variant="danger-soft" onClick={onGiveUp}>
              {t('common.exit')}
            </Button>
            <Button block onClick={() => setAsking(false)}>
              {t('battle.stay')}
            </Button>
          </div>
        }
      >
        <p className="type-body text-body">{t(rival ? 'battle.giveUpText' : 'battle.giveUpSolo')}</p>
      </BottomSheet>
    </>
  );
}

function Side({ side, name, color, bar, total, right = false }: { side: BattleSide; name: string; color: string; bar: string; total: number; right?: boolean }) {
  return (
    <div className={`flex-1 min-w-0 flex items-center gap-2.5 ${right ? 'flex-row-reverse' : ''}`}>
      <Face name={side.name} color={color} size={40} />
      <div className="flex-1 min-w-0">
        <div className={`flex items-baseline gap-1.5 text-[13px] leading-[18px] ${right ? 'flex-row-reverse' : ''}`}>
          <span className="flex-1 min-w-0 truncate font-medium text-body max-[359px]:text-transparent" style={{ textAlign: right ? 'right' : 'left' }}>
            {name}
          </span>
          <span className="shrink-0 font-semibold text-ink tnum">
            {side.answered}/{total}
          </span>
        </div>
        <div className={`mt-1.5 flex gap-[3px] ${right ? 'flex-row-reverse' : ''}`} aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="flex-1 h-[7px] rounded-full transition-colors" style={{ background: i < side.answered ? bar : 'rgba(255,255,255,.16)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// The time left for this question; stands still while the answer is shown.
function Clock({ ms }: { ms: number | null }) {
  const { t } = useT();
  const [kept, setKept] = useState(ms ?? ANSWER_MS);
  if (ms !== null && ms !== kept) setKept(ms);
  const shown = ms ?? kept;
  const seconds = Math.ceil(shown / 1000);
  const r = 24;
  const length = 2 * Math.PI * r;
  const late = seconds <= 5;
  return (
    <div className="relative shrink-0 w-[56px] h-[56px]" role="timer" aria-label={t('battle.seconds', { n: seconds })}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={late ? '#f87171' : '#fff'}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - shown / ANSWER_MS)}
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-[19px] font-bold tnum ${late ? 'text-danger-text' : 'text-ink'}`}>{seconds}</span>
    </div>
  );
}
