/**
 * Fomo Happenings — title/subtitle text for the compact deal cards (Home's
 * "Today's deals" strip and the grouped venue cards on /deals).
 *
 * Rule: the TITLE is the venue's short name and the SUBTITLE is the offer in
 * plain words ("30% off food · Students"), built from the deal's own fields.
 * The two must never echo each other — the old cards printed the venue as
 * the title and a truncated deal title ("ASK Italian 30% Off Foo...") as
 * the subtitle, which read as the same text twice.
 *
 * Pure and dependency-light (no fetch, no DOM) so it unit-tests with
 * `npx tsx --test`.
 */
import { ELIGIBILITY_FALLBACK, savingBadgeLabel } from "@/lib/happenings/format";
import { WHO_GROUP_LABEL, whoGroupForEligibility } from "@/lib/happenings/groups";
import type { Happening } from "@/lib/happenings/types";

export type DealLabelFields = Pick<
  Happening,
  "title" | "venue_name" | "saving_label" | "saving_amount" | "currency" | "is_free" | "eligibility"
>;

/** A cleaned label longer than this is too wordy for a one-line subtitle, so the short badge form is preferred when one exists. */
const MAX_LABEL_CHARS = 28;

function words(s: string): string[] {
  return s.split(/\s+/).filter(Boolean);
}

function wordKey(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9%£]/g, "");
}

/**
 * Drops the venue name from the start of `text` ("ASK Italian 30% Off Food"
 * at venue "ASK Italian Edinburgh" -> "30% Off Food"). Compares word by word
 * and strips the longest leading run shared with the venue name; never
 * strips the whole string (a title that IS the venue stays as is).
 */
export function stripVenuePrefix(text: string, venue: string | null | undefined): string {
  const trimmed = text.trim();
  if (!venue) return trimmed;
  const tw = words(trimmed);
  const vw = words(venue);
  let run = 0;
  while (run < tw.length && run < vw.length && wordKey(tw[run]) !== "" && wordKey(tw[run]) === wordKey(vw[run])) run++;
  if (run === 0 || run >= tw.length) return trimmed;
  return tw.slice(run).join(" ").replace(/^[\s:·,\-–]+/, "").trim();
}

