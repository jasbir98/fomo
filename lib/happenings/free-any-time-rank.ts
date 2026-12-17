/**
 * Fomo Happenings — ordering and gating for "Free any time".
 *
 * The zone is for things anyone can do whenever they like: free museums,
 * viewpoints, parks, standing free weekly events. On 11 Nov 2026 it led with
 * two tip-based walking tours (a tourist product), "Edinburgh Trams Free
 * Travel Over 60s", "National Galleries Free Entry for Under-18s" and a
 * one-off dated talk, which is not "any time" at all.
 *
 *  - A row naming a specific one-off date is left out (`isOneOffDated`): it
 *    belongs in What's on, on its day.
 *  - A tip-based tour or an age-restricted entitlement is marked down below
 *    everything genuinely free (`freeAnyTimePenalty`), never removed. The
 *    sort is stable, so the existing photo/mention ordering is kept inside each
 *    tier.
 *
 * Reuses the niche-audience rules (audience.ts) for the age-restricted ones.
 * Pure, no `server-only`.
 */
import { nicheAudience } from "@/lib/happenings/audience";
import type { FreeAnyTimeItem } from "@/lib/happenings/feed-types";

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY_MONTH = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\b`, "i");
const MONTH_DAY = new RegExp(`\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, "i");
const NUMERIC_DATE = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/;
/** A description mentioning a date in passing ("Open 1 April to 30 September", "closed 25 December") is not a one-off. */
const STANDING_WORDS = /\b(?:open|opens|opening|closed|closes|daily|every|weekly|monthly|until|season|seasonal|year[- ]round|from .{1,20} to)\b/i;

/** True when the name, or a description with no standing-hours wording, names a specific calendar date. */
export function isOneOffDated(name: string, description?: string | null): boolean {
  const hasDate = (t: string) => DAY_MONTH.test(t) || MONTH_DAY.test(t) || NUMERIC_DATE.test(t);
  if (hasDate(name)) return true;
  const d = description ?? "";
  return hasDate(d) && !STANDING_WORDS.test(d);
}

const TIP_BASED =
  /\btip[- ]based\b|\bpay[- ]what[- ](?:you[- ])?(?:want|like|wish|feel)\b|\bfree walking tours?\b|\bfree (?:city |old town )?tours?\b|\btips?\s+(?:only|welcome|appreciated|based)\b|\bname your own price\b|\bgratuity\b/i;

/** Marks an item down by this much (a bigger number sorts lower). */
export const FREE_ANY_TIME_PENALTY = 20;

/** Marks down a title that reads as a drinks promo or a travel/entitlement pass. Modest: below tours and niche entitlements, above plain free things. */
export const FREE_ANY_TIME_PROMO_PENALTY = 10;

/** Marks down anything that is not a headline attraction, so museums, galleries, parks and walks lead. */
export const FREE_ANY_TIME_NOT_HEADLINE = 5;

const PROMO_TITLE =
  /\b(?:prosecco|champagne|wine|beer|cocktails?|pints?|shots?|lager|cider|bottomless|happy hour|pub quiz|drinks?)\b/i;

const TRAVEL_PASS_TITLE = /\b(?:bus|buses|tram|trams|train|trains|rail|railcard|travel|transport|pass|passes)\b/i;

/** Attraction types people plan a free day around (`typeLabel`, lower-cased); happening rows also count by category "tours". */
const HEADLINE_TYPES = new Set(["museum", "gallery", "park", "viewpoint", "walking route", "beach", "garden"]);

/** A genuinely free headline attraction or walking tour: museums, galleries, parks, hills, walks, beaches, free tours. */
export function isHeadlineFree(item: Pick<FreeAnyTimeItem, "kind" | "category" | "typeLabel">): boolean {
  if (item.category === "tours") return true;
  return HEADLINE_TYPES.has((item.typeLabel ?? "").trim().toLowerCase());
}

