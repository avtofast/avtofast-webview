'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { api, ApiError } from '@/services/api';
import { useT } from '@/i18n';
import { useNow } from '@/hooks/useNow';
import { POLL_MS, SEARCH_MS } from '@/lib/battle';
import { Lobby, NoRival, Past, Ranking, Searching, Waiting } from '@/components/battle/Lobby';
import { Game, Versus } from '@/components/battle/Game';
import { Result } from '@/components/battle/Result';
import type { Question } from '@/types';
import type { Battle, BattleOffer } from '@/types/battle';

type View = 'lobby' | 'searching' | 'none' | 'battle' | 'ranking' | 'history';

// How long the rival may still ask for a rematch while the result is looked at.
const REMATCH_MS = 180_000;
// How long a rival who is still in the app has to take a rematch up, before
// the bot writes to them.
const CALL_AFTER_MS = 12_000;

// "Bellashuv": two learners, the same ten questions, at the same time. The
// server holds the battle; this asks for it about once a second and shows
// where it is.
export function BattleScreen() {
  const { battleOpen, closeBattle, showToast } = useApp();
  const { haptic, user } = useTelegram();
  const { t } = useT();

  const [view, setView] = useState<View>(battleOpen ? 'battle' : 'lobby');
  const [battle, setBattle] = useState<Battle | null>(null);
  const [questions, setQuestions] = useState<{ id: string; list: Question[] } | null>(null);
  const [offer, setOffer] = useState<BattleOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [sent, setSent] = useState(false);
  // What is being looked at; an answer about anything else comes too late.
  const current = useRef<string | null>(null);
  // Counts the requests to open something: leaving makes the last one stale.
  const asked = useRef(0);
  // Until when the result waits for the last answer to be seen.
  const hold = useRef(0);
  const [from, setFrom] = useState<'lobby' | 'history'>('lobby');

  const take = useCallback((b: Battle) => {
    if (current.current !== b.id || (b.me.finished && performance.now() < hold.current)) return;
    if (b.questions?.length) setQuestions({ id: b.id, list: b.questions });
    // An older answer can arrive after a newer one.
    setBattle((was) => (was?.id === b.id && (was.me.answered > b.me.answered || (was.status === 'finished' && b.status !== 'finished')) ? was : b));
  }, []);

  const show = useCallback(
    (b: Battle) => {
      current.current = b.id;
      hold.current = 0;
      setBattle(null);
      setSent(false);
      setOffline(false);
      take(b);
      setView('battle');
    },
    [take],
  );

  const toLobby = useCallback(() => {
    current.current = null;
    asked.current += 1;
    setBusy(false);
    setBattle(null);
    setView('lobby');
  }, []);

  const failed = useCallback(
    (err: unknown) => {
      console.warn('battle failed', err);
      const gone = err instanceof ApiError && (err.status === 404 || err.status === 409);
      haptic('warning');
      showToast(t(gone ? 'battle.closed' : 'battle.loadError'));
    },
    [haptic, showToast, t],
  );

  // Opens what the request brings; on failure the screen stays where it was.
  const open = useCallback(
    async (request: () => Promise<Battle>) => {
      const mine = ++asked.current;
      setBusy(true);
      try {
        const b = await request();
        if (mine === asked.current) show(b);
        // Left in the meantime: a search nobody waits for is withdrawn.
        else if (b.status === 'waiting') void api.leaveBattle(b.id).catch(() => {});
        return true;
      } catch (err) {
        if (mine !== asked.current) return true;
        failed(err);
        return false;
      } finally {
        if (mine === asked.current) setBusy(false);
      }
    },
    [show, failed],
  );

  // A friend's link.
  const joined = useRef(false);
  useEffect(() => {
    if (!battleOpen || joined.current) return;
    joined.current = true;
    void open(() => api.joinBattle(battleOpen)).then((ok) => {
      if (!ok) toLobby();
    });
  }, [battleOpen, open, toLobby]);

  // --- What is going on, about once a second ---
  const id = battle?.id;
  const status = battle?.status;
  const watching = view === 'battle' && id !== undefined && status !== 'cancelled';
  const over = status === 'finished';
  const rematchable = over && Boolean(battle?.rival && !battle.rival.replay) && !battle?.rematch;
  const needQuestions = status === 'playing' && questions?.id !== id;
  useEffect(() => {
    if (!watching || (over && !rematchable)) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let misses = 0;
    const until = performance.now() + REMATCH_MS;
    const ask = async () => {
      try {
        const b = await api.getBattle(id!, needQuestions);
        misses = 0;
        if (stopped) return;
        setOffline(false);
        take(b);
      } catch (err) {
        if (stopped) return;
        misses += 1;
        if (err instanceof ApiError && err.status === 404) {
          failed(err);
          toLobby();
          return;
        }
        if (misses > 1) setOffline(true);
      }
      if (!stopped && (!over || performance.now() < until)) timer = setTimeout(ask, over ? 2000 : POLL_MS);
    };
    timer = setTimeout(ask, needQuestions ? 0 : over ? 2000 : POLL_MS);
    // Timers of a hidden page run late: ask as soon as it is seen again.
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      void ask();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [watching, over, rematchable, id, needQuestions, take, failed, toLobby]);

  // Withdrawn, by the friend or by age.
  useEffect(() => {
    if (view !== 'battle' || status !== 'cancelled') return;
    showToast(t('battle.closed'));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    toLobby();
  }, [view, status, showToast, t, toLobby]);

  // --- Searching ---
  const search = useCallback(() => {
    haptic('medium');
    setFrom('lobby');
    setView('searching');
    void open(() => api.createBattle('random')).then((ok) => {
      if (!ok) toLobby();
    });
  }, [haptic, open, toLobby]);

  // Withdraws the search. If a rival was found at that very moment, the
  // battle goes on instead.
  const stopSearch = useCallback(async () => {
    if (!id) return false;
    const b = await api.leaveBattle(id).catch(() => null);
    if (current.current !== id) return false;
    if (b?.status === 'playing') {
      take(b);
      return false;
    }
    return true;
  }, [id, take]);

  const searching = view === 'battle' && battle?.kind === 'random' && status === 'waiting';
  useEffect(() => {
    if (!searching) return;
    const timer = setTimeout(async () => {
      const found = await api.getBattleOffer().catch(() => null);
      if (!(await stopSearch())) return;
      current.current = null;
      setBattle(null);
      setOffer(found);
      setView('none');
    }, SEARCH_MS);
    return () => clearTimeout(timer);
  }, [searching, stopSearch]);

  const invite = useCallback(() => {
    haptic('light');
    setFrom('lobby');
    void open(() => api.createBattle('friend'));
  }, [haptic, open]);

  // --- Rematch ---
  const awaited = view === 'battle' && status === 'waiting' && Boolean(battle?.rival) && !battle?.rival?.here;
  useEffect(() => {
    if (!awaited || !id) return;
    const timer = setTimeout(() => {
      api
        .callRival(id)
        .then((ok) => ok && setSent(true))
        .catch((err) => console.warn('battle: rival not called', err));
    }, CALL_AFTER_MS);
    return () => clearTimeout(timer);
  }, [awaited, id]);

  const leaveWaiting = useCallback(() => {
    haptic('light');
    // A call to a friend stays open: they may still come. A known rival is
    // not left waiting for someone who has gone.
    if (battle?.rival && id) void api.leaveBattle(id).catch(() => {});
    toLobby();
  }, [haptic, battle, id, toLobby]);

  const holdResult = useCallback((ms: number) => {
    hold.current = performance.now() + ms;
  }, []);

  const giveUp = useCallback(async () => {
    haptic('warning');
    if (!id) return;
    await api.leaveBattle(id, true).catch((err) => console.warn('battle: not given up', err));
    toLobby();
  }, [haptic, id, toLobby]);

  const back = useCallback(() => {
    haptic('light');
    setView('lobby');
  }, [haptic]);

  let body: React.ReactNode;
  if (view === 'ranking') body = <Ranking onBack={back} />;
  else if (view === 'history') {
    body = (
      <Past
        busy={busy}
        onBack={back}
        onOpen={(past) => {
          haptic('light');
          setFrom('history');
          void open(() => api.getBattle(past));
        }}
      />
    );
  } else if (view === 'none') {
    body = (
      <NoRival
        offer={offer}
        busy={busy}
        onReplay={() => {
          haptic('medium');
          void open(() => api.createBattle('replay', offer!.id));
        }}
        onSolo={() => {
          haptic('medium');
          void open(() => api.createBattle('solo'));
        }}
        onInvite={invite}
        onAgain={search}
        onClose={back}
      />
    );
  } else if (view === 'searching' || searching || (view === 'battle' && !battle)) {
    body = (
      <Searching
        name={battle?.me.name ?? user.first_name}
        joining={view === 'battle' && !battle}
        onCancel={async () => {
          haptic('light');
          if (!battle || (await stopSearch())) toLobby();
        }}
      />
    );
  } else if (view === 'battle' && battle) {
    if (status === 'waiting') body = <Waiting battle={battle} sent={sent} onClose={leaveWaiting} />;
    else if (status === 'finished') {
      body = (
        <Result
          key={battle.id}
          battle={battle}
          busy={busy}
          onAgain={search}
          onRematch={() => {
            haptic('medium');
            void open(() => api.rematch(battle.id));
          }}
          onClose={() => {
            haptic('light');
            toLobby();
            if (from === 'history') setView('history');
          }}
        />
      );
    } else {
      body = (
        <Playing key={battle.id} battle={battle} questions={questions?.id === battle.id ? questions.list : undefined} offline={offline} onBattle={take} onHold={holdResult} onGiveUp={giveUp} />
      );
    }
  } else {
    body = (
      <Lobby
        busy={busy}
        onFind={search}
        onGoOn={(at) => {
          haptic('medium');
          void open(() => api.getBattle(at, true));
        }}
        onInvite={invite}
        onRanking={() => {
          haptic('light');
          setView('ranking');
        }}
        onHistory={() => {
          haptic('light');
          setView('history');
        }}
        onClose={closeBattle}
      />
    );
  }

  return <div className="fixed inset-0 z-50 dark arena arena-floor flex flex-col">{body}</div>;
}

// The countdown, then the questions.
function Playing(props: { battle: Battle; questions?: Question[]; offline: boolean; onBattle: (b: Battle) => void; onHold: (ms: number) => void; onGiveUp: () => void }) {
  const now = useNow();
  // Once begun it does not go back to the countdown.
  const [begun, setBegun] = useState(false);
  const start = Boolean(props.questions) && now >= props.battle.startsAt;
  if (start && !begun) setBegun(true);
  if (!begun || !props.questions) return <Versus battle={props.battle} questions={props.questions} />;
  return <Game {...props} questions={props.questions} />;
}
