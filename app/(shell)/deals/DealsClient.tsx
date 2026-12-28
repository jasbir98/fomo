"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FeedResponse } from "@/lib/happenings/feed-types";
import { parseWhoGroups, WHAT_GROUP_LABEL, WHAT_GROUP_ORDER, WHO_GROUP_ORDER, type DealWhatGroup, type DealWhoGroup } from "@/lib/happenings/groups";
import { buildDealSections, countDeals } from "@/lib/happenings/deals-sections";
import { dealCardTitle } from "@/lib/happenings/deal-label";
import type { RankedDealItem } from "@/lib/happenings/venue-deals";
import { useCachedJson } from "@/lib/http/clientCache";
import { ErrorState, Icon, StickyFilterBar } from "@/components/ui";
import { AppHeader } from "@/components/shell/AppHeader";
import Link from "next/link";
import { VenueDealCard, DealFilters } from "@/components/happenings";
import { FeedbackLink } from "@/components/ui";
import { FomoSpot } from "@/components/fomo/FomoSpot";
import { usePrefs } from "@/lib/personalise/usePrefs";
import { personalBoost, type BoostPrefs } from "@/lib/personalise/score";
import { useEffectiveWho } from "@/lib/personalise/useEffectiveWho";
import { useAffinity } from "@/lib/personalise/useAffinity";
import { track } from "@/lib/analytics/track";

/** Rows shown per category before "Show N more". */
const CATEGORY_COLLAPSED = 5;
const SEARCH_DEBOUNCE_MS = 250;

/** "students" -> "student", as in "Showing student deals". */
const WHO_PHRASE: Record<DealWhoGroup, string> = {
  students: "student",
  under_26: "under 26",
  residents: "EH postcode",
  over_60: "over 60",
  families: "family",
};

const WHAT_VALUES: readonly string[] = WHAT_GROUP_ORDER;

/** Matches Home's own feed staleness (app/(shell)/page.tsx's `FEED_STALE_MS`) — can't import that constant across route boundaries without pulling in Home's other module state, so it's duplicated here as a plain number. */
const DEALS_STALE_MS = 60_000;

/** GET /api/feed already computes the whole `deals` section (venue-grouped +
 *  singles, WHAT/WHO facets precomputed) for Home's old Deals & Offers
 *  section — this page just consumes the same response instead of standing
 *  up a parallel /api/deals route that would duplicate app/api/feed/route.ts's
 *  `buildDealsSection`/`buildDealCards`. `window` doesn't affect `deals` (see
 *  that route's own doc comment), so the query param is fixed here.
 *
 *  Throws (rather than swallowing to `null`) on a network error or a
 *  non-2xx status — GET /api/feed's catch block now returns 401/500, not a
 *  silent 200 with empty sections — so `useCachedJson` below can tell "the
 *  request failed" apart from "the response was genuinely empty" instead of
 *  both looking like the same `null`. */
async function fetchFeedNow(signal?: AbortSignal): Promise<FeedResponse> {
  const res = await fetch("/api/feed?window=now", { signal });
  if (!res.ok) throw new Error(`GET /api/feed ${res.status}`);
  return (await res.json()) as FeedResponse;
}

export interface DealsClientProps {
  /**
   * The deals section built on the server (app/(shell)/deals/page.tsx), so the
   * first HTML already lists real deals. Only a fallback until the client's
   * own cached/fetched feed arrives; never written into the shared `feed:now`
   * cache, which other pages read expecting the full response.
   */
  initialDeals?: FeedResponse["deals"] | null;
}

/**
 * Deals & Offers — its own full page (moved out of Home in the Home
 * decluttering pass; see components/shell/BottomNav.tsx). Same WHAT/WHO
 * filter chips and venue-grouped/single card list Home used to render inline,
 * just with room to breathe and no competing sections above/below it.
 */
