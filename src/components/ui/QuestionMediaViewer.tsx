'use client';

import React, { useEffect, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';
import { createPortal } from 'react-dom';
import { resolveMediaUrl } from '@/services/api';
import { useT } from '@/i18n';

interface QuestionMediaViewerProps {
  imageUrl?: string;
  // The filmed explanation of this question, where there is one. It plays
  // with sound, in the picture's own place, and only when asked to: the
  // bottom bar's video button opens and closes it.
  explainerUrl?: string;
  explainerOpen?: boolean;
  // The film has played to its end and there is a picture to go back to.
  onExplainerEnd?: () => void;
  // A thumbnail: the zoom sign would cover what the picture shows. It still
  // opens full screen.
  small?: boolean;
}

export function QuestionMediaViewer({
  imageUrl,
  explainerUrl,
  explainerOpen = false,
  onExplainerEnd,
  small = false,
}: QuestionMediaViewerProps) {
  const image = resolveMediaUrl(imageUrl);
  const { t } = useT();
  const [zoomed, setZoomed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImageFailed(false);
  }, [image]);

  if (!image && !explainerUrl) return null;

  return (
    <div className="relative w-full">
      {explainerUrl && explainerOpen ? (
        <video
          key={explainerUrl}
          src={explainerUrl}
          controls
          playsInline
          autoPlay
          poster={image}
          preload="auto"
          onEnded={() => {
            if (image && !imageFailed) onExplainerEnd?.();
          }}
          className="w-full h-[var(--media-h,auto)] md:h-auto md:aspect-video rounded-card bg-black object-contain"
        />
      ) : image && !imageFailed ? (
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="relative block w-full rounded-card overflow-hidden bg-surface shadow-card cursor-zoom-in focus-ring"
          aria-label={t('media.zoom')}
        >
          {/* The height is the question layout's to give on a phone; the box
              is reserved before the picture loads, so nothing jumps. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={image}
            src={image}
            alt={t('media.alt')}
            onError={() => setImageFailed(true)}
            className="w-full h-[var(--media-h,auto)] md:h-auto md:max-h-[calc(100dvh-15rem)] object-contain"
          />
          {/* Top corner: the bottom one carries the picture's watermark. */}
          {!small && (
            <span className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur">
              <ZoomIn className="w-4 h-4" />
            </span>
          )}
        </button>
      ) : image ? (
        <div className="w-full py-8 rounded-card bg-surface-2 text-center type-caption text-muted">{t('media.failed')}</div>
      ) : null}

      {zoomed &&
        image &&
        createPortal(
          <div
            onClick={() => setZoomed(false)}
            className="fixed inset-0 z-[80] bg-black/90 animate-fade-in flex items-center justify-center p-3 cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label={t('common.close')}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-6 h-6" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt={t('media.alt')} className="max-w-full max-h-full object-contain" />
          </div>,
          document.body,
        )}
    </div>
  );
}
