/**
 * A small spaced-repetition scheduler (SM-2 family with learning steps).
 * Cards are keyed by kanji character. Times are epoch milliseconds.
 */
export type Card = {
  due: number;
  ivl: number; // interval in days (0 while learning)
  ease: number;
  reps: number;
  lapses: number;
  step: number; // learning step index while ivl === 0
  seen: number; // times answered
  right: number; // times correct
};

export type Grade = 'again' | 'hard' | 'good' | 'easy';

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const LEARN_STEPS = [10 * MIN, 8 * 60 * MIN]; // 10 minutes, then 8 hours

export const newCard = (now = Date.now()): Card => ({
  due: now,
  ivl: 0,
  ease: 2.5,
  reps: 0,
  lapses: 0,
  step: 0,
  seen: 0,
  right: 0,
});

export function review(card: Card, grade: Grade, now = Date.now()): Card {
  const c = { ...card, seen: card.seen + 1, right: card.right + (grade === 'again' ? 0 : 1) };
  if (c.ivl === 0) {
    // learning phase
    if (grade === 'again') {
      c.step = 0;
      c.due = now + LEARN_STEPS[0];
    } else if (grade === 'easy' || c.step + 1 >= LEARN_STEPS.length) {
      c.ivl = grade === 'easy' ? 4 : 1;
      c.reps = 1;
      c.due = now + c.ivl * DAY;
    } else {
      c.step += 1;
      c.due = now + LEARN_STEPS[c.step];
    }
    return c;
  }
  if (grade === 'again') {
    c.lapses += 1;
    c.ease = Math.max(1.3, c.ease - 0.2);
    c.ivl = 0;
    c.step = 0;
    c.due = now + LEARN_STEPS[0];
    return c;
  }
  const mult = grade === 'hard' ? 1.2 : grade === 'good' ? c.ease : c.ease * 1.3;
  c.ease = Math.max(1.3, c.ease + (grade === 'hard' ? -0.15 : grade === 'easy' ? 0.15 : 0));
  c.ivl = Math.max(c.ivl + 1, Math.round(c.ivl * mult));
  c.reps += 1;
  c.due = now + c.ivl * DAY;
  return c;
}

export type Mastery = 'new' | 'learning' | 'familiar' | 'mastered';
export function mastery(card?: Card): Mastery {
  if (!card) return 'new';
  if (card.ivl === 0) return 'learning';
  if (card.ivl < 21) return 'familiar';
  return 'mastered';
}