/** "Off" -> "off", "Food" -> "food": lowercases everything but an initial capital and ALL-CAPS tokens ("EH"). */
function sentenceCase(s: string): string {
  const ws = words(s).map((w) => (/^[A-Z]{2,}$/.test(w.replace(/[^A-Za-z]/g, "")) && /[A-Z]{2,}/.test(w) ? w : w.toLowerCase()));
  const out = ws.join(" ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function tidyMoney(s: string): string {
  return s.replace(/£(\d+)\.00\b/g, "£$1");
}

/**
 * The offer in plain words, WITHOUT the "who it's for" suffix and without
 * the venue name — or null when the deal carries nothing offer-like.
 * Source order: the (cleaned) `saving_label`; the short badge form when the
 * label is long or odd ("saving you over £200 compared to paying at the
 * gate" -> "£200 off"); the deal title minus its venue prefix.
 */
export function dealOfferCore(h: DealLabelFields): string | null {
  const venue = h.venue_name;
  let label = stripVenuePrefix(h.saving_label ?? "", venue).replace(/\s+/g, " ").trim();
  const badge = savingBadgeLabel(h);

  if (label) {
    // "Save up to 57%" / "Save 51%" -> "Up to 57% off" / "51% off"
    const save = label.match(/^save\s+(up to\s+)?(\d+%|£\s?\d+(?:\.\d+)?)\s*$/i);
    if (save) label = `${save[1] ? "Up to " : ""}${save[2].replace(/\s/g, "")} off`;
    // "20% discount on your first lesson" / "10% Student Discount" -> "20% off your first lesson" / "10% off"
    label = label.replace(/(\d+%|£\s?\d+(?:\.\d+)?)\s+(?:student |resident |local )?discount(?:\s+(?:on|off))?/i, "$1 off");
    // Bare "20%" -> "20% off"
    if (/^\d+%$/.test(label)) label = `${label} off`;
    label = tidyMoney(label);

    if (label.length > MAX_LABEL_CHARS && badge) return badge;
    if (label.length > MAX_LABEL_CHARS * 2) label = "";
  }
  if (label) return sentenceCase(label);

  if (badge) return badge;

  // No saving data at all: say what the deal is, minus the venue echo.
  // Without a venue the card's title IS the deal title (or its "at <venue>"
  // tail), so echoing it as the subtitle would repeat the same words.
  const fromTitle = stripVenuePrefix(h.title, venue);
  if (!venue || !fromTitle || fromTitle === venue || fromTitle === h.title.trim()) return null;
  return fromTitle;
}

/** "EH residents" / "Students" / "Members" — null for an unrestricted deal. */
export function dealWhoLabel(eligibility: Happening["eligibility"]): string | null {
  const group = whoGroupForEligibility(eligibility);
  if (group) return WHO_GROUP_LABEL[group];
  return ELIGIBILITY_FALLBACK[eligibility] ?? null;
}

function appendWho(core: string, who: string | null): string {
  if (!who) return core;
  // "10% student discount" already says who it's for.
  const lower = core.toLowerCase();
  if (/student/.test(lower) && /student/i.test(who)) return core;
  if (/resident/.test(lower) && /resident/i.test(who)) return core;
  return `${core} · ${who}`;
}

/** Card title: the venue's short name, else the deal's own title. */
export function dealCardTitle(h: Pick<Happening, "title" | "venue_name">, fallbackVenue?: string | null): string {
  const named = h.venue_name?.trim() || fallbackVenue?.trim();
  if (named) return named;
  // "EH Residents 20% off at 1802 Lounge & Grill" -> "1802 Lounge & Grill"
  const at = h.title.match(/\sat\s+(.{3,})$/i);
  return at ? at[1].trim() : h.title;
}

/**
 * Subtitle for a single-deal card: "30% off food · Students",
 * "20% off · EH residents", "2-for-1". Null only when the deal has nothing
 * to say beyond its venue (the card then shows no second line).
 */
export function dealSubtitle(h: DealLabelFields): string | null {
  const core = dealOfferCore(h);
  const who = dealWhoLabel(h.eligibility);
  if (!core) return who;
  return appendWho(core, who);
}

function percentOf(text: string | null): number {
  const m = text?.match(/(\d+)\s*%/);
  return m ? Number(m[1]) : 0;
}

/**
 * Subtitle for a combined venue card (badge already says "N deals"): the
 * best offer, "Up to 30% off" when the offers differ. Never repeats the
 * badge text. The who suffix is kept only when every offer shares the same
 * restriction.
 */
export function dealGroupSubtitle(offers: DealLabelFields[]): string | null {
  if (offers.length === 0) return null;
  const scored = offers.map((h) => {
    const core = dealOfferCore(h);
    return { h, core, pct: percentOf(core) || percentOf(savingBadgeLabel(h)) };
  });
  const bestPct = scored.reduce((b, s) => (s.pct > b.pct ? s : b), scored[0]);
  const withAmount = scored.filter((s) => s.h.saving_amount != null);
  const best =
    bestPct.pct > 0
      ? bestPct
      : withAmount.length > 0
        ? withAmount.reduce((b, s) => ((s.h.saving_amount ?? 0) > (b.h.saving_amount ?? 0) ? s : b))
        : (scored.find((s) => s.core) ?? scored[0]);

  let core = best.core;
  if (core && best.pct > 0 && !/^up to /i.test(core)) {
    // Several different deals: headline the best percentage as a ceiling.
    const differ = new Set(scored.map((s) => s.core ?? "")).size > 1;
    if (differ) core = `Up to ${best.pct}% off`;
  }

  const whos = new Set(offers.map((h) => dealWhoLabel(h.eligibility)));
  const sharedWho = whos.size === 1 ? [...whos][0] : null;
  if (!core) return sharedWho;
  return appendWho(core, sharedWho);
}

// --- /deals row copy: the offer, and when/how to use it ----------------------

export type DealOfferFields = DealLabelFields & Pick<Happening, "summary" | "price_text">;

export type DealWhenHowFields = Pick<Happening, "recurrence" | "eligibility_note" | "redemption_note" | "starts_at">;

/** Words that end the object of an offer in a summary ("50% off selected meals AT Bread Meats Bread"). */
const OBJECT_STOP = /\s+(?:at|every|for|from|when|if|with|until|till|was|valid|on (?:mon|tue|wed|thu|fri|sat|sun)\w*|each|per|all week|during|between)\b|[,.;:(]|\s[-–—]\s/i;

function firstClause(text: string | null | undefined, max: number): string | null {
  if (!text) return null;
  const sentence = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s|\s[–—]\s|;/)[0].replace(/[.!?]+$/, "").trim();
  if (!sentence) return null;
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ") > 20 ? cut.lastIndexOf(" ") : max).trim();
}

/** The words after `core` in the summary, up to the first stop word: "50% off" + "...50% off selected meals at X" -> "selected meals". */
function objectAfter(core: string, summary: string | null, venue: string | null): string | null {
  if (!summary) return null;
  const hay = summary.replace(/\s+/g, " ");
  const idx = hay.toLowerCase().indexOf(core.toLowerCase());
  if (idx < 0) return null;
  let rest = hay.slice(idx + core.length).trimStart();
  const joiner = rest.match(/^(on|off)\s+/i);
  const hadOn = joiner?.[1].toLowerCase() === "on";
  if (joiner) rest = rest.slice(joiner[0].length);
  const stop = rest.search(OBJECT_STOP);
  let obj = (stop >= 0 ? rest.slice(0, stop) : rest).trim();
  if (venue && obj && wordKey(obj.split(" ")[0]) === wordKey(venue.split(" ")[0])) return null;
  const n = words(obj).length;
  if (n === 0 || n > 6) return null;
  obj = obj.replace(/[.!?]+$/, "");
  return hadOn ? `on ${obj}` : obj;
}

/**
 * Line 2 of a /deals row: what the deal IS, in plain words and without the
 * venue ("50% off selected meals", "2 for 1 on all mains", "3 small plates
 * for two · £29"). Built from `saving_label`, enriched with the object named
 * in the first clause of `summary`; a priced voucher shows its title and
 * `price_text`; with no saving data it falls back to the summary's first
 * clause, then the title minus the venue. Null only when nothing is left.
 */
export function dealOfferLine(h: DealOfferFields): string | null {
  const line = buildOfferLine(h);
  return line ? line.charAt(0).toUpperCase() + line.slice(1) : null;
}

function buildOfferLine(h: DealOfferFields): string | null {
  const core = dealOfferCore(h);
  const rest = stripVenuePrefix(h.title, h.venue_name);
  const titleRest = rest && rest !== h.venue_name?.trim() ? rest : null;
  // A price is only worth adding when it's short, a real £ figure, and not already said.
  const rawPrice = h.price_text?.trim() || null;
  const price =
    rawPrice && rawPrice.length <= 20 && /£\s?\d/.test(rawPrice) && rawPrice.toLowerCase() !== core?.toLowerCase() ? rawPrice : null;
  const priceDigits = price?.match(/£\s?\d+(?:\.\d+)?/)?.[0].replace(/\s/g, "").replace(/\.00$/, "") ?? null;
  const said = (text: string | null) => !!priceDigits && !!text && text.replace(/\s/g, "").replace(/\.00\b/g, "").includes(priceDigits);

  if (core && price && /\b(off|save)\b|%/i.test(core)) {
    if (titleRest && titleRest.length <= 60) return said(titleRest) ? titleRest : `${titleRest} · ${price}`;
    return said(core) ? core : `${core} · ${price}`;
  }
  if (core) {
    if (core.length < 14 || /^(up to )?[\d£]/i.test(core)) {
      const obj = objectAfter(core, h.summary, h.venue_name);
      if (obj && !core.toLowerCase().includes(obj.toLowerCase())) return `${core} ${obj}`;
    }
    return core;
  }
  if (price) return titleRest ? (said(titleRest) ? titleRest : `${titleRest} · ${price}`) : price;
  const clause = firstClause(h.summary ? stripVenuePrefix(h.summary, h.venue_name) : null, 70);
  return clause ?? titleRest;
}

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_PLURAL = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

/** [1,2,3,4] -> "Mon–Thu"; [1] -> "Mondays"; [1,3] -> "Mon, Wed"; all seven -> "Every day". Null for no days. */
export function weekdaysLabel(days: readonly number[]): string | null {
  const set = new Set(days.filter((d) => d >= 0 && d <= 6));
  if (set.size === 0) return null;
  if (set.size === 7) return "Every day";
  if (set.size === 1) return DAY_PLURAL[[...set][0]];
  const runs: number[][] = [];
  for (const d of DAY_ORDER) {
    if (!set.has(d)) continue;
    const last = runs[runs.length - 1];
    if (last && DAY_ORDER.indexOf(last[last.length - 1] as (typeof DAY_ORDER)[number]) === DAY_ORDER.indexOf(d) - 1) last.push(d);
    else runs.push([d]);
  }
  return runs
    .map((r) => (r.length >= 3 ? `${DAY_SHORT[r[0]]}–${DAY_SHORT[r[r.length - 1]]}` : r.map((d) => DAY_SHORT[d]).join(", ")))
    .join(", ");
}

/** "when you flash your uni ID" -> "flash your uni ID"; "Online bookings only; book by ..." -> "Online bookings only". Null when too long to be a hint. */
function proofHint(note: string | null | undefined): string | null {
  const clause = firstClause(note, 80);
  if (!clause) return null;
  if (/\b(student|uni(?:versity)?|matric|nus|totum|unidays)\b.*\bid\b|\bid\b.*\b(student|uni)/i.test(clause) && clause.length > 32) return "Show student ID";
  const tidy = clause.replace(/^(?:when you|if you|with a|with|you must|must|please)\s+/i, "").trim();
  if (!tidy || tidy.length > 40) return null;
  return tidy.charAt(0).toLowerCase() === tidy.charAt(0) ? tidy.charAt(0).toUpperCase() + tidy.slice(1) : tidy;
}

/** "Valid from 4 Jan" when `starts_at` is still in the future (London days), else null. */
export function validFromLabel(startsAt: string | null | undefined, now: Date): string | null {
  if (!startsAt) return null;
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return null;
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  if (fmt(start) <= fmt(now)) return null;
  const label = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" }).format(start);
  return `Valid from ${label}`;
}

/**
 * Line 3 of a /deals row: when and how, joined with " · ". Weekdays from a
 * weekly `recurrence`, a short proof hint from `eligibility_note` (else
 * `redemption_note`), and "Valid from 4 Jan" for a deal that hasn't started.
 * Null when there's nothing to say.
 */
export function dealWhenHowLine(h: DealWhenHowFields, now: Date = new Date()): string | null {
  const parts: string[] = [];
  const rec = h.recurrence as { type?: string; days?: number[] } | null;
  if (rec && rec.type === "weekly" && Array.isArray(rec.days)) {
    const days = weekdaysLabel(rec.days);
    if (days) parts.push(days);
  }
  const proof = proofHint(h.eligibility_note) ?? proofHint(h.redemption_note);
  if (proof) parts.push(proof);
  const from = validFromLabel(h.starts_at, now);
  if (from) parts.push(from);
  const line = parts.join(" · ");
  return line ? line.charAt(0).toUpperCase() + line.slice(1) : null;
}
