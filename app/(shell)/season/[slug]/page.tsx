import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { FeedListCard } from "@/components/happenings";
import { Icon } from "@/components/ui";
import { feedCardEntry, itemListJsonLd } from "@/lib/seo/list";
import { pageMetadata } from "@/lib/seo/metadata";
import { momentBySlug } from "@/lib/season/active";
import { MOMENTS } from "@/lib/season/moments";
import { loadSeasonPage } from "@/lib/season/server";
import type { SeasonBucket } from "@/lib/season/match";

/** Re-built at most every two minutes, in line with the catalogue cache (lib/db/cached.ts). */
export const revalidate = 120;

const GRID = "flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-4 xl:grid-cols-3";

export function generateStaticParams() {
  return MOMENTS.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const moment = momentBySlug((await params).slug);
  if (!moment) return {};
  return pageMetadata({ title: moment.seoTitle, description: moment.intro, path: `/season/${moment.slug}` });
}

function BucketSection({ bucket }: { bucket: SeasonBucket }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby={`bucket-${bucket.key}`}>
      <h2 id={`bucket-${bucket.key}`} className="text-title-lg font-bold text-on-surface">
        {bucket.label} <span className="font-semibold text-on-surface-variant">({bucket.count})</span>
      </h2>
      {bucket.key === "locals" ? (
        <Link href="/deals?who=students" className="w-fit text-label-lg font-semibold text-primary underline underline-offset-2">
          All student and local deals →
        </Link>
      ) : null}
      <div className={GRID}>
        {bucket.entries.map((e, i) => (
          <FeedListCard key={e.id} card={e.card} surface="whats_on" position={i} />
        ))}
      </div>
    </section>
  );
}

export default async function SeasonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await loadSeasonPage(slug);
  if (!data) notFound();
  const { moment, sections, isPast, next } = data;

  const unpriced = sections.buckets.find((b) => b.key === "unpriced");
  const priced = sections.buckets.filter((b) => b.key !== "unpriced");
  const itemList = itemListJsonLd(
    moment.seoTitle,
    `/season/${moment.slug}`,
    priced.flatMap((b) => b.entries.map((e) => feedCardEntry(e.card)))
  );

  return (
    <>
      {itemList ? <JsonLd data={itemList} /> : null}
      <div className="flex flex-col pb-6">
        <div className="flex flex-col gap-6 px-4 pt-safe lg:mx-auto lg:w-full lg:max-w-[1200px] lg:px-8">
          <header className="flex flex-col gap-3 pt-5 lg:pt-8">
            <Link href="/" aria-label="Back to Home" className="flex w-fit items-center gap-1 text-label-lg font-semibold text-on-surface-variant">
              <Icon name="arrow_back" />
              Home
            </Link>
            <h1 className="text-headline-md font-extrabold tracking-tight text-primary lg:max-w-3xl lg:text-[2.25rem] lg:leading-tight">
              {moment.seoTitle}
            </h1>
            <p className="text-body-md text-on-surface-variant lg:max-w-3xl">{moment.intro}</p>
          </header>

          {isPast ? (
            <p className="rounded-2xl border border-hairline-strong p-4 text-body-md text-on-surface-variant">
              This one&rsquo;s over.{" "}
              {next ? (
                <Link href={`/season/${next.slug}`} className="font-semibold text-primary underline underline-offset-2">
                  See {next.name}
                </Link>
              ) : (
                <Link href="/" className="font-semibold text-primary underline underline-offset-2">
                  See what&rsquo;s on now
                </Link>
              )}
              .
            </p>
          ) : null}

          {priced.map((b) => (
            <BucketSection key={b.key} bucket={b} />
          ))}

          {unpriced ? (
            <details className="group flex flex-col gap-3">
              <summary className="cursor-pointer text-title-lg font-bold text-on-surface">
                Price not listed ({unpriced.count})
              </summary>
              <div className={`${GRID} mt-3`}>
                {unpriced.entries.map((e, i) => (
                  <FeedListCard key={e.id} card={e.card} surface="whats_on" position={i} />
                ))}
              </div>
            </details>
          ) : null}

          {!isPast && sections.total === 0 ? (
            <p className="rounded-2xl border border-dashed border-hairline-strong p-6 text-center text-body-md text-on-surface-variant">
              Nothing matched yet. Try{" "}
              <Link href="/whats-on" className="font-semibold text-primary underline underline-offset-2">
                what&rsquo;s on
              </Link>
              .
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}
