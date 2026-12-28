import type {
  Coverage,
  Dashboard,
  DiagnosticSummary,
  ExplainerAccess,
  GivenAnswer,
  OpenedExplainer,
  LearningProfile,
  LessonStatus,
  NumberGroup,
  ExamRecord,
  ExamRules,
  MockExamResult,
  MockExamSession,
  MockExamVerdict,
  PlanOffer,
  PracticeAnswerResult,
  PracticeRequest,
  PracticeSession,
  Question,
  RoadSignGroup,
  SavedQuestion,
  Ticket,
  TopicSummary,
  TopicTest,
  TutorAnswer,
  TutorTurn,
  TwinPair,
  Unfinished,
} from '@/types';
import { apiLocale, type Lang } from '@/i18n/types';
import type { Battle, BattleHome, BattleKind, BattleOffer, BattlePast, BattleRank, BattleReviewItem } from '@/types/battle';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/v1';
const PACK_ID = 'uz-theory-2026-09';

const TOKEN_KEY = 'avtofast_jwt_token';
// Whose token is stored: "tg:<id>" or "guest". A guest token left over from a
// browser visit must not be reused once the same device opens the app inside
// Telegram, or the learner's progress lands on an anonymous account.
const OWNER_KEY = 'avtofast_jwt_owner';
// A browser visitor who chose to look around without signing in.
const GUEST_OK_KEY = 'avtofast_guest_ok';

// How this browser is signed in. In Telegram the Mini App signs in by
// itself; in a browser the learner signs in through the bot ("web") or
// looks around as a guest.
export type SessionKind = 'telegram' | 'web' | 'guest';

// Thrown when a browser has no session and the learner has to choose.
export class LoginRequiredError extends Error {
  constructor() {
    super('login required');
  }
}

export interface WebLoginLink {
  code: string;
  url: string;
  expiresAt: string;
}

export type WebLoginPoll =
  | { status: 'pending' }
  | { status: 'approved'; token: string; displayName: string }
  | { status: 'expired' | 'rejected' };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

interface BackendQuestion {
  id: string;
  category: string;
  image?: { url: string };
  audioUrl?: string;
  audioLocked?: boolean;
  explainerVideoUrl?: string;
  explainerVideoLocked?: boolean;
  whyWrong?: Record<string, string>;
  whyWrongLocked?: boolean;
  source?: { reference?: string };
  prompt: string;
  choices: Array<{ id: string; text: string; position: number }>;
  correctChoiceId?: string;
  explanation?: string;
}

type BackendBattle = Omit<Battle, 'questions' | 'startsAt' | 'openedAt'> & { questions?: BackendQuestion[]; startsInMs: number; openMs: number };

function toBattle({ startsInMs, openMs, questions, ...b }: BackendBattle): Battle {
  const now = performance.now();
  return { ...b, questions: questions?.map(toQuestion), startsAt: now + startsInMs, openedAt: now - openMs };
}

interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

// The imported bank labels every question "YHQ" (some "YHQ (Prepdrive)"),
// which says nothing the explanation does not already cite — the explanation
// itself names the exact clause. Only a specific reference is worth showing.
function specificReference(reference?: string): string | undefined {
  if (!reference || /^YHQ(\s*\(.*\))?$/i.test(reference.trim())) return undefined;
  return reference.trim();
}

function toQuestion(item: BackendQuestion): Question {
  return {
    id: item.id,
    category: item.category,
    imageUrl: item.image?.url || undefined,
    audioUrl: item.audioUrl || undefined,
    audioLocked: item.audioLocked || undefined,
    explainerVideoUrl: item.explainerVideoUrl || undefined,
    explainerVideoLocked: item.explainerVideoLocked || undefined,
    whyWrong: item.whyWrong,
    whyWrongLocked: item.whyWrongLocked || undefined,
    text: item.prompt,
    options: [...item.choices]
      .sort((a, b) => a.position - b.position)
      .map((c) => ({ id: c.id, text: c.text })),
    correctOptionId: item.correctChoiceId || undefined,
    explanation: item.explanation?.trim() || undefined,
    reference: specificReference(item.source?.reference),
  };
}

