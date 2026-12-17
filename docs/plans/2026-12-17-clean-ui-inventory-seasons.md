# Clean UI, better inventory, and a seasonal calendar (17 Dec 2026 – Mar 2027)

## Context
This is the last try before shutting Fomo down. The user approved the outside plan's direction on 17 Dec, with one change: festive activities and discounts stay in. That covers Christmas, Hogmanay, New Year and every later moment. Work starts with a clean UI/UX and a better inventory, then moves to distribution.

The numbers below come from a live audit on 17 Dec of the public `/api/feed`, all three windows. It covered 793 unique items: 592 scraped events and 201 happenings, of which 127 are deals.

| Problem | Live number | Where it comes from |
|---|---|---|
| Events with no price (not free, `price_from` empty) | **459 of 592 (78%)** | `allevents` 250, `eventbrite` 198 |
| Card one-liners that say "An event at <venue>" | **211 (27%)** | Not caught by `cleanEventDescription` (`lib/events/description.ts:63-90`). `buildEventFallbackDescription` writes the same text on detail pages. |
| Category "other" | **426 (54%)** | Category chips and festive grouping can't use these rows |
| No image | 139 | |
| Festive-looking rows (Christmas, Hogmanay, New Year, carols, panto…) | **~270** | Only 6 carry `editorial_tag` "Festive". There is no festive chip, filter or page anywhere in the UI. |
| Duplicates among them | ~10 visible | TTF ×2, Loft Party ×3, Glitterati ×2, Nightvision ×2, Old Skool Bingo ×2, Santa's Magical Forest ×2 |
| `/free` rows | 69 | Includes Dalry and Newington cemeteries, two libraries, two churches, five bare street names, a blue plaque, two lectures, over-60s tram travel and a carer ticket. `build-feed.ts:543` only checks `price_level === 0`. |
| Deals verified in the last 7 days | 124 of 127 | Healthy. 8 new deals in December, so the pipeline is running again. |
| Eligibility on happenings | student 40, EH resident 35, under-26 10 | Enough for a "who you are" lead |

On mobile, Home puts 5–6 blocks before the first card: header, h1 and intro, audience chips, tab control, a summary row with a "This weekend" link, and the "Top picks" heading. `SubscribeCard` appears three times on Home. The install bar can show 5 times ever, 14 days apart, and the "Get the app" header chip never goes away.

## Principles
- **One seasonal system, not a route per holiday.** One config file lists the moments. The same strip component and the same page template serve Christmas, Hogmanay, Skint January, Burns Night and everything after.
- **The festive angle is "without getting ripped off".** Free and cheap come first. Big-ticket items appear only next to their cheaper alternative.
- **Every price and perk on a seasonal surface is verified** on the organiser's own page and is live in Fomo. This is the standing rule.
- **Unpriced events never sit in a "cheap" list.** They go in their own collapsed "Price not listed" group.
- **48-hour coding cap for Phase 1**, 17–19 Dec. Whatever isn't done by then drops to the cut list.

## Phase 0: Inventory cleanup (17–18 Dec)

**Status, 17 Dec:** items 1, 2, 3, 4 and 6 are built on branch `phase0-inventory-seasons`, uncommitted. 294 tests pass and the type check is clean. Checked on the local feed against the same live data:

| | Live today | Branch |
|---|---|---|
| Events after dedupe | 592 | 559 |
| "An event at…" lines | 236 | 0 (the 2 left are real hand-written summaries) |
| Events in "other" | 411 (69%) | 111 (19%) |
| `/free` rows | 69 | 47 |

Item 4 changed: categories are now inferred when the app reads events (`lib/events/infer-category.ts`), not written to the database, so it needs no OK. Item 5's verification is done ([festive verification](2026-12-17-festive-verification.md)); the corrections to live rows still need an OK.

Read-time fixes come first. They need no SQL and apply to every row at once. Database writes run only after the user says yes.

1. **Strip filler descriptions.** Extend `cleanEventDescription` to null "A/An <x> event at <venue>…" and the "Live music at <venue>" pattern. Use the same regex as `isFillerPart` in `lib/personalise/top-picks.ts:93` and keep `scripts/lib/junk-description.mjs` in sync. On detail pages, drop the `buildEventFallbackDescription` sentence when the category is `other`, since the date, venue and price are already shown. *Done when:* 0 of the 211 show a filler line.
2. **Clean `/free`** (`buildFreeAnyTime`, `build-feed.ts:488-570`):
   - Exclude places with category cemetery, graveyard, kirkyard, church, library, street, plaque or bridge.
   - Exclude happenings aimed at a niche audience: over-60s, carers, lectures. These still show in Deals → Who.
   - Remove the library, church and cemetery mapping from `free-any-time-filters.ts`.
   - *Done when:* about 45 rows remain, all parks, walks, museums, galleries, markets or free tours.
