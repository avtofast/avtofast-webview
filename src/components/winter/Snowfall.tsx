import React from 'react';

// Falling snow. Plain elements moved by CSS transforms only: it is in the
// server's HTML, so it falls before any script has run, and it costs the
// page's scripts nothing. <html data-snow> shows or hides it (globals.css).

// One arm of each crystal, drawn upwards from the centre; six make a flake.
const ARMS = [
  // Stellar dendrite
  'M0 0V-11M0-4.2L-2.7-6.4M0-4.2L2.7-6.4M0-7L-2.2-8.9M0-7L2.2-8.9M0-9.2L-1.2-10.3M0-9.2L1.2-10.3',
  // Plate in the middle, forked arms
  'M0-3.6V-11M0-3.6L3.12-1.8M0-7.2L-2.5-9.6M0-7.2L2.5-9.6M0 0V-3.6',
  // Fern
  'M0 0V-11M0-2.8L-1.6-4.2M0-2.8L1.6-4.2M0-5L-2.8-7.4M0-5L2.8-7.4M0-7.4L-1.7-8.9M0-7.4L1.7-8.9M-1.6-6.4V-8M1.6-6.4V-8',
  // The small far ones
  'M0 0V-10.5M0-6L-2.6-8.4M0-6L2.6-8.4',
];
const TURNS = [0, 60, 120, 180, 240, 300];

// left %, size px, seconds to fall, seconds already fallen, sideways drift px,
// seconds per turn, opacity, crystal. Fixed numbers: the server and the browser
// have to draw the same snow.
type Flake = [number, number, number, number, number, number, number, number];
const FLAKES: Flake[] = [
  [4, 12, 15, 3, 22, 13, 0.7, 0], [11, 9, 21, 14, -14, 17, 0.5, 3], [17, 20, 11, 7, 30, 15, 0.9, 1], [23, 10, 19, 1, 16, 12, 0.55, 3],
  [29, 14, 14, 10, -24, 16, 0.75, 2], [35, 9, 22, 6, 18, 14, 0.5, 3], [41, 24, 10, 2, -26, 18, 0.95, 0], [46, 11, 18, 12, 20, 11, 0.6, 3],
  [52, 15, 13, 5, 26, 15, 0.8, 1], [57, 9, 20, 17, -16, 13, 0.5, 3], [63, 13, 16, 9, 22, 17, 0.7, 2], [69, 10, 21, 4, -18, 12, 0.55, 3],
  [74, 21, 11, 9, -28, 16, 0.9, 2], [80, 12, 17, 13, 18, 14, 0.65, 0], [86, 9, 22, 8, 14, 11, 0.5, 3], [91, 16, 13, 1, -24, 15, 0.8, 1],
  [96, 11, 18, 15, -20, 13, 0.6, 3], [7, 17, 12, 9, 26, 17, 0.85, 2], [49, 10, 20, 2, -18, 12, 0.55, 3], [66, 18, 12, 4, 24, 16, 0.85, 0],
  // From tablets up only
  [14, 13, 16, 11, 24, 14, 0.7, 2], [20, 10, 21, 18, -16, 12, 0.55, 3], [26, 22, 11, 4, 28, 18, 0.9, 0], [32, 11, 18, 9, 20, 13, 0.6, 3],
  [38, 16, 13, 1, -26, 16, 0.8, 1], [44, 10, 20, 13, 16, 11, 0.55, 3], [55, 20, 11, 8, 28, 17, 0.9, 2], [60, 11, 19, 5, -18, 13, 0.6, 3],
  [72, 14, 15, 12, 22, 15, 0.75, 0], [77, 10, 21, 2, -14, 12, 0.55, 3], [83, 18, 12, 6, -26, 16, 0.85, 1], [89, 12, 17, 10, 18, 14, 0.65, 3],
];
const PHONE = 20;

export function Snowfall() {
  return (
    <div className="snowfall" aria-hidden>
      <svg width="0" height="0" className="absolute">
        {ARMS.map((arm, i) => (
          <symbol key={i} id={`flake-${i}`} viewBox="-12 -12 24 24">
            {TURNS.map((deg) => (
              <path key={deg} d={arm} transform={`rotate(${deg})`} />
            ))}
          </symbol>
        ))}
      </svg>
      {FLAKES.map(([left, size, fall, fallen, drift, turn, opacity, kind], i) => (
        <span
          key={i}
          className={i < PHONE ? 'flake' : 'flake max-md:hidden'}
          style={
            {
              left: `${left}%`,
              width: size,
              height: size,
              opacity,
              animationDuration: `${fall}s`,
              animationDelay: `-${fallen}s`,
              '--drift': `${drift}px`,
            } as React.CSSProperties
          }
        >
          {/* The turn sits on an HTML element: browsers move an <svg> on the
              page's own thread. */}
          <span className="flake-turn" style={{ animationDuration: `${turn}s` }}>
            <svg className="w-full h-full">
              <use href={`#flake-${kind}`} />
            </svg>
          </span>
        </span>
      ))}
    </div>
  );
}