export function DealsClient({ initialDeals = null }: DealsClientProps) {
  const router = useRouter();
  // A return visit paints instantly from what's already there instead of the
  // skeleton below; a real fetch failure with nothing cached still surfaces
  // as `error` (see fetchFeedNow's throw contract).
  // The FULL feed under Home's own `feed:now` key (same URL), not just the
  // deals slice under a private key — so arriving from Home, What's on, Book
  // early or Free paints instantly instead of re-fetching the whole feed.
  const dealsResult = useCachedJson<FeedResponse>("feed:now", fetchFeedNow, { staleMs: DEALS_STALE_MS });
  const deals = dealsResult.data?.deals ?? initialDeals;
  const error = dealsResult.error != null && deals === null;
  const [dealWhat, setDealWhat] = useState<DealWhatGroup | null>(null);
  const [dealWho, setDealWho] = useState<DealWhoGroup | null>(null);
  const [whoFromPrefs, setWhoFromPrefs] = useState(false);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  // Set once the URL has been read, and whenever a chip is tapped, so the
  // saved "Who" never overrides an explicit choice (or a `?who=` link).
  const [urlRead, setUrlRead] = useState(false);
  const chipTouched = useRef(false);
  const lastSearchTracked = useRef(0);

  // `?who=students` / `?what=culture` (posts, creators, the /kids page) preselect the chips.
  // The page is statically rendered, so the URL is read once after mount rather than during
  // render. WHO is single-select: of a comma-separated list the first known group wins.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawWho = params.get("who");
    const [first] = rawWho ? parseWhoGroups({ fomo_who: rawWho.split(",").map((v) => v.trim()) }) : [];
    const rawWhat = params.get("what");
    queueMicrotask(() => {
      if (first) {
        chipTouched.current = true;
        setDealWho(first);
      }
      if (rawWhat && WHAT_VALUES.includes(rawWhat)) setDealWhat(rawWhat as DealWhatGroup);
      setUrlRead(true);
    });
  }, []);

  function syncUrl(key: "who" | "what", value: string | null) {
    const params = new URLSearchParams(window.location.search);
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(`/deals${params.toString() ? `?${params.toString()}` : ""}`, { scroll: false });
  }

  function handleWhatChange(value: DealWhatGroup | null) {
    chipTouched.current = true;
    setDealWhat(value);
    track("filter_used", { filter: "what", value, page: "deals", source: "chip" });
    syncUrl("what", value);
  }

  function handleWhoChange(value: DealWhoGroup | null) {
    chipTouched.current = true;
    setWhoFromPrefs(false);
    setDealWho(value);
    track("filter_used", { filter: "who", value, page: "deals", source: "chip" });
    syncUrl("who", value);
    if (value === "families" || dealWho === "families") track("kids_filter_toggled", { surface: "deals", on: value === "families" });
  }

  // Debounced search; only the length is ever tracked, never the text.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = queryInput.trim();
      setQuery(next);
      if (next.length > 0 && next.length !== lastSearchTracked.current) track("deals_search_used", { length: next.length });
      lastSearchTracked.current = next.length;
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [queryInput]);

  const who = useEffectiveWho();
  const prefs = usePrefs();
  const affinity = useAffinity();
  const boostPrefs: BoostPrefs = useMemo(
    () => ({ interests: prefs.interests, budget: prefs.budget, who, kids: prefs.kids }),
    [prefs.interests, prefs.budget, who, prefs.kids]
  );

  // No explicit choice and no `?who=`: start from the visitor's saved Who (Home chips / profile).
  useEffect(() => {
    if (!urlRead || chipTouched.current || who.length === 0) return;
    const pick = WHO_GROUP_ORDER.find((g) => who.includes(g));
    if (!pick) return;
    chipTouched.current = true;
    queueMicrotask(() => {
      setDealWho(pick);
      setWhoFromPrefs(true);
      track("filter_used", { filter: "who", value: pick, page: "deals", source: "prefs" });
    });
  }, [urlRead, who]);

  const at = useMemo(() => new Date(), [deals]); // eslint-disable-line react-hooks/exhaustive-deps
  const sections = useMemo(
    () =>
      deals
        ? buildDealSections(deals, {
            what: dealWhat,
            who: dealWho,
            query,
            at,
            profile: who,
            rank: (card) => personalBoost(card, boostPrefs, affinity),
          })
        : null,
    [deals, dealWhat, dealWho, query, at, who, boostPrefs, affinity]
  );
  const counts = useMemo(
    () => (sections ? countDeals([...sections.onToday, ...sections.bestValue, ...sections.categories.flatMap((c) => c.items)]) : null),
    [sections]
  );

  const totalBeforeFilters = (deals?.venueGroups.reduce((n, g) => n + g.offers.length, 0) ?? 0) + (deals?.singles.length ?? 0);
  const filtering = dealWhat != null || dealWho != null || query.length > 0;

  function clearFilters() {
    chipTouched.current = true;
    setWhoFromPrefs(false);
    setDealWho(null);
    setDealWhat(null);
    setQueryInput("");
    setQuery("");
    const params = new URLSearchParams(window.location.search);
    params.delete("who");
    params.delete("what");
    router.replace(`/deals${params.toString() ? `?${params.toString()}` : ""}`, { scroll: false });
  }

  function renderItem(item: RankedDealItem, i: number, section: string) {
    if (item.kind === "group") {
      return (
        <VenueDealCard
          key={item.key}
          placeId={item.placeId}
          placeName={item.placeName}
          placeImageUrl={item.placeImageUrl}
          district={item.district}
          offers={item.offers}
          position={i}
          section={section}
          activeWho={dealWho}
        />
      );
    }
    const h = item.card.happening;
    return (
      <VenueDealCard
        key={`single-${h.id}`}
        placeId={null}
        placeName={dealCardTitle(h)}
        placeImageUrl={null}
        district={h.district}
        offers={[item.card]}
        position={i}
        section={section}
        activeWho={dealWho}
      />
    );
  }

  const gridClass = "flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 2xl:grid-cols-3";

  return (
    <div className="flex flex-col pb-6">
      <AppHeader title="Deals & offers in Edinburgh" />

      {/* Desktop: filters in a sticky left rail, results in a 2-col grid. Below lg the
          aside/main wrappers are `display: contents`, so the mobile flow (intro, sticky
          filter bar, list, footer) is exactly the flat sibling list it always was. */}
      <div className="flex flex-col gap-3 px-4 pt-3 lg:mx-auto lg:grid lg:w-full lg:max-w-[1200px] lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:px-8 lg:pt-6">
        <aside className="contents lg:col-start-1 lg:row-start-1 lg:flex lg:max-h-[calc(100dvh-var(--topbar-h)-88px)] lg:flex-col lg:gap-4 lg:overflow-y-auto lg:sticky lg:top-[calc(var(--topbar-h)+64px)] lg:-mx-1 lg:px-1">
          <p className="text-body-md text-on-surface-variant">
            Student, local, under-26 and over-60 discounts around Edinburgh
          </p>

          <label className="relative block">
            <span className="sr-only">Search deals</span>
            <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search venues or deals"
              className="h-11 w-full rounded-full border border-hairline bg-surface-container-lowest pl-9 pr-4 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </label>

          <StickyFilterBar className="-mx-4 px-4 lg:hidden">
            <DealFilters what={dealWhat} who={dealWho} onWhatChange={handleWhatChange} onWhoChange={handleWhoChange} layout="bar" />
          </StickyFilterBar>

          {/* Desktop-only second render of the (fully controlled) filters, stacked in the sidebar. */}
          <div className="hidden rounded-2xl bg-surface-container-lowest p-4 shadow-level-1 lg:block">
            <DealFilters what={dealWhat} who={dealWho} onWhatChange={handleWhatChange} onWhoChange={handleWhoChange} layout="panel" />
          </div>
        </aside>

        <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          {deals && counts && totalBeforeFilters > 0 ? (
            <div className="flex flex-col gap-0.5">
              <p className="text-label-lg font-semibold text-on-surface-variant" aria-live="polite">
                {counts.deals} {counts.deals === 1 ? "deal" : "deals"} at {counts.places} {counts.places === 1 ? "place" : "places"}
              </p>
              {whoFromPrefs && dealWho ? (
                <p className="text-body-sm text-on-surface-variant">
                  Showing {WHO_PHRASE[dealWho]} deals ·{" "}
                  <button type="button" onClick={() => handleWhoChange(null)} className="font-semibold text-primary underline-offset-2 hover:underline">
                    Change
                  </button>
                </p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <ErrorState title="Couldn't load deals" onRetry={() => dealsResult.revalidate()} />
          ) : deals === null || sections === null ? (
            <div className={gridClass} role="status" aria-live="polite">
              <span className="sr-only">Loading deals…</span>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`h-20 animate-pulse rounded-lg bg-surface-container ${i === 3 ? "hidden lg:block" : ""}`} />
              ))}
            </div>
          ) : totalBeforeFilters === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-hairline-strong p-8 text-center">
              <FomoSpot mood="meh" pose="shrug" className="h-20 w-20" />
              <p className="text-body-md text-on-surface-variant">No live deals right now. Check back soon.</p>
            </div>
          ) : counts && counts.deals === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-hairline-strong py-6 text-center">
              <FomoSpot mood="hmm" pose="shrug" className="h-16 w-16" />
              <p className="text-body-sm text-on-surface-variant">No deals match.</p>
              {filtering ? (
                <button type="button" onClick={clearFilters} className="text-label-md font-semibold text-primary">
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <>
              {sections.onToday.length > 0 ? (
                <section aria-labelledby="deals-on-today" className="flex flex-col gap-3">
                  <h2 id="deals-on-today" className="text-headline-sm font-bold text-on-surface">Today&rsquo;s picks</h2>
                  <div className={gridClass}>{sections.onToday.map((item, i) => renderItem(item, i, "on_today"))}</div>
                </section>
              ) : null}

              {sections.bestValue.length > 0 ? (
                <section aria-labelledby="deals-best-value" className="flex flex-col gap-3">
                  <h2 id="deals-best-value" className="text-headline-sm font-bold text-on-surface">Best value</h2>
                  <div className={gridClass}>{sections.bestValue.map((item, i) => renderItem(item, i, "best_value"))}</div>
                </section>
              ) : null}

              {sections.categories.map((cat) => {
                const open = expanded.has(cat.what);
                const shown = open ? cat.items : cat.items.slice(0, CATEGORY_COLLAPSED);
                const hidden = cat.items.length - shown.length;
                return (
                  <section key={cat.what} aria-labelledby={`deals-${cat.what}`} className="flex flex-col gap-3">
                    <h2 id={`deals-${cat.what}`} className="text-headline-sm font-bold text-on-surface">{WHAT_GROUP_LABEL[cat.what]}</h2>
                    <div className={gridClass}>{shown.map((item, i) => renderItem(item, i, cat.what))}</div>
                    {hidden > 0 ? (
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => new Set(prev).add(cat.what))}
                        className="self-start rounded-full bg-surface-container px-4 py-2 text-label-md font-semibold text-on-surface hover:bg-surface-container-high"
                      >
                        Show {hidden} more
                      </button>
                    ) : null}
                  </section>
                );
              })}
            </>
          )}

          {/* Footer */}
          <div className="flex flex-col gap-3 border-t border-outline-variant px-4 pt-6 pb-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-0">
            <div className="flex flex-col gap-1">
              <p className="text-label-md font-semibold text-on-surface">How can we help?</p>
              <p className="text-body-sm text-on-surface-variant">Missing a deal? Have an idea?</p>
            </div>
            <div className="flex gap-2 lg:w-80">
              <Link
                href="/tip"
                className="flex-1 flex items-center justify-center rounded-lg bg-primary px-3 py-2 text-label-md font-semibold text-on-primary transition-opacity hover:opacity-90"
              >
                Tip us off
              </Link>
              <div className="flex-1">
                <FeedbackLink className="w-full justify-center" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
