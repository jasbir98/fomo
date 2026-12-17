"use client";

import { useState, type MouseEvent } from "react";
import { Icon, NavCard, NavCardLink, SmartImage } from "@/components/ui";
import { districtFromAddress } from "@/lib/city";
import { daysUntilLastChance } from "@/lib/happenings/occurrence";
import {
  ELIGIBILITY_ICON,
  bucketForDayDate,
  checkedLabel,
  eligibilityLine,
  heroHeadline,
  occurrenceRangeLabel,
  oneLinerSummary,
  savingBadgeLabel,
} from "@/lib/happenings/format";
import { bookEarlyLabelFor, bookEarlyTier } from "@/lib/happenings/book-early";
import { categoryStyle, defaultImageFor } from "@/lib/happenings/category-style";
import type { Happening, Occurrence } from "@/lib/happenings/types";
import { happeningToPreview, prefetchHappening, setHappeningPreview } from "@/lib/happenings/preview-cache";
import { track, priceBand, trackOutboundClicked } from "@/lib/analytics/track";
import { safeHttpUrl } from "@/lib/http/safe-url";
import { familyFitForHappening } from "@/lib/happenings/family";
import { GoodWithKidsTag, showGoodWithKids } from "./GoodWithKidsTag";
import type { FeedCardSurface } from "./FeedListCard";
import { happeningCtaLabel } from "@/lib/happenings/cta";
import { useNow } from "@/lib/useNow";

export interface HappeningHeroProps {
  happening: Happening;
  occurrence: Occurrence;
  /** "fomo_pick" (default) — the ranked-across-everything hero, headlined
   *  "Fomo Pick · …" with a Claim Offer CTA. "book_early" — the Book early
   *  tab's own hero (see app/api/feed/route.ts's `heroKind`): headlined
   *  "Book Early · <tier label>" (same tier/label rules as a BookEarlyCard,
   *  recomputed here from `happening`'s own booking fields rather than
   *  threaded through the API response, since they're a pure function of
   *  it) with a "Book now" CTA. Never shows the last-chance/bucket framing
   *  a Fomo Pick hero does — that reads as urgency about TODAY, which is
   *  backwards for a card whose whole point is booking ahead. */
  variant?: "fomo_pick" | "book_early";
  /** Short "why this" copy from the recommendation score (see
   *  lib/happenings/hero.ts's `happeningRecommendationScore`), e.g. "Free ·
   *  last chance tomorrow" — shown as a small eyebrow pill under the
   *  Fomo Pick/Book Early label. Null/undefined renders nothing extra,
   *  which is the normal case on the Book Early tab (see FeedHero). */
  reason?: string | null;
  /** `card_opened`'s `surface` — "home_whats_on" for the ranked Fomo Pick hero, "book_early" for that tab's own hero. */
  surface?: FeedCardSurface;
}

/**
 * The Home hero card for a live happening — the top-ranked happening (see
 * app/api/feed/route.ts's `pickHero`), or, on the Book early tab, that tab's
 * own top pick (`variant="book_early"`, see `HappeningHeroProps`). Distinct
 * from components/fomo/Card.tsx's `FomoCard`, which renders a saved-item
 * Candidate (place/event/happening) — this one renders a happening's richer,
 * happening-only fields (promo code, redemption note, eligibility pill) that
 * a Candidate has no room for. The Home page renders this when there's a
 * live happening, a compact card preview when there isn't (see the page's
 * own doc comment) — except on Book early, which shows no hero at all when
 * it has no Book Early candidate to lead with.
 */
