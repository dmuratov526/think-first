export type Confidence = 1 | 2 | 3 | 4 | 5;

export type Attempt = {
  id: string;
  question: string;
  guess: string;
  confidence: Confidence;
  match: number; // 0 to 100, how close the guess was to the assistant's answer
  xp: number;
  at: string; // ISO date-time
};

export type Saved = {
  attempts: Attempt[];
  skips: string[]; // ISO date-times of questions sent without a guess
  pausedUntil: string | null; // ISO date-time
};

const KEY = "think-first-v3";
export const EMPTY: Saved = { attempts: [], skips: [], pausedUntil: null };

export const SKIP_COST = 10;
export const DAILY_GOAL = 3;
export const LEVEL_SIZE = 100;

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  1: "Not sure",
  2: "Slightly unsure",
  3: "Fairly sure",
  4: "Confident",
  5: "Sure",
};

/** XP for one attempt: 5 for guessing, up to 15 for closeness, 5 when confidence matched the result. */
export function xpFor(match: number, confidence: Confidence): { base: number; closeness: number; calibration: number; total: number } {
  const base = 5;
  const closeness = Math.round((Math.max(0, Math.min(100, match)) / 100) * 15);
  const calibrated = (confidence >= 4 && match >= 70) || (confidence <= 2 && match < 50);
  const calibration = calibrated ? 5 : 0;
  return { base, closeness, calibration, total: base + closeness + calibration };
}

export function matchLabel(match: number): string {
  if (match >= 80) return "Got it";
  if (match >= 50) return "Close";
  return "Missed it";
}

export function load(): Saved {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Saved>;
    return {
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      skips: Array.isArray(parsed.skips) ? parsed.skips.filter((x): x is string => typeof x === "string") : [],
      pausedUntil: typeof parsed.pausedUntil === "string" ? parsed.pausedUntil : null,
    };
  } catch {
    return EMPTY;
  }
}

export function save(state: Saved) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable in private windows. The app still works for the session.
  }
}

export function isPaused(state: Saved, now = new Date()): boolean {
  return !!state.pausedUntil && new Date(state.pausedUntil) > now;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Consecutive days with at least one guess, ending today or yesterday. */
export function streak(attempts: Attempt[], now = new Date()): number {
  const days = new Set(attempts.map((a) => dayKey(new Date(a.at))));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(cursor))) {
    n += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

export function totalXp(state: Saved): number {
  const earned = state.attempts.reduce((sum, a) => sum + a.xp, 0);
  return Math.max(0, earned - state.skips.length * SKIP_COST);
}

export function level(xp: number): { n: number; into: number; size: number } {
  return { n: Math.floor(xp / LEVEL_SIZE) + 1, into: xp % LEVEL_SIZE, size: LEVEL_SIZE };
}

export function isToday(iso: string, now = new Date()): boolean {
  return dayKey(new Date(iso)) === dayKey(now);
}

/** XP earned per day for the last 7 days, oldest first, with short weekday labels. */
export function weeklyXp(attempts: Attempt[], now = new Date()): Array<{ label: string; xp: number; today: boolean }> {
  const out = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    const xp = attempts.filter((a) => dayKey(new Date(a.at)) === key).reduce((s, a) => s + a.xp, 0);
    out.push({ label: d.toLocaleDateString([], { weekday: "narrow" }), xp, today: i === 0 });
  }
  return out;
}

export type Mood = "happy" | "neutral" | "sad";

/** The mascot reacts to today: skips make it sad, a good match makes it happy. */
export function mood(state: Saved, now = new Date()): { mood: Mood; line: string } {
  const skipsToday = state.skips.filter((s) => isToday(s, now)).length;
  const today = state.attempts.filter((a) => isToday(a.at, now));
  if (skipsToday >= 2) return { mood: "sad", line: `${skipsToday} skips today. One guess and I cheer up.` };
  if (today.length === 0) return { mood: "neutral", line: skipsToday ? "One skip today. Try a guess next time." : "No guesses yet today. Ask something." };
  const best = Math.max(...today.map((a) => a.match));
  if (best >= 70) return { mood: "happy", line: `${best}% on your best guess today. Nice.` };
  if (today.length >= DAILY_GOAL) return { mood: "happy", line: "Daily goal done. Guesses count even when they miss." };
  return { mood: "neutral", line: `${today.length} of ${DAILY_GOAL} guesses today.` };
}

export function thisWeek(attempts: Attempt[], now = new Date()): Attempt[] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  return attempts.filter((a) => new Date(a.at) >= start);
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Mock friends for the leaderboard. XP and thinks-first share are fixed sample values. */
export const FRIENDS = [
  { name: "Haley", xp: 412, thinksFirst: 0.81 },
  { name: "Jiayi", xp: 377, thinksFirst: 0.74 },
  { name: "Olivia", xp: 215, thinksFirst: 0.58 },
];

export type Badge = { id: string; name: string; hint: string; earned: boolean };

/** Six small achievements. Earned ones stay earned by construction of the data. */
export function badges(state: Saved, now = new Date()): Badge[] {
  const a = state.attempts;
  const xp = totalXp(state);
  const today = a.filter((x) => isToday(x.at, now)).length;
  return [
    { id: "first", name: "First guess", hint: "Guess before asking once", earned: a.length >= 1 },
    { id: "three", name: "Daily goal", hint: `${DAILY_GOAL} guesses in one day`, earned: today >= DAILY_GOAL },
    { id: "streak", name: "3-day streak", hint: "Guess three days in a row", earned: streak(a, now) >= 3 },
    { id: "sharp", name: "Sharp", hint: "Score 90% or more", earned: a.some((x) => x.match >= 90) },
    { id: "ten", name: "Ten guesses", hint: "Ten guesses in total", earned: a.length >= 10 },
    { id: "level3", name: "Level 3", hint: `${LEVEL_SIZE * 2} XP in total`, earned: xp >= LEVEL_SIZE * 2 },
  ];
}

/** Last 7 days, oldest first: did the person guess that day. */
export function streakDays(attempts: Attempt[], now = new Date()): Array<{ label: string; done: boolean; today: boolean }> {
  const out = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    out.push({ label: d.toLocaleDateString([], { weekday: "narrow" }), done: attempts.some((x) => dayKey(new Date(x.at)) === key), today: i === 0 });
  }
  return out;
}
