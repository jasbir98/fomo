/**
 * Seasonal moments: ONE config drives the Home strip and the season pages.
 *
 * Pure data + regexes, no UI, no DB column. Cards are matched to a moment at
 * read time (see match.ts). To add a moment, add an entry to MOMENTS.
 *
 * Dates are Edinburgh calendar days, "YYYY-MM-DD".
 *
 * Matching rules, in short:
 *  - `window` is the range of EVENT dates that count. A dated card must overlap
 *    it; an always-on or recurring card must be active inside it.
 *  - `membership: "keywords"` moments also need an `include` hit (on title,
 *    summary/description and editorial_tag) and no `exclude` hit.
 *  - `membership: "cheap"` (Skint January) has no keywords: a card belongs when
 *    it is free, has a known price of <= £5, or is student / under-26 only.
 *  - `includeIds` skip the keyword + exclude rules (the date window still
 *    applies). `excludeIds` remove a card from the moment outright.
 */

export type Moment = {
  slug: string;
  name: string;
  shortName: string;
  /** First day the Home strip shows this moment. */
  startsShowing: string;
  /** The event dates that count (inclusive). The strip stops after `end`. */
  window: { start: string; end: string };
  /** "keywords" = include/exclude regexes decide; "cheap" = price/eligibility decide. */
  membership: "keywords" | "cheap";
  include: RegExp[];
  /**
   * Subset of keyword rules that may match on the summary / description alone.
   * `include` always matches on title + editorial_tag. Loose words ("festive",
   * "christmas", "yule") in a long description produced false positives
   * (a networking evening, a sermon), so by default only the distinctive
   * rules below count in the body. Omit to let every `include` rule match the body.
   */
  bodyInclude?: RegExp[];
  exclude: RegExp[];
  includeIds: string[];
  excludeIds: string[];
  /** Strip copy, e.g. "Christmas in Edinburgh without getting ripped off". */
  headline: string;
  seoTitle: string;
  intro: string;
};

/**
 * Rules that never belong on a seasonal surface, whatever the moment.
 * - private / corporate bookings are not things a person can just go to
 * - "from Edinburgh" day tours leave the city; Outlander filming tours are
 *   year-round tourist products that happen to mention Christmas
 * - "summer" catches summer-themed rows that mention a festive word
 * - NOT "light": it only ever matched photography classes ("Natural Light
 *   Portrait"). Nothing here keys on the bare word.
 */
export const GLOBAL_EXCLUDE: RegExp[] = [
  /\bparty bookings?\b/i,
  /\bparty nights?\b(?=.*\b(book|bookings?|packages?|groups?|from £|per person|menu)\b)/i,
  /\bparty (packages?|menus?)\b/i,
  /\boffice part(?:y|ies)\b/i,
  /\b(private|corporate) (hire|parties|party|events?|bookings?)\b/i,
  /\bnetworking\b/i,
  /\bday tours? from edinburgh\b/i,
  /\bfrom edinburgh\b/i,
  /\btour\b[^\n]{0,80}\b\d+[- ]days?\b/i, // multi-day coach-tour packages
  /\b(?:liverpool|manchester|birmingham|newcastle)\b/i, // other cities' events that leak into the feed
  /\boutlander\b/i,
  /\bsummer\b(?!\s*hall)/i,
];

