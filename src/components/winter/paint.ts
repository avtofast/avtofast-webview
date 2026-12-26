import type { Ball, Pile, SnowWorld, Stack } from '@/lib/snowPlay';

// Draws lib/snowPlay's world on a canvas.

export interface Paint {
  snow: string;
  shade: string;
  flake: string;
}

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export function readPaint(el: Element): Paint {
  const css = getComputedStyle(el);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { snow: v('--snow'), shade: v('--snow-shade'), flake: v('--flake') };
}

const dot = (c: Ctx, x: number, y: number, r: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fill();
};

// Lying snow: a soft top line, and a lower edge that hangs over the card
// where the snow is deep.
export function drawPile(c: Ctx, world: SnowWorld, p: Pile, paint: Paint) {
  const n = p.depth.length;
  const step = p.w / (n - 1);
  const X = (i: number) => p.x + i * step;
  const fill = c.createLinearGradient(0, p.y - 12, 0, p.y + 13);
  fill.addColorStop(0.25, paint.snow);
  fill.addColorStop(1, paint.shade);
  c.fillStyle = fill;
  c.beginPath();
  let px = X(0);
  let py = world.top(p, px);
  c.moveTo(px, py);
  for (let i = 1; i < n; i++) {
    const x = X(i);
    const y = world.top(p, x);
    c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
    px = x;
    py = y;
  }
  c.lineTo(px, py);
  for (let i = n - 1; i >= 0; i--) {
    const x = X(i);
    const hang = 6.5 + 2.6 * Math.sin(x / 23 + p.y) + 1.6 * Math.sin(x / 9.5);
    c.lineTo(x, world.edge(p, x) + hang * Math.min(1, p.depth[i]! / 7));
  }
  c.closePath();
  c.shadowColor = 'rgba(15, 23, 42, 0.16)';
  c.shadowBlur = 3;
  c.shadowOffsetY = 1.5;
  c.fill();
  c.shadowColor = 'transparent';
}

function drawBall(c: Ctx, b: Ball, squash: number, paint: Paint) {
  c.save();
  c.translate(b.x, b.y + b.r * squash * 0.08);
  c.scale(1 + squash * 0.08, 1 - squash * 0.1);
  // The light stays above while the ball turns.
  const light = c.createRadialGradient(-b.r * 0.3, -b.r * 0.42, b.r * 0.2, 0, 0, b.r * 1.08);
  light.addColorStop(0.25, paint.snow);
  light.addColorStop(1, paint.shade);
  dot(c, 0, 0, b.r, light as unknown as string);
  // Marks in the snow turn with it, so that rolling can be seen.
  c.rotate(b.angle);
  c.fillStyle = paint.shade;
  c.globalAlpha = 0.6;
  for (const [x, y, long, turn] of [
    [0.45, -0.3, 0.15, 0.5],
    [-0.5, -0.12, 0.11, 1.9],
    [-0.1, 0.52, 0.17, -0.3],
    [0.12, 0.05, 0.08, 1],
    [0.5, 0.42, 0.07, 0],
    [-0.28, -0.62, 0.08, 0.7],
  ] as const) {
    c.beginPath();
    c.ellipse(x * b.r, y * b.r, long * b.r, long * b.r * 0.5, turn, 0, TAU);
    c.fill();
  }
  c.restore();
}

// How far each arm is turned from pointing straight out, for the signals of
// the traffic rules, item 38: arms out, an arm up, side on.
const ARMS = [
  [0, 0],
  [1.47, -1.08],
  [-1.2, 1.2],
] as const;
export const signalOf = (s: Stack) => s.signal % ARMS.length;
const arms = new WeakMap<Stack, [number, number]>();

const grown = (age: number, from: number) => {
  const t = Math.min(1, Math.max(0, (age - from) / 0.35));
  return t === 0 ? 0 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
};

