import type { LessonStatus } from '@/types';

// Today's lesson as its parts of 20: the server gives one part at a time and
// says how many questions are behind the learner.
export function lessonParts({ answered, target, partSize }: LessonStatus) {
  const done = answered >= target;
  const inPart = done ? 0 : answered % partSize;
  const total = Math.max(1, Math.ceil(target / partSize));
  const finished = done ? total : Math.floor(answered / partSize);
  return {
    total,
    // Whole parts behind the learner, and the part that comes now (1-based).
    finished,
    current: Math.min(finished + 1, total),
    // The part that comes now was left halfway.
    started: inPart > 0,
    // Questions it has left; an extra part once the day's lesson is done.
    next: done ? partSize : Math.min(partSize - inPart, target - answered),
    left: Math.max(0, target - answered),
    done,
  };
}
