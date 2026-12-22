'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Play, X, ZoomIn } from 'lucide-react';
import { createPortal } from 'react-dom';
import { resolveMediaUrl } from '@/services/api';
import { useT } from '@/i18n';

interface QuestionMediaViewerProps {
  imageUrl?: string;
  videoUrl?: string;
  // In the bank a question's video is the worked answer: it plays the
  // situation through. It stays behind the image until the learner answers,
  // so it never gives the answer away.
  revealVideo?: boolean;
  // Play the answer's clip straight away: after a wrong answer, seeing the
  // situation play out for a few seconds explains more than the text does.
  playVideo?: boolean;
  onVideoEnded?: () => void;
  // The spoken explanation of this question, once it is answered. It plays
  // with sound, in the picture's own place, and only when asked to.
  explainerUrl?: string;
  explainerOpen?: boolean;
  onExplainerOpenChange?: (open: boolean) => void;
}

export function QuestionMediaViewer({
  imageUrl,
  videoUrl: clipUrl,
  revealVideo = false,
  playVideo = false,
  onVideoEnded,
  explainerUrl,
  explainerOpen = false,
  onExplainerOpenChange,
}: QuestionMediaViewerProps) {
  // The explainer says everything the short clip shows, so it stands alone.
  const videoUrl = explainerUrl ? undefined : clipUrl;
  const image = resolveMediaUrl(imageUrl);
  const video = resolveMediaUrl(videoUrl);
  const videoAvailable = Boolean(video) && (revealVideo || !image);

  const [tab, setTab] = useState<'image' | 'video'>(image ? 'image' : 'video');
  const [zoomed, setZoomed] = useState(false);
  const { t } = useT();
  const [imageFailed, setImageFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // A new question starts on its picture. A right answer only unlocks the
  // clip; a wrong one plays it.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(image && !(playVideo && video) ? 'image' : 'video');
    setImageFailed(false);
  }, [image, video, playVideo]);

  if (!image && !video && !explainerUrl) return null;

  const showTabs = Boolean(image) && videoAvailable;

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
          className="w-full h-[var(--media-h,auto)] md:h-auto md:aspect-video rounded-card bg-black object-contain"
        />
      ) : tab === 'video' && videoAvailable ? (
        <video
          ref={videoRef}
          key={video}
          src={video}
          controls
          playsInline
          muted
          autoPlay={playVideo}
          poster={image}
          preload="metadata"
          onEnded={onVideoEnded}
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
          <span className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur">
            <ZoomIn className="w-4 h-4" />
          </span>
        </button>
      ) : image ? (
        <div className="w-full py-8 rounded-card bg-surface-2 text-center type-caption text-muted">{t('media.failed')}</div>
      ) : null}

      {explainerUrl && !explainerOpen && (
        <button
          type="button"
          onClick={() => onExplainerOpenChange?.(true)}
          aria-label={t('explainer.watch')}
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur cursor-pointer focus-ring animate-fade-in"
        >
          <Play className="w-7 h-7 ml-1 fill-current" />
        </button>
      )}
      {explainerUrl && explainerOpen && image && (
        <button
          type="button"
          onClick={() => onExplainerOpenChange?.(false)}
          className="absolute top-0 left-0 h-11 pl-2 pr-3 flex items-center cursor-pointer focus-ring rounded-card"
        >
          <span className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-black/55 text-white text-[13px] font-semibold backdrop-blur">
            <ImageIcon className="w-3.5 h-3.5" />
            {t('media.image')}
          </span>
        </button>
      )}

      {/* Over the picture rather than above it, so unlocking the video after
          an answer moves nothing. */}
      {showTabs && (
        <button
          type="button"
          onClick={() => {
            videoRef.current?.pause();
            setTab(tab === 'image' ? 'video' : 'image');
          }}
          className="absolute top-0 left-0 h-11 pl-2 pr-3 flex items-center cursor-pointer focus-ring rounded-card animate-fade-in"
        >
          <span className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-black/55 text-white text-[13px] font-semibold backdrop-blur">
            {tab === 'image' ? <Film className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
            {tab === 'image' ? t('media.video') : t('media.image')}
          </span>
        </button>
      )}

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
