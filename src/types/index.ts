export type TabType = 'home' | 'topics' | 'stats' | 'ai' | 'exam' | 'profile';

export interface TrafficSign {
  id: string;
  name: string;
  code: string;
  category: string;
  image?: string;
  description: string;
}

export interface QuestionOption {
  id: string;
  text: string;
}

// One exam question as the backend serves it. Explanation and reference are
// the official text from the question bank — never generated on the client,
// because a learner trusts this screen to be the rule as written.
export interface Question {
  id: string;
  category: string;
  imageUrl?: string;
  // The spoken explanation, in the learner's language. When it exists but
  // needs Premium, only audioLocked is set.
  audioUrl?: string;
  audioLocked?: boolean;
  // The filmed explanation, with a voice.
  explainerVideoUrl?: string;
  explainerVideoLocked?: boolean;
  // Why each wrong option is wrong, by its id. Opened together with the audio
  // and video; until then only whyWrongLocked is set.
  whyWrong?: Record<string, string>;
  whyWrongLocked?: boolean;
  text: string;
  options: QuestionOption[];
  correctOptionId?: string;
  explanation?: string;
  reference?: string;
}

// One row of the topics list (GET /topics). A topic is a chapter of the
// Yo'l harakati qoidalari or a section of one of its appendices; category is
// its key.
export interface TopicSummary {
  category: string;
  title: string;
  group: string;
  groupTitle: string;
  // What the topic covers in the Rules, e.g. "YHQ 16-bob, 104-band".
  source?: string;
  questionCount: number;
  testCount: number;
  completedTests: number;
  accuracyPercent: number;
  dueMistakes: number;
}

// One exam ticket ("bilet", GET /tickets): a fixed set of questions across
// topics, numbered as on Prepdrive and at the exam centres.
export interface Ticket {
  number: number;
  questionCount: number;
  attempts: number;
  bestCorrect?: number;
  lastAttemptAt?: string;
}

// A road sign of the reference (GET /road-signs). Description is the Rules'
// appendix 1 wording for it, verbatim, paragraph by paragraph.
export interface RoadSign {
  code: string;
  title: string;
  imageUrl: string;
  description: string[];
  questionCount: number;
}

export interface RoadSignGroup {
  key: string;
  title: string;
  signs: RoadSign[];
}

// One numbered test inside a topic (GET /topics/:category/tests).
export interface TopicTest {
  index: number;
  questionCount: number;
  attempts: number;
  bestCorrect?: number;
  lastAttemptAt?: string;
}

export interface WeakCategory {
  category: string;
  accuracyPercent: number;
  dueMistakes: number;
}

// How far the learner is with today's lesson, in questions. It is given
// partSize at a time.
export interface LessonStatus {
  answered: number;
  target: number;
  partSize: number;
}

// GET /dashboard, as the home and profile screens read it.
export interface Dashboard {
  xp: number;
  level: number;
  streakDays: number;
  dailyGoal: { completed: number; target: number };
  lesson: LessonStatus;
  readinessScore: number;
  accuracyPercent: number;
  completedMockExams: number;
  dueMistakeCount: number;
  weakCategories: WeakCategory[];
  nextRecommendedAction: string;
}

// Where the learner stands on a question: the last two answers right, only the
// last one, the last one wrong, or never answered.
export type QuestionState = 'strong' | 'once' | 'wrong' | 'new';

// The states with something left to do in them.
export type UnfinishedState = Exclude<QuestionState, 'strong'>;

export type CoverageCounts = Record<QuestionState, number> & { total: number };

export type TopicCoverage = CoverageCounts & { category: string };

// How much of the question bank is worked through (GET /me/coverage).
export type Coverage = CoverageCounts & { topics: TopicCoverage[] };

// A question the learner saved to come back to (GET /me/saved-questions).
export interface SavedQuestion {
  id: string;
  category: string;
  prompt: string;
  state: QuestionState;
  savedAt: string;
}

