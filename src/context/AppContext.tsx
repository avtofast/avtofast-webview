'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Coverage, Dashboard, ExamRecord, ExplainerAccess, LearningProfile, LessonStatus, PracticeRequest, SavedQuestion, TabType, Ticket, TopicSummary, Unfinished } from '@/types';
import { api, type SessionKind } from '@/services/api';
import { useTelegram } from './TelegramContext';
import { useT, type Lang } from '@/i18n';
import { resumeRequest } from '@/lib/practice';
import { BATTLE_PREFIX } from '@/lib/battle';
import { DAILY, flushPendingGoal, keepDaily, takeDeviceDaily, type DailyId } from '@/lib/goal';

interface AppContextType {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;

  // Server state. Null until the first load finishes; screens show a skeleton
  // for null rather than a made-up number.
  dashboard: Dashboard | null;
  topics: TopicSummary[] | null;
  tickets: Ticket[] | null;
  ticketCount: number;
  loadError: string | null;
  refresh: () => Promise<void>;

  // The practice screen is a full-screen overlay over whichever tab opened it.
  practiceRequest: PracticeRequest | null;
  startPractice: (request: PracticeRequest) => void;
  // With how far today's lesson is, when it was one, and how far the session.
  closePractice: (left?: { lesson?: LessonStatus; test?: LeftTest }) => void;

  // What was left halfway: the last test, which waits above the tab bar, and
  // the lesson, which goes on from its own card. Null while unknown.
  unfinished: Unfinished | null;
  resumeTest: () => void;
  // Ends the waiting test as it is; it is not brought up again.
  finishTest: () => void;

  // What the learner knows (GET /me/learning); null until loaded. A missing
  // diagnostic means the placement test has not been taken yet.
  learning: LearningProfile | null;
  // For the statistics tab, which asks for them when it opens; null until then.
  coverage: Coverage | null;
  exams: ExamRecord[] | null;
  statsFailed: boolean;
  loadStats: () => void;
  // The questions the learner saved, latest first. Null until they are known,
  // and then nothing can be saved either.
  saved: SavedQuestion[] | null;
  setSaved: (question: SavedQuestion, on: boolean) => void;
  // Whether the audio and video explanations are open to this learner. Null
  // while unknown, which locks nobody out.
  explainerAccess: ExplainerAccess | null;
  refreshAccess: () => void;
  setExplainerAccess: (access: ExplainerAccess) => void;
  // How much time a day: the day's goal, the lesson and the plan follow it.
  setDailyTime: (daily: DailyId) => void;
  // The Premium sheet opens over any screen.
  premiumOpen: boolean;
  openPremium: () => void;
  closePremium: () => void;
  // The placement test runs full-screen too.
  diagnosticOpen: boolean;
  openDiagnostic: () => void;
  closeDiagnostic: () => void;

  // The sign drill runs full-screen too; group narrows it to one sign group.
  signDrill: { group?: string } | null;
  startSignDrill: (group?: string) => void;
  closeSignDrill: () => void;
  // The twin questions exercise runs full-screen too.
  twinsOpen: boolean;
  // The one left halfway, when that is what was opened.
  twinsResume?: string;
  startTwins: () => void;
  closeTwins: (left?: LeftTest) => void;
  // "Bellashuv" runs full-screen: null when closed, a friend's battle to join
  // when opened by its link, else ''.
  battleOpen: string | null;
  openBattle: () => void;
  closeBattle: () => void;
  // The saved questions, over home.
  savedOpen: boolean;
  // The numbers of the Rules open from home as well.
  numbersOpen: boolean;
  openNumbers: () => void;
  closeNumbers: () => void;
  helpOpen: boolean;
  openHelp: () => void;
  closeHelp: () => void;
  openSaved: () => void;
  closeSaved: () => void;

  // Which half of the study tab is showing: topics or exam tickets.
  studyView: StudyView;
  openStudy: (view: StudyView) => void;

