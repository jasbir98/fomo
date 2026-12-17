# Festive campaign: "Edinburgh's advent calendar" (13 Nov 2026 – 1 Jan 2027)

Status: **approved 13 Nov.** Door verification is under way. Nothing has been loaded or posted.

Decisions (13 Nov):
- Advent calendar concept, £30 now and £20 for Hogmanay.
- The user will film a little at the market and send it later. The preview and first build use Commons photos; the user's clips replace the cover and doors 1–3 if they arrive before Thu 19 Nov.
- Founder-on-camera version: **yes, but organic TikTok only, and second.** TikTok favours a face, and the rendered formats have not taken off there. It stays out of the paid flight so the ad needs no claims review. If it beats the rendered reel after 48 hours, move TikTok's £15 onto it.

## Context
Nothing has gone out on @askfomo since 27 Oct. The "Where all of Edinburgh will be" carousel and reel built on 6 Nov (`scripts/out/ig-festive-calendar/`) were never posted, and three of its eight dates have passed or pass this weekend. The user wants one post that stays useful until New Year, backed by £50 of ads across Instagram and TikTok, for both people who live in Edinburgh and people visiting.

Research on 13 Nov (two web passes plus the live Fomo data) found:
- **No Edinburgh attraction has announced a 2026 Black Friday offer yet.** Only 2025 precedents exist (Timberbush 20% off day tours, Virgin Hotels, Contini afternoon tea).
- **There is no ice rink this year** (cut after the July Princes Street fire, per Time Out, 28 Oct). Castle of Light 2026 is not announced. Neither can be featured.
- The strongest confirmed 2026 items are the 20% EH-postcode discount on Edinburgh's Christmas rides, the £10 panto ticket for anyone 25 and under, and the free Hogmanay moments.
- Fomo already holds about 28 live festive rows and about ten live EH-resident deals.

## The idea
**An advent calendar for Edinburgh: 12 doors, and behind each one is something free or under £15.**

Why this format:
- Everyone already knows how an advent calendar works, and a closed door is a built-in reason to swipe. The "Guess what students pay" reveal and the £0 receipt worked for the same reason.
- It is photo-led: each opened door is a full-bleed photo with one line and a price.
- It lasts. Every door is either valid all season or happens after 18 Dec, so the post is still true on 30 Dec.
- It gives a month of free follow-up content: one door a day on Stories, 1–12 Dec.
- It is a new format. The price slam has been used twice and the dated calendar is now stale.

The doors mix locals and visitors on purpose. Doors marked EH need a local postcode; the rest work for anyone.

## The 12 doors (verified 13 Nov on each organiser's own page)
Three of the first-draft doors failed and were replaced:
- **Cocktail wristband:** the £3 buys a wristband, not a drink. Cocktails are from £8 each.
- **Zoo Giant Lanterns:** "from £14" is a child member price. Adults pay £22 to £23.50.
- **Torchlight Procession:** a torch is £22, or £8.50 to share one. The £5.75 in Fomo is from a cancelled performance. No official page says spectators watch free.

| # | Slide headline | Price on slide | Valid | Who | Must say |
|---|---|---|---|---|---|
| 1 | Your postcode takes 20% off the Big Wheel | £12.50 → £10 | 14 Nov – 3 Jan | EH postcode | Standard tickets; booking fee extra. Starflyer £14 → £11.20 |
| 2 | The Christmas market is free to walk into | £0 | To 3 Jan | Anyone | Rides are paid. Do not promise free bandstand shows after 5 Dec |
| 3 | The King's panto for a tenner | £10 (from £23) | 28 Nov – 17 Jan | Ages 11–25 | Book on the day only; photo ID; limited |
| 4 | A distillery tour for locals | £0 tour | Sundays 4:30pm | EH postcode, 18+ | £5 donation to hold the place, returned as a £5 shop voucher. No end date is published |
| 5 | Britannia: two for one | 2 for 1 (adult £25 at the desk) | To 31 Dec | EH postcode | At the Ocean Terminal desk, not online. Closed 25 Dec and 1 Jan |
| 6 | Santa & Elf Dash at Cammo | £5 | Sun 20 Dec, 11:00 | Anyone | For charity; 5K is £10 |
| 7 | Carols by candlelight in Stockbridge | £10 | 18–19 Dec | Anyone | Mince pies and mulled wine; availability not shown online |
| 8 | A ranger-led Christmas walk up Holyrood Park | £0 | Selected dates, 19 Dec – 1 Jan | Anyone | Booking essential. Say "selected dates" only |
| 9 | Hogmanay ice hockey at Murrayfield | £15 | Thu 31 Dec, 2pm | Anyone | Child £9 |
| 10 | Midnight fireworks from the Castle | No price badge | 31 Dec | Anyone | No "free to watch" and no Calton Hill: neither is confirmed officially |
| 11 | First Footin': a free live music trail | £0 | 1 Jan | Anyone | Venues and times are not published yet |
| 12 | Open: one more door needed | | | | See below |

