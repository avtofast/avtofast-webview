import { resolveMediaUrl } from '@/services/api';
import type { OpenedExplainer, Question } from '@/types';

export interface Explainer {
  // What the question has. A film can come out before the recording does, and
  // most recordings have no film.
  hasVideo: boolean;
  hasAudio: boolean;
  // Opened by this learner, so the addresses are here. Until then the server
  // only says what there is.
  open: boolean;
  videoUrl?: string;
  audioUrl?: string;
}

// The question's own id. A missed one comes back as "<id>#again", then
// "<id>#again+".
export const questionKey = (question: Question) => question.id.split('#')[0];

// opened: what the server gave when the learner opened it in this session.
export function explainerFor(question: Question | undefined, opened?: OpenedExplainer): Explainer | undefined {
  if (!question) return undefined;
  const videoUrl = resolveMediaUrl(opened?.videoUrl ?? question.explainerVideoUrl);
  const audioUrl = resolveMediaUrl(opened?.audioUrl ?? question.audioUrl);
  const hasVideo = Boolean(videoUrl || question.explainerVideoLocked);
  const hasAudio = Boolean(audioUrl || question.audioLocked);
  return hasVideo || hasAudio ? { hasVideo, hasAudio, open: Boolean(videoUrl || audioUrl), videoUrl, audioUrl } : undefined;
}
