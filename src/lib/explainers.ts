import type { Lang } from '@/i18n';

// Spoken explanations with a short animation, made for the questions people
// most often misread. The files ship with the app while the first ones are
// being reviewed; after that they belong with the question on the server.
const EXPLAINED = new Set(['pd_2135', 'pd_2198', 'pd_1297']);

export interface Explainer {
  videoUrl: string;
  audioUrl: string;
}

export function explainerFor(questionId: string | undefined, lang: Lang): Explainer | undefined {
  // A missed question comes back as "<id>#again", then "<id>#again+".
  const id = questionId?.split('#')[0];
  if (!id || !EXPLAINED.has(id)) return undefined;
  const base = `/explainers/${id}-${lang}`;
  return { videoUrl: `${base}.mp4`, audioUrl: `${base}.m4a` };
}
