// The snow a learner can play with on home: it lies on the cards' top edges
// ("ledges"), a ball is rolled out of it by hand, and balls are lifted,
// stacked and thrown. Physics only, no DOM: components/winter/SnowPlay draws
// it. Units are CSS pixels and seconds; y grows downwards.

export interface Ledge {
  x: number;
  y: number;
  w: number;
  // Corner radius: the snow follows the card's round corners.
  r: number;
}

export interface Ball {
  x: number;
  y: number;
  r: number;
  // The radius it is easing to: a ball put on a smaller one shrinks to fit.
  goal: number;
  angle: number;
}

// One ball or a few standing on each other, lowest first.
export interface Stack {
  id: number;
  balls: Ball[];
  vx: number;
  vy: number;
  mode: 'rest' | 'held' | 'air';
  // The ledge it stands on or is being rolled along.
  on: Pile | null;
  // How far the top leans when the stack is moved, and how fast that changes.
  lean: number;
  leanV: number;
  // 1 right after a landing, easing to 0.
  squash: number;
  // Seconds since the third ball made it a snowman; null before that.
  age: number | null;
  // The signal it shows, counted up by taps.
  signal: number;
}

export interface Pile extends Ledge {
  depth: Float32Array;
  full: Float32Array;
}

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

export interface Saved {
  // [ledge, place along it 0..1, radii from the bottom]
  stacks: [number, number, number[]][];
}

export type SnowEvent = 'ball' | 'full' | 'seat' | 'snowman' | 'burst';

