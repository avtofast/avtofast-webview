import type { Lang } from '@/i18n';
import { resolveMediaUrl } from '@/services/api';
import type { Question } from '@/types';

// The first animations ship with the app. Newer films, like the recordings,
// come with the question.
const ANIMATED = new Set(['pd_2135', 'pd_2198', 'pd_1297']);

export interface Explainer {
  // What the question has. A film can come out before the recording does, and
  // most recordings have no film.
  hasVideo: boolean;
  hasAudio: boolean;
  // The server's word that this learner needs Premium; no addresses then.
  locked: boolean;
  videoUrl?: string;
  audioUrl?: string;
}

export function explainerFor(question: Question | undefined, lang: Lang): Explainer | undefined {
  // A missed question comes back as "<id>#again", then "<id>#again+".
  const id = question?.id.split('#')[0];
  if (!question || !id) return undefined;
  const locked = Boolean(question.audioLocked || question.explainerVideoLocked);
  const shipped = ANIMATED.has(id) && !locked ? `/explainers/${id}-${lang}` : undefined;
  const videoUrl = question.explainerVideoUrl ? resolveMediaUrl(question.explainerVideoUrl) : shipped && `${shipped}.mp4`;
  const audioUrl = question.audioUrl ? resolveMediaUrl(question.audioUrl) : shipped && `${shipped}.m4a`;
  const hasVideo = Boolean(videoUrl || question.explainerVideoLocked || ANIMATED.has(id));
  const hasAudio = Boolean(audioUrl || question.audioLocked);
  return hasVideo || hasAudio ? { hasVideo, hasAudio, locked, videoUrl, audioUrl } : undefined;
}