3. **Seasonal matching** (`lib/season/match.ts`, new). This tags rows at read time, with no new column.
   - A row matches a moment by date window plus include keywords. Each moment also has an exclude list: private party bookings, networking, office parties, day tours out of Edinburgh, and the "light" false positives such as "Natural Light Portrait".
   - Manual `include` and `exclude` ID lists in the config override the rules.
   - Each moment has buckets: **Free**, **Under £10**, **Locals and students pay less** (eligibility), **Carols and services**, **Big nights (worth it?)** and **Price not listed** (collapsed).
4. **Re-categorise "other".** This is a script with `--dry-run` and `--apply`, run against events. Keyword rules map rows to existing categories: bingo, party and club → nightlife; workshop, class and paint → arts; yoga, sound bath and meditation → wellness; carols, choir and concert → music; panto and storytelling → family. Target: "other" under 25%. *Needs the user's OK before `--apply`.*
5. **Festive headline set: about 20 rows, verified.** Check each against the organiser page, then upsert it as a happening with `editorial_tag` "Festive" or "Hogmanay". Rows already live: EH 20% off rides, Underworld from £79, Sprogmanay (free), Torchlight Procession, Night Afore, Botanics, Santa's Stories, Pinocchio. Still to verify:
   - Big Wheel, Star Flyer and Polar Ice Bar prices
   - Gyle ice skating at £8.50
   - George Street rink (is it absent this year?)
   - Street Party price. Fomo shows £108.99 via Ticketmaster; the outside plan says £39.
   - First Footin' (1 Jan) and the Loony Dook (1 Jan)
   - Free carols: St Giles', Old St Paul's, Stockbridge
   - Market food prices (the currywurst and roast wrap claims)

   *Needs the user's OK before the upsert.*
6. **Collapse festive duplicates.** Find out why `merge-events.ts` misses the pairs listed in the Context table: they look like same-day copies from two providers. Fix the merge key, or make the extra copies dormant.

## Phase 1: Clean UI (18–19 Dec)

**Status, 17 Dec:** built on branch `phase1-clean-ui` (stacked on `phase0-inventory-seasons`), uncommitted. Type check, lint and 401 tests are clean, and it was checked in the browser at 390×844.
- **Home:** the season strip sits under the h1, and the first card is above the fold. The intro paragraph and summary row are gone, "Weekend" moved into the tab row, there's one compact subscribe form on mobile, and "Missing something?" is a single text line.
- **`/season/[slug]`:** buckets, a collapsed "Price not listed" group, JSON-LD, sitemap entries, and past moments return 200 with a "next one" link. Also new: `lib/season/server.ts` and `GET /api/season`, which is public in `proxy.ts`.
- **Feed cards:** each card's title is a real `<a>` (port of PR #39, which never reached `main`). Production had 0 card links; locally Home has 38, `/whats-on` 44, `/free` 20 and `/deals` 15.
- **Install prompt:** shown at most 2 times, 30 days apart, from the 3rd session or after a save. The header chip is hidden in the first session. Chrome's mini-infobar was already suppressed.
- **WhatsApp line:** hidden until `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL` is set.
- **Price display:** unpriced events show a muted "Price on site". The cheap filter already excluded them, except sports, by the 14 Sep decision.
- **`/free` ranking:** headline museums, parks and galleries come first; drinks promos and travel passes are pushed down.
- **Titles:** `/free`, `/deals`, `/whats-on` and the Home description carry the season and audience.
- **Not done:** the price-pairs block and the day-picker on the season page (first items on the cut list).

New branch off `main`, carrying the uncommitted `FestivalRow` container-query fix from `fix-festival-card`.

1. **Home, mobile order.** *Done when:* the first card is visible without scrolling on a 390×844 phone.
   1. Header (unchanged).
   2. h1 on one line. Drop the intro paragraph; the h1 already says it.
   3. **Seasonal strip**, new. Title and count from the active moment, for example "Christmas in Edinburgh without getting ripped off · 34 free". A horizontal rail of 6 cards, free first, then a "See all" link to the season page.
   4. `AudienceAsk` chips (Student / Under 26 / EH postcode), unchanged.
   5. Tab control (Today / Coming up / Book early). Move the "This weekend" link into this row and drop the separate summary line.
   6. Top picks (5), then Today's deals.
   7. **One** compact subscribe card, with the WhatsApp line (item 4).
   8. Free any time (5), Any day, Near you now.
   9. "Missing something?" becomes a single text link, not a card. Remove the second full `SubscribeCard` on mobile; the desktop rail keeps its copy.
