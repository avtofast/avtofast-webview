import type { TFunction } from '@/i18n';

// The official theory exam: 20 questions, at most two mistakes. Every score
// in the app (tickets, practice results, topic tests, weak spots) is judged
// against this one bar. The server grades mock exams with the same number
// (EXAM_PASS_COUNT in avtofast-back) and serves it from /v1/bootstrap.
export const EXAM_QUESTION_COUNT = 20;
export const EXAM_PASS_COUNT = 18;
export const EXAM_PASS_RATIO = EXAM_PASS_COUNT / EXAM_QUESTION_COUNT;
export const EXAM_PASS_PERCENT = Math.round(EXAM_PASS_RATIO * 100);
// "20 tadan kamida 18 ta to'g'ri", in the learner's language.
export function examPassRule(t: TFunction): string {
  return t('exam.passRule', { total: EXAM_QUESTION_COUNT, pass: EXAM_PASS_COUNT });
}

// Green at the pass bar, amber from 60%, red below.
export function scoreTone(ratio: number): 'success' | 'warning' | 'danger' {
  return ratio >= EXAM_PASS_RATIO ? 'success' : ratio >= 0.6 ? 'warning' : 'danger';
}
