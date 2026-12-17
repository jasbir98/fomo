import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { loadFeedForPage } from "@/lib/happenings/server-feed";
import { dealsEntries, itemListJsonLd } from "@/lib/seo/list";
import { pageMetadata } from "@/lib/seo/metadata";
import { DealsClient } from "./DealsClient";

const TITLE = "Edinburgh student & under-26 deals (2026/27)";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description:
    "Edinburgh student, under-26, over-60 and EH postcode deals: discounts, promo codes and concessions, updated daily. 2026/27.",
  path: "/deals",
});

/** Re-built at most every two minutes, in line with the catalogue cache (lib/db/cached.ts). */
export const revalidate = 120;

/** Deals. A server component so the HTML lists the real deals; see DealsClient for the interactive page. */
export default async function DealsPage() {
  const feed = await loadFeedForPage("now");
  const itemList = feed ? itemListJsonLd(TITLE, "/deals", dealsEntries(feed.deals)) : null;
  return (
    <>
      {itemList ? <JsonLd data={itemList} /> : null}
      <DealsClient initialDeals={feed?.deals ?? null} />
    </>
  );
}
