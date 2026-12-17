// Read-time category inference for events whose source gave no usable category
// (mostly allevents / eventbrite scrapes, which land as "other").
//
// Used by lib/db/events.ts, only when the stored category is "other" or null.
// Never overrides a real category. Pure: no DB, no server-only imports.
//
// Rules are ordered: the first rule whose pattern matches wins. Order matters
// (e.g. "sound bath" must be wellness before anything music-ish, "panto" must
// be family before "theatre" in arts). Patterns are case-insensitive and use
// word boundaries so "gin" does not match "ginger" and "dj" does not match
// "djembe".

import type { HappeningCategory } from "@/lib/happenings/types";

type Rule = { category: HappeningCategory; pattern: RegExp };

// Not an event category: networking, dating and meetup-style listings. Checked
// first so a stray word in the description can't file them under a category.
const NOT_A_CATEGORY = /\b(networking|dating|mingle|meetups?|co-?work)\b/i;

const RULES: Rule[] = [
  // Wellness before everything else: "Sound Bath" must not fall into music.
  {
    category: "wellness",
    pattern: /\b(yoga|sound baths?|sound healing|meditation|breathwork|reiki|sauna|pilates|mindfulness|massage|tarot|pranayama|wellbeing|well-being|skincare)\b/i,
  },
  // Family before comedy/arts: "Family Pantomime" is family, not theatre.
  {
    category: "family",
    pattern: /\b(panto|pantomime|storytelling|story ?time|kids?|children'?s|toddlers?|family|ages? \d+(?:\s*-\s*\d+)?|age \d)\b/i,
  },
  {
    category: "comedy",
    pattern: /\b(comedy|stand-?up|improv|sketch)\b/i,
  },
  {
    category: "cinema",
    pattern: /\b(film|films|screening|screenings|cinema|movie|movies)\b/i,
  },
  {
    category: "sports",
    pattern: /\b(sports?|match|rugby|football|hockey|darts|snooker|pickleball|padel|badminton|tennis|golf|squash|netball|basketball)\b/i,
  },
  // Food before nightlife so "Hogmanay Dinner" is food, and before tours so
  // "whisky tasting tour" reads as food.
  {
    category: "food",
    pattern: /\b(tasting|tastings|wine|whisky|whiskey|dram|gin|supper|brunch|lunch|dinner|food|market|markets)\b/i,
  },
  {
    category: "nightlife",
    pattern: /\b(club nights?|(?<!book )clubs?|clubbing|pre-?club|party|parties|rave|disco|bingo|karaoke|nye|hogmanay|new year'?s eve|bar crawl|last call|milonga|cocktails?)\b/i,
  },
  {
    category: "music",
    pattern: /\b(ceilidh|gigs?|concerts?|choir|carols?|carol service|jazz|swing|live|live music|dj|orchestra|quartet|sound of|recital|symphony|folk|fiddles?|sing-?a-?long|tribute|rock|punk|funk|blues|soul|metal|indie|tunes|band|bands|album|candlelight|vivaldi)\b/i,
  },
  {
    category: "tours",
    pattern: /\b(tours?|guided)\b/i,
  },
  // Arts before outdoors so "Park Theatre" is arts, not a park walk.
  {
    category: "arts",
    pattern: /\b(workshops?|book club|open stage|class(?:es)?(?!\s+of\b)|readings?|paint(?:ing)?|sip and paint|paint and sip|printmaking|craft|crafts|sewing|knitting|wreath|pottery|life drawing|exhibition|gallery|theatre|theater|play|poetry|open mic|musical|dance class)\b/i,
  },
  {
    category: "outdoors",
    pattern: /\b(walk|walks|walking|hikes?|hiking|forag(?:e|ing)|trails?|nature|stargazing|kayak|run|runs|park)\b/i,
  },
  {
    category: "festival",
    pattern: /\b(festivals?|fairs?|fayre)\b/i,
  },
];

function firstMatch(text: string): HappeningCategory | null {
  if (!text.trim() || NOT_A_CATEGORY.test(text)) return null;
  for (const rule of RULES) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return null;
}

/**
 * Best-guess Fomo category for an event with no usable category, or null when
 * nothing matches (the caller then keeps "other").
 *
 * The name is tried first, on its own, so a stray word in a long description
 * ("run by", "kids welcome") can't outvote the title. Description and venue
 * are only a fallback when the name matches no rule.
 */
export function inferEventCategory(
  name: string | null | undefined,
  description: string | null | undefined,
  venueName: string | null | undefined
): HappeningCategory | null {
  if (NOT_A_CATEGORY.test(name ?? "")) return null;
  return firstMatch(name ?? "") ?? firstMatch([description, venueName].filter(Boolean).join("\n"));
}
