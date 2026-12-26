'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useT } from '@/i18n';

interface QuestionLayoutProps {
  // The question's picture or video; null for a text-only question.
  media: React.ReactNode | null;
  // Keep the picture above the question at every width (sign drill).
  stacked?: boolean;
  children: React.ReactNode;
}

// How tall the picture stays at each density on a phone, as a share of its
// full height. The text gives way before the picture gets too small to read;
// a tap still opens it full screen.
const MEDIA_SHARE = [1, 0.84, 0.68, 0.52];
const MEDIA_RATIO = 16 / 9;
const WIDE = '(min-width: 768px)';

// Every option of a question must be on screen at once: a learner who cannot
// see option D does not know it is there. So on a phone the question measures
// itself against the space between the header and the footer and takes the
// roomiest density that fits, the picture shrinking with it. Only a question
// too long even for the tightest density scrolls, and then a button over the
// bottom edge says there is more below.
//
// From tablet width up the picture sits beside the question instead, and
// there is room for the full size.
export function QuestionLayout({ media, stacked = false, children }: QuestionLayoutProps) {
  const stage = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const hasMedia = Boolean(media);
  const [more, setMore] = useState(false);
  const { t } = useT();

  useLayoutEffect(() => {
    const el = stage.current;
    const body = content.current;
    const scroller = el?.closest<HTMLElement>('[data-question-scroll]');
    if (!el || !body || !scroller) return;

    const fit = () => {
      if (window.matchMedia(WIDE).matches) {
        el.dataset.density = '0';
        el.style.removeProperty('--media-h');
        return;
      }
      const pad = getComputedStyle(scroller.firstElementChild ?? scroller);
      const room = scroller.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
      const full = hasMedia ? el.clientWidth / MEDIA_RATIO : 0;
      for (let d = 0; d < MEDIA_SHARE.length; d++) {
        el.dataset.density = String(d);
        const gap = hasMedia ? parseFloat(getComputedStyle(el).rowGap) || 0 : 0;
        const left = room - body.offsetHeight - gap;
        const least = full * MEDIA_SHARE[d];
        if (left >= least || d === MEDIA_SHARE.length - 1) {
          el.style.setProperty('--media-h', `${Math.floor(Math.max(least, Math.min(full, left)))}px`);
          return;
        }
      }
    };

    const look = () => setMore(body.getBoundingClientRect().bottom > scroller.getBoundingClientRect().bottom + 12);
    const refit = () => {
      fit();
      look();
    };

    refit();
    // Rotation, Telegram expanding the sheet, a keyboard: the room changed.
    const observer = new ResizeObserver(refit);
    observer.observe(scroller);
    scroller.addEventListener('scroll', look, { passive: true });
    // Text measured in the fallback font can wrap differently in Inter.
    let alive = true;
    document.fonts?.ready.then(() => alive && refit());
    return () => {
      alive = false;
      observer.disconnect();
      scroller.removeEventListener('scroll', look);
    };
  }, [hasMedia]);

  const columns =
    hasMedia && !stacked ? 'md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-6 md:items-start' : 'max-w-2xl mx-auto';

  return (
    <div ref={stage} className={`question-stage w-full flex flex-col gap-[var(--q-gap)] ${columns}`}>
      {hasMedia && <div className={stacked ? '' : 'md:order-2 md:sticky md:top-0'}>{media}</div>}
      <div ref={content} className="md:order-1 flex flex-col gap-[var(--q-gap)] min-w-0">
        {children}
      </div>
      {more && (
        <div className="md:hidden sticky bottom-0 h-0 self-center z-10">
          <button
            type="button"
            aria-label={t('question.more')}
            onClick={() => content.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })}
            className="absolute bottom-0 -translate-x-1/2 w-11 h-11 rounded-full bg-ink text-canvas shadow-float flex items-center justify-center cursor-pointer focus-ring animate-fade-in"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}

// The question itself. The eyebrow (number, topic) repeats the header, so a
// phone leaves it out and gives the line to the options. The action (save the
// question) sits at the end of the first line and takes no height of its own.
export function QuestionText({ eyebrow, action, children }: { eyebrow?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex-1 min-w-0">
        {eyebrow && <div className="hidden md:block type-label text-muted mb-2 tnum">{eyebrow}</div>}
        <h2 className="type-question !text-[length:var(--q-size)] !leading-[var(--q-line)] text-ink whitespace-pre-line selectable">{children}</h2>
      </div>
      {action}
    </div>
  );
}

// The page width a question screen needs: wide enough for the two columns
// when there is a picture, reading width otherwise.
export const QUESTION_PAGE_WIDTH = 'max-w-2xl md:max-w-6xl';

// Header row, body and footer padding of a question screen: slim on a phone,
// where every pixel belongs to the question.
export const QUESTION_HEADER_ROW = 'flex items-center gap-2 h-12 md:h-14';
export const QUESTION_BODY_PAD = 'px-4 py-3 md:py-5';
export const QUESTION_FOOTER = 'px-4 pt-2 md:pt-3 flex items-center gap-2 md:gap-3';
