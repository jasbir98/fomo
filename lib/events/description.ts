// Client-safe (no "server-only") — used by lib/db/events.ts (read path) and
// the /event/[id] client page.
//
// Junk-description detection + a factual fallback sentence for events whose
// source gave us nothing usable.
//
// KEEP IN SYNC with scripts/lib/junk-description.mjs — the ingest script has
// its own copy of the patterns below (it is plain .mjs run by node directly,
// so it cannot import this TS file). If you add a placeholder here, add it
// there too.
import type { EventItem } from "@/lib/types";
import { formatEventDate, formatEventPrice, formatEventTime } from "@/lib/events/format";

/** Whole-string placeholders (matched after lowercasing + trimming trailing punctuation). */
const JUNK_EXACT = new Set([
  "description",
  "event description",
  "event details",
  "details",
  "tbc",
  "tba",
  "tbd",
  "n/a",
  "na",
  "none",
  "null",
  "undefined",
  "coming soon",
  "no description",
  "no description available",
  "no description provided",
]);

const JUNK_PATTERNS: RegExp[] = [
  /^summary of (the )?event$/,
  /^more info(rmation)? (to follow|soon|tbc|tba|coming soon|to be announced)$/,
  /^lorem ipsum\b/,
  /^(event )?(description|details) (tbc|tba|tbd|to follow|coming soon|to be announced)$/,
  // A raw ISO timestamp anywhere means machine-generated filler, e.g.
  // Songkick's "Von Dodds at Leith Depot at 2026-10-05t19:30:00+0100"
  // (matched lowercased, hence the `t`). The fallback sentence says it better.
  /\d{4}-\d{2}-\d{2}t\d{2}:\d{2}/,
];

/** Min letters for a description to count as real copy. */
export const MIN_DESCRIPTION_LETTERS = 15;

/**
 * A sentence that only restates the listing: "An event at The Jazz Bar",
 * "A comedy show at The Stand". Shared with lib/personalise/top-picks.ts.
 * KEEP IN SYNC with scripts/lib/junk-description.mjs.
 */
export const FILLER_OPENER = /^an? (?:[\w&]+ ){0,3}?(?:event|show|gig|night)s? at\b/i;

/** "Live music at <venue>" style openers: the fallback sentence says the same. */
export const LIVE_MUSIC_OPENER = /^live music at\b/i;

/** Sentences that are only ticket/date/price boilerplate, not content. */
const BOILERPLATE_SENTENCE =
  /^(?:tickets?\b|doors\b|from £|£\s?[\d.]|via \w|(?:on |at )?(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.? \d|\d{1,2}(?::\d{2})?\s?(?:am|pm)\b)/i;

function isFillerSentence(s: string): boolean {
  return FILLER_OPENER.test(s) || LIVE_MUSIC_OPENER.test(s);
}

/**
 * Drops a leading filler sentence. Returns "" when nothing but filler and
 * ticket/date boilerplate is left, otherwise the remaining real copy.
 */
function stripFiller(text: string): string {
  // Abbreviations ("St. Cuthbert", "Dr. X") are not sentence ends.
  const sentences = text.split(/(?<!\b(?:St|Dr|Mr|Mrs|Ms|Prof|Rd|Ave|vs|No|Ltd|Co|Inc)\.)(?<=[.!?])\s+/);
  if (!isFillerSentence(sentences[0])) return text;
  const rest = sentences.slice(1);
  if (rest.every((s) => BOILERPLATE_SENTENCE.test(s.trim()))) return "";
  return rest.join(" ").trim();
}

function foldForCompare(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Returns `raw` (trimmed) unless it is a known source placeholder, or carries
 * too little real text, or merely repeats the event's own name — in which
 * case null. Deliberately conservative: a real short blurb such as "Free
 * entry, all welcome." passes.
 */
export function cleanEventDescription(raw: string | null | undefined, name?: string | null): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Filler-only ("An event at The Jazz Bar on Fri 3 Oct. Tickets from £5 via
  // Skiddle.") is no description at all; a real sentence after it is kept.
  const body = stripFiller(trimmed).trim();
  if (!body) return null;

  const lowered = body.toLowerCase().replace(/[\s.!:\-–—]+$/g, "").replace(/\s+/g, " ");
  if (JUNK_EXACT.has(lowered)) return null;
  if (JUNK_PATTERNS.some((re) => re.test(lowered))) return null;

  const letters = (body.match(/\p{L}/gu) ?? []).length;
  if (letters < MIN_DESCRIPTION_LETTERS) return null;

  if (name) {
    const n = foldForCompare(name);
    if (n && foldForCompare(body) === n) return null;
  }
  return body;
}

// Label per lib/events/categories.ts EventCategory slug (that module is
// server-only, so the labels live here). Mirrors scripts/lib/describe.mjs.
const CATEGORY_LABEL: Record<string, string> = {
  music: "Live music",
  nightlife: "A night out",
  festival: "A festival event",
  arts: "An arts event",
  comedy: "Comedy",
  sports: "Sport",
  food: "A food & drink event",
  family: "A family event",
  // Filled in at read time by lib/events/infer-category.ts (HappeningCategory slugs).
  wellness: "A wellness session",
  tours: "A tour",
  cinema: "A screening",
  outdoors: "An outdoor event",
  other: "An event",
};

const PROVIDER_LABEL: Record<string, string> = {
  ticketmaster: "Ticketmaster",
  skiddle: "Skiddle",
  songkick: "Songkick",
  luma: "Luma",
  eventbrite: "Eventbrite",
  allevents: "AllEvents",
};

/**
 * Plain factual sentence built only from fields already on the row, for when
 * there is no usable description. Never invents anything — each clause is
 * omitted when its field is missing. Null for category other/null.
 * e.g. "Live music at Usher Hall on Fri 3 Oct at 19:30. Tickets from £22 via Ticketmaster."
 */
export function buildEventFallbackDescription(
  event: Pick<
    EventItem,
    "category" | "venue_name" | "city" | "starts_at" | "is_free" | "price_from" | "currency" | "provider" | "ticket_url"
  >
): string | null {
  // Generic "An event at <venue>" lines add nothing the detail page doesn't
  // already show (date, venue, price), so uncategorised events get no line.
  if (!event.category || event.category === "other") return null;
  const label = CATEGORY_LABEL[event.category] ?? CATEGORY_LABEL.other;
  let sentence = event.venue_name ? `${label} at ${event.venue_name}` : label;

  const date = formatEventDate(event.starts_at);
  if (date) {
    // "Fri 3 Oct" reads as "on Fri 3 Oct"; "Tonight"/"Today"/"Tomorrow" stand alone.
    sentence += /^[A-Za-z]{3} \d/.test(date) ? ` on ${date}` : ` ${date.toLowerCase()}`;
    const time = formatEventTime(event.starts_at);
    if (time) sentence += ` at ${time}`;
  }
  sentence += ".";

  const provider = PROVIDER_LABEL[event.provider];
  const via = provider && event.ticket_url ? ` via ${provider}` : "";
  if (event.is_free) {
    sentence += ` Free${via ? ` entry${via}` : ""}.`;
  } else if (event.price_from != null) {
    const price = formatEventPrice(event as Pick<EventItem, "is_free" | "price_from" | "currency">);
    sentence += ` Tickets ${price.charAt(0).toLowerCase()}${price.slice(1)}${via}.`;
  } else if (via) {
    sentence += ` Tickets${via}.`;
  }
  return sentence;
}
