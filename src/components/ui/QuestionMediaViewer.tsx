'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon, X, ZoomIn } from 'lucide-react';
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
  onVideoEnded?: () => void;
}

export function QuestionMediaViewer({ imageUrl, videoUrl, revealVideo = false, onVideoEnded }: QuestionMediaViewerProps) {
  const image = resolveMediaUrl(imageUrl);
  const video = resolveMediaUrl(videoUrl);
  const videoAvailable = Boolean(video) && (revealVideo || !image);

  const [tab, setTab] = useState<'image' | 'video'>(image ? 'image' : 'video');
  const [zoomed, setZoomed] = useState(false);
  const { t } = useT();
  const [imageFailed, setImageFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // A new question starts on its picture. Answering only unlocks the video
  // tab: the learner decides whether and when to watch it.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(image ? 'image' : 'video');
    setImageFailed(false);
  }, [image, video]);

  if (!image && !video) return null;

  const showTabs = Boolean(image) && videoAvailable;

  return (
    <div className="w-full flex flex-col items-center gap-2">
      {showTabs && (
        <div className="flex items-center gap-1 p-1 bg-surface-2 rounded-full">
          <button
            type="button"
            onClick={() => {
              videoRef.current?.pause();
              setTab('image');
            }}
            className={`flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer focus-ring ${
              tab === 'image' ? 'bg-surface text-ink shadow-card' : 'text-muted'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            {t('media.image')}
          </button>
          <button
            type="button"
            onClick={() => setTab('video')}
            className={`flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer focus-ring ${
              tab === 'video' ? 'bg-surface text-ink shadow-card' : 'text-muted'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            {t('media.video')}
          </button>
        </div>
      )}

      {tab === 'video' && videoAvailable ? (
        <video
          ref={videoRef}
          key={video}
          src={video}
          controls
          playsInline
          muted
          preload="metadata"
          onEnded={onVideoEnded}
          className="w-full aspect-video rounded-card bg-black object-contain"
        />
      ) : image && !imageFailed ? (
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="relative w-full rounded-card overflow-hidden bg-surface shadow-card cursor-zoom-in focus-ring"
          aria-label={t('media.zoom')}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={image}
            src={image}
            alt={t('media.alt')}
            onError={() => setImageFailed(true)}
            className="w-full max-h-[42vh] md:max-h-[calc(100dvh-15rem)] object-contain"
          />
          <span className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur">
            <ZoomIn className="w-4 h-4" />
          </span>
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