// A finished mock exam.
export interface ExamRecord {
  id: string;
  startedAt: string;
  minutes: number;
  questionCount: number;
  correctCount: number;
  passed: boolean;
}

// What the practice screen is asked to run. A numbered topic test is a fixed
// slice of the bank; mistakes and random are drawn by the server per attempt;
// retry re-runs questions the learner just got wrong, straight away — the
// server only offers a mistake for review a day later.
export type PracticeRequest = PracticeKind & {
  // The session left halfway that goes on; without it a new one begins.
  resumeId?: string;
};

type PracticeKind =
  | { kind: 'topic_test'; category: string; testIndex: number }
  | { kind: 'mistakes'; category?: string }
  | { kind: 'random'; category?: string }
  | { kind: 'ticket'; ticketNumber: number }
  | { kind: 'sign'; code: string; title: string }
  // "Bugungi dars": due reviews, the weakest topics, and a mix — chosen by
  // the server's learning engine, the next part of the day's lesson each time.
  | { kind: 'lesson' }
  // "Qopqonli savollar": what learners most often get wrong at the first try.
  | { kind: 'traps' }
  // The learner's own questions by where they stand on each: never met, wrong
  // the last time, or right only once.
  | { kind: 'state'; state: UnfinishedState; category?: string }
  // "Saqlanganlar": the questions the learner saved, from one of them if given.
  | { kind: 'saved'; first?: string }
  // "Raqamlar": the questions that ask for a number, of one group if given.
  | { kind: 'numbers'; group?: string; title?: string }
  | { kind: 'retry'; questions: Question[] };

// A session left halfway, as the server tells of it.
export interface UnfinishedTest {
  id: string;
  mode: string;
  category?: string;
  testIndex?: number;
  ticketNumber?: number;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
}

// "Raqamlar": one group of the numbers of the Rules, such as the speeds.
export interface NumberGroup {
  id: string;
  title: string;
  questionCount: number;
  sections: NumberSection[];
}

export interface NumberSection {
  title: string;
  numbers: NumberCard[];
}

export interface NumberCard {
  value: string;
  unit: string;
  // The most that is allowed: drawn as a speed limit sign.
  limit?: boolean;
  // The cases the number belongs to.
  facts: string[];
}

export interface Unfinished {
  // The last test of any kind but a lesson, and the lesson.
  test: UnfinishedTest | null;
  lesson: UnfinishedTest | null;
}

export interface GivenAnswer {
  questionId: string;
  selectedChoiceId: string;
  isCorrect: boolean;
  elapsedMs: number;
  answeredAt: string;
}

export interface PracticeSession {
  id: string;
  request: PracticeRequest;
  questions: Question[];
  // Given before, when the session goes on from where it was left.
  given?: GivenAnswer[];
  // A lesson only: how far it was when this part began.
  lesson?: LessonStatus;
}

export interface PracticeAnswerResult {
  questionId: string;
  isCorrect: boolean;
  correctChoiceId: string;
  explanation: string;
  reference: string;
}

export interface ExamRules {
  questionCount: number;
  durationSeconds: number;
  passCorrectCount: number;
}

export interface MockExamSession {
  id: string;
  deadlineAt: string;
  passCorrectCount: number;
  questions: Question[];
}

// The verdict on one exam answer. The first answer is final, so
// selectedChoiceId is the one on record even if a repeated request differs.
export interface MockExamVerdict {
  selectedChoiceId: string;
  correctChoiceId: string;
  isCorrect: boolean;
  mistakeCount: number;
  // One mistake over the limit: the exam is over.
  failed: boolean;
}

export interface MockExamReviewItem {
  questionId: string;
  selectedChoiceId: string;
  correctChoiceId: string;
  isCorrect: boolean;
  explanation: string;
  reference: string;
  // As in Question.
  whyWrong?: Record<string, string>;
  whyWrongLocked?: boolean;
}

