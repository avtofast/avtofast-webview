'use client';

import React, { useEffect, useRef } from 'react';
import { Headphones, Play, X } from 'lucide-react';
import { useT } from '@/i18n';
import { noteSeen, useNotes, type NoteId } from '@/lib/tour';

interface FirstNoteProps {
  questionId: string;
  // Whether "Why?" is in the bar now, and which recordings the question has.
  why: boolean;
  audio: boolean;
  video: boolean;
}

// What the buttons in the bar do, said once to a new learner and gone with the
// next question. In the bar and not over it, so it never covers an answer.
export function FirstNote({ questionId, why, audio, video }: FirstNoteProps) {
  const { t, rich } = useT();
  const pending = useNotes();
  const id: NoteId | null = why && pending.includes('why') ? 'why' : (audio || video) && pending.includes('media') ? 'media' : null;

  const shown = useRef<{ id: NoteId; questionId: string } | null>(null);
  useEffect(() => {
    const was = shown.current;
    if (was && was.questionId !== questionId) {
      shown.current = null;
      noteSeen(was.id);
    } else if (id) shown.current = { id, questionId };
  }, [id, questionId]);

  if (!id) return null;
  const icons = {
    audio: <Headphones role="img" aria-label={t('explainer.listen')} className="inline w-4 h-4 -mt-0.5 text-brand-text" />,
    video: <Play role="img" aria-label={t('explainer.watch')} className="inline w-4 h-4 -mt-0.5 text-brand-text fill-current" />,
  };
  return (
    // "Why?" is a phone's button; a wide screen has it written out in full.
    <div className={`flex items-center gap-2 pl-4 pr-2 pt-1.5 animate-fade-in ${id === 'why' ? 'md:hidden' : ''}`} role="note">
      <p className="flex-1 min-w-0 type-caption text-body">{id === 'why' ? t('note.why') : rich(audio && video ? 'note.both' : audio ? 'note.audio' : 'note.video', icons)}</p>
      <button
        type="button"
        onClick={() => noteSeen(id)}
        aria-label={t('common.close')}
        className="-my-1 w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-muted hover:bg-surface-2 pressable focus-ring cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
