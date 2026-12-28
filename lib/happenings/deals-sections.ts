/**
 * Fomo Happenings — the /deals page's sections.
 *
 * Pure: takes the feed's `deals` section plus the active filters and returns
 *   1. "Today's picks" (was "On today": todaysDeals also rotates in always-on deals) — `todaysDeals` (lib/happenings/today-deals.ts), run over the filtered deals;
 *   2. "Best value" — the top BEST_VALUE_MAX deals by `quality_score` (where present) not already in On today;
 *   3. categories   — everything left, grouped by WHAT, in WHAT_GROUP_ORDER.
 * Every deal lands in exactly one section, and every section sees only the
 * deals that pass the WHAT/WHO chips and the search box.
 */
import type { DealCardData, DealsSection } from "@/lib/happenings/feed-types";
import { matchesDealFilters, WHAT_GROUP_ORDER, type DealWhatGroup, type DealWhoGroup } from "@/lib/happenings/groups";
import { dealOfferLine } from "@/lib/happenings/deal-label";
import { todaysDeals } from "@/lib/happenings/today-deals";
import { groupDealsByVenue, type DealVenueGroup, type RankedDealItem } from "@/lib/happenings/venue-deals";
import { normalizeText } from "@/lib/happenings/merge-events";

export const BEST_VALUE_MAX = 8;
export const TODAY_MAX = 6;

export interface DealSectionOptions {
  what: DealWhatGroup | null;
  who: DealWhoGroup | null;
  /** Free-text search over venue name, title and offer text; every word must match. */
  query?: string;
  at: Date;
  /** The visitor's own eligibility set, only used to rank within On today. */
  profile?: readonly DealWhoGroup[];
  /** Ordering boost within a category (higher first); stable otherwise. */
  rank?: (card: DealCardData) => number;
}

export interface CategorySection {
  what: DealWhatGroup;
  items: RankedDealItem[];
}

export interface DealSections {
  onToday: RankedDealItem[];
  bestValue: RankedDealItem[];
  categories: CategorySection[];
}

export function allDealCards(deals: DealsSection): DealCardData[] {
  return [...deals.venueGroups.flatMap((g) => g.offers), ...deals.singles];
}

export function dealSearchText(card: DealCardData): string {
  const h = card.happening;
  return normalizeText([h.venue_name, h.title, h.saving_label, dealOfferLine(h)].filter(Boolean).join(" "));
}

export function matchesDealSearch(card: DealCardData, query: string | undefined): boolean {
  const tokens = normalizeText(query ?? "").split(" ").filter(Boolean);
  if (tokens.length === 0) return true;
  const words = dealSearchText(card).split(" ");
  // A typed word matches the start of any word, so "2" finds "2 for 1" but not "20% off".
  return tokens.every((t) => words.some((w) => w.startsWith(t)));
}

/** The deals that pass the chips and search, in the feed's own order. */
export function filterDealCards(deals: DealsSection, opts: Pick<DealSectionOptions, "what" | "who" | "query">): DealCardData[] {
  return allDealCards(deals).filter((c) => matchesDealFilters(c, opts.what, opts.who) && matchesDealSearch(c, opts.query));
}

/** Total deals and distinct places across a set of rows, for "N deals at M places". */
export function countDeals(items: readonly RankedDealItem[]): { deals: number; places: number } {
  let deals = 0;
  const places = new Set<string>();
  for (const item of items) {
    const offers = item.kind === "group" ? item.offers : [item.card];
    deals += offers.length;
    const h = offers[0].happening;
    places.add(item.kind === "group" ? item.key : h.place_id ? `place:${h.place_id}` : `venue:${normalizeText(h.venue_name ?? h.title)}`);
  }
  return { deals, places: places.size };
}

export function buildDealSections(deals: DealsSection, opts: DealSectionOptions): DealSections {
  const cards = filterDealCards(deals, opts);
  const ids = new Set(cards.map((c) => c.happening.id));
  // todaysDeals reads a DealsSection; rebuild one from the filtered cards only.
  const filtered: DealsSection = {
    venueGroups: deals.venueGroups
      .map((g) => ({ ...g, offers: g.offers.filter((o) => ids.has(o.happening.id)) }))
      .filter((g) => g.offers.length > 0),
    singles: deals.singles.filter((c) => ids.has(c.happening.id)),
  };
  const onToday = todaysDeals(filtered, opts.at, { who: opts.profile, limit: TODAY_MAX });
  const used = new Set<string>();
  for (const item of onToday) for (const c of item.kind === "group" ? item.offers : [item.card]) used.add(c.happening.id);

  const rank = opts.rank ?? (() => 0);
  const stable = (list: DealCardData[]) =>
    list
      .map((card, i) => ({ card, i, r: rank(card) }))
      .sort((a, b) => b.r - a.r || a.i - b.i)
      .map((e) => e.card);

  const left = cards.filter((c) => !used.has(c.happening.id));
  const scored = left
    .filter((c) => c.happening.quality_score != null)
    .map((card, i) => ({ card, i }))
    .sort((a, b) => (b.card.happening.quality_score ?? 0) - (a.card.happening.quality_score ?? 0) || a.i - b.i)
    .slice(0, BEST_VALUE_MAX)
    .map((e) => e.card);
  const bestIds = new Set(scored.map((c) => c.happening.id));
  const bestValue = groupDealsByVenue(scored);

  const rest = left.filter((c) => !bestIds.has(c.happening.id));
  const categories = WHAT_GROUP_ORDER.map((what) => ({
    what,
    items: groupDealsByVenue(stable(rest.filter((c) => c.what === what))),
  })).filter((c) => c.items.length > 0);

  return { onToday, bestValue, categories };
}

export type { DealVenueGroup, RankedDealItem };
