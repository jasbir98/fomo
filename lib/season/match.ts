/**
 * Read-time matching of feed cards to a seasonal Moment, plus bucketing.
 * Pure: no DB column, no fetching. See moments.ts for the rules.
 */
import { CITY } from "@/lib/city";
import { statedPrices } from "../happenings/cheap-price";
import { endOfLocalDay, localDayDate, nextOccurrences, startOfLocalDay } from "../happenings/occurrence";
import type { FeedCardData } from "../happenings/feed-types";
import type { Happening, HappeningEligibility, Recurrence } from "../happenings/types";
import { todayOf } from "./active";
import type { Moment } from "./moments";

export type BucketKey = "free" | "under10" | "locals" | "carols" | "mid" | "big" | "unpriced";

/** Display order of the buckets on a season page. */
export const BUCKET_ORDER: BucketKey[] = ["free", "under10", "locals", "carols", "mid", "big", "unpriced"];

export const BUCKET_LABEL: Record<BucketKey, string> = {
  free: "Free",
  under10: "Under £10",
  locals: "Locals and students pay less",
  carols: "Carols and services",
  mid: "£10 to £25",
  big: "Big nights (worth it?)",
  unpriced: "Price not listed",
};

/** Anything priced above this is "big". */
export const BIG_PRICE = 25;
export const UNDER_TEN = 10;
export const SKINT_MAX = 5;

/** A card normalised to what matching needs. */
export interface SeasonItem {
  id: string;
  kind: "happening" | "event";
  title: string;
  /** summary / description */
  body: string;
  editorialTag: string | null;
  category: string | null;
  eligibility: HappeningEligibility;
  hasSaving: boolean;
  isFree: boolean;
  /** Lowest known price in £, or null when none is known. */
  price: number | null;
  startsAt: string | null;
  endsAt: string | null;
  recurrence: Recurrence | null;
  /** Extra concrete days (collapsed "recurring" cards carry several). */
  extraDays: string[];
  happening: Happening | null;
}

function lowestPrice(...texts: (string | null | undefined)[]): number | null {
  for (const t of texts) {
    if (!t) continue;
    const p = statedPrices(t);
    if (p.length) return Math.min(...p);
  }
  return null;
}

/** Normalise any feed card (series and recurring cards unwrap to their lead). */
export function toItem(card: FeedCardData): SeasonItem | null {
  switch (card.kind) {
    case "series":
      return happeningItem(card.lead, []);
    case "recurring": {
      const base = toItem(card.lead);
      return base ? { ...base, extraDays: card.dates } : null;
    }
    case "event": {
      const e = card.event;
      const free = e.is_free === true || e.price_from === 0;
      return {
        id: e.id,
        kind: "event",
        title: e.name ?? "",
        body: e.description ?? "",
        editorialTag: null,
        category: e.category,
        eligibility: "anyone",
        hasSaving: false,
        isFree: free,
        price: free ? 0 : typeof e.price_from === "number" ? e.price_from : null,
        startsAt: e.starts_at,
        endsAt: e.ends_at,
        recurrence: null,
        extraDays: [],
        happening: null,
      };
    }
    case "happening":
      return happeningItem(card.happening, []);
    default:
      return null;
  }
}

function happeningItem(h: Happening, extraDays: string[]): SeasonItem {
  const free = h.is_free === true;
  return {
    id: h.id,
    kind: "happening",
    title: h.title ?? "",
    body: h.summary ?? "",
    editorialTag: h.editorial_tag,
    category: h.category,
    eligibility: h.eligibility ?? "anyone",
    hasSaving: (typeof h.saving_amount === "number" && h.saving_amount > 0) || !!(h.saving_label && h.saving_label.trim()),
    isFree: free,
    price: free ? 0 : lowestPrice(h.price_text, h.saving_label),
    startsAt: h.starts_at,
    endsAt: h.ends_at,
    recurrence: h.recurrence,
    extraDays,
    happening: h,
  };
}

/**
 * First day this item is on within the moment's window (never before today),
 * or null when it isn't on at all. "always" means active every day, so it
 * reports the first day of the effective window. Concrete dates report their
 * own day.
 */
export function firstDayInWindow(item: SeasonItem, moment: Moment, now: Date): string | null {
  const today = todayOf(now);
  const from = moment.window.start > today ? moment.window.start : today;
  const to = moment.window.end;
  if (from > to) return null;

  if (item.extraDays.length) {
    const hit = item.extraDays.filter((d) => d >= from && d <= to).sort()[0];
    if (hit) return hit;
  }

  if (item.happening) {
    const h = item.happening;
    const occ = nextOccurrences(h, startOfLocalDay(from, CITY.timezone), endOfLocalDay(to, CITY.timezone));
    if (!occ.length) return null;
    // A multi-day run that started before today reports its start day; clamp.
    return occ[0].dayDate < from ? from : occ[0].dayDate;
  }

  if (!item.startsAt) return null;
  const startDay = localDayDate(new Date(item.startsAt), CITY.timezone);
  const endDay = item.endsAt ? localDayDate(new Date(item.endsAt), CITY.timezone) : startDay;
  if (startDay > to || endDay < from) return null;
  return startDay > from ? startDay : from;
}

/** True when the card has no fixed date: an always-on or rule-based happening. */
export function isUndated(item: SeasonItem): boolean {
  return item.recurrence?.type === "always";
}

