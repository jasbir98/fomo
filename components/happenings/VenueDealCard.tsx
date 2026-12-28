"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon, NavCard, NavCardLink, SaveButton } from "@/components/ui";
import { interestForHappeningCategory } from "@/lib/personalise/interests";
import { DealPhoto } from "@/components/happenings/DealPhoto";
import { dealOfferLine, dealWhenHowLine } from "@/lib/happenings/deal-label";
import type { DealWhoGroup } from "@/lib/happenings/groups";
import { savingBadgeLabel } from "@/lib/happenings/format";
import { priceLabelForHappening, type PriceLabel } from "@/lib/happenings/price-label";
import { PriceTag } from "@/components/happenings/PriceTag";
import { useEffectiveWho } from "@/lib/personalise/useEffectiveWho";
import type { DealCardData } from "@/lib/happenings/feed-types";
import { track, priceBand, trackOutboundClicked } from "@/lib/analytics/track";
import { FindBadge } from "@/components/finds/FindBadge";
import { useFindKeys } from "@/lib/finds/useFinds";
import { findKey } from "@/lib/finds/types";

export interface VenueDealCardProps {
  /** `null` when this group has no resolvable `places` row (a normalised-
   *  venue-name fallback match — see lib/happenings/feed-types.ts's
   *  `VenueDealGroup` doc comment). There's then no `/place/[id]` to link
   *  to, so the card expands inline instead of navigating. */
  placeId: string | null;
  placeName: string;
  placeImageUrl: string | null;
  /** Area shown after the venue name ("Bread Meats Bread · Old Town"). */
  district?: string | null;
  /** The subset of this venue's offers that currently match the active WHAT/WHO filters — the caller (app/(shell)/page.tsx) does the filtering so this component never needs to know about filter state, just what to render. */
  offers: DealCardData[];
  /** 0-based index within the /deals list — `card_opened`'s `position`. */
  position?: number;
  /** The /deals section this row sits in ("on_today", "best_value" or a WHAT group) — `card_opened`'s `section`. */
  section?: string;
  /** The Who chip active on /deals. When set, "You qualify" follows it instead of the saved profile. */
  activeWho?: DealWhoGroup | null;
}

/**
 * The best short saving to show as the card's price tag — the offer with the
 * largest `saving_amount`, falling back to the first offer when none carry a
 * numeric amount. Goes through `priceLabelForHappening` (the one shared price
 * label every card uses, PM decision 2026-09-26) rather than the raw
 * `saving_label` sentence — that field is often a full clause ("One free
 * child ticket with each full-paying adult") that would blow out this card's
 * fixed-width pill exactly like FeedListCard's own doc comment warns against.
 */
function bestOffer(offers: DealCardData[]): DealCardData | null {
  if (offers.length === 0) return null;
  const withAmount = offers.filter((o) => o.happening.saving_amount != null);
  return withAmount.length > 0
    ? withAmount.reduce((best, o) => ((o.happening.saving_amount ?? 0) > (best.happening.saving_amount ?? 0) ? o : best))
    : offers[0];
}

function bestSaving(offers: DealCardData[]): PriceLabel | null {
  const pick = bestOffer(offers);
  return pick ? priceLabelForHappening(pick.happening) : null;
}

/** Where "Get deal" goes: the deal's own booking link, else its source page. */
function outboundHref(h: DealCardData["happening"]): string | null {
  return h.booking_url || h.source_url || null;
}

/** Photo order: any offer's own image, the linked place's photo, then the category default photo (DealPhoto appends it) — never a glyph tile. */
function VenueThumbnail({ placeImageUrl, offers }: { placeImageUrl: string | null; offers: DealCardData[] }) {
  const sources = [...offers.map((o) => o.happening.image_url), placeImageUrl];
  return (
    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-hairline bg-surface-container">
      <DealPhoto sources={sources} category={offers[0]?.happening.category} title={offers[0]?.happening.title} venueName={offers[0]?.happening.venue_name} width={64} height={64} className="h-full w-full object-cover" />
    </div>
  );
}

function VenueDealSummary({
  placeName,
  district,
  offers,
  priceLabel,
  activeWho,
}: {
  placeName: string;
  district?: string | null;
  offers: DealCardData[];
  priceLabel: PriceLabel | null;
  activeWho?: DealWhoGroup | null;
}) {
  const who = useEffectiveWho();
  // Any of this venue's offers hand-picked for "For you"? Show the pill under
  // the subtitle; the card itself still links to the whole venue.
  const findKeys = useFindKeys();
  const hasFind = offers.some((o) => findKeys.has(findKey("happening", o.happening.id)));
  const best = bestOffer(offers);
  // Line 2: the best deal in plain words (+ how many more there are). Line 3: when and how.
  const offerLine = best ? dealOfferLine(best.happening) : null;
  const whenHow = best ? dealWhenHowLine(best.happening) : null;
  const count = offers.length > 1 ? `${offers.length} deals` : null;
  const line2 = [offerLine, count].filter(Boolean).join(" · ");
  const area = district?.trim() || null;
  // "You qualify": the Who chip in use on /deals when there is one, else the
  // visitor's own eligibility set (lib/useSaved.ts's `who`). A group card
  // headlines one offer but can hold several, so any matching offer counts.
  const qualifies = offers.some((o) => (activeWho ? o.who === activeWho || (activeWho === "families" && o.kidFriendly === true) : o.who != null && who.includes(o.who)));

  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
      <div className="flex items-start justify-between gap-1">
        <h5 className="line-clamp-2 text-label-lg font-bold leading-snug text-on-surface">
          <NavCardLink>{placeName}</NavCardLink>
          {area ? <span className="font-normal text-on-surface-variant"> · {area}</span> : null}
        </h5>
        <PriceTag label={priceLabel} variant="compact" />
      </div>
      {line2 ? <span className="line-clamp-2 text-body-sm font-medium text-on-surface">{line2}</span> : null}
      {whenHow ? <span className="line-clamp-2 text-body-sm text-on-surface-variant">{whenHow}</span> : null}
      {hasFind ? <FindBadge className="mt-0.5" /> : null}
      {qualifies ? (
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-secondary-container/25 px-2 py-0.5 text-label-sm font-bold text-primary">
          <Icon name="check_circle" filled size={12} />
          You qualify
        </span>
      ) : null}
    </div>
  );
}

