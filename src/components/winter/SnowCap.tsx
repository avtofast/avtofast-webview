'use client';

import React, { useState } from 'react';
import { snowLyingFor, useSnow } from '@/lib/snow';

const SHAPES = [
  'M1 25C1 15 7 9 17 8C38 3 58 9 86 6C122 2 146 8 182 5C214 2 240 8 274 5C306 2 330 8 356 5C372 4 386 6 391 11C397 15 399 19 399 25C396 19 391 17 384 17C371 16 366 21 354 20C334 18 326 15 304 17C288 18 284 23 270 21C246 17 232 15 206 18C190 19 184 22 170 20C146 16 126 16 104 18C90 19 84 23 72 21C54 18 40 16 22 17C11 17 4 19 1 25Z',
  'M1 25C1 16 6 10 15 9C44 5 70 4 100 7C134 9 160 3 196 4C232 5 250 9 286 7C318 4 344 3 372 6C388 7 399 14 399 25C396 19 390 17 381 17C362 16 352 19 334 21C318 22 310 17 290 17C262 17 246 20 226 20C206 20 196 16 172 17C152 18 146 22 130 21C108 19 92 16 70 18C54 19 46 21 34 19C18 16 5 18 1 25Z',
];

// Snow lying on the top edge of a card (which must be `relative`). It starts
// thin and deepens while the app is open.
export function SnowCap({ shape = 0 }: { shape?: 0 | 1 }) {
  const { on, snowman } = useSnow();
  // Remounted on every ball taken for the snowman: the snow starts thin again.
  return on ? <Cap key={snowman} shape={shape} /> : null;
}

function Cap({ shape }: { shape: 0 | 1 }) {
  const [lying] = useState(snowLyingFor);
  return (
    <div className="snow-cap" aria-hidden style={{ animationDelay: `-${lying}ms` }}>
      <svg className="w-full h-full" viewBox="0 0 400 28" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`snow-cap-${shape}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.25" stopColor="var(--snow)" />
            <stop offset="0.95" stopColor="var(--snow-shade)" />
          </linearGradient>
        </defs>
        <path d={SHAPES[shape]} fill={`url(#snow-cap-${shape})`} />
      </svg>
    </div>
  );
}
