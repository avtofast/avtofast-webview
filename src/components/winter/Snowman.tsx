'use client';

import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { growSnowman, SNOWMAN_READY, useSnow } from '@/lib/snow';
import { useT, type MessageKey } from '@/i18n';

// The signals a traffic controller gives, by the traffic rules, item 38:
// arms out, seen from the front or back — stop; an arm up — everyone stops;
// seen from the side — straight on and to the right.
type Pose = 'front' | 'up' | 'side';
const NEXT: Record<Pose, Pose> = { front: 'up', up: 'side', side: 'front' };
const MEANING: Record<Pose, MessageKey> = { front: 'winter.poseFront', up: 'winter.poseUp', side: 'winter.poseSide' };
// How far each arm turns from pointing straight out: [baton arm, other arm].
const ARMS: Record<Pose, [number, number]> = { front: [0, 0], up: [84, 62], side: [-74, 74] };

// Built on home from the snow on the cards, a ball a tap; when it is ready it
// is a traffic controller, and each tap shows the next signal and says what it
// means. It stands on the card below the row it is placed in.
export function Snowman() {
  const { on, snowman: stage } = useSnow();
  const { showToast } = useApp();
  const { haptic } = useTelegram();
  const { t } = useT();
  const [pose, setPose] = useState<Pose>('front');
  if (!on) return null;

  const ready = stage === SNOWMAN_READY;
  const tap = () => {
    haptic(stage === SNOWMAN_READY - 1 ? 'success' : 'light');
    if (ready) {
      const next = NEXT[pose];
      setPose(next);
      showToast(t(MEANING[next]));
      return;
    }
    const left = SNOWMAN_READY - growSnowman();
    showToast(left > 0 ? t('winter.more', { n: left }) : t('winter.ready'));
  };

  return (
    <span className="relative self-stretch w-14 shrink-0">
      <button
        type="button"
        onClick={tap}
        aria-label={ready ? t('winter.signalAria') : t('winter.buildAria')}
        className="absolute -bottom-[33px] left-1/2 -translate-x-1/2 w-16 h-[88px] cursor-pointer focus-ring rounded-xl"
      >
        <span className={`block w-full h-full ${stage === 0 ? 'snowball-hint' : ''}`}>
          <svg viewBox="0 0 64 88" className="w-full h-full overflow-visible" aria-hidden>
            <defs>
              <radialGradient id="snowball" cx="0.36" cy="0.28" r="0.85">
                <stop offset="0.3" stopColor="#ffffff" />
                <stop offset="1" stopColor="#9dbae4" />
              </radialGradient>
              <clipPath id="snowman-body">
                <circle cx="32" cy="46" r="13" />
              </clipPath>
            </defs>
            {stage === 0 && (
              <g>
                <circle cx="32" cy="67" r="13" fill="url(#snowball)" />
                <path d="M24 71q1.4 2.4 3.8 3M38.6 73.6q2-1 2.8-3" stroke="#a9c0e2" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              </g>
            )}
            {stage >= 1 && (
              <g className="snowball-roll">
                <circle cx="32" cy="69" r="17.5" fill="url(#snowball)" />
                <path d="M21 73q1.5 2 3.6 2.4M40 78.5q2.4-.6 3.6-2.6M37 62l1.6.4" stroke="#a9c0e2" strokeWidth="1.3" strokeLinecap="round" fill="none" />
              </g>
            )}
            {stage >= 2 && (
              <g className="snowball-roll">
                <circle cx="32" cy="46" r="13" fill="url(#snowball)" />
              </g>
            )}
            {ready && <Controller pose={pose} />}
          </svg>
        </span>
      </button>
    </span>
  );
}

function Controller({ pose }: { pose: Pose }) {
  const [baton, other] = ARMS[pose];
  const side = pose === 'side';
  return (
    <>
      {/* Reflective vest */}
      <g clipPath="url(#snowman-body)" className="animate-fade-in">
        <path d={side ? 'M18 38H46V60H18Z' : 'M18 32H27L32 46L37 32H46V60H18Z'} fill="#c6f135" />
        <path d="M18 47.5H46V51H18Z" fill="#eef3f8" />
        <path d="M18 47.5H46M18 51H46" stroke="#9db21f" strokeWidth="0.6" />
        {!side && <path d="M32 46V60" stroke="#8ea31a" strokeWidth="0.9" />}
      </g>

      <g className="snowball-roll">
        <circle cx="32" cy="26" r="10" fill="url(#snowball)" />
        {side ? (
          <g>
            <circle cx="37" cy="24.6" r="1.35" fill="#1e293b" />
            <path d="M40.6 26L51 28.2L40.8 29.4Z" fill="#f97316" />
            <path d="M35.4 31.6q2.4.9 4-.6" stroke="#1e293b" strokeWidth="1.1" strokeLinecap="round" fill="none" />
          </g>
        ) : (
          <g>
            <circle cx="28.4" cy="24.6" r="1.35" fill="#1e293b" />
            <circle cx="35.6" cy="24.6" r="1.35" fill="#1e293b" />
            <path d="M32 26.4L40 29L32 29.2Z" fill="#f97316" />
            <path d="M28.6 31.4q3.2 2.2 6.4 0" stroke="#1e293b" strokeWidth="1.1" strokeLinecap="round" fill="none" />
          </g>
        )}
        {/* Peaked cap */}
        <path d="M20.4 15.4C20 10.6 25 8 32 8s12 2.6 11.6 7.4L41.6 19H22.4Z" fill="#1e3a8a" />
        <path d="M22.3 17.4H41.7V20.6H22.3Z" fill="#0f172a" />
        <path d={side ? 'M36 20.4H42Q48 20.6 49 23.4Q43 21.8 36 22Z' : 'M23.4 20.4H40.6Q38.6 23 32 23T23.4 20.4Z'} fill="#0f172a" />
        <circle cx={side ? 39.4 : 32} cy="14.6" r="1.9" fill="#fcd34d" />
      </g>

      {/* Twig arms, out to the sides; the poses turn them at the shoulder */}
      <g className="snowman-arm" style={{ transformOrigin: '43px 42px', transform: `rotate(${other}deg)`, opacity: side ? 0 : 1 }}>
        <path d="M43 42H58M54 42L57.4 38.8M54 42L57 45" stroke="#7c4a21" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
      <g
        className="snowman-arm"
        style={{ transformOrigin: '21px 42px', transform: `${side ? 'translateX(9px) ' : ''}rotate(${baton}deg)` }}
      >
        <path d="M21 42H8" stroke="#7c4a21" strokeWidth="2" strokeLinecap="round" />
        <path d="M9.5 42H-8" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
        <path d="M9.5 42H-8" stroke="#0f172a" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M6.4 42H2.8M-0.8 42H-4.4" stroke="#ffffff" strokeWidth="3.4" />
      </g>
    </>
  );
}