**Door 12 candidates,** each needing one more check: Tony Macaroni pasta or pizza for £6.95 (confirm it runs at a city-centre branch, not only Fort Kinnaird); Edinburgh Sings free carols at the Ross Bandstand (5 Dec, so it expires early); Summerhall Distillery 20% off tours for EH postcodes. If none passes, the calendar becomes 11 doors plus a "door 12 is on askfomo.com" slide, which also gives a reason to click.

Ruled out: Mary King's Close £5 off (ended 5 Feb 2026), Camera Obscura 20% (only verified for September), Castle £1 and the Museum rooftop (overused), Christmas at the Botanics (no 2026 prices).

## Fomo fixes (applied 13 Nov with the user's OK, via `scripts/out/ig-advent/apply-fomo-fixes.mjs`)
- **New rows:** the EH 20% deal for Edinburgh's Christmas; Pinocchio at the King's Theatre (28 Nov – 17 Jan, from £23, £10 for ages 11–25 on the day).
- **Torchlight Procession:** price to "Torch £22, £8.50 to share one, Premium £50"; fix the end time, which is before the start.
- **Capital Theatres 25 & Under:** add the £10 price and the real rules (ages 11–25, on the day, photo ID).
- **Holyrood Distillery free tour:** add "£5 donation requested", Sunday 4:30pm and the booking rules.
- **Britannia 2 for 1:** add the desk-only terms; retire or date the duplicate row.
- **Zoo Giant Lanterns (events):** set the price from £22; it is currently blank.
- **Cocktail wristband:** correct to five venues and "cocktails from £8".
- **Retire:** Mary King's Close £5 off.
- **Smaller corrections:** Ross Bandstand show times, booking links for the carols and the Holyrood walk, the market's source link.

The exact field values are in the verification report from 13 Nov; the executor loads new rows through the usual staging and promote scripts.

## What gets made
All output goes in `scripts/out/ig-advent/`. Copy the renderer, fonts, Mixkit sounds and the Swift encoder from `scripts/out/ig-festive-calendar/` first, because session scratchpads do not last.

1. **Carousel, 14 slides, 1080×1350.**
   - Cover: a 3×4 grid of closed, numbered doors over a night photo of the market. Headline: "Edinburgh's advent calendar." Sub-line: "12 doors. Nothing over £15." (true for the final line-up: the dearest door is £15) A "Save this" pill.
   - Slides 2–13: one opened door each. Full-bleed photo, the door number, one headline, one line of detail, a price badge, and an "EH postcode" badge where it applies. No more than about 20 words a slide.
   - Slide 14: "Every door is on askfomo.com" and "Send this to whoever you're doing Christmas with."
