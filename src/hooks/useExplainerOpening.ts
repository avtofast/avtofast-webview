import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { useT } from '@/i18n';
import { questionKey, whyWrongFor } from '@/lib/explainers';
import { optionLetter } from '@/components/test/OptionButton';
import type { WrongPick } from '@/components/test/ExplanationCard';
import { api, ApiError } from '@/services/api';
import type { OpenedExplainer, Question } from '@/types';

export type ExplainerKind = 'audio' | 'video' | 'why';

// Opens what a question has beyond the official explanation: its audio, its
// video, and why the picked option is wrong. The server gives them out the
// first time any of them is asked for and counts the question against the
// free ones; with none left it offers Premium.
export function useExplainerOpening() {
  const { explainerAccess, setExplainerAccess, refreshAccess, openPremium, showToast } = useApp();
  const { haptic } = useTelegram();
  const { t, lang } = useT();
  // By language and question: a question that comes back, in this test or the
  // next, is still open.
  const [opened, setOpened] = useState<Record<string, OpenedExplainer>>({});
  // Which button is waiting for the server.
  const [opening, setOpening] = useState<ExplainerKind | null>(null);
  const busy = useRef(false);

  const locked = explainerAccess?.state === 'locked';
  const offer = () => {
    haptic('light');
    openPremium();
  };

  // True once it is open.
  const open = async (question: Question, kind: ExplainerKind): Promise<boolean> => {
    if (busy.current) return false;
    if (locked) {
      offer();
      return false;
    }
    const key = questionKey(question);
    busy.current = true;
    setOpening(kind);
    try {
      const { access, ...given } = await api.openExplainer(key);
      // At once, not batched: the player has to be on the page while the tap
      // still counts as a tap, or the phone will not let it speak.
      flushSync(() => {
        setOpened((all) => ({ ...all, [`${lang}:${key}`]: given }));
        setExplainerAccess(access);
      });
      if (access.state !== 'premium') showToast(access.freeLeft > 0 ? t('explainer.left', { n: access.freeLeft }) : t('explainer.leftNone'));
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        refreshAccess();
        offer();
      } else {
        console.warn('explainer: not opened', err);
        showToast(t('explainer.openFailed'));
      }
      return false;
    } finally {
      busy.current = false;
      setOpening(null);
    }
  };

  const openedFor = (question?: Question) => question && opened[`${lang}:${questionKey(question)}`];
  const free = explainerAccess?.state === 'free' ? explainerAccess : undefined;

  // The card saying why the picked option is wrong. An exam's result brings
  // the texts apart from the question, as `source`.
  const wrongPick = (question: Question | undefined, pickedId: string | undefined, source: Pick<Question, 'whyWrong' | 'whyWrongLocked'> | undefined = question): WrongPick | undefined => {
    const why = question && whyWrongFor(source, pickedId, openedFor(question));
    return (
      why && {
        letter: optionLetter(question.options.findIndex((o) => o.id === pickedId)),
        text: why.text,
        onOpen: () => void open(question, 'why'),
        busy: opening === 'why',
        locked,
        note: free && (free.daily ? t('explainer.leftDaily') : t('explainer.left', { n: free.freeLeft })),
      }
    );
  };

  return {
    open,
    opening,
    isBusy: useCallback(() => busy.current, []),
    openedFor,
    wrongPick,
    // Nothing free is left, for a question that is not open yet.
    locked,
    // What is left of the free questions.
    free,
  };
}