function textOf(item: SeasonItem): string {
  return `${item.title}\n${item.body}\n${item.editorialTag ?? ""}`;
}

function includeHit(item: SeasonItem, moment: Moment): boolean {
  const head = `${item.title}\n${item.editorialTag ?? ""}`;
  if (moment.include.some((re) => re.test(head))) return true;
  return (moment.bodyInclude ?? moment.include).some((re) => re.test(item.body));
}

/** Skint January membership: free, known price <= £5, or student / under-26 pricing. */
function isCheapMember(item: SeasonItem): boolean {
  if (item.isFree) return true;
  if (item.price !== null && item.price <= SKINT_MAX) return true;
  return item.eligibility === "student" || item.eligibility === "under_26";
}

export function matchesMoment(card: FeedCardData, moment: Moment, now: Date): boolean {
  const item = toItem(card);
  return item ? itemMatches(item, moment, now) : false;
}

export function itemMatches(item: SeasonItem, moment: Moment, now: Date): boolean {
  if (moment.excludeIds.includes(item.id)) return false;
  if (firstDayInWindow(item, moment, now) === null) return false;
  if (moment.includeIds.includes(item.id)) return true;

  const text = textOf(item);
  if (moment.exclude.some((re) => re.test(text))) return false;
  if (moment.membership === "cheap") return isCheapMember(item);
  return includeHit(item, moment);
}

const CAROLS_STRONG = /\bcarols?\b|\bchoir\b|\bchristingle\b|\bwatchnight\b|\bmidnight mass\b/i;
// "church" and "service" only count in the title: descriptions mention churches in passing.
const CAROLS_TITLE = /\bchurch\b|\b(?:christmas|carol|candlelit|family|eve|day)\b[^.\n]{0,30}\bservices?\b|\bservice of (?:lessons|nine)/i;

/**
 * Bucket precedence (first match wins):
 *  1. carols    carol / choir / christingle / watchnight / midnight mass / church service,
 *               whatever the price ("A Christmas Carol" the play is NOT a carol service)
 *  2. free      is_free, or a known price of 0
 *  3. under10   known price <= £10
 *  4. locals    eligibility student / local_resident / under_26 AND a saving
 *  5. big       known price > £25
 *  6. unpriced  not free and no known price. Never lands in free or under10.
 *  7. mid       known price £10 to £25 (not in the brief's list; needs a home)
 */
export function bucketFor(card: FeedCardData | SeasonItem): BucketKey {
  const item = "kind" in card && "title" in card && "price" in card ? (card as SeasonItem) : toItem(card as FeedCardData);
  if (!item) return "unpriced";
  const t = `${item.title}\n${item.body}`.replace(/\ba christmas carol\b/gi, "");
  if (CAROLS_STRONG.test(t) || CAROLS_TITLE.test(item.title)) return "carols";
  if (item.isFree || item.price === 0) return "free";
  if (item.price !== null && item.price <= UNDER_TEN) return "under10";
  if (
    (item.eligibility === "student" || item.eligibility === "local_resident" || item.eligibility === "under_26") &&
    item.hasSaving
  ) {
    return "locals";
  }
  if (item.price !== null && item.price > BIG_PRICE) return "big";
  if (item.price === null) return "unpriced";
  return "mid";
}

export interface SeasonEntry {
  card: FeedCardData;
  id: string;
  title: string;
  /** First day it is on inside the window. */
  day: string;
  price: number | null;
  bucket: BucketKey;
}

export interface SeasonBucket {
  key: BucketKey;
  label: string;
  count: number;
  entries: SeasonEntry[];
}

export interface SeasonSections {
  moment: Moment;
  total: number;
  buckets: SeasonBucket[]; // only non-empty, in BUCKET_ORDER
}

function normTitle(t: string): string {
  return t
    .split(" | ")[0]
    .replace(/&amp;/g, "&")
    .toLowerCase()
    .replace(/\b20\d\d\b/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Matched cards, de-duplicated (by id, and by normalised title + first day),
 * bucketed, each bucket sorted cheapest first (unknown price last), then
 * soonest, then title. Buckets with no entries are omitted.
 */
export function seasonSections(cards: FeedCardData[], moment: Moment, now: Date): SeasonSections {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const byBucket = new Map<BucketKey, SeasonEntry[]>();
  let total = 0;

  for (const card of cards) {
    const item = toItem(card);
    if (!item || !itemMatches(item, moment, now)) continue;
    const day = firstDayInWindow(item, moment, now);
    if (!day) continue;
    const key = `${normTitle(item.title)}|${isUndated(item) ? "always" : day}`;
    if (seenIds.has(item.id) || seenKeys.has(key)) continue;
    seenIds.add(item.id);
    seenKeys.add(key);

    const bucket = bucketFor(item);
    const list = byBucket.get(bucket) ?? [];
    list.push({ card, id: item.id, title: item.title, day, price: item.price, bucket });
    byBucket.set(bucket, list);
    total++;
  }

  const buckets: SeasonBucket[] = [];
  for (const key of BUCKET_ORDER) {
    const entries = byBucket.get(key);
    if (!entries?.length) continue;
    entries.sort((a, b) => {
      const pa = a.price ?? Infinity;
      const pb = b.price ?? Infinity;
      if (pa !== pb) return pa - pb;
      if (a.day !== b.day) return a.day < b.day ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
    buckets.push({ key, label: BUCKET_LABEL[key], count: entries.length, entries });
  }
  return { moment, total, buckets };
}