/** "Get deal": a direct outbound link, only for a one-deal row. Its own anchor, so NavCard's click-through skips it. */
function GetDealButton({ offer }: { offer: DealCardData }) {
  const h = offer.happening;
  const href = outboundHref(h);
  if (!href) return null;
  const label = h.cta_label?.trim() && h.cta_label.trim().length <= 16 ? h.cta_label.trim() : "Get deal";
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackOutboundClicked("happening", h.id, href, "get_deal")}
      className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-label-md font-semibold text-on-primary transition-opacity hover:opacity-90"
    >
      {label}
      <Icon name="arrow_outward" size={14} />
    </a>
  );
}

/**
 * One row per offer inside an expanded, place-less venue group — each links
 * straight to its own `/happening/[id]` (there's no `/place/[id]` for this
 * venue to gather them on, see the module doc above).
 */
function ExpandedOfferRow({ offer }: { offer: DealCardData }) {
  const badge = savingBadgeLabel(offer.happening);
  return (
    <Link
      href={`/happening/${offer.happening.id}`}
      className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-body-sm text-on-surface hover:bg-surface-container"
    >
      <span className="truncate">{offer.happening.title}</span>
      {badge ? <span className="shrink-0 text-label-sm font-bold text-primary">{badge}</span> : null}
    </Link>
  );
}

/**
 * One card per venue with multiple live deals (Home restructure task 3) —
 * venue photo (own image, place photo, else category default photo), venue name, best saving badge, offer subtitle + deal count, a summary of
 * which WHO groups its offers cover.
 *
 * Taps through to `/place/[id]` when `placeId` resolved to a real place,
 * which lists every offer there in full (its own "Offers here" section).
 * When it didn't (a normalised-venue-name fallback group — see
 * `VenueDealCardProps`'s doc comment), there's nowhere to send the tap, so
 * the card expands in place instead, listing each offer with its own link.
 */
export function VenueDealCard({ placeId, placeName, placeImageUrl, district, offers, position, section, activeWho }: VenueDealCardProps) {
  const [expanded, setExpanded] = useState(false);
  const priceLabel = bestSaving(offers);
  const single = offers.length === 1 ? offers[0] : null;
  // A deal with no venue (or a one-deal group) opens its own page when there's no place to open.
  const href = placeId ? `/place/${placeId}` : single ? `/happening/${single.happening.id}` : null;
  const card = (
    <>
      <VenueThumbnail placeImageUrl={placeImageUrl} offers={offers} />
      <VenueDealSummary placeName={placeName} district={district} offers={offers} priceLabel={priceLabel} activeWho={activeWho} />
    </>
  );

  if (href) {
    return (
      <NavCard
        linked
        href={href}
        ariaLabel={placeName}
        onNavigate={() =>
          track("card_opened", {
            kind: placeId ? "place" : "happening",
            id: placeId ?? single!.happening.id,
            source: placeId ? "venue_group" : "deal_row",
            surface: "deals",
            section,
            position,
            price_band: priceBand(offers.some((o) => o.happening.is_free)),
          })
        }
        className="flex cursor-pointer flex-col gap-2.5 rounded-2xl bg-surface-container-lowest p-3.5 shadow-level-1 transition-shadow hover:shadow-level-2"
      >
        <div className="flex items-center gap-3.5">{card}</div>
        {single ? (
          <div className="flex items-center justify-end gap-1">
            {/* Saving works signed out and nudges sign-up (PR #72), so a one-deal row keeps it. */}
            <SaveButton
              subjectType="happening"
              subjectId={single.happening.id}
              interestHint={interestForHappeningCategory(single.happening.category)}
            />
            <GetDealButton offer={single} />
          </div>
        ) : null}
      </NavCard>
    );
  }

  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-surface-container-lowest p-3.5 shadow-level-1">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full cursor-pointer items-center gap-3.5 text-left"
      >
        {card}
        <Icon name={expanded ? "expand_less" : "expand_more"} size={20} className="shrink-0 text-outline" />
      </button>
      {expanded ? (
        <div className="flex flex-col divide-y divide-hairline border-t border-hairline pt-1">
          {offers.map((offer) => (
            <ExpandedOfferRow key={offer.happening.id} offer={offer} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default VenueDealCard;
