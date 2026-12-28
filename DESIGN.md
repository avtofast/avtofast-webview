---
version: 1.0
name: Avtofast Design System
description: "A calm, learning-first mobile system for driving-theory study. Warm paper canvas with white cards (Oura), one blue accent for the one action that matters (Apple), hairline-grouped rows and a surface ladder in dark mode (Linear), oversized numbers for the scores that carry a screen (Wise), and a single soft elevation tier for floating things (Airbnb)."
sources:
  - linear.app   # hairlines, surface ladder, tracking that tightens with size
  - wise         # oversized numerals, deep + pale status pairs, blue never means "correct"
  - apple        # single accent, frosted bars, press-scale, 44px targets
  - airbnb       # one soft shadow tier, 50% scrim
  - oura         # warm canvas, white cards, calm spacing; one score with its contributors
  - duolingo     # the bottom bar carries the feedback, the question never moves
  - runna        # the plan as a finish date at a chosen pace
colors:
  brand: "#2563EB"
  brand-press: "#1D4ED8"
  canvas: { light: "#F6F6F3", dark: "#0B0D12" }
  surface: { light: "#FFFFFF", dark: "#13161C" }
  surface-2: { light: "#EFEEEA", dark: "#1A1E25" }
  surface-3: { light: "#E7E6E1", dark: "#22262E" }
  line: { light: "rgba(15,23,42,.08)", dark: "#262A33" }
  ink: { light: "#0F172A", dark: "#F4F6F8" }
  body: { light: "#334155", dark: "#C9D0DA" }
  muted: { light: "#64748B", dark: "#8A93A1" }
  faint: { light: "#94A3B8", dark: "#5F6773" }
  success: "#16A34A"
  danger: "#DC2626"
  warning: "#D97706"
---

# Avtofast Design System

The tokens live in `src/app/globals.css`; the primitives in `src/components/ui/`.
Screens use token utilities only (`bg-canvas`, `bg-surface`, `text-ink`, `text-muted`,
`border-line`, `shadow-card`, `rounded-card`, `type-h1`…) — never a raw hex or a
`slate-*` class — so light and dark mode can never drift apart.

## 1. Principles

1. **One question per screen, one blue button per screen.** The brand blue marks the
   single next action (Start, Continue, Next question). Everything else is a neutral
   `secondary` fill. (Apple, Oura)
2. **Blue never means "correct".** A picked answer is outlined blue; once graded it
   turns success green or danger red. (Wise)
3. **One loud number.** Readiness, a test score, an exam result: shown once, big, in ink,
   with colour only in a small badge beside it. (Wise, Airbnb rating display)
4. **Depth from surfaces, not shadows.** Light mode: white cards on a warm canvas with one
   soft tier. Dark mode: lift one step up the surface ladder plus a 1px hairline. (Linear)
5. **Rows, not boxes.** Lists are rows on one card divided by inset hairlines, never a
   stack of separately bordered cards. (Linear changelog row, Airbnb amenity row)
6. **Calm.** No decorative gradients, no illustrations, generous gaps between sections
   (28px), 16px gutters. (Oura, Apple)

## 2. Colour

| Role | Light | Dark | Utility |
|---|---|---|---|
| Canvas | `#F6F6F3` | `#0B0D12` | `bg-canvas` |
| Card | `#FFFFFF` | `#13161C` | `bg-surface` |
| Fill / pressed | `#EFEEEA` | `#1A1E25` | `bg-surface-2` |
| Track / strong fill | `#E7E6E1` | `#22262E` | `bg-surface-3` |
| Hairline | 8% slate | `#262A33` | `border-line`, `divide-line` |
| Text | ink / body / muted / faint | | `text-ink` … `text-faint` |
| Brand | `#2563EB` (links `#60A5FA` on dark) | | `bg-brand`, `text-brand-text`, `bg-brand-tint` |

Status colours come in pairs (Wise): a solid for fills (`bg-success`), a deep text
colour (`text-success-text`), a pale tint (`bg-success-tint`) and a line
(`--success-line`). Same for `danger` and `warning`. Topic-group colours from
`src/data/categories.ts` appear only inside an `IconTile` and on progress rings.

## 3. Type (Inter, variable)