// A finished snowman is a traffic controller: vest, cap and baton.
function dress(c: Ctx, s: Stack, dt: number) {
  const [, body, head] = s.balls;
  if (!body || !head || s.age === null) return;
  const pose = signalOf(s);
  const side = pose === 2;
  const now = arms.get(s) ?? [0, 0];
  const k = 1 - Math.exp(-dt * 13);
  const goal = ARMS[pose]!;
  now[0] += (goal[0] - now[0]) * k;
  now[1] += (goal[1] - now[1]) * k;
  arms.set(s, now);

  // Vest, cut to the body ball. Drawn on a 13-unit ball, as is the arm.
  const b = body.r / 13;
  c.save();
  c.translate(body.x, body.y);
  c.scale(b, b);
  c.save();
  c.globalAlpha = Math.min(1, s.age / 0.3);
  c.beginPath();
  c.arc(0, 0, 13, 0, TAU);
  c.clip();
  c.fillStyle = '#c6f135';
  c.beginPath();
  if (side) c.rect(-14, -8, 28, 23);
  else {
    c.moveTo(-14, -14);
    c.lineTo(-5, -14);
    c.lineTo(0, 0);
    c.lineTo(5, -14);
    c.lineTo(14, -14);
    c.lineTo(14, 14);
    c.lineTo(-14, 14);
  }
  c.fill();
  c.fillStyle = '#eef3f8';
  c.fillRect(-14, 1.5, 28, 3.6);
  c.fillStyle = '#9db21f';
  c.fillRect(-14, 1.1, 28, 0.6);
  c.fillRect(-14, 4.9, 28, 0.6);
  if (!side) c.fillRect(-0.4, 0, 0.8, 14);
  c.restore();

  const arm = (x: number, turn: number, draw: () => void) => {
    c.save();
    c.translate(x, -4);
    c.rotate(turn);
    const g = grown(s.age!, 0.25);
    c.scale(g, g);
    c.lineCap = 'round';
    draw();
    c.restore();
  };
  const line = (color: string, width: number, ...pts: number[]) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 4) {
      c.moveTo(pts[i]!, pts[i + 1]!);
      c.lineTo(pts[i + 2]!, pts[i + 3]!);
    }
    c.stroke();
  };
  if (!side) arm(11, now[1], () => line('#7c4a21', 2, 0, 0, 15, 0, 11, 0, 14.4, -3.2, 11, 0, 14, 3));
  arm(side ? -2 : -11, now[0], () => {
    line('#7c4a21', 2, 0, 0, -13, 0);
    // A light rim keeps the dark baton visible in the dark theme.
    line('#cbd5e1', 6, -12, 0, -29, 0);
    line('#0f172a', 4.4, -12, 0, -29, 0);
    c.lineCap = 'butt';
    line('#ffffff', 3.4, -14.6, 0, -18.2, 0, -21.8, 0, -25.4, 0);
  });
  c.restore();

  // Face and cap, on a 10-unit ball.
  const h = head.r / 10;
  c.save();
  c.translate(head.x, head.y);
  c.scale(h, h);
  const ink = '#1e293b';
  const f = grown(s.age, 0.1);
  c.fillStyle = '#f97316';
  c.strokeStyle = ink;
  c.lineWidth = 1.1;
  c.lineCap = 'round';
  c.beginPath();
  if (side) {
    c.moveTo(8.6, 0);
    c.lineTo(8.6 + 10.4 * f, 2.2);
    c.lineTo(8.8, 3.4);
    c.fill();
    dot(c, 5, -1.4, 1.35 * f, ink);
    c.beginPath();
    c.arc(5.4, 3.4, 2.6, 0.5, 2);
  } else {
    c.moveTo(0, 0.4);
    c.lineTo(8 * f, 3);
    c.lineTo(0, 3.2);
    c.fill();
    dot(c, -3.6, -1.4, 1.35 * f, ink);
    dot(c, 3.6, -1.4, 1.35 * f, ink);
    c.beginPath();
    c.arc(0, 2.6, 4.4, 0.75, 2.4);
  }
  c.stroke();

  const hat = grown(s.age, 0.45);
  c.translate(0, -6 - (1 - Math.min(1, hat)) * 16);
  c.scale(hat, hat);
  c.fillStyle = '#1e3a8a';
  c.beginPath();
  c.moveTo(-11.6, -4.6);
  c.bezierCurveTo(-12, -9.4, -7, -12, 0, -12);
  c.bezierCurveTo(7, -12, 12, -9.4, 11.6, -4.6);
  c.lineTo(9.6, -1);
  c.lineTo(-9.6, -1);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  c.lineWidth = 0.7;
  c.stroke();
  c.fillStyle = '#0f172a';
  c.fillRect(-9.7, -2.6, 19.4, 3.2);
  c.beginPath();
  if (side) {
    c.moveTo(4, 0.4);
    c.lineTo(10, 0.4);
    c.quadraticCurveTo(16, 0.6, 17, 3.4);
    c.quadraticCurveTo(11, 1.8, 4, 2);
  } else {
    c.moveTo(-8.6, 0.4);
    c.lineTo(8.6, 0.4);
    c.quadraticCurveTo(6.6, 3, 0, 3);
    c.quadraticCurveTo(-6.6, 3, -8.6, 0.4);
  }
  c.fill();
  dot(c, side ? 7.4 : 0, -5.4, 1.9, '#fcd34d');
  c.restore();
}

export function drawStack(c: Ctx, s: Stack, paint: Paint, dt: number) {
  s.balls.forEach((b, i) => drawBall(c, b, i === 0 ? s.squash : s.squash * 0.5, paint));
  dress(c, s, dt);
}

// Where the held ball will sit if it is let go now.
export function drawSeat(c: Ctx, held: Stack, seat: Stack, paint: Paint) {
  const top = seat.balls[seat.balls.length - 1]!;
  const r = Math.min(held.balls[0]!.r, top.r * 0.84);
  c.save();
  c.globalAlpha = 0.45;
  dot(c, top.x, top.y - top.r * 0.86 - r * 0.7, r, paint.flake);
  c.restore();
}

export function drawSpecks(c: Ctx, world: SnowWorld, paint: Paint) {
  for (const k of world.specks) {
    c.globalAlpha = Math.min(1, k.life * 4);
    dot(c, k.x, k.y, k.r, paint.flake);
  }
  c.globalAlpha = 1;
}