const CHRISTMAS_INCLUDE: RegExp[] = [
  /\bchristmas\b/i,
  /\bxmas\b/i,
  /\bfestive\b/i,
  /\bsanta(?:'s|’s)?\b/i,
  /\bcarols?\b/i,
  /\bpanto(?:mime)?s?\b/i,
  /\bnativity\b/i,
  /\badvent\b/i,
  /\bmince pies?\b/i,
  /\bmulled\b/i,
  /\bgrotto\b/i,
  /\bchristingle\b/i,
  /\bwinter wonderland\b/i,
  /\bice[- ](?:skating|rink)\b/i,
  /\byule(?:tide)?\b/i,
  /\ba christmas carol\b/i,
  /\bchristmas markets?\b/i,
  /\belf\b|\belves\b/i,
  // Winter solstice (21 Dec) is festive-adjacent and always inside this
  // window, so it is included here rather than getting a moment of its own.
  /\bwinter solstice\b|\bsolstice\b/i,
];

const HOGMANAY_INCLUDE: RegExp[] = [
  /\bhogmanay\b/i,
  /\bsprogmanay\b/i,
  /\bnye\b/i,
  /\bnew year(?:'s|’s)? (?:eve|day)\b/i,
  /\bnew year(?:'s|’s)? (?:party|celebrations?|countdown|concert|ceilidh)\b/i,
  /\btorchlight\b/i,
  /\bfirst[- ]foot(?:in'?g?|ing)?\b/i,
  /\bloony dook\b/i,
  /\bthe bells\b/i,
  /\bnight afore\b/i,
  /\bceilidh\b/i, // only counts inside the 27 Dec to 1 Jan window
];

export const MOMENTS: Moment[] = [
  {
    slug: "christmas-2026",
    name: "Christmas in Edinburgh 2026",
    shortName: "Christmas",
    startsShowing: "2026-11-24",
    // The market runs to 3 Jan but the moment ends 26 Dec; Hogmanay takes over.
    window: { start: "2026-11-14", end: "2026-12-26" },
    membership: "keywords",
    include: CHRISTMAS_INCLUDE,
    bodyInclude: [
      /\bsanta(?:'s|’s)?\b/i,
      /\bcarols\b/i,
      /\bchristmas (?:markets?|carols?|tree|lights|day)\b/i,
      /\bmince pies?\b/i,
      /\bgrotto\b/i,
      /\bchristingle\b/i,
      /\bpanto(?:mime)?\b/i,
      /\bnativity\b/i,
      /\bwinter wonderland\b/i,
      /\bice[- ](?:skating|rink)\b/i,
    ],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Christmas in Edinburgh without getting ripped off",
    seoTitle: "Christmas in Edinburgh 2026: free and cheap things to do",
    intro: "Free walks and carols, shows under £10, and what the big rides and nights out really cost. EH postcodes get 20% off the Big Wheel and Star Flyer.",
  },
  {
    slug: "hogmanay-2026",
    name: "Hogmanay 2026",
    shortName: "Hogmanay",
    startsShowing: "2026-12-26",
    window: { start: "2026-12-27", end: "2027-01-01" },
    membership: "keywords",
    include: HOGMANAY_INCLUDE,
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Hogmanay in Edinburgh without the big ticket",
    seoTitle: "Hogmanay Edinburgh 2026/27: free and cheap New Year events",
    intro: "Free and cheap ways to see in 2027, from Sprogmanay to ceilidhs, plus what the Street Party and the gigs really cost.",
  },
  {
    slug: "skint-january-2027",
    name: "Skint January 2027",
    shortName: "Skint January",
    startsShowing: "2027-01-02",
    window: { start: "2027-01-02", end: "2027-01-31" },
    membership: "cheap", // no keyword rule: free, <= £5, or student / under-26 pricing
    include: [],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Skint January: free, under £5 or student prices",
    seoTitle: "Skint January 2027 Edinburgh: free and cheap things to do",
    intro: "Everything free, £5 or less, or cheaper for students and under-26s, through to 31 January.",
  },
  {
    slug: "burns-night-2027",
    name: "Burns Night 2027",
    shortName: "Burns Night",
    startsShowing: "2027-01-18",
    window: { start: "2027-01-18", end: "2027-01-25" },
    membership: "keywords",
    include: [
      /\b(?:robert|rabbie|rabbie's) burns\b/i,
      /\bburns (?:night|supper|suppers|celebration|ceilidh|club|dinner|tribute)\b/i,
      /\bhaggis\b/i,
      /\bceilidh\b/i,
      /\baddress to (?:a|the) haggis\b/i,
      /\btam o'? ?shanter\b/i,
      // plain "supper" is too loose (fish suppers, supper clubs); only "burns supper" counts
    ],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Burns Night in Edinburgh: suppers, ceilidhs and readings for less",
    seoTitle: "Burns Night 2027 Edinburgh: cheap suppers, ceilidhs and readings",
    intro: "Burns Night is Monday 25 January. Free and cheap suppers, ceilidhs and readings.",
  },
  {
    slug: "lunar-new-year-2027",
    name: "Lunar New Year 2027",
    shortName: "Lunar New Year",
    startsShowing: "2027-01-27",
    window: { start: "2027-02-06", end: "2027-02-08" },
    membership: "keywords",
    include: [
      /\blunar new year\b/i,
      /\bchinese new year\b/i,
      /\bspring festival\b/i,
      /\byear of the (?:goat|sheep|ram)\b/i,
      /\b(?:lion|dragon) dance\b/i,
      /\blantern festival\b/i,
    ],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Lunar New Year in Edinburgh, free and cheap",
    seoTitle: "Lunar New Year 2027 Edinburgh: free and cheap celebrations",
    intro: "Lunar New Year falls on Saturday 6 February 2027. Free and cheap ways to celebrate in Edinburgh.",
  },
  {
    slug: "pancake-day-2027",
    name: "Pancake Day 2027",
    shortName: "Pancake Day",
    startsShowing: "2027-01-30",
    window: { start: "2027-02-09", end: "2027-02-09" },
    membership: "keywords",
    include: [/\bpancakes?\b/i, /\bshrove tuesday\b/i, /\bcrepes?\b/i],
    bodyInclude: [/\bpancake day\b/i, /\bshrove tuesday\b/i],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Pancake Day deals in Edinburgh",
    seoTitle: "Pancake Day 2027 Edinburgh: free and cheap pancake deals",
    intro: "Shrove Tuesday is 9 February. Cheap and free pancakes around the city.",
  },
  {
    slug: "valentines-2027",
    name: "Valentine's Day 2027",
    shortName: "Valentine's",
    startsShowing: "2027-02-04",
    window: { start: "2027-02-11", end: "2027-02-14" },
    membership: "keywords",
    include: [
      /\bvalentine(?:'s|’s|s)?\b/i,
      /\bgalentine(?:'s|’s|s)?\b/i,
      /\bdate nights?\b/i,
      /\bcouples?\b/i,
      /\bromantic\b/i,
    ],
    bodyInclude: [/\bvalentine(?:'s|’s|s)?\b/i, /\bgalentine(?:'s|’s|s)?\b/i],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Cheap dates in Edinburgh for Valentine's",
    seoTitle: "Valentine's Day 2027 Edinburgh: cheap date ideas and deals",
    intro: "Valentine's Day is Sunday 14 February. Date ideas that don't cost a fortune.",
  },
  {
    slug: "mothers-day-2027",
    name: "Mother's Day 2027",
    shortName: "Mother's Day",
    startsShowing: "2027-02-25",
    window: { start: "2027-03-05", end: "2027-03-07" },
    membership: "keywords",
    include: [/\bmother(?:'s|’s|s)? day\b/i, /\bmothering sunday\b/i, /\bmums?\b.*\b(?:treat|free|brunch|lunch|tea)\b/i],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Mother's Day in Edinburgh: treats that don't cost the earth",
    seoTitle: "Mother's Day 2027 Edinburgh (UK): free and cheap ideas",
    intro: "UK Mother's Day is Sunday 7 March 2027. Free and cheap ways to treat your mum.",
  },
  {
    slug: "st-patricks-2027",
    name: "St Patrick's Day 2027",
    shortName: "St Patrick's",
    startsShowing: "2027-03-07",
    window: { start: "2027-03-13", end: "2027-03-17" },
    membership: "keywords",
    include: [/\bst\.? ?patrick(?:'s|’s|s)?\b/i, /\bsaint patrick(?:'s|’s|s)?\b/i, /\bpaddy(?:'s|’s|s)? day\b/i],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "St Patrick's Day in Edinburgh, free and cheap",
    seoTitle: "St Patrick's Day 2027 Edinburgh: free and cheap events",
    intro: "St Patrick's Day is Wednesday 17 March 2027. Free and cheap parties, sessions and deals.",
  },
  {
    slug: "easter-2027",
    name: "Easter 2027",
    shortName: "Easter",
    startsShowing: "2027-03-16",
    window: { start: "2027-03-26", end: "2027-04-05" },
    membership: "keywords",
    include: [/\beaster\b/i, /\begg hunts?\b/i, /\bgood friday\b/i, /\bhot cross buns?\b/i],
    bodyInclude: [/\beaster (?:egg|bunny|holidays?|sunday|weekend|monday)\b/i, /\begg hunts?\b/i],
    exclude: [...GLOBAL_EXCLUDE],
    includeIds: [],
    excludeIds: [],
    headline: "Easter in Edinburgh: free and cheap things to do",
    seoTitle: "Easter 2027 Edinburgh: free and cheap things to do",
    intro: "Easter Sunday is 28 March 2027. Egg hunts, family days and cheap things to do over the holidays.",
  },
];