2. **Season page.** One dynamic route, `/season/[slug]` (for example `/season/christmas-2026`, `/season/hogmanay-2026`), built from the config:
   - The h1 and `<title>` carry concrete prices and the year.
   - The buckets from Phase 0.3, with a day-picker for the dated part.
   - A short "the expensive version vs the local version" block of 4–6 verified price pairs, for example Star Flyer vs a free Calton Hill view.
   - It goes into the sitemap. Past moments return 200 with a "next one" link, not a 404, so the links in posts keep working.
3. **Moment config** (`lib/season/moments.ts`). Each moment has a slug, name, date window, the date the strip starts showing (typically 3 weeks before), keyword rules, include and exclude IDs, and headline copy. The strip shows whichever moment is active; when two overlap, the sooner one wins. This makes Christmas → Hogmanay → Skint January happen without a deploy.
4. **WhatsApp channel line.** Under the subscribe form: "Or get the 5 best £0–£6 picks on WhatsApp every Thursday", linking to `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL`. The line is hidden when that variable is unset. Add a `whatsapp_channel_clicked` event. *The user creates the channel; Claude can't create accounts.*
5. **Install nag.** In `InstallHint.tsx`:
   - `MAX_TOTAL_SHOWS` goes from 5 to 2, and the cooldown from 14 to 30 days.
   - Show it only after a save or on the 3rd or later session.
   - Hide the "Get the app" header chip during the first session.
   - Check on Android Chrome whether a native mini-infobar is also firing. If it is, that's the "repeated Chrome nag", and `install-prompt.ts` must call `preventDefault`.
6. **Price display.** Unpriced events show a muted "Price on site" and are excluded from the Free and Under £10 buckets, the "cheap" price filter and the seasonal strip.
7. **Titles and meta** for Home, `/free`, `/deals` and the season pages: concrete prices, eligibility and the year. Use Search Console's position 5–15 queries once the user exports them.
8. **Out of scope, check only:** confirm feed cards are real `<a>` links on production (the open PR #39 question).

**Cut list, in this order, if Phase 1 runs past 19 Dec:** price pairs block → day-picker on the season page → titles beyond the season pages.

## Phase 2: Festive run (20 Dec – 1 Jan). No new features
- Data upkeep only. Every two days, re-verify the headline set. Retire ended rows. Add Hogmanay rows as organisers confirm them.
- On 26 Dec the strip switches from Christmas to Hogmanay by itself, through the config window.
- Distribution as in the outside plan: two r/Edinburgh posts (around 20 Dec for Christmas, around 28 Dec for Hogmanay), and short proof clips. Every featured item must be live on the season page first.
- Thursday email every week (24 Dec and 31 Dec included), plus the WhatsApp post.

## Phase 3: January (2–31 Jan)
- **Skint January** moment (2–31 Jan): free, ≤£5, or a student or under-26 unlock.
- **Burns Night** moment (18–25 Jan; Burns Night is Mon 25 Jan): free and cheap ceilidhs, suppers and readings.
- Student push timed for the return in semester 2, about 12–20 Jan: creators booked in late December, campus cards, one boosted reel. Details are in the outside plan.

## Phase 4: The rest of the calendar (Feb – Mar)
These are config entries only. The inventory for each is verified about 10 days before.
- Lunar New Year, Sat 6 Feb
- Pancake Day, Tue 9 Feb
- Valentine's Day, Sun 14 Feb: cheap dates
- Mother's Day (UK), Sun 7 Mar
- St Patrick's Day, Wed 17 Mar
- Easter, Sun 28 Mar, with school holidays

## How we'll know
Measured on 31 Jan against the 14 Oct baseline (0 subscribers, about 10 users):
- Subscribers across email and WhatsApp: **200 or more**.
- Share of January subscribers who open or click at least 3 of the 4 Thursday sends: **30% or more**.
- Season page → subscribe conversion: **3% or more**.

If any of the three is missed, Fomo shuts down. *This proposal still needs the user's agreement.*

## Needs the user
- OK to run the re-categorise script (Phase 0.4) and the festive upsert (0.5) against production.
- Create the WhatsApp Channel and send its link.
- Export Search Console queries at positions 5–15.
- Agree or change the kill criteria.