// Media paths come back relative to the API origin ("/medias/questions/x.webp").
export function resolveMediaUrl(path?: string): string {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  const origin = API_BASE_URL.replace(/\/v1\/?$/, '');
  return `${origin}/${path.replace(/^\/+/, '')}`;
}

function telegramUser(): { initData: string; user: TelegramWebAppUser } | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tg = (window as any).Telegram?.WebApp;
  // The script defines Telegram.WebApp in any browser; only signed initData
  // means the page really runs inside Telegram.
  if (!tg?.initData || !tg?.initDataUnsafe?.user?.id) return null;
  return { initData: tg.initData, user: tg.initDataUnsafe.user };
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

class ApiService {
  private token: string | null = null;
  private loginListeners = new Set<() => void>();
  // One sign-in at a time: every screen asks for data on mount, and without
  // this each of them would create its own guest account.
  private signingIn: Promise<string> | null = null;
  // The learner's language; questions, signs and the plan are asked for in
  // it. Set by the LanguageProvider before the first request.
  private lang: Lang = 'uz';

  setLanguage(lang: Lang) {
    this.lang = lang;
  }

  language(): Lang {
    return this.lang;
  }

  private get locale(): string {
    return apiLocale(this.lang);
  }

  private readStoredToken(owner: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      if (localStorage.getItem(OWNER_KEY) !== owner) return null;
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private storeToken(token: string, owner: string) {
    this.token = token;
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(OWNER_KEY, owner);
    } catch {
      // Private mode: the token still lives for this page load.
    }
  }

  // --- Browser sessions ---

  isTelegram(): boolean {
    return telegramUser() !== null;
  }

  // Which session this browser has, if any.
  sessionKind(): SessionKind | null {
    if (this.isTelegram()) return 'telegram';
    if (this.readStoredToken('web')) return 'web';
    if (this.readStoredToken('guest')) return 'guest';
    try {
      if (localStorage.getItem(GUEST_OK_KEY) === '1') return 'guest';
    } catch {
      // ignore
    }
    return null;
  }

  // Called when a browser session ends or is missing (logged out, token
  // expired): the app shows the sign-in screen.
  onLoginRequired(listener: () => void): () => void {
    this.loginListeners.add(listener);
    return () => this.loginListeners.delete(listener);
  }

  private requireLogin(): never {
    this.loginListeners.forEach((l) => l());
    throw new LoginRequiredError();
  }

  continueAsGuest() {
    try {
      localStorage.setItem(GUEST_OK_KEY, '1');
    } catch {
      // ignore
    }
  }

