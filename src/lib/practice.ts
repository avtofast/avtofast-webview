import { categoryMeta } from '@/data/categories';
import { lessonParts } from '@/lib/lesson';
import type { Lang, TFunction } from '@/i18n';
import type { LessonStatus, PracticeRequest, UnfinishedTest } from '@/types';

export function sessionTitle(request: PracticeRequest, t: TFunction, lang: Lang, lesson?: LessonStatus, finished = false): { title: string; subtitle: string } {
  const topicOrAll = (category?: string) => (category ? categoryMeta(category, lang).title : t('practice.allTopics'));
  if (request.kind === 'topic_test') {
    return { title: categoryMeta(request.category, lang).title, subtitle: t('unit.test', { n: request.testIndex }) };
  }
  if (request.kind === 'sign') {
    return { title: request.code ? t('practice.signTitle', { code: request.code }) : t('practice.signsTitle'), subtitle: request.title || t('practice.allTopics') };
  }
  if (request.kind === 'ticket') {
    return { title: t('practice.ticketTitle', { n: request.ticketNumber }), subtitle: t('practice.ticketsSubtitle') };
  }
  if (request.kind === 'retry') {
    return { title: t('practice.retryTitle'), subtitle: t('unit.qTa', { n: request.questions.length }) };
  }
  if (request.kind === 'lesson' && lesson) {
    const { current, total } = lessonParts(lesson);
    return { title: t('practice.lessonTitle'), subtitle: finished ? t('lesson.partOf', { n: current, total }) : t('lesson.part', { n: current }) };
  }
  if (request.kind === 'lesson') {
    return { title: t('practice.lessonTitle'), subtitle: t('practice.lessonSubtitle') };
  }
  if (request.kind === 'traps') {
    return { title: t('traps.title'), subtitle: t('traps.session') };
  }
  if (request.kind === 'state') {
    return { title: t(`stats.session.${request.state}`), subtitle: topicOrAll(request.category) };
  }
  if (request.kind === 'saved') {
    return { title: t('saved.title'), subtitle: t('practice.allTopics') };
  }
  if (request.kind === 'numbers') {
    return { title: t('numbers.title'), subtitle: request.title ?? t('numbers.session') };
  }
  if (request.kind === 'mistakes') {
    return { title: t('practice.mistakesTitle'), subtitle: topicOrAll(request.category) };
  }
  return { title: t('practice.randomTitle'), subtitle: topicOrAll(request.category) };
}

// A test left halfway as the request that goes on with it. The twins have a
// screen of their own.
export function resumeRequest(test: UnfinishedTest): PracticeRequest {
  const { id: resumeId, category } = test;
  if (test.ticketNumber) return { kind: 'ticket', ticketNumber: test.ticketNumber, resumeId };
  if (category && test.testIndex) return { kind: 'topic_test', category, testIndex: test.testIndex, resumeId };
  switch (test.mode) {
    case 'mistake_review':
      return { kind: 'mistakes', category, resumeId };
    case 'saved':
      return { kind: 'saved', resumeId };
    case 'numbers':
      return { kind: 'numbers', resumeId };
    case 'traps':
      return { kind: 'traps', resumeId };
    case 'new':
    case 'wrong':
    case 'once':
      return { kind: 'state', state: test.mode, category, resumeId };
    case 'sign':
      // Which sign it was is not kept.
      return { kind: 'sign', code: '', title: '', resumeId };
    default:
      return { kind: 'random', category, resumeId };
  }
}

// Which test it is, in one line: the test, and which one of its kind.
export function unfinishedTitle(test: UnfinishedTest, t: TFunction, lang: Lang): string {
  if (test.mode === 'twins') return t('twins.title');
  const request = resumeRequest(test);
  const { title, subtitle } = sessionTitle(request, t, lang);
  const named = request.kind === 'topic_test' || ('category' in request && request.category);
  return named ? `${title} · ${subtitle}` : title;
}