| Utility | Size / line / weight / tracking | Use |
|---|---|---|
| `type-number` | 56 / 1.0 / 700 / −0.04em, tabular | the one hero figure |
| `type-display` | 28 / 1.14 / 650 / −0.7px | page titles, hero card title |
| `type-h1` | 24 / 1.2 / 650 / −0.5px | result headlines |
| `type-h2` | 20 / 1.3 / 600 / −0.25px | section headers, sheet titles |
| `type-title` | 16 / 1.35 / 600 / −0.15px | row and card titles |
| `type-question` | 18 / 1.45 / 550 / −0.15px | exam question text |
| `type-body` | 15 / 1.55 / 400 | explanations, rule wording |
| `type-caption` | 13 / 1.4 / 450 | secondary lines |
| `type-label` | 11 / 600 / +0.06em, uppercase | eyebrows above numbers |

Every number uses `tnum` (tabular figures) so counters don't jitter.

## 4. Shape, elevation, motion

- Radius: `rounded-input` 10 · `rounded-btn` 14 (buttons, answer options) ·
  `rounded-card` 20 · `rounded-sheet` 28 (sheet top) · `rounded-full` (chips, tabs,
  avatars, segmented control).
- `shadow-card` — resting cards (1px ring + 1px soft). `shadow-float` — the hero card,
  result card, toasts. `shadow-sheet` — bottom sheets. In dark mode these become a
  hairline ring plus a 3–5% top highlight.
- Frosted bars: `.frost` (canvas at 80%, `saturate(180%) blur(20px)`) for the header,
  tab bar and test header/footer.
- Motion: `pressable` (scale 0.97, 120ms) on everything tappable; `animate-rise-in`
  for new content; `animate-pop` / `animate-shake` for right / wrong answers;
  `animate-sheet-up` (320ms, `cubic-bezier(.32,.72,0,1)`). All honour
  `prefers-reduced-motion`.

## 5. Components

| Component | File | Notes |
|---|---|---|
| `Button`, `IconButton` | `ui/Button.tsx` | `primary` / `secondary` / `ghost` / `success` / `danger` / `danger-soft`; `lg` 52px, `md` 44px, `sm` 32px pill; icon button 44px |
| `Card`, `ListGroup`, `Row` | `ui/Surface.tsx` | rows ≥56px with inset hairlines |
| `Badge`, `IconTile`, `ProgressBar`, `Segmented`, `BigStat`, `StatStrip`, `SearchField`, `Notice`, `Skeleton`, `PageHeader`, `SectionHeader` | `ui/Surface.tsx` | |
| `BottomSheet` | `ui/BottomSheet.tsx` | portalled to `<body>`; sheet on phones, dialog from `md` |
| `LessonBar` | `learning/LessonBar.tsx` | the day's lesson in parts of 20: green done, blue now, `surface-3` to come; on the home card and after a part |
| `ProgressRing` | `ui/ProgressRing.tsx` | track from `--ring-track` |
| `OptionButton`, `OptionList` | `test/OptionButton.tsx` | state shown as a 2px inner ring — no layout shift; sizes come from the question density |
| `QuestionLayout`, `QuestionText` | `test/QuestionLayout.tsx` | fits a question to the screen, see §6 |
| `ReadinessSummary`, `ReadinessPlan` | `home/Readiness.tsx` | the readiness number at the top of home; what moves it, below the next step |
| `QuestionPager`, `SwipeHint` | `test/QuestionPager.tsx` | sideways swipe between questions; the bottom bar's hint while there is nothing to press |
| `Page` | `common/DeviceWrapper.tsx` | gutters, width, bottom-bar clearance |

## 6. Learning patterns

- **Every option on screen** (`QuestionLayout`): on phones a question measures the space
  between header and footer and takes the roomiest of four densities that fits
  (`.question-stage[data-density]` in `globals.css`), the picture shrinking with it to no
  less than about half its height. Option text never goes under 14px or a row under 44px.
  Only a question too long for the tightest density scrolls, with a button over the bottom
  edge saying so. The scroll container needs `data-question-scroll`.
- **Nothing moves after an answer** (phones): the options carry the verdict, "Why?" appears
  in the bottom bar and opens the official explanation as a sheet. From `md` the verdict and
  explanation are inline.
- **Why the pick is wrong** (`WrongPickCard`, on questions that have the texts): a red card
  over the right answer and the official explanation, in practice, the exam's result and
  Bellashuv's. It counts as one opening with the question's audio and video, so it
  waits for a tap; the official explanation is always there without one.
