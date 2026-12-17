"use client";

import Link from "next/link";
import { Icon, NavCard, NavCardLink } from "@/components/ui";
import { DealPhoto } from "@/components/happenings/DealPhoto";
import { categoryStyle, defaultImageFor } from "@/lib/happenings/category-style";
import { priceLabelForCard } from "@/lib/happenings/price-label";
import { eventImageFor } from "@/lib/events/image";
import { happeningToPreview, prefetchHappening, setHappeningPreview } from "@/lib/happenings/preview-cache";
import { eventToPreview, prefetchEvent, setEventPreview } from "@/lib/events/preview-cache";
import { formatEventPrice } from "@/lib/events/format";
import { savingBadgeLabel } from "@/lib/happenings/format";
import { track, priceBand } from "@/lib/analytics/track";
import type { FeedCardData } from "@/lib/happenings/feed-types";
import type { SeasonSummary } from "@/lib/season/server";

/** Minimum cards for the strip to be worth showing. */
export const SEASON_STRIP_MIN_CARDS = 3;

interface CardInfo {
  key: string;
  id: string;
  type: "happening" | "event";
  href: string;
  title: string;
  venue: string | null;
  images: (string | null | undefined)[];
  category: Parameters<typeof categoryStyle>[0];
  price: string | null;
  isFree: boolean | null | undefined;
  open: () => void;
  prefetch: () => void;
}

function infoFor(card: FeedCardData): CardInfo {
  const label = priceLabelForCard(card)?.text ?? null;
  if (card.kind === "event" || (card.kind === "recurring" && card.lead.kind === "event")) {
    const event = card.kind === "event" ? card.event : (card.lead as Extract<FeedCardData, { kind: "event" }>).event;
    return {
      key: `event-${event.id}`,
      id: event.id,
      type: "event",
      href: `/event/${event.id}`,
      title: event.name,
      venue: event.venue_name ?? null,
      images: [eventImageFor(event)],
      category: event.category as CardInfo["category"],
      price: label,
      isFree: event.is_free,
      open: () => setEventPreview(event.id, eventToPreview(event, { priceLabel: formatEventPrice(event), whenLabel: null })),
      prefetch: () => prefetchEvent(event.id),
    };
  }
  const happening =
    card.kind === "happening" ? card.happening : card.kind === "series" ? card.lead : (card.lead as Extract<FeedCardData, { kind: "happening" }>).happening;
  return {
    key: `happening-${happening.id}`,
    id: happening.id,
    type: "happening",
    href: `/happening/${happening.id}`,
    title: happening.title,
    venue: happening.venue_name ?? null,
    images: [happening.image_url, defaultImageFor(happening)],
    category: happening.category,
    price: label,
    isFree: happening.is_free,
    open: () => setHappeningPreview(happening.id, happeningToPreview(happening, { priceLabel: savingBadgeLabel(happening), whenLabel: null })),
    prefetch: () => prefetchHappening(happening.id),
  };
}

function SeasonCard({ card, slug, position }: { card: FeedCardData; slug: string; position: number }) {
  const info = infoFor(card);
  const style = categoryStyle(info.category);
  return (
    <NavCard
      linked
      href={info.href}
      onPointerDown={info.prefetch}
      onNavigate={() => {
        info.open();
        track("season_strip_clicked", { target: "card", season: slug, id: info.id, position });
        track("card_opened", { kind: info.type, id: info.id, surface: "home_season_strip", position, price_band: priceBand(info.isFree) });
      }}
      className="flex w-44 shrink-0 cursor-pointer snap-start flex-col gap-2 rounded-2xl bg-surface-container-lowest p-3 shadow-level-1 transition-shadow hover:shadow-level-2"
    >
      <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-xl border border-hairline bg-surface-container">
        <DealPhoto
          sources={info.images}
          category={info.category}
          title={info.title}
          venueName={info.venue}
          width={160}
          height={80}
          className="h-full w-full object-cover"
        />
        {info.price ? (
          <span className="absolute right-1 top-1 rounded-full border border-hairline-strong bg-surface-container-lowest/95 px-2 py-0.5 text-label-sm font-extrabold text-primary shadow-xs">
            {info.price}
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Icon name={style.icon} size={11} className={style.textClass} />
        <h5 className="line-clamp-2 text-label-lg font-bold leading-snug text-on-surface">
          <NavCardLink>{info.title}</NavCardLink>
        </h5>
        {info.venue ? <p className="line-clamp-1 text-body-sm font-medium text-on-surface-variant">{info.venue}</p> : null}
      </div>
    </NavCard>
  );
}

/**
 * Seasonal strip on Home: the active moment's headline, a count line and a
 * horizontal rail of its top cards, free first (ordering comes from the
 * server loader). Renders nothing with fewer than SEASON_STRIP_MIN_CARDS.
 */
export function SeasonStrip({ season, className = "" }: { season: SeasonSummary | null; className?: string }) {
  if (!season || season.top.length < SEASON_STRIP_MIN_CARDS) return null;
  const { moment, counts, total, top } = season;
  const cheap = (counts.free ?? 0) + (counts.under10 ?? 0);
  const subline = cheap > 0 ? `${cheap} free or under £10` : `${total} things on`;
  const href = `/season/${moment.slug}`;

  return (
    <section aria-label={moment.name} className={`flex flex-col gap-2 ${className}`}>
      <div className="flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <h2 className="text-headline-sm font-extrabold leading-tight tracking-tight text-on-surface">{moment.headline}</h2>
          <p className="text-label-md text-on-surface-variant">{subline}</p>
        </div>
        <Link
          href={href}
          onClick={() => track("season_strip_clicked", { target: "see_all", season: moment.slug })}
          className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface-container-lowest/80 px-2.5 py-1 text-label-sm font-semibold text-primary backdrop-blur-sm transition-opacity hover:opacity-80"
        >
          See all
          <Icon name="chevron_right" size={16} />
        </Link>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:px-0">
        {top.map((card, i) => (
          <SeasonCard key={infoFor(card).key} card={card} slug={moment.slug} position={i} />
        ))}
      </div>
    </section>
  );
}

export default SeasonStrip;