2. **Reel and TikTok, 1080×1920, 18–22 seconds.** The closed calendar, then doors opening in quick succession on the beat, with the price landing on each. The first two seconds must say what it is: "POV: an advent calendar where every door is something cheap in Edinburgh." Keep text inside TikTok's safe zone. Mixkit audio baked in, since trending sounds cannot be used on a promoted post.
3. **Hogmanay cut, same sizes.** Doors 8–11 plus the three best all-season doors, with the cover line "Here for Hogmanay? Open these first." Used for the second ad flight.
4. **12 Story frames, 1080×1920,** one door each, for the daily drip from 1 Dec.
5. **Optional founder version for TikTok.** A 20-second talking-head script over the calendar as a green-screen background. It must say "I built a free site for this", not "I've been using Fomo". Script goes to the user for approval before any background is rendered.
6. `caption.txt` (Instagram and TikTok versions, photo credits, #askfomo, "Fomo" casing) and `ad-plan.md`.

## Images
- **Best option: the user films 20 minutes at the market this weekend.** It opens Sat 14 Nov. Real phone footage beats stock in ads. Shot list, each 5 seconds, vertical, no faces in close-up: the Big Wheel turning, the Starflyer, a mulled wine being poured, market stalls from the Mound, the lights on George Street, the Castle lit up from Princes Street. These cover the cover slide and doors 1–3.
- Everything else: Wikimedia Commons, CC-licensed, credited in the caption. Reuse what is already in `scripts/out/ig-festive-calendar/photos/` (market, fireworks, torchlight, carols, Holyrood). New ones needed: Britannia, a distillery, the King's Theatre, Murrayfield Ice Arena, Cammo.
- No recognisable people in anything that will be promoted. Unsplash is bot-walled; do not retry it. Commons rate-limits, so back off on HTTP 429.

## Ad plan: £50 in two flights
One flight would be finished by early December. Two flights keep the post working until New Year and catch a second, different crowd.

| Flight | Dates | Creative | Instagram | TikTok |
|---|---|---|---|---|
| 1. Christmas | Post Thu 19 Nov, promote Fri 20 – Thu 26 Nov | Advent reel | £15 | £15 |
| 2. Hogmanay | Sun 27 – Wed 30 Dec | Hogmanay cut | £10 | £10 |

- Post organically first and promote the same post a day later, so its saves and likes carry over.
- Goal: website visits. Location: Edinburgh plus 10 miles. This reaches residents and also visitors who are in the city, which is the point of flight 2: Hogmanay brings tens of thousands of visitors who are looking for things to do that week.
- Age 18–44 on Instagram, 18–34 on TikTok. No interest targeting.
- Landing page: `https://askfomo.com/whats-on?window=coming_up` with `utm_medium=paid`, `utm_campaign=advent` (or `hogmanay`) and `utm_source` set per platform.
- Free reach on top: tag each venue in the post and in its Story door (Holyrood Distillery, Capital Theatres, Britannia, Edinburgh Capitals, Stockbridge Parish Church). Small venues reshare.
- Pin the carousel on both profiles until 1 Jan.

After each flight, read PostHog by `utm_campaign` and `utm_source` for cost per visit. On Instagram, judge it by saves and shares.

## Black Friday (27 Nov)
Nothing is confirmed, so it cannot go in the main post. Instead:
- On Tue 24 Nov, re-check these pages: Timberbush Tours, Virgin Hotels Edinburgh, Contini, itison Edinburgh, Edinburgh Dungeon, Britannia, Edinburgh Zoo, Johnnie Walker Princes Street, Holyrood Distillery, Capital Theatres, Lothian Buses, ScotRail.
- If three or more real offers exist, load them into Fomo and post a short organic carousel on Thu 26 Nov: "Black Friday in Edinburgh: the only ones worth it." No ad money.
- If fewer than three, skip it.

## Order of work
1. **Verify (Sonnet).** Open every door's source page, fill the "Check" column, pick reserves for any door that fails. Report the final 12 as a table with source URLs.
2. **Fix Fomo (Sonnet).** Add the EH 20% deal row, correct the Torchlight price, make sure the Zoo lanterns and panto are findable. These are writes to production Supabase and need the user's OK.
3. **Preview (Opus).** Render the cover and two doors as a contact sheet. The user approves before the full set.
4. **Build (Opus).** Full carousel, reel, Hogmanay cut, Stories, captions, ad plan.
5. **Post.** The user posts and sets up the promotion. Claude does not post or spend.

## Checks before it goes out
- Every door opens to a live Fomo row with a `source_url` re-checked this week.
- No slide states a price or date that was only seen in a search snippet.
- No promoted asset has an identifiable person or a claim like "every deal".
- The reel plays with sound off and still makes sense in the first two seconds.

