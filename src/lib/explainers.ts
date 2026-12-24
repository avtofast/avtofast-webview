import type { Lang } from '@/i18n';
import { resolveMediaUrl } from '@/services/api';
import type { Question } from '@/types';

// Short animations, made for the questions people most often misread. The
// first ones ship with the app; the recordings come with the question.
const ANIMATED = new Set(['pd_2135', 'pd_2198', 'pd_1297']);

export interface Explainer {
  // Absent on most questions: they have a recording but no animation.
  videoUrl?: string;
  // Absent while the explanation is locked.
  audioUrl?: string;
}

export function explainerFor(question: Question | undefined, lang: Lang): Explainer | undefined {
  // A missed question comes back as "<id>#again", then "<id>#again+".
  const id = question?.id.split('#')[0];
  if (!question || !id) return undefined;
  const recorded = question.audioUrl ? resolveMediaUrl(question.audioUrl) : undefined;
  if (ANIMATED.has(id)) {
    const base = `/explainers/${id}-${lang}`;
    return { videoUrl: `${base}.mp4`, audioUrl: recorded ?? `${base}.m4a` };
  }
  return recorded || question.audioLocked ? { audioUrl: recorded } : undefined;
}