export const SNOWMAN_BALLS = 3;
const COL = 4;
const GRAVITY = 2300;
const START_R = 5;
// Let go smaller than this, it falls back into snow.
const KEEP_R = 8;
const MAX_STACKS = 9;
// Landing faster than this breaks a ball, or takes a snowman apart.
const BREAK_SPEED = 1350;
// Snow comes back to a rolled track in about this many seconds.
const REFILL = 14;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export class SnowWorld {
  piles: Pile[] = [];
  stacks: Stack[] = [];
  specks: Speck[] = [];
  held: Stack | null = null;
  time = 0;
  // Where the screen ends, in world units; what falls past it is gone.
  view = { left: 0, right: 0, bottom: 0 };
  maxR = 18;
  calm = false;
  onEvent: (e: SnowEvent) => void = () => {};

  private pointer = { x: 0, y: 0 };
  private grip = { x: 0, y: 0 };
  private nextId = 1;
  private toldFull = false;

  // `lying` is how much of its full depth the snow already has, 0..1.
  setLedges(ledges: Ledge[], lying: number) {
    const old = this.piles;
    this.piles = ledges.map((l, i) => {
      const n = Math.max(2, Math.ceil(l.w / COL) + 1);
      const full = new Float32Array(n);
      const depth = new Float32Array(n);
      const before = old[i];
      for (let c = 0; c < n; c++) {
        const x = c * COL;
        const taper = Math.sqrt(clamp(Math.min(x, l.w - x) / 46, 0, 1));
        full[c] = (11.5 + 2.2 * Math.sin(x / 37 + i * 2) + 1.4 * Math.sin(x / 15 + i)) * taper;
        const was = before ? (before.depth[Math.round((c / (n - 1)) * (before.depth.length - 1))] ?? 0) : full[c]! * lying;
        depth[c] = Math.min(was, full[c]! * 1.5);
      }
      return { ...l, full, depth };
    });
    for (const s of this.stacks) {
      const i = s.on ? old.indexOf(s.on) : -1;
      if (i < 0) continue;
      const from = old[i]!;
      const to = this.piles[i];
      s.on = to ?? null;
      if (!to) {
        s.mode = 'air';
        continue;
      }
      if (s.mode !== 'rest') continue;
      const base = s.balls[0]!;
      base.x = this.within(to, to.x + ((base.x - from.x) / from.w) * to.w, base.r);
      base.y = this.seatY(to, base);
      this.settle(s, 1);
    }
  }

  // Anything still moving? Lying snow deepening slowly does not count.
  get lively(): boolean {
    return (
      this.held !== null ||
      this.specks.length > 0 ||
      this.stacks.some(
        (s) =>
          s.mode !== 'rest' ||
          s.vx !== 0 ||
          s.squash > 0.01 ||
          Math.abs(s.lean) > 0.05 ||
          Math.abs(s.leanV) > 0.5 ||
          (s.age !== null && s.age < 1.6) ||
          s.balls.some((b) => Math.abs(b.goal - b.r) > 0.05),
      )
    );
  }

  get deepening(): boolean {
    return this.piles.some((p) => p.depth.some((d, i) => p.full[i]! - d > 0.4));
  }

  // --- the hand ---

  // A new ball out of the snow under the pointer.
  scoop(x: number, y: number): boolean {
    const pile = this.piles.find((p) => x > p.x + 4 && x < p.x + p.w - 4 && y > this.top(p, x) - 26 && y < this.edge(p, x) + 26);
    if (!pile || this.stacks.length >= MAX_STACKS) return false;
    const ball: Ball = { x, y: 0, r: START_R, goal: START_R, angle: 0 };
    ball.y = this.seatY(pile, ball);
    const stack = this.add([ball], 'held');
    stack.on = pile;
    this.toldFull = false;
    this.hold(stack, x, y);
    // The ball starts under the finger, wherever in the snow that was.
    this.grip = { x: 0, y: ball.y - y };
    this.onEvent('ball');
    return true;
  }

  // Takes a stack, or only its upper balls when grabbed by one of those. A
  // finished snowman moves whole.
  grab(id: number, x: number, y: number): boolean {
    let stack = this.stacks.find((s) => s.id === id);
    if (!stack) return false;
    if (stack.age === null) {
      let hit = 0;
      stack.balls.forEach((b, i) => {
        if (y < b.y + b.r * 0.8) hit = i;
      });
      if (hit > 0) {
        const upper = this.add(stack.balls.splice(hit), 'held');
        upper.on = null;
        stack = upper;
      }
    }
    this.toldFull = stack.balls[0]!.r >= this.maxR;
    this.hold(stack, x, y);
    return true;
  }

  move(x: number, y: number) {
    this.pointer = { x, y };
  }

  release() {
    const s = this.held;
    if (!s) return;
    this.held = null;
    const base = s.balls[0]!;
    s.vx = clamp(s.vx, -1500, 1500);
    s.vy = clamp(s.vy, -1500, 1500);
    if (s.on && s.balls.length === 1 && base.r < KEEP_R) {
      this.crumble(s, s.on);
      return;
    }
    if (s.on) {
      s.mode = 'rest';
      s.vy = 0;
      // Let go gently, it stays where it was put; only a flick sends it on.
      s.vx = Math.abs(s.vx) < 420 ? s.vx * 0.12 : clamp(s.vx, -900, 900);
    } else {
      s.mode = 'air';
    }
  }

  signal(id: number): number | null {
    const s = this.stacks.find((k) => k.id === id);
    if (!s || s.age === null) return null;
    s.signal++;
    s.squash = 0.5;
    return s.signal;
  }

  // The stack the held one would land on if let go here.
  seatFor(s: Stack): Stack | null {
    const base = s.balls[0]!;
    for (const other of this.stacks) {
      if (other === s || other === this.held || other.mode !== 'rest') continue;
      if (other.balls.length + s.balls.length > SNOWMAN_BALLS) continue;
      const top = other.balls[other.balls.length - 1]!;
      if (Math.abs(base.x - top.x) < top.r * 1.1 && base.y < top.y - top.r * 0.3) return other;
    }
    return null;
  }

  // --- time ---

  step(dt: number) {
    this.time += dt;
    for (const p of this.piles) this.refill(p, dt);
    for (const s of [...this.stacks]) {
      if (s === this.held) this.carry(s, dt);
      else if (s.mode === 'air') this.fly(s, dt);
      else this.rest(s, dt);
    }
    this.keepApart(dt);
    for (const s of this.stacks) this.settle(s, dt);
    this.specks = this.specks.filter((k) => {
      k.vy += 700 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.life -= dt;
      return k.life > 0;
    });
  }

  // Nothing moves, only the snow deepens: any length of time in one go.
  idle(dt: number) {
    for (const p of this.piles) this.refill(p, dt);
    for (const s of this.stacks) {
      if (s.mode !== 'rest' || !s.on) continue;
      const base = s.balls[0]!;
      base.y = this.seatY(s.on, base);
      this.settle(s, 1);
    }
  }

  // --- saved for the day ---

  save(): Saved {
    const stacks: Saved['stacks'] = [];
    for (const s of this.stacks) {
      const i = s.on && s.mode === 'rest' ? this.piles.indexOf(s.on) : -1;
      if (i < 0) continue;
      const p = this.piles[i]!;
      stacks.push([i, Math.round(((s.balls[0]!.x - p.x) / p.w) * 1000) / 1000, s.balls.map((b) => Math.round(b.goal * 10) / 10)]);
    }
    return { stacks };
  }

  load(saved: Saved) {
    for (const [i, at, radii] of saved.stacks) {
      const p = this.piles[i];
      if (!p || this.stacks.length >= MAX_STACKS) continue;
      const balls = radii.slice(0, SNOWMAN_BALLS).map((r) => ({ x: 0, y: 0, r: clamp(r, KEEP_R, 24), goal: clamp(r, KEEP_R, 24), angle: at * 9 + r }));
      const base = balls[0];
      if (!base) continue;
      base.x = this.within(p, p.x + at * p.w, base.r);
      base.y = this.seatY(p, base);
      const s = this.add(balls, 'rest');
      s.on = p;
      if (balls.length === SNOWMAN_BALLS) s.age = 9;
      this.settle(s, 1);
    }
  }

  // --- shape of the snow ---

  // The card's own top edge, round at the corners.
  edge(p: Ledge, x: number): number {
    const inset = Math.max(0, p.r - Math.min(x - p.x, p.x + p.w - x));
    return p.y + p.r - Math.sqrt(Math.max(0, p.r * p.r - inset * inset));
  }

  top(p: Pile, x: number): number {
    const c = clamp((x - p.x) / COL, 0, p.depth.length - 1);
    const i = Math.floor(c);
    const a = p.depth[i]!;
    const b = p.depth[Math.min(i + 1, p.depth.length - 1)]!;
    return this.edge(p, x) - (a + (b - a) * (c - i));
  }

  // --- inside ---

  private add(balls: Ball[], mode: Stack['mode']): Stack {
    const s: Stack = { id: this.nextId++, balls, vx: 0, vy: 0, mode, on: null, lean: 0, leanV: 0, squash: 0, age: null, signal: 0 };
    this.stacks.push(s);
    return s;
  }

  private remove(s: Stack) {
    this.stacks = this.stacks.filter((k) => k !== s);
  }

  private hold(s: Stack, x: number, y: number) {
    const base = s.balls[0]!;
    s.mode = 'held';
    s.vx = 0;
    s.vy = 0;
    this.held = s;
    this.pointer = { x, y };
    this.grip = { x: base.x - x, y: base.y - y };
  }

  private within(p: Ledge, x: number, r: number): number {
    const m = Math.min(p.w / 2, r + 4);
    return clamp(x, p.x + m, p.x + p.w - m);
  }

  // A ball sinks a little into the snow it stands on.
  private seatY(p: Pile, b: Ball): number {
    return this.top(p, b.x) - b.r + 2.5;
  }

  private carry(s: Stack, dt: number) {
    const base = s.balls[0]!;
    const wantX = this.pointer.x + this.grip.x;
    const wantY = this.pointer.y + this.grip.y;

    // Along the snow it rolls; lifted clear of it, or past the card's end, it
    // is carried. Once rolling, a finger may wander lower without dropping it.
    let on: Pile | null = null;
    for (const p of this.piles) {
      if (wantX < p.x || wantX > p.x + p.w) continue;
      const above = this.top(p, wantX) - base.r - wantY;
      if (above < 14 && above > (s.on === p ? -90 : -24)) on = p;
    }
    s.on = on;

    const beforeX = base.x;
    const beforeY = base.y;
    base.x += ((on ? this.within(on, wantX, base.r) : wantX) - base.x) * ease(dt, 28);
    const y = on ? this.seatY(on, base) : wantY;
    base.y += (y - base.y) * ease(dt, 28);
    const dx = base.x - beforeX;
    if (on) this.roll(s, on, dx);

    const k = ease(dt, 14);
    s.vx += (dx / dt - s.vx) * k;
    s.vy += ((base.y - beforeY) / dt - s.vy) * k;
    this.sway(s, dx / dt, dt);
  }

  private fly(s: Stack, dt: number) {
    const base = s.balls[0]!;
    const beforeY = base.y;
    s.vy += GRAVITY * dt;
    base.x += s.vx * dt;
    base.y += s.vy * dt;
    base.angle += (s.vx * dt) / base.r;
    if (s.vy > 0) {
      const seat = this.seatFor({ ...s, balls: [{ ...base, y: beforeY }] });
      if (seat && s.balls.length + seat.balls.length <= SNOWMAN_BALLS) {
        const top = seat.balls[seat.balls.length - 1]!;
        if (base.y >= top.y - top.r * 0.9 - base.r * 0.7) {
          this.join(s, seat);
          return;
        }
      }
      for (const p of this.piles) {
        if (base.x < p.x + 6 || base.x > p.x + p.w - 6) continue;
        const y = this.seatY(p, base);
        if (beforeY <= y + 4 && base.y >= y) {
          base.y = y;
          this.land(s, p);
          return;
        }
      }
    }
    const { left, right, bottom } = this.view;
    const topBall = s.balls[s.balls.length - 1]!;
    if (topBall.y - topBall.r > bottom + 40 || base.x < left - 80 || base.x > right + 80) this.remove(s);
  }

  private land(s: Stack, p: Pile) {
    const base = s.balls[0]!;
    if (s.vy > BREAK_SPEED) {
      if (s.balls.length === 1) {
        this.crumble(s, p);
        this.onEvent('burst');
        return;
      }
      // A stack thrown down comes apart into its balls.
      this.puff(base.x, base.y, 22, 210);
      this.remove(s);
      s.balls.forEach((b, i) => {
        const part = this.add([b], 'air');
        part.vx = s.vx * 0.3 + (i === 1 ? 1 : -1) * (90 + 70 * i);
        part.vy = -160 - 60 * i;
        b.y = base.y - i * b.r;
      });
      this.onEvent('burst');
      return;
    }
    if (s.vy > 220) {
      s.squash = 1;
      this.puff(base.x, base.y + base.r, 7, 90);
    }
    s.mode = 'rest';
    s.on = p;
    s.vy = 0;
    s.vx *= 0.45;
    if (Math.abs(s.vx) < 40) s.vx = 0;
  }

  private rest(s: Stack, dt: number) {
    const p = s.on;
    if (!p) {
      s.mode = 'air';
      return;
    }
    const base = s.balls[0]!;
    if (s.vx !== 0) {
      const dx = s.vx * dt;
      base.x += dx;
      this.roll(s, p, dx);
      s.vx *= Math.exp(-dt * (s.balls.length > 1 ? 8 : 3.4));
      if (Math.abs(s.vx) < 8) s.vx = 0;
      // Flicked off the end of the card, it falls; slower, it stops there.
      const at = this.within(p, base.x, base.r);
      if (at !== base.x && Math.abs(s.vx) < 260) {
        base.x = at;
        s.vx = 0;
      } else if (base.x < p.x + 5 || base.x > p.x + p.w - 5) {
        s.on = null;
        s.mode = 'air';
        return;
      }
    }
    base.y += (this.seatY(p, base) - base.y) * ease(dt, 16);
    this.sway(s, s.vx, dt);
  }

  // Turns the ball by the way it went and wraps the snow under it around it:
  // what the track loses in area, the ball gains.
  private roll(s: Stack, p: Pile, dx: number) {
    const base = s.balls[0]!;
    base.angle += dx / base.r;
    if (s.balls.length > 1 || dx === 0 || base.r >= this.maxR) return;
    const share = clamp(Math.abs(dx) / 9, 0, 0.8);
    const from = clamp(Math.floor((base.x - base.r * 0.75 - p.x) / COL), 0, p.depth.length - 1);
    const to = clamp(Math.ceil((base.x + base.r * 0.75 - p.x) / COL), 0, p.depth.length - 1);
    let taken = 0;
    for (let c = from; c <= to; c++) {
      const d = Math.max(0, p.depth[c]! - 1.2) * share;
      p.depth[c]! -= d;
      taken += d * COL;
    }
    base.r = Math.min(this.maxR, Math.sqrt(base.r * base.r + taken / Math.PI));
    base.goal = base.r;
    if (base.r >= this.maxR && s === this.held && !this.toldFull) {
      this.toldFull = true;
      this.onEvent('full');
    }
  }

  private join(s: Stack, onto: Stack) {
    const base = s.balls[0]!;
    this.puff(base.x, base.y + base.r, 9, 90);
    this.remove(s);
    onto.balls.push(...s.balls);
    onto.squash = 1;
    for (let i = 1; i < onto.balls.length; i++) {
      const b = onto.balls[i]!;
      b.goal = Math.min(b.goal, onto.balls[i - 1]!.goal * 0.84);
    }
    if (onto.balls.length === SNOWMAN_BALLS) {
      onto.age = 0;
      this.puff(base.x, base.y, 26, 230);
      this.onEvent('snowman');
    } else {
      this.onEvent('seat');
    }
  }

  // Back into lying snow, where it is.
  private crumble(s: Stack, p: Pile) {
    const base = s.balls[0]!;
    this.remove(s);
    this.puff(base.x, base.y, base.r > KEEP_R ? 26 : 6, base.r > KEEP_R ? 240 : 80);
    const mid = Math.round((base.x - p.x) / COL);
    const half = 7;
    const each = (Math.PI * base.r * base.r) / COL / (half + 1);
    for (let c = -half; c <= half; c++) {
      const i = mid + c;
      if (i < 0 || i >= p.depth.length) continue;
      p.depth[i] = Math.min(p.full[i]! * 1.5, p.depth[i]! + each * (1 - Math.abs(c) / (half + 1)));
    }
  }

  private refill(p: Pile, dt: number) {
    const k = ease(dt, 1 / REFILL);
    for (let c = 0; c < p.depth.length; c++) p.depth[c]! += (p.full[c]! - p.depth[c]!) * k;
    // Steep sides slide down.
    const slide = Math.min(0.45, dt * 14);
    for (let c = 1; c < p.depth.length; c++) {
      const drop = p.depth[c]! - p.depth[c - 1]!;
      const over = Math.abs(drop) - 2.2;
      if (over <= 0) continue;
      const m = over * slide * 0.5 * Math.sign(drop);
      p.depth[c]! -= m;
      p.depth[c - 1]! += m;
    }
  }

  // The upper balls trail behind when the lowest is moved, and swing back.
  private sway(s: Stack, speed: number, dt: number) {
    const target = clamp(-speed * 0.016, -7, 7);
    s.leanV += ((target - s.lean) * 190 - s.leanV * 13) * dt;
    s.lean += s.leanV * dt;
  }

  private settle(s: Stack, dt: number) {
    if (s.age !== null) s.age += dt;
    s.squash *= Math.exp(-dt * 8);
    if (s.mode === 'air') s.lean *= Math.exp(-dt * 6);
    s.balls.forEach((b, i) => {
      b.r += (b.goal - b.r) * ease(dt, 10);
      const under = s.balls[i - 1];
      if (!under) return;
      const y = under.y - under.r * (0.86 - 0.1 * s.squash) - b.r * 0.7;
      b.x += (under.x + s.lean * i * 0.8 - b.x) * ease(dt, 60);
      b.y += (y - b.y) * ease(dt, 60);
    });
  }

  // Two balls on one card do not stand inside each other.
  private keepApart(dt: number) {
    for (let i = 0; i < this.stacks.length; i++) {
      for (let j = i + 1; j < this.stacks.length; j++) {
        const a = this.stacks[i]!;
        const b = this.stacks[j]!;
        if (!a.on || a.on !== b.on) continue;
        const p = a.on;
        const A = a.balls[0]!;
        const B = b.balls[0]!;
        const gap = (A.r + B.r) * 0.95 - Math.abs(A.x - B.x);
        if (gap <= 0) continue;
        const dir = A.x < B.x ? -1 : 1;
        const push = gap * ease(dt, 14) * (a === this.held || b === this.held ? 1 : 0.5);
        for (const [s, ball, d] of [
          [a, A, dir],
          [b, B, -dir],
        ] as const) {
          if (s === this.held) continue;
          const to = this.within(p, ball.x + push * d, ball.r);
          ball.angle += (to - ball.x) / ball.r;
          ball.x = to;
        }
      }
    }
  }

  private puff(x: number, y: number, n: number, speed: number) {
    if (this.calm) return;
    for (let i = 0; i < n && this.specks.length < 120; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      this.specks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.6, r: 0.8 + Math.random() * 1.6, life: 0.3 + Math.random() * 0.45 });
    }
  }
}