  logout() {
    this.token = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(OWNER_KEY);
      localStorage.removeItem(GUEST_OK_KEY);
    } catch {
      // ignore
    }
  }

  async startWebLogin(): Promise<WebLoginLink> {
    const res = await fetch(`${API_BASE_URL}/web-login`, { method: 'POST' });
    if (!res.ok) throw new ApiError(res.status, "Kirish havolasini olib bo'lmadi");
    return res.json();
  }

  async pollWebLogin(code: string): Promise<WebLoginPoll> {
    const res = await fetch(`${API_BASE_URL}/web-login/poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (res.status === 202) return { status: 'pending' };
    if (res.status === 410 || res.status === 404) {
      const data = await res.json().catch(() => ({}));
      return { status: data.status === 'rejected' ? 'rejected' : 'expired' };
    }
    if (!res.ok) throw new ApiError(res.status, 'Kirishni tekshirib bo\'lmadi');
    const data: { token: string; user: { displayName: string } } = await res.json();
    // A signed-in learner replaces any guest session this browser had.
    try {
      localStorage.removeItem(GUEST_OK_KEY);
    } catch {
      // ignore
    }
    this.storeToken(data.token, 'web');
    return { status: 'approved', token: data.token, displayName: data.user.displayName };
  }

  private async signIn(): Promise<string> {
    const tg = telegramUser();
    if (!tg) {
      const web = this.readStoredToken('web');
      if (web) {
        this.token = web;
        return web;
      }
    }
    const owner = tg ? `tg:${tg.user.id}` : 'guest';

    const stored = this.readStoredToken(owner);
    if (stored) {
      this.token = stored;
      return stored;
    }
    // A browser makes a guest account only once the visitor chose to look
    // around; otherwise it asks them to sign in.
    if (!tg && this.sessionKind() !== 'guest') this.requireLogin();

    const res = tg
      ? await fetch(`${API_BASE_URL}/auth/telegram`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // Only Telegram's signed initData: the server takes the user from
          // it after checking the signature, never from loose fields.
          body: JSON.stringify({ initData: tg.initData }),
        })
      : await fetch(`${API_BASE_URL}/auth/guest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName: "Avtofast o'quvchisi" }),
        });

    if (!res.ok) throw new ApiError(res.status, 'Tizimga kirib bo\'lmadi');
    const data: { token?: string } = await res.json();
    if (!data.token) throw new ApiError(500, 'Token qaytmadi');
    this.storeToken(data.token, owner);
    return data.token;
  }

  private async ensureToken(): Promise<string> {
    if (this.token) return this.token;
    if (!this.signingIn) {
      this.signingIn = this.signIn().finally(() => {
        this.signingIn = null;
      });
    }
    return this.signingIn;
  }

  private async request<T>(
    path: string,
    init: { method?: string; body?: unknown; idempotent?: boolean; keepalive?: boolean } = {},
    retried = false,
  ): Promise<T> {
    const token = await this.ensureToken();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    if (init.idempotent) headers['Idempotency-Key'] = newIdempotencyKey();

    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      keepalive: init.keepalive,
    });

    // An expired or revoked token: sign in again once, then give up. A
    // browser signed in through Telegram goes back to the sign-in screen
    // rather than quietly becoming a guest.
    if (res.status === 401 && !retried) {
      const wasWeb = !this.isTelegram() && this.readStoredToken('web') !== null;
      this.token = null;
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {
        // ignore
      }
      if (wasWeb) {
        try {
          localStorage.removeItem(OWNER_KEY);
        } catch {
          // ignore
        }
        this.requireLogin();
      }
      return this.request<T>(path, init, true);
    }

    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try {
        const err = await res.json();
        message = err?.error?.message || err?.message || message;
      } catch {
        // non-JSON error body
      }
      throw new ApiError(res.status, message);
    }

    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  // The exam's own rules (question count, time, pass mark) as the server
  // enforces them, so screens never state a number the grader disagrees with.
  async getExamRules(): Promise<ExamRules> {
    const res = await this.request<{ examRules: ExamRules }>('/bootstrap');
    return res.examRules;
  }

  // Answers on their way to the server. What it counts — the day's goal, how
  // much of the lesson is left — is asked for once they are there, but not
  // waited for long.
  private saving = new Set<Promise<unknown>>();

  private async answersSaved(): Promise<void> {
    if (this.saving.size === 0) return;
    await Promise.race([Promise.allSettled([...this.saving]), new Promise((done) => setTimeout(done, 4000))]);
  }

  async getDashboard(): Promise<Dashboard> {
    await this.answersSaved();
    const d = await this.request<Dashboard>('/dashboard');
    return { ...d, lesson: d.lesson ?? { answered: 0, target: d.dailyGoal.target, partSize: 20 }, weakCategories: d.weakCategories ?? [] };
  }

  async getTopics(): Promise<TopicSummary[]> {
    const res = await this.request<{ items: TopicSummary[] }>(`/topics?packId=${PACK_ID}`);
    return res.items ?? [];
  }

  async getTopicTests(category: string): Promise<TopicTest[]> {
    const res = await this.request<{ items: TopicTest[] }>(
      `/topics/${encodeURIComponent(category)}/tests?packId=${PACK_ID}`,
    );
    return res.items ?? [];
  }

  async getNumbers(): Promise<NumberGroup[]> {
    const res = await this.request<{ items: NumberGroup[] | null }>(`/numbers?packId=${PACK_ID}&locale=${this.locale}`);
    return res.items ?? [];
  }

  async getRoadSigns(): Promise<RoadSignGroup[]> {
    const res = await this.request<{ groups: RoadSignGroup[] }>(`/road-signs?locale=${this.locale}`);
    return res.groups ?? [];
  }

  async getTickets(): Promise<Ticket[]> {
    const res = await this.request<{ items: Ticket[] }>(`/tickets?packId=${PACK_ID}`);
    return res.items ?? [];
  }

  async getExplainerAccess(): Promise<ExplainerAccess | undefined> {
    const res = await this.request<{ explainers?: ExplainerAccess; expiresAt?: string | null }>('/entitlements');
    if (res.explainers?.state !== 'premium') return res.explainers;
    return { ...res.explainers, premiumUntil: res.expiresAt ?? undefined };
  }

  // Opens a question's audio and video for good, taking one off the free
  // questions unless there is Premium. 403 when none is left.
  async openExplainer(questionId: string): Promise<OpenedExplainer & { access: ExplainerAccess }> {
    return this.request(`/explainers/${encodeURIComponent(questionId)}/open`, { method: 'POST', body: { locale: this.locale } });
  }

  async setDailyGoal(questions: number): Promise<void> {
    await this.request('/me/daily-goal', { method: 'PUT', body: { questions }, idempotent: true });
  }

  async getPlans(): Promise<PlanOffer> {
    const res = await this.request<{ items: PlanOffer['plans']; payUrl?: string }>('/plans');
    // Only ever a Telegram link.
    const payUrl = res.payUrl?.startsWith('https://t.me/') ? res.payUrl : undefined;
    return { plans: res.items ?? [], payUrl };
  }

  async startPractice(request: Exclude<PracticeRequest, { kind: 'retry' }>): Promise<PracticeSession> {
    type Res = { id: string; questions: BackendQuestion[]; answers?: GivenAnswer[]; lesson?: LessonStatus };
    const toSession = (res: Res): PracticeSession => ({
      id: res.id,
      request,
      questions: (res.questions ?? []).map(toQuestion),
      given: res.answers,
      lesson: res.lesson,
    });
    if (request.resumeId) {
      await this.answersSaved();
      return toSession(await this.request<Res>(`/practice-sessions/${request.resumeId}/resume`, { method: 'POST', body: { locale: this.locale } }));
    }

    const body: Record<string, unknown> = { packId: PACK_ID, locale: this.locale, questionCount: 20 };
    // The same lesson, test or ticket left halfway goes on.
    if (request.kind === 'lesson' || request.kind === 'topic_test' || request.kind === 'ticket') {
      body.resume = true;
      await this.answersSaved();
    }
    if (request.kind === 'topic_test') {
      body.mode = 'category';
      body.category = request.category;
      body.testIndex = request.testIndex;
    } else if (request.kind === 'sign') {
      body.mode = 'sign';
      body.signCode = request.code;
    } else if (request.kind === 'ticket') {
      body.mode = 'ticket';
      body.ticketNumber = request.ticketNumber;
    } else if (request.kind === 'lesson') {
      // The server knows which part of the day's lesson comes now.
      body.mode = 'lesson';
      delete body.questionCount;
    } else if (request.kind === 'traps') {
      body.mode = 'traps';
    } else if (request.kind === 'saved') {
      body.mode = 'saved';
      if (request.first) body.questionId = request.first;
      await this.answersSaved();
    } else if (request.kind === 'numbers') {
      // The ones just answered wrong come first.
      body.mode = 'numbers';
      if (request.group) body.numberGroup = request.group;
      await this.answersSaved();
    } else if (request.kind === 'state') {
      // What was just answered has changed its state.
      body.mode = request.state;
      if (request.category) body.category = request.category;
      await this.answersSaved();
    } else if (request.kind === 'mistakes') {
      // As many as are due, never filled up with others.
      body.mode = 'mistake_review';
      if (request.category) body.category = request.category;
      await this.answersSaved();
    } else {
      body.mode = 'adaptive';
      if (request.category) body.category = request.category;
    }

    const res = await this.request<Res>('/practice-sessions', {
      method: 'POST',
      body,
      idempotent: true,
    }).catch((err) => {
      // None left for now is an empty set, not a failure.
      if (['traps', 'state', 'saved', 'mistakes'].includes(request.kind) && err instanceof ApiError && err.status === 404) return { id: '', questions: [], lesson: undefined };
      throw err;
    });
    return toSession(res);
  }

  // Twin questions, ten pairs at a time.
  async startTwins(resumeId?: string): Promise<{ id: string; pairs: TwinPair[]; given: GivenAnswer[] }> {
    // Pairs just answered go to the back of the queue.
    await this.answersSaved();
    const res = await this.request<{
      id: string;
      questions: BackendQuestion[];
      twins?: Array<Omit<TwinPair, 'questions'> & { questions: [string, string] }>;
      answers?: GivenAnswer[];
    }>(resumeId ? `/practice-sessions/${resumeId}/resume` : '/practice-sessions', {
      method: 'POST',
      body: resumeId ? { locale: this.locale } : { mode: 'twins', packId: PACK_ID, locale: this.locale, questionCount: 20 },
      idempotent: !resumeId,
    });
    const byId = new Map(res.questions.map((q) => [q.id, toQuestion(q)]));
    const pairs = (res.twins ?? []).flatMap((p) => {
      const [a, b] = [byId.get(p.questions[0]), byId.get(p.questions[1])];
      return a && b ? [{ ...p, questions: [a, b] as [Question, Question] }] : [];
    });
    return { id: res.id, pairs, given: res.answers ?? [] };
  }

  // What the learner left halfway.
  async getUnfinished(): Promise<Unfinished> {
    await this.answersSaved();
    return this.request<Unfinished>(`/practice-sessions/unfinished?packId=${PACK_ID}`);
  }

  // --- "Bellashuv": a live battle with another learner ---

  async getBattles(): Promise<BattleHome> {
    return this.request<BattleHome>('/battles');
  }

  async createBattle(kind: BattleKind, replayId?: number): Promise<Battle> {
    return toBattle(await this.request<BackendBattle>('/battles', { method: 'POST', body: { kind, packId: PACK_ID, locale: this.locale, replayId } }));
  }

  // Asked again and again while the battle is on the screen: this is also how
  // the server knows that the learner is there.
  async getBattle(id: string, questions = false): Promise<Battle> {
    return toBattle(await this.request<BackendBattle>(`/battles/${id}?locale=${this.locale}${questions ? '&questions=true' : ''}`));
  }

  async joinBattle(id: string): Promise<Battle> {
    return toBattle(await this.request<BackendBattle>(`/battles/${id}/join?locale=${this.locale}`, { method: 'POST' }));
  }

  async rematch(id: string): Promise<Battle> {
    return toBattle(await this.request<BackendBattle>(`/battles/${id}/rematch?locale=${this.locale}`, { method: 'POST' }));
  }

  // Writes to the awaited rival through the bot; false if nothing was sent.
  async callRival(id: string): Promise<boolean> {
    return (await this.request<{ sent: boolean }>(`/battles/${id}/call`, { method: 'POST' })).sent;
  }

  // An empty choice is time run out. Safe to send again.
  async answerBattle(id: string, index: number, choiceId: string): Promise<{ mark: string; correctChoiceId: string; battle: Battle }> {
    const res = await this.request<{ mark: string; correctChoiceId: string; battle: BackendBattle }>(`/battles/${id}/answers`, {
      method: 'POST',
      body: { index, choiceId, locale: this.locale },
    });
    return { ...res, battle: toBattle(res.battle) };
  }

  // Without giveUp only a search or a call is withdrawn: a battle that has
  // begun in the meantime goes on.
  async leaveBattle(id: string, giveUp = false): Promise<Battle> {
    return toBattle(
      await this.request<BackendBattle>(`/battles/${id}/leave?locale=${this.locale}${giveUp ? '&giveUp=true' : ''}`, { method: 'POST', keepalive: true }),
    );
  }

  async getBattleReview(id: string): Promise<BattleReviewItem[]> {
    const res = await this.request<{ items: Array<{ question: BackendQuestion; choice: string }> }>(`/battles/${id}/review?locale=${this.locale}`);
    return res.items.map((i) => ({ question: toQuestion(i.question), choice: i.choice }));
  }

  async getBattleOffer(): Promise<BattleOffer | null> {
    return (await this.request<{ offer: BattleOffer | null }>(`/battles/offer?packId=${PACK_ID}`)).offer;
  }

  async getBattleRanking(period: 'week' | 'month'): Promise<{ items: BattleRank[]; me?: BattleRank }> {
    return this.request(`/battles/ranking?period=${period}`);
  }

  async getBattleHistory(): Promise<BattlePast[]> {
    return (await this.request<{ items: BattlePast[] }>('/battles/history')).items;
  }

  // The placement test is a practice session in mode "diagnostic": the
  // questions come without answers, and answers are graded by the server.
  async startDiagnostic(): Promise<{ id: string; questions: Question[] }> {
    const res = await this.request<{ id: string; questions: BackendQuestion[] }>('/practice-sessions', {
      method: 'POST',
      body: { mode: 'diagnostic', packId: PACK_ID, locale: this.locale },
      idempotent: true,
    });
    return { id: res.id, questions: (res.questions ?? []).map(toQuestion) };
  }

  async completeDiagnostic(sessionId: string): Promise<DiagnosticSummary> {
    await this.completePractice(sessionId).catch(() => undefined);
    return this.request<DiagnosticSummary>(`/diagnostics/${sessionId}/complete`, { method: 'POST', idempotent: true });
  }

  async getLearning(): Promise<LearningProfile> {
    return this.request<LearningProfile>(`/me/learning?packId=${PACK_ID}`);
  }

  async getCoverage(): Promise<Coverage> {
    await this.answersSaved();
    return this.request<Coverage>(`/me/coverage?packId=${PACK_ID}`);
  }

  async getSaved(): Promise<SavedQuestion[]> {
    await this.answersSaved();
    const res = await this.request<{ items: SavedQuestion[] | null }>(`/me/saved-questions?packId=${PACK_ID}&locale=${this.locale}`);
    return res.items ?? [];
  }

  // The last save of each question still on its way. The next one waits for
  // it, so that two quick taps cannot arrive in the wrong order.
  private lastSave = new Map<string, Promise<void>>();

  async setSaved(questionId: string, on: boolean): Promise<void> {
    const before = this.lastSave.get(questionId) ?? Promise.resolve();
    const sent = before
      .catch(() => undefined)
      .then(() => this.request<void>(`/me/saved-questions/${encodeURIComponent(questionId)}`, { method: on ? 'PUT' : 'DELETE' }));
    this.lastSave.set(questionId, sent);
    this.saving.add(sent);
    try {
      await sent;
    } finally {
      this.saving.delete(sent);
      if (this.lastSave.get(questionId) === sent) this.lastSave.delete(questionId);
    }
  }

  // Finished mock exams, latest first.
  async getExams(): Promise<ExamRecord[]> {
    const res = await this.request<{
      items: (Omit<ExamRecord, 'minutes'> & { status: string; completedAt?: string })[] | null;
    }>('/mock-exams?limit=100');
    return (res.items ?? []).flatMap(({ status, completedAt, id, startedAt, questionCount, correctCount, passed }) =>
      status === 'completed' && completedAt
        ? [{ id, startedAt, questionCount, correctCount, passed, minutes: Math.max(1, Math.round((Date.parse(completedAt) - Date.parse(startedAt)) / 60000)) }]
        : [],
    );
  }

  // The learner's goal: when the exam is and how much to do a day.
  async saveOnboarding(targetExamDate: string, dailyQuestionGoal: number): Promise<void> {
    await this.request('/me/onboarding', {
      method: 'PUT',
      body: {
        acquisitionSource: 'telegram',
        knowledgeLevel: 'beginner',
        locale: this.locale,
        targetExamDate,
        dailyQuestionGoal,
      },
      idempotent: true,
    });
  }

  // The language the bot writes reminders in. PATCH /me/preferences replaces
  // every preference at once, so the others are read first and sent back
  // unchanged.
  async saveLanguage(lang: Lang): Promise<void> {
    const me = await this.request<{ preferences?: Record<string, string> | null }>('/me');
    await this.request('/me/preferences', {
      method: 'PATCH',
      body: { ...(me.preferences ?? {}), locale: apiLocale(lang) },
      idempotent: true,
    });
  }

  async submitPracticeAnswer(
    sessionId: string,
    questionId: string,
    choiceId: string,
    elapsedMs: number,
  ): Promise<PracticeAnswerResult> {
    const sent = this.request<PracticeAnswerResult>(`/practice-sessions/${sessionId}/answers`, {
      method: 'POST',
      body: { questionId, selectedChoiceId: choiceId, elapsedMs: Math.round(elapsedMs) },
      idempotent: true,
    });
    this.saving.add(sent);
    const res = await sent.finally(() => this.saving.delete(sent));
    return { ...res, reference: specificReference(res.reference) ?? '' };
  }

  async completePractice(sessionId: string): Promise<{ answeredCount: number; correctCount: number }> {
    const sent = this.request<{ answeredCount: number; correctCount: number }>(`/practice-sessions/${sessionId}/complete`, { method: 'POST', idempotent: true });
    // What is asked for next — the same test once more — must know it is over.
    this.saving.add(sent);
    return sent.finally(() => this.saving.delete(sent));
  }

  async createMockExam(): Promise<MockExamSession> {
    const res = await this.request<{
      id: string;
      deadlineAt: string;
      passCorrectCount: number;
      questions: BackendQuestion[];
    }>('/mock-exams', {
      method: 'POST',
      body: { packId: PACK_ID, locale: this.locale, format: 'official_20_live' },
      idempotent: true,
    });
    return {
      id: res.id,
      deadlineAt: res.deadlineAt,
      passCorrectCount: res.passCorrectCount,
      // The exam is graded on the server, one answer at a time; the client
      // never holds the key to a question not answered yet.
      questions: (res.questions ?? []).map((q) => ({ ...toQuestion(q), correctOptionId: undefined, explanation: undefined })),
    };
  }

  async submitMockAnswer(examId: string, questionId: string, choiceId: string, elapsedMs: number): Promise<MockExamVerdict> {
    return this.request<MockExamVerdict>(`/mock-exams/${examId}/answers/${encodeURIComponent(questionId)}`, {
      method: 'PUT',
      body: { selectedChoiceId: choiceId, elapsedMs: Math.round(elapsedMs) },
    });
  }

  async submitMockExam(examId: string): Promise<MockExamResult> {
    const res = await this.request<MockExamResult>(`/mock-exams/${examId}/submit`, { method: 'POST', idempotent: true });
    return {
      ...res,
      review: (res.review ?? []).map((r) => ({ ...r, reference: specificReference(r.reference) ?? '' })),
    };
  }

  async askTutor(request: {
    message: string;
    questionId?: string;
    selectedChoiceId?: string;
    history: TutorTurn[];
  }): Promise<TutorAnswer> {
    const res = await this.request<TutorAnswer>('/ai/tutor', { method: 'POST', body: request });
    return { ...res, citations: res.citations ?? [] };
  }
}

export const api = new ApiService();
