import { CITY } from "@/lib/city";
import { localDayDate } from "../happenings/occurrence";
import { MOMENTS, type Moment } from "./moments";

/** Edinburgh calendar day of `now`, "YYYY-MM-DD". */
export function todayOf(now: Date): string {
  return localDayDate(now, CITY.timezone);
}

export function momentBySlug(slug: string): Moment | null {
  return MOMENTS.find((m) => m.slug === slug) ?? null;
}

/**
 * The moment the Home strip should show: among moments with
 * startsShowing <= today <= window.end, the one whose window ends soonest
 * (so Burns Night beats Skint January during its week).
 */
export function activeMoment(now: Date, moments: Moment[] = MOMENTS): Moment | null {
  const today = todayOf(now);
  let best: Moment | null = null;
  for (const m of moments) {
    if (m.startsShowing > today || today > m.window.end) continue;
    if (!best || rank(m, today) < rank(best, today)) best = m;
  }
  return best;
}

/**
 * Lower sorts first. A moment whose window contains today beats one still
 * ahead; among those, the shortest window wins (Burns Night over Skint
 * January, Pancake Day over Lunar New Year). Among moments still ahead, the
 * one that starts soonest wins (Lunar New Year on 2 Feb, Valentine's on 10 Feb).
 */
function rank(m: Moment, today: string): string {
  const inWindow = m.window.start <= today && today <= m.window.end;
  if (inWindow) return `0|${String(daysBetween(m.window.start, m.window.end)).padStart(4, "0")}`;
  return `1|${m.window.start}`;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** The next moment whose strip has not started showing yet (soonest first), or null. */
export function nextMoment(now: Date, moments: Moment[] = MOMENTS): Moment | null {
  const today = todayOf(now);
  let best: Moment | null = null;
  for (const m of moments) {
    if (m.startsShowing <= today) continue;
    if (!best || m.startsShowing < best.startsShowing) best = m;
  }
  return best;
}