export function HappeningHero({ happening, occurrence, variant = "fomo_pick", reason, surface }: HappeningHeroProps) {
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const now = useNow();
  const checked = checkedLabel(happening.verified_at, now);

  const badge = savingBadgeLabel(happening);
  const district = happening.district ?? districtFromAddress(happening.address);
  const eligibility = eligibilityLine(happening);
  // booking_url/source_url come from scrapers/APIs — validate before this
  // ever reaches an <a href> (see lib/http/safe-url.ts). null hides the CTA.
  const ctaHref = safeHttpUrl(happening.booking_url ?? happening.source_url);
  // Same wording as the detail page (lib/happenings/cta.ts) — the old blanket
  // "Claim Offer" fallback labelled a free open mic as an offer.
  const ctaLabel = variant === "book_early" ? "Book now" : happeningCtaLabel(happening);

  // Truthful pick label — "Last Chance" implies genuine urgency, so it's
  // reserved for occurrences whose window is actually closing soon (<=3
  // days). Doors Open Days two weeks out was showing "Last Chance" before
  // this: the label was hardcoded regardless of how far away the
  // occurrence actually was. Falls back to naming WHEN it is (this
  // weekend / today / coming up) rather than a generic "Fomo Pick" alone,
  // which is still informative without being misleading.
  //
  // `book_early` skips all of that — a Book early card is inherently about
  // the future, so "Today"/"Last Chance" framing would misstate it — and
  // instead reuses the exact tier label a BookEarlyCard shows ("Just on
  // sale" / "Tickets open 1 Oct" / "On sale now").
  const daysLeft = daysUntilLastChance(occurrence, now);
  const bucket = bucketForDayDate(occurrence.dayDate, now);
  const pickLabel =
    variant === "book_early"
      ? `Book early ·${bookEarlyLabelFor(happening, bookEarlyTier(happening, now), now).label}`
      : daysLeft <= 3
        ? "Fomo Pick · Last Chance"
        : bucket === "today_tomorrow"
          ? "Fomo Pick · Today"
          : bucket === "this_weekend"
            ? "Fomo Pick · This Weekend"
            : "Fomo Pick · Coming Up";

  // The recommendation reason often restates what the card already says
  // ("last chance today · Kids free" under a "Last Chance" label, a "Kids
  // free" badge and a "— today only." headline). Drop the parts that repeat
  // the label, badge or headline; hide the pill if nothing new is left.
  const headline = heroHeadline(happening, occurrence, now);
  const shown = `${pickLabel} ${badge ?? ""} ${headline}`.toLowerCase();
  const visibleReason =
    reason
      ?.split(" · ")
      .filter((part) => {
        const p = part.toLowerCase();
        if (shown.includes(p)) return false;
        if (p.includes("last chance") && shown.includes("last chance")) return false;
        if ((p === "today" || p === "tomorrow") && shown.includes(p)) return false;
        return true;
      })
      .join(" · ") || null;

  function handleCopy(e: MouseEvent) {
    e.stopPropagation();
    void doCopy();
  }

  async function doCopy() {
    if (!happening.promo_code) return;
    try {
      await navigator.clipboard.writeText(happening.promo_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unsupported or denied — the code is still visible in
      // the lockup for a manual copy, so this is a silent no-op, not an error.
    }
  }

  const cat = categoryStyle(happening.category);
  const heroImage = happening.image_url && !imgError ? happening.image_url : defaultImageFor(happening);

  return (
    <NavCard
      linked
      href={`/happening/${happening.id}`}
      ariaLabel={happening.title}
      onPointerDown={() => prefetchHappening(happening.id)}
      onNavigate={() => {
        setHappeningPreview(happening.id, happeningToPreview(happening, { priceLabel: badge, whenLabel: occurrenceRangeLabel(occurrence) }));
        track("card_opened", {
          kind: "happening",
          id: happening.id,
          source: variant === "book_early" ? "book_early_hero" : happening.kind,
          surface,
          position: 0,
          price_band: priceBand(happening.is_free),
        });
      }}
      className="relative flex flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-level-3 cursor-pointer lg:flex-row lg:transition-transform lg:hover:-translate-y-0.5"
    >
      <div className="relative h-32 w-full shrink-0 overflow-hidden bg-surface-container lg:h-auto lg:min-h-[260px] lg:w-[44%]">
        <SmartImage
          src={heroImage}
          alt=""
          width={480}
          height={128}
          sizes="(min-width: 1024px) 760px, (max-width: 480px) 100vw, 480px"
          priority
          className="h-full w-full object-cover lg:absolute lg:inset-0"
          onError={() => setImgError(true)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-surface-container-lowest/15 to-transparent lg:from-black/55 lg:via-transparent" />

        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-primary-container/90 px-3 py-1 text-label-sm font-bold text-on-primary-container backdrop-blur-md">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-secondary-fixed-dim animate-pulse" />
              <span className="min-w-0 truncate">{pickLabel}</span>
            </span>
            {visibleReason ? (
              <span className="block max-w-full truncate rounded-full bg-surface-container-lowest/85 px-2.5 py-0.5 text-label-sm font-semibold text-on-surface backdrop-blur-md">
                {visibleReason}
              </span>
            ) : null}
            {showGoodWithKids(familyFitForHappening(happening), { priceText: badge, familyOffer: happening.eligibility === "family" }) ? (
              <GoodWithKidsTag className="bg-surface-container-lowest/85 backdrop-blur-md" />
            ) : null}
          </div>
          {badge ? (
            <span className="shrink-0 rounded-full border border-on-primary/20 bg-primary-container px-3 py-1 text-label-md font-bold text-on-primary-container shadow-md backdrop-blur-md">
              {badge}
            </span>
          ) : null}
        </div>

        <div className="absolute bottom-2 left-3.5 right-3.5 flex min-w-0 items-center gap-2">
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-label-sm font-bold backdrop-blur-md ${cat.badgeClass}`}>
            <Icon name={cat.icon} size={13} />
            {cat.label}
          </span>
          {district ? (
            <div className="flex min-w-0 items-center gap-1 text-primary lg:text-white">
              <Icon name="pin_drop" size={16} className="shrink-0" />
              <span className="min-w-0 truncate text-label-sm font-extrabold uppercase tracking-wider">{district}</span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 p-3.5 pt-2.5 lg:min-w-0 lg:flex-1 lg:justify-between lg:gap-4 lg:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="line-clamp-2 text-headline-sm font-extrabold leading-snug text-on-surface lg:line-clamp-3 lg:text-headline-md">
            <NavCardLink>{heroHeadline(happening, occurrence, now)}</NavCardLink>
          </h2>
          {oneLinerSummary(happening.summary) ? (
            <p className="line-clamp-1 text-body-sm text-on-surface-variant lg:line-clamp-3 lg:text-body-md">{oneLinerSummary(happening.summary)}</p>
          ) : null}
        </div>

        {happening.promo_code ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low p-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-fixed text-primary">
                <Icon name="vpn_key" size={18} />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-label-sm font-bold uppercase tracking-wider text-on-surface-variant">
                  {happening.redemption_note ?? "Code at checkout"}
                </span>
                <span className="truncate text-body-sm font-extrabold tracking-wider text-on-surface">
                  {happening.promo_code}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="flex shrink-0 items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-label-sm font-bold text-on-primary transition-opacity hover:opacity-90 active:scale-95"
            >
              <Icon name={copied ? "check" : "content_copy"} size={14} />
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        ) : null}

        {eligibility ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface-container px-2.5 py-1 text-label-sm font-medium text-on-surface-variant">
              <Icon name={ELIGIBILITY_ICON[happening.eligibility]} size={13} className="text-accent" />
              {eligibility}
            </span>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 border-t border-hairline pt-2.5">
          {/* Verified mark + "Checked Nd ago" on the left, a small pill CTA on
              the right — one compact row, not a full-width button. */}
          <span
            className="flex min-w-0 items-center gap-1 text-label-md font-medium text-on-surface-variant"
            title={`Source: ${happening.source_name}`}
          >
            {checked ? (
              <>
                <Icon name="verified" size={15} className="shrink-0 text-accent" />
                <span className="truncate">{checked}</span>
              </>
            ) : (
              // Stale (see checkedLabel): name the source instead of printing an old check age.
              <span className="truncate">Via {happening.source_name}</span>
            )}
          </span>
          {ctaHref ? (
            <a
              href={ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                trackOutboundClicked("happening", happening.id, ctaHref, variant === "book_early" ? "book_now" : "hero_cta");
              }}
              className="flex h-9 max-w-[60%] lg:max-w-none shrink-0 items-center justify-center gap-0.5 rounded-full bg-primary pl-4 pr-3 text-label-lg font-bold text-on-primary shadow-sm transition-opacity hover:opacity-90 active:scale-95"
            >
              <span className="min-w-0 truncate">{ctaLabel}</span>
              <Icon name="chevron_right" size={18} />
            </a>
          ) : null}
        </div>
      </div>
    </NavCard>
  );
}

export default HappeningHero;
