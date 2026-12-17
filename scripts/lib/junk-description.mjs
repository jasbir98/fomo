/**
 * junk-description.mjs — detects source placeholder descriptions
 * ("summary of the event", "TBC", ...) so ingest treats them as empty.
 *
 * KEEP IN SYNC with cleanEventDescription() in lib/events/description.ts —
 * the read path in the app uses that TS copy (this script is plain .mjs run
 * by node and cannot import it). Any pattern added to one belongs in both.
 */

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

const JUNK_PATTERNS = [
  /^summary of (the )?event$/,
  /^more info(rmation)? (to follow|soon|tbc|tba|coming soon|to be announced)$/,
  /^lorem ipsum\b/,
  /^(event )?(description|details) (tbc|tba|tbd|to follow|coming soon|to be announced)$/,
  // A raw ISO timestamp anywhere means machine-generated filler, e.g.
  // Songkick's "Von Dodds at Leith Depot at 2026-10-05t19:30:00+0100"
  // (matched lowercased, hence the `t`). The fallback sentence says it better.
  /\d{4}-\d{2}-\d{2}t\d{2}:\d{2}/,
];

export const MIN_DESCRIPTION_LETTERS = 15;

function foldForCompare(s) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "An event at The Jazz Bar", "A comedy show at The Stand". Mirrors FILLER_OPENER in description.ts. */
const FILLER_OPENER = /^an? (?:[\w&]+ ){0,3}?(?:event|show|gig|night)s? at\b/i;
/** "Live music at <venue>" openers. Mirrors LIVE_MUSIC_OPENER in description.ts. */
const LIVE_MUSIC_OPENER = /^live music at\b/i;
/** Ticket/date/price-only sentences. Mirrors BOILERPLATE_SENTENCE in description.ts. */
const BOILERPLATE_SENTENCE =
  /^(?:tickets?\b|doors\b|from £|£\s?[\d.]|via \w|(?:on |at )?(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.? \d|\d{1,2}(?::\d{2})?\s?(?:am|pm)\b)/i;

/** Drops a leading filler sentence; "" when only filler and boilerplate is left. Mirrors stripFiller in description.ts. */
function stripFiller(text) {
  // Abbreviations ("St. Cuthbert", "Dr. X") are not sentence ends.
  const sentences = text.split(/(?<!\b(?:St|Dr|Mr|Mrs|Ms|Prof|Rd|Ave|vs|No|Ltd|Co|Inc)\.)(?<=[.!?])\s+/);
  if (!(FILLER_OPENER.test(sentences[0]) || LIVE_MUSIC_OPENER.test(sentences[0]))) return text;
  const rest = sentences.slice(1);
  if (rest.every((s) => BOILERPLATE_SENTENCE.test(s.trim()))) return "";
  return rest.join(" ").trim();
}

/** True if `raw` is empty, a known placeholder, filler only, has too few letters, or just repeats `name`. */
export function isJunkDescription(raw, name) {
  if (typeof raw !== "string") return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;

  const body = stripFiller(trimmed).trim();
  if (!body) return true;

  const lowered = body.toLowerCase().replace(/[\s.!:\-–—]+$/g, "").replace(/\s+/g, " ");
  if (JUNK_EXACT.has(lowered)) return true;
  if (JUNK_PATTERNS.some((re) => re.test(lowered))) return true;

  const letters = (body.match(/\p{L}/gu) ?? []).length;
  if (letters < MIN_DESCRIPTION_LETTERS) return true;

  if (name) {
    const n = foldForCompare(name);
    if (n && foldForCompare(body) === n) return true;
  }
  return false;
}