- **Questions turn sideways** (`QuestionPager`): a swipe goes to the neighbour, and there is
  no "skip" button. The numbers in the header (and the arrows from `md`) do the same with a
  tap. There is no "Next" button either: a right answer moves on by itself, a wrong one
  stays to be read until the learner swipes. A button appears only where the test ends.
- **Audio and video at the two ends of the bar** (`ExplainerButtons`): round 52px icons,
  headphones left, play right, each only on questions that have a recording or a film. They work
  before the answer as well as after it. Playing: solid blue, pause with a progress ring, or
  a picture icon that brings the picture back. A right answer does not move on while one
  plays, and a tap after a right answer cancels the move. A film that has ended gives its
  place back to the picture. Free for the first 10 questions opened, then for one a day (the
  server counts; audio and video of a question are one, and it stays open); a short toast
  says how many are left. With none left: a small lock, and a tap opens `PremiumSheet`. The question bank's own clips are
  never shown: they carry another product's watermark. Nothing speaks before a tap, and only
  one voice at a time (`useSpokenAudio`). "Nega?" is only for reading: the headphones in the
  bar are already there, so the sheet does not repeat them, and its official text is never locked.
- **Subscription sheet** (`PremiumSheet`): what it gives, the plans from `GET /plans`, what
  stays free. It opens only from a tap on something locked, and closing it returns to the
  same question.
- **A wrong answer is asked again** (practice): after the last question the missed ones come
  back until each is answered right. That round stays on the device and never changes the
  score, which counts first answers only.
- **The exam is live** (`MockExamScreen`, format `official_20_live`): an answer is final and
  judged at once by the server, the header counts mistakes against the limit, and one over
  it ends the exam. Explanations wait for the result, whose main action is to work through
  the mistakes.
- **Exam readiness**: the number is the first card on home (`ReadinessSummary`), with the goal
  marked on its bar; it and the next step's button fit on one phone screen. The three things
  that move it, as tappable rows, and the finish date at the chosen daily pace follow the
  next step (`ReadinessPlan`). Home shows no second readiness number.
- **Next step hero** (home): the one recommended action — due mistakes first, then the
  weakest unfinished topic, then a mock exam.
- **Weak spots** (home): topics under 90% accuracy, one tap to their mistakes or a mixed 20.
- **Streak chip** in a test header from 3 right answers in a row; best streak on results.
- **Results by topic**: mixed sessions and mock exams break the score down per topic,
  weakest first, plus seconds per question.
- **Trap questions** (study, kind `traps`): what learners most often get wrong at the first
  try, hardest first. The row shows only while the server reports `trapQuestionCount` above
  0, which takes 20 learners on each of at least 20 questions. No percentage is shown.
- **Sign drill** (`SignDrillScreen`, `lib/signDrill.ts`): picture → four names from the
  same sign group. Leitner boxes with 1/3/7/14/30-day gaps; a miss returns at the end of
  the session and again next day; box 4+ counts as learned. Progress is kept on the device.

## 7. Winter

From December to February the app has snow (`lib/snow.ts`, `components/winter/`). It is the one
exception to "no illustrations", and the learner turns it off in the profile (`Qor`).

- **Falling snow** (`Snowfall`): six-armed crystals, never round dots. Moved by CSS transforms only
  and part of the server's HTML, so it falls from the first frame. Never over a question: not in
  practice, drills or the exam tab. Off with `prefers-reduced-motion`.
- **Snow to play with** (`SnowPlay`, physics in `lib/snowPlay.ts`): lies on home's cards marked
  `data-snow-ledge`. Nothing forms by itself: the learner rolls a ball along the snow (it grows, the
  track thins and slowly fills again), lifts it, stacks it, flicks or throws it away, or drops it on
  the other card. Works with a mouse and a finger; up and down over the snow still scrolls the page.
- **The snowman**: three balls stacked. It is a traffic controller: each tap shows a signal and what
  it means (traffic rules, item 38). What was built is kept until the end of the day.
- Drawn on a canvas only while something moves; at rest it costs nothing.
- Colours: `--snow`, `--snow-shade`, `--flake`.

## 8. Do / Don't

- Do keep touch targets ≥44px, primary CTAs 52px and full-width on phones.
- Do let official rule text be selectable (`.selectable`).
- Don't add a second filled blue button to a screen; demote it to `secondary`.
- Don't colour a correct answer blue, or use green for anything that isn't "right / passed".
- Don't put shadows on rows, or borders on cards that already have `shadow-card`.
- Don't hard-code exam rules; read them from `/v1/bootstrap` (`api.getExamRules()`).