  // Browser only: whether the visitor must choose how to sign in, and how
  // they are signed in.
  needsLogin: boolean;
  session: SessionKind | null;
  completeLogin: () => void;
  logout: () => void;

  // Switches the app's language: the server is told (the bot writes
  // reminders in it) and data is fetched again so questions follow.
  changeLanguage: (lang: Lang) => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

// A session as it is closed, before the server's own numbers are here.
export interface LeftTest {
  id: string;
  answeredCount: number;
  correctCount: number;
  // Finished; otherwise it can go on.
  over: boolean;
}

export type StudyView = 'topics' | 'tickets' | 'signs';

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { haptic } = useTelegram();
  const { t, lang, setLanguage } = useT();
  const [activeTab, setActiveTabState] = useState<TabType>('home');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [topics, setTopics] = useState<TopicSummary[] | null>(null);
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [studyView, setStudyView] = useState<StudyView>('topics');
  // Kept as a flag, not a sentence, so it reads in whichever language is on.
  const [loadFailed, setLoadFailed] = useState(false);
  const [practiceRequest, setPracticeRequest] = useState<PracticeRequest | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [signDrill, setSignDrill] = useState<{ group?: string } | null>(null);
  const [learning, setLearning] = useState<LearningProfile | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [exams, setExams] = useState<ExamRecord[] | null>(null);
  const [statsFailed, setStatsFailed] = useState(false);
  const [saved, setSavedList] = useState<SavedQuestion[] | null>(null);
  const [explainerAccess, setExplainerAccess] = useState<ExplainerAccess | null>(null);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [diagnosticOpen, setDiagnosticOpen] = useState(false);
  const [twinsOpen, setTwinsOpen] = useState(false);
  const [twinsResume, setTwinsResume] = useState<string>();
  const [battleOpen, setBattleOpen] = useState<string | null>(null);
  const [unfinished, setUnfinished] = useState<Unfinished | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const [numbersOpen, setNumbersOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [session, setSession] = useState<SessionKind | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadAccess = useCallback(() => {
    api
      .getExplainerAccess()
      .then((a) => setExplainerAccess(a ?? null))
      .catch((err) => console.warn('API: access failed', err));
  }, []);

  // A list asked for before the learner saved something is out of date when
  // it comes.
  const savedSeq = useRef(0);
  const statsSeq = useRef(0);
  const unfinishedSeq = useRef(0);
  const loadStats = useCallback(() => {
    const seq = ++statsSeq.current;
    Promise.all([api.getCoverage(), api.getExams()])
      .then(([c, e]) => {
        if (seq !== statsSeq.current) return;
        setCoverage(c);
        setExams(e);
        setStatsFailed(false);
      })
      .catch((err) => {
        if (seq !== statsSeq.current) return;
        console.warn('API: statistics failed', err);
        setStatsFailed(true);
      });
  }, []);
  // Another learner may be next; an answer still on its way is not theirs.
  const clearStats = useCallback(() => {
    statsSeq.current++;
    savedSeq.current++;
    unfinishedSeq.current++;
    setUnfinished(null);
    setSavedList(null);
    setCoverage(null);
    setExams(null);
    setStatsFailed(false);
  }, []);

  const loadSaved = useCallback(() => {
    const seq = ++savedSeq.current;
    api
      .getSaved()
      .then((list) => {
        if (seq === savedSeq.current) setSavedList(list);
      })
      .catch((err) => console.warn('API: saved questions failed', err));
  }, []);

  const loadUnfinished = useCallback(() => {
    const seq = ++unfinishedSeq.current;
    api
      .getUnfinished()
      .then((u) => {
        if (seq === unfinishedSeq.current) setUnfinished(u);
      })
      .catch((err) => console.warn('API: unfinished tests failed', err));
  }, []);

  const refresh = useCallback(async () => {
    loadAccess();
    loadSaved();
    loadUnfinished();
    try {
      const [d, t, k] = await Promise.all([api.getDashboard(), api.getTopics(), api.getTickets()]);
      setDashboard(d);
      setTopics(t);
      setTickets(k);
      setLoadFailed(false);
    } catch (err) {
      console.warn('API: initial load failed', err);
      setLoadFailed(true);
    }
    // The learning profile is extra: without it the app still works, it
    // just cannot personalise.
    api
      .getLearning()
      .then(setLearning)
      .catch((err) => console.warn('API: learning profile failed', err));
  }, [loadAccess, loadSaved, loadUnfinished]);

  useEffect(() => {
    try {
      const dark = localStorage.getItem('avtofast_theme') === 'dark';
      // Read after mount, not during render: the server has no storage, and a
      // first render that differed between the two would fail hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDarkMode(dark);
      document.documentElement.classList.toggle('dark', dark);
    } catch {
      // storage unavailable: stay on the light theme
    }
    // A browser without a session chooses first: sign in or look around.
    const kind = api.sessionKind();
    setSession(kind);
    if (kind === null) setNeedsLogin(true);
    else refresh();
  }, [refresh]);

  // An expired browser session, or a sign-out: back to the sign-in screen.
  useEffect(
    () =>
      api.onLoginRequired(() => {
        setNeedsLogin(true);
        setSession(null);
      }),
    [],
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const savedCount = saved?.length ?? 0;
  // The latest tap on each question, so that an older one that fails does not
  // undo it.
  const lastTap = useRef(new Map<string, number>());
  const setSaved = useCallback(
    (question: SavedQuestion, on: boolean) => {
      const seq = ++savedSeq.current;
      lastTap.current.set(question.id, seq);
      const put = (inList: boolean) =>
        setSavedList((list) => {
          const others = (list ?? []).filter((q) => q.id !== question.id);
          return inList ? [question, ...others] : others;
        });
      haptic('light');
      // On the screen at once; back to what it was if the server did not get it.
      put(on);
      showToast(t(!on ? 'saved.removed' : savedCount === 0 ? 'saved.doneFirst' : 'saved.done'));
      api.setSaved(question.id, on).catch((err) => {
        console.warn('question not saved', err);
        showToast(t('saved.failed'));
        if (lastTap.current.get(question.id) === seq) put(!on);
        loadSaved();
      });
    },
    [savedCount, haptic, showToast, t, loadSaved],
  );

  const goalSeq = useRef(0);
  const setDailyTime = useCallback(
    (daily: DailyId) => {
      const { questions } = DAILY.find((d) => d.id === daily)!;
      const seq = ++goalSeq.current;
      // On the screen at once; the server's numbers follow.
      setDashboard((d) => d && { ...d, dailyGoal: { ...d.dailyGoal, target: questions }, lesson: { ...d.lesson, target: questions } });
      keepDaily(daily);
      api
        .setDailyGoal(questions)
        .catch((err) => {
          console.warn('daily goal not saved', err);
          if (seq === goalSeq.current) showToast(t('goal.notSaved'));
        })
        .then(() => (seq === goalSeq.current ? api.getDashboard() : undefined))
        .then((d) => {
          if (d && seq === goalSeq.current) setDashboard(d);
        })
        .catch((err) => console.warn('API: dashboard failed', err));
    },
    [showToast, t],
  );

  // The time used to be kept on the device only, so the server may have
  // another one. What the learner chose here wins, once.
  const loaded = dashboard !== null;
  useEffect(() => {
    if (!loaded) return;
    const daily = takeDeviceDaily();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (daily) setDailyTime(daily);
  }, [loaded, setDailyTime]);

  const completeLogin = useCallback(() => {
    setNeedsLogin(false);
    setSession(api.sessionKind());
    setDashboard(null);
    setLearning(null);
    setExplainerAccess(null);
    clearStats();
    refresh();
    // What the learner chose before signing in — the goal and the language —
    // goes to their account now that there is one.
    flushPendingGoal();
    api.saveLanguage(api.language()).catch((err) => console.warn('language not saved', err));
  }, [refresh, clearStats]);

  const changeLanguage = useCallback(
    (next: Lang) => {
      if (next === lang) return;
      haptic('selection');
      setLanguage(next);
      if (!session) return;
      api.saveLanguage(next).catch((err) => console.warn('language not saved', err));
      refresh();
    },
    [lang, session, haptic, setLanguage, refresh],
  );

  const logout = useCallback(() => {
    api.logout();
    setDashboard(null);
    setTopics(null);
    setTickets(null);
    setLearning(null);
    setExplainerAccess(null);
    clearStats();
    setPracticeRequest(null);
    setDiagnosticOpen(false);
    setSession(null);
    setNeedsLogin(true);
  }, [clearStats]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('avtofast_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
    haptic('light');
  }, [haptic]);

  const setActiveTab = useCallback(
    (tab: TabType) => {
      haptic('selection');
      setActiveTabState(tab);
      setPracticeRequest(null);
      setSignDrill(null);
      // "Asosiy" on the saved questions or the numbers leads back to home
      // itself, "Profil" on the help page to the profile.
      setSavedOpen(false);
      setNumbersOpen(false);
      setHelpOpen(false);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
    },
    [haptic],
  );

  // Opening the study tab on a given view: home's "Biletlar" lands on the
  // tickets, the nav on whichever view was last open.
  const openStudy = useCallback(
    (view: StudyView) => {
      setStudyView(view);
      setActiveTab('topics');
    },
    [setActiveTab],
  );

  const startPractice = useCallback(
    (request: PracticeRequest) => {
      haptic('medium');
      setPracticeRequest(request);
      // Tests follow one another without passing home, and a new day brings a
      // free explanation.
      loadAccess();
    },
    [haptic, loadAccess],
  );

  // The one just closed, on the screen at once; the server's word follows.
  const noteLeft = useCallback((left: LeftTest | undefined, kind: keyof Unfinished) => {
    if (!left) return;
    setUnfinished((u) => {
      const was = u?.[kind];
      if (!was) return u;
      // A new one that has an answer has ended the one left before it.
      if (was.id !== left.id) return left.answeredCount > 0 ? { ...u, [kind]: null } : u;
      return { ...u, [kind]: left.over ? null : { ...was, answeredCount: left.answeredCount, correctCount: left.correctCount } };
    });
  }, []);

  const closePractice = useCallback(({ lesson, test }: { lesson?: LessonStatus; test?: LeftTest } = {}) => {
    setPracticeRequest(null);
    noteLeft(test, lesson ? 'lesson' : 'test');
    // On the screen at once; the server's numbers follow.
    if (lesson) setDashboard((d) => d && { ...d, lesson: { ...d.lesson, answered: lesson.answered } });
    // Scores and coverage changed: the topic list and home stats should show it.
    refresh();
  }, [refresh, noteLeft]);

  const waiting = unfinished?.test;
  const resumeTest = useCallback(() => {
    if (!waiting) return;
    if (waiting.mode === 'twins') {
      haptic('medium');
      setTwinsResume(waiting.id);
      setTwinsOpen(true);
    } else startPractice(resumeRequest(waiting));
  }, [waiting, haptic, startPractice]);

  const finishTest = useCallback(() => {
    if (!waiting) return;
    haptic('light');
    // An answer still on its way would bring it back.
    unfinishedSeq.current++;
    setUnfinished((u) => u && { ...u, test: null });
    api
      .completePractice(waiting.id)
      .then(() => {
        showToast(t('resume.finished', { correct: waiting.correctCount, n: waiting.answeredCount }));
        refresh();
      })
      .catch((err) => {
        console.warn('test not finished', err);
        showToast(t('resume.finishFailed'));
        loadUnfinished();
      });
  }, [waiting, haptic, showToast, t, refresh, loadUnfinished]);

  const openPremium = useCallback(() => setPremiumOpen(true), []);
  const closePremium = useCallback(() => setPremiumOpen(false), []);

  const startSignDrill = useCallback(
    (group?: string) => {
      haptic('medium');
      setSignDrill({ group });
    },
    [haptic],
  );

  const closeSignDrill = useCallback(() => setSignDrill(null), []);

  const startTwins = useCallback(() => {
    haptic('medium');
    setTwinsResume(undefined);
    setTwinsOpen(true);
  }, [haptic]);

  const openBattle = useCallback(() => {
    haptic('medium');
    setBattleOpen('');
  }, [haptic]);

  const closeBattle = useCallback(() => {
    setBattleOpen(null);
    refresh();
  }, [refresh]);

  const closeTwins = useCallback((left?: LeftTest) => {
    setTwinsOpen(false);
    noteLeft(left, 'test');
    refresh();
  }, [refresh, noteLeft]);

  const openSaved = useCallback(() => {
    haptic('light');
    setSavedOpen(true);
    window.scrollTo({ top: 0 });
    // Still on its way, or it failed: ask again.
    if (!saved) loadSaved();
  }, [haptic, saved, loadSaved]);

  const closeSaved = useCallback(() => {
    setSavedOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const openNumbers = useCallback(() => {
    haptic('light');
    setNumbersOpen(true);
    window.scrollTo({ top: 0 });
  }, [haptic]);

  const closeNumbers = useCallback(() => {
    setNumbersOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const openHelp = useCallback(() => {
    haptic('light');
    setHelpOpen(true);
  }, [haptic]);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const openDiagnostic = useCallback(() => {
    haptic('medium');
    setPracticeRequest(null);
    setDiagnosticOpen(true);
  }, [haptic]);

  const closeDiagnostic = useCallback(() => {
    setDiagnosticOpen(false);
    refresh();
  }, [refresh]);

  // The bot's buttons open the app at an entry point: ?entry=diagnostic or
  // ?entry=lesson (or the same as a Telegram start_param). Taken once, then
  // dropped from the address so a reload does not repeat it.
  const entryTaken = useRef(false);
  useEffect(() => {
    if (entryTaken.current || typeof window === 'undefined') return;
    entryTaken.current = true;
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const startParam = (window as any).Telegram?.WebApp?.initDataUnsafe?.start_param as string | undefined;
    const entry = params.get('entry') ?? startParam;
    if (params.has('entry')) {
      params.delete('entry');
      const qs = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }
    // Opening on mount, from the address the bot gave: an external input.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (entry === 'diagnostic') setDiagnosticOpen(true);
    else if (entry === 'lesson') setPracticeRequest({ kind: 'lesson' });
    else if (entry === 'battle') setBattleOpen('');
    else if (entry?.startsWith(BATTLE_PREFIX)) setBattleOpen(entry);
  }, []);

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        isDarkMode,
        toggleDarkMode,
        dashboard,
        topics,
        tickets,
        ticketCount: tickets?.length ?? 0,
        studyView,
        openStudy,
        loadError: loadFailed ? t('app.loadError') : null,
        refresh,
        practiceRequest,
        startPractice,
        closePractice,
        learning,
        coverage,
        exams,
        statsFailed,
        loadStats,
        saved,
        setSaved,
        explainerAccess,
        refreshAccess: loadAccess,
        setExplainerAccess,
        setDailyTime,
        premiumOpen,
        openPremium,
        closePremium,
        diagnosticOpen,
        openDiagnostic,
        closeDiagnostic,
        signDrill,
        startSignDrill,
        closeSignDrill,
        twinsOpen,
        twinsResume,
        unfinished,
        resumeTest,
        finishTest,
        savedOpen,
        numbersOpen,
        openNumbers,
        closeNumbers,
        helpOpen,
        openHelp,
        closeHelp,
        openSaved,
        closeSaved,
        startTwins,
        closeTwins,
        battleOpen,
        openBattle,
        closeBattle,
        needsLogin,
        session,
        completeLogin,
        logout,
        changeLanguage,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
};
