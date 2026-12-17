/**
 * Server-side loaders for the seasonal surfaces (Home strip + /season/[slug]).
 * Cards are matched to a moment at read time (see match.ts); this file only
 * gathers the feed cards and shapes them.
 */
import "server-only";
import { supabaseAnon } from "@/lib/supabase/anon";
import { buildFeed } from "@/lib/happenings/build-feed";
import type { FeedCardData, FeedResponse } from "@/lib/happenings/feed-types";
import { activeMoment, momentBySlug, nextMoment, todayOf } from "./active";
import { seasonSections, type BucketKey } from "./match";
import type { Moment } from "./moments";

export type SeasonSummary = {
  moment: { slug: string; name: string; shortName: string; headline: string };
  /** Matched cards, all buckets. */
  total: number;
  counts: Partial<Record<BucketKey, number>>;
  /** Up to `limit` cards for the Home strip. */
  top: FeedCardData[];
};

/** Buckets the Home strip draws from, in order. Never unpriced or big. */
const TOP_ORDER: BucketKey[] = ["free", "under10", "locals", "carols", "mid"];

const CARDS_TTL_MS = 2 * 60_000; // in line with the catalogue cache (lib/db/cached.ts)

let cardsCache: { at: number; cards: FeedCardData[] } | null = null;
let cardsInflight: Promise<FeedCardData[]> | null = null;

/** Every card in the feed response, flattened across sections. */
function collectCards(feed: FeedResponse): FeedCardData[] {
  const out: FeedCardData[] = [];
  for (const b of feed.whatsOn) out.push(...b.cards);
  if (feed.anyDay) out.push(...feed.anyDay.cards);
  for (const g of feed.deals.venueGroups) for (const o of g.offers) out.push({ kind: "happening", happening: o.happening, occurrence: o.occurrence });
  for (const o of feed.deals.singles) out.push({ kind: "happening", happening: o.happening, occurrence: o.occurrence });
  return out;
}

async function buildCards(now: Date): Promise<FeedCardData[]> {
  const db = supabaseAnon();
  const opts = { range: "all" as const, price: "all" as const, now, who: [] };
  const [today, later] = await Promise.all([
    buildFeed(db, { ...opts, window: "now" }),
    buildFeed(db, { ...opts, window: "coming_up" }),
  ]);
  const seen = new Set<string>();
  const cards: FeedCardData[] = [];
  for (const card of [...collectCards(today), ...collectCards(later)]) {
    const id = card.kind === "event" ? `e:${card.event.id}` : card.kind === "happening" ? `h:${card.happening.id}` : `${card.kind}:${card.key}`;
    if (seen.has(id)) continue;
    seen.add(id);
    cards.push(card);
  }
  return cards;
}

/**
 * Shared in-memory cache (per server instance) so Home and the season page
 * don't each rebuild two feeds per request. An explicit `now` bypasses it.
 */
async function loadCards(now?: Date): Promise<FeedCardData[]> {
  if (now) return buildCards(now);
  if (cardsCache && Date.now() - cardsCache.at < CARDS_TTL_MS) return cardsCache.cards;
  if (!cardsInflight) {
    cardsInflight = buildCards(new Date())
      .then((cards) => {
        cardsCache = { at: Date.now(), cards };
        return cards;
      })
      .finally(() => {
        cardsInflight = null;
      });
  }
  try {
    return await cardsInflight;
  } catch (err) {
    if (cardsCache) return cardsCache.cards; // stale beats nothing
    throw err;
  }
}

export async function loadSeasonSummary(opts: { slug?: string; now?: Date; limit?: number } = {}): Promise<SeasonSummary | null> {
  try {
    const now = opts.now ?? new Date();
    const moment = opts.slug ? momentBySlug(opts.slug) : activeMoment(now);
    if (!moment) return null;
    const sections = seasonSections(await loadCards(opts.now), moment, now);
    const counts: Partial<Record<BucketKey, number>> = {};
    for (const b of sections.buckets) counts[b.key] = b.count;
    const limit = opts.limit ?? 6;
    const top: FeedCardData[] = [];
    for (const key of TOP_ORDER) {
      const bucket = sections.buckets.find((b) => b.key === key);
      if (!bucket) continue;
      const sorted = bucket.entries.slice().sort((a, b) => (a.day === b.day ? 0 : a.day < b.day ? -1 : 1));
      for (const e of sorted) {
        if (top.length >= limit) break;
        top.push(e.card);
      }
    }
    return {
      moment: { slug: moment.slug, name: moment.name, shortName: moment.shortName, headline: moment.headline },
      total: sections.total,
      counts,
      top,
    };
  } catch (err) {
    console.error("[season] summary failed", err);
    return null;
  }
}

export async function loadSeasonPage(
  slug: string,
  opts: { now?: Date } = {}
): Promise<{ moment: Moment; sections: ReturnType<typeof seasonSections>; isPast: boolean; next: Moment | null } | null> {
  try {
    const moment = momentBySlug(slug);
    if (!moment) return null;
    const now = opts.now ?? new Date();
    const isPast = todayOf(now) > moment.window.end;
    const cards = isPast ? [] : await loadCards(opts.now);
    const sections = seasonSections(cards, moment, now);
    const active = activeMoment(now);
    const next = active && active.slug !== moment.slug && active.window.end > moment.window.end ? active : nextMoment(now);
    return { moment, sections, isPast, next: next && next.slug !== moment.slug ? next : null };
  } catch (err) {
    console.error("[season] page failed", err);
    return null;
  }
}