/** 0 for something genuinely free anyone can do; `FREE_ANY_TIME_PENALTY` for a tip-based tour or an age-restricted entitlement. */
export function freeAnyTimePenalty(item: Pick<FreeAnyTimeItem, "name" | "description">): number {
  if (TIP_BASED.test(item.name) || TIP_BASED.test(item.description ?? "")) return FREE_ANY_TIME_PENALTY;
  // "older", "youth", "support"...: for a group, not for anyone.
  if (nicheAudience(item.name, item.description) !== null) return FREE_ANY_TIME_PENALTY;
  return 0;
}

/** Sort weight: lower leads. Existing tour/entitlement penalty, plus a modest one for a drinks or travel-pass title, plus a small one for anything not a headline attraction. */
export function freeAnyTimeWeight(item: FreeAnyTimeItem): number {
  const promo = PROMO_TITLE.test(item.name) || TRAVEL_PASS_TITLE.test(item.name) ? FREE_ANY_TIME_PROMO_PENALTY : 0;
  const notHeadline = isHeadlineFree(item) ? 0 : FREE_ANY_TIME_NOT_HEADLINE;
  return freeAnyTimePenalty(item) + promo + notHeadline;
}

/** `items` without one-off dated rows, headline free attractions first, promo-style rows last. Stable inside each tier. */
export function rankFreeAnyTime(items: readonly FreeAnyTimeItem[]): FreeAnyTimeItem[] {
  return items
    .filter((i) => !isOneOffDated(i.name, i.description))
    .map((item, index) => ({ item, index, weight: freeAnyTimeWeight(item) }))
    .sort((a, b) => a.weight - b.weight || a.index - b.index)
    .map((x) => x.item);
}

/**
 * Low-intent "Free any time" rows: things that are free but nobody plans a
 * day around. Dropped entirely (not marked down), so /free and the Home rows
 * only carry parks, walks, viewpoints, museums, galleries, markets, free
 * tours and broadly useful free things.
 *
 *  - place categories: cemetery, library, church, street, shopping street
 *  - names: a cemetery/necropolis/library, a church, a plaque, a bridge, a
 *    street or lane (name ends in it), "lecture"/"professorial"/"public talk"
 *  - descriptions: a lecture or public conversation (a happening's summary)
 *  - audience entitlements: any niche audience (over 60s, under-18s, carers,
 *    "for local groups", parents, accessibility groups...) via nicheAudience
 *
 * `placeCategory` is the raw `places.category` (free text). Happenings have
 * none, so only the name and description rules apply to them.
 */
const LOW_INTENT_PLACE_CATEGORIES = new Set(["cemetery", "graveyard", "necropolis", "library", "church", "street", "shopping street", "lane"]);

const LOW_INTENT_NAME =
  /\b(?:cemetery|cemeteries|graveyard|necropolis|librar(?:y|ies)|church|plaques?|bridge|lectures?|professorial)\b|\b(?:street|lane)s?\s*$/i;

const LOW_INTENT_DESCRIPTION = /\blectures?\b|\bprofessorial\b|\bpublic (?:talks?|conversations?)\b/i;

/**
 * Landmarks people do plan a visit around, even though their category is a
 * church or cemetery: St Giles', St Mary's, Greyfriars Kirkyard, Old Calton.
 */
const LANDMARK_EXCEPTION = /\bcathedral\b|\bgreyfriars kirk(?:yard)?\b|\bold calton\b/i;

/** Carer tickets and "for local groups" tours are entitlements for a named group, so they are caught by the audience rules below. */
const GROUP_ENTITLEMENT = /\bcarers?\b|\bfor local groups?\b/i;

export function isLowIntentFree(row: {
  name?: string | null;
  description?: string | null;
  placeCategory?: string | null;
}): boolean {
  const name = (row.name ?? "").trim();
  const description = row.description ?? "";
  if (LANDMARK_EXCEPTION.test(name) && !GROUP_ENTITLEMENT.test(name)) return false;
  if (row.placeCategory && LOW_INTENT_PLACE_CATEGORIES.has(row.placeCategory.trim().toLowerCase())) return true;
  if (LOW_INTENT_NAME.test(name)) return true;
  if (LOW_INTENT_DESCRIPTION.test(description) || LOW_INTENT_DESCRIPTION.test(name)) return true;
  if (GROUP_ENTITLEMENT.test(name)) return true;
  if (nicheAudience(name, description) !== null) return true;
  return false;
}