export interface MockExamResult {
  correctCount: number;
  questionCount: number;
  passCorrectCount: number;
  passed: boolean;
  scorePercent: number;
  review: MockExamReviewItem[];
}

// POST /ai/tutor. Every citation is an official explanation from the question
// bank, chosen on the server from the sources the answer used — never text
// the model wrote — so the clause shown is one the bank really cites.
export interface TutorCitation {
  id: string;
  // "rule": official legal text from lex.uz — the Yo'l harakati qoidalari,
  // the Yo'l harakati to'g'risidagi qonun or the traffic articles of MJtK.
  // "question": a bank question's official explanation.
  kind: 'rule' | 'question';
  questionId?: string;
  // Where the source sits: chapter or appendix and clause number for a rule.
  clause?: string;
  text: string;
  // The rule's paragraph on lex.uz.
  url?: string;
}

export interface TutorAnswer {
  answer: string;
  // False when the official sources do not cover the question; the answer is
  // then a fixed "not in my sources" text and there are no citations.
  grounded: boolean;
  citations: TutorCitation[];
}

export interface TutorTurn {
  role: 'user' | 'assistant';
  text: string;
}

// The question a learner just got wrong, handed from the explanation card to
// the tutor so its official explanation is always one of the sources.
export interface TutorContext {
  questionId: string;
  questionText: string;
  selectedChoiceId?: string;
  selectedText?: string;
  correctText?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  grounded?: boolean;
  citations?: TutorCitation[];
  // An AI bubble standing in for a request that failed; retrying resends
  // the user message it answers.
  failed?: boolean;
}

// The learning engine's view of a learner (GET /me/learning). Mastery is the
// estimated chance (0..1) of answering a question of the group or topic right.
export type MasteryLevel = 'unknown' | 'weak' | 'fair' | 'strong';

export interface GroupMastery {
  key: string;
  title: string;
  answered: number;
  correct: number;
  mastery: number;
  weight: number;
  level: MasteryLevel;
}

export interface TopicMastery {
  category: string;
  group: string;
  title: string;
  answered: number;
  correct: number;
  mastery: number;
}

export interface DiagnosticSummary {
  sessionId: string;
  completedAt: string;
  correct: number;
  total: number;
  groups: GroupMastery[];
  passProbability: number;
  level: 'beginner' | 'intermediate' | 'advanced';
}

export interface LearningProfile {
  groups: GroupMastery[];
  topics: TopicMastery[];
  // Null until there is enough evidence (a placement test or enough answers).
  passProbability: number | null;
  focus: TopicMastery[];
  diagnostic: DiagnosticSummary | null;
  // Trap questions ready for this learner. 0 until enough learners have
  // answered to know which questions are hard; missing on an older server.
  trapQuestionCount?: number;
  // Pairs of twin questions there are; missing on an older server.
  twinPairCount?: number;
}

// Two questions that look alike and have different answers.
export interface TwinPair {
  questions: [Question, Question];
  // The same picture on both: side by side, once is enough.
  samePicture: boolean;
  // The words that tell them apart, as in each question's text; empty when
  // only the pictures differ.
  marks: [string, string];
  note: string;
}

// Whether this learner can open the audio and video explanations.
export interface ExplainerAccess {
  // free: some questions can still be opened without Premium.
  state: 'premium' | 'free' | 'locked';
  // How many more questions can be opened now.
  freeLeft: number;
  // The first ones are used up: from here it is one a day.
  daily: boolean;
  // When Premium ends; absent without it.
  premiumUntil?: string;
}

// One question's explanations, as the server gives them out.
export interface OpenedExplainer {
  audioUrl?: string;
  videoUrl?: string;
  whyWrong?: Record<string, string>;
}

// What is on sale. Without payUrl nothing is yet; with it, the bot sells the
// tariff whose code is added: <payUrl>_month.
export interface PlanOffer {
  plans: Plan[];
  payUrl?: string;
}

export interface Plan {
  id: number;
  code: string;
  durationDays: number;
  priceUzs: number;
  highlight: boolean;
}
