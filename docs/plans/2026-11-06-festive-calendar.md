# Festive Edinburgh: "where everyone will be" listings and post (6 Nov 2026 – 1 Jan 2027)

## Context
The user wants to use the festive season with a "where all of Edinburgh will be, date by date" angle. The trigger was yesterday's Bonfire Night crowd on Calton Hill (5 Nov; the user called it Burns Night, which is 25 Jan). Two outcomes:

1. Every legit festive moment until New Year, including hidden local ones, is **listed in Fomo**.
2. A **social post** built on that calendar. Every featured item must be live in Fomo first (standing rule).

The earlier distillery-skit reel plan is parked, not dropped.

Three research passes ran on 6 Nov: the codebase, the big public dates, and hidden local events.
- Reddit gave nothing usable. Search only returns archived r/Edinburgh front pages with no comments.
- Hidden items came from organiser pages, the council, Visit Edinburgh, Historic Environment Scotland, Royal Collection Trust, whatsoninedinburgh and Edinburgh Evening News.

## Already in Fomo: don't duplicate
These happenings are already listed:
- Edinburgh's Christmas 2026/27 (market, 14 Nov – 3 Jan)
- Christmas at the Botanics
- Santa's Stories
- Torchlight Procession (29 Dec)
- Night Afore with The Fratellis (30 Dec)
- Hogmanay Hockey
- Edinburgh's Hogmanay

These events are already listed:
- Teviot light switch-on (tonight, three copies)
- Botanics (two copies)
- Hogmanay Street Party (Ticketmaster)

Cleanups to do:
- Make one of the two duplicate "Edinburgh's Hogmanay" happenings dormant. This is already an open to-do in `docs/README.md:46`.
- Retire "Resident Day: St Andrew's Day" (30 Nov). edinburgh.org's 2026 Resident Days don't include it, so it's a stale carry-over.
- Mapbox-geocode the existing festive rows that have no lat/lng, so they show on the map: Christmas market, Botanics, Torchlight, Hogmanay.

## What gets added (about 28 new happenings)

**Rule:** a row goes live only when an **organiser, venue or council page (or a dated 2026 press article) confirms the 2026 date**. Items that only appear on aggregator sites get re-checked. If they still can't be confirmed, they don't go in.

**Big public moments, where everyone actually is**
| Date | Item | Price |
|---|---|---|
| Sun 8 Nov | Remembrance Sunday, Stone of Remembrance, City Chambers, 11:00 | Free |
| Sun 8 Nov | Bandi Chhor Divas fireworks, Leith Gurdwara, 20:45 | Free |
| 13 Nov – 21 Feb | Edinburgh Zoo Giant Lanterns (selected nights) | From £14 |
| Sat 14 Nov | Christmas Kick Off Concert, Red Hot Chilli Pipers, Ross Bandstand, 15:00 | Free |
| Sun 15 Nov | **Edinburgh Diwali**: parade from St Andrew Sq at 12:30, fireworks under the Castle at 18:30 | Free |
| Sun 22 Nov | Light Night, Ross Bandstand | Free; needs a 2026 re-check |
| Sat 28 / Sun 29 Nov | A Taste of Scotland and the St Andrew's Day ceilidh, Ross Bandstand | Re-check |
| Sun 6 Dec | Santa Fun Run & Walk, Princes St Gardens | Re-check the fee |
| Sun 6 Dec | Christmas Running Festival, Inverleith Park | £10–20 |
| Sat 12 Dec | Silent Disco Christmas Cracker, Ross Bandstand | Re-check |
| Sun 20 Dec | Santa & Elf Dash, Cammo Estate | £5 |
| 31 Dec | Hogmanay in the Gardens with Underworld | From £79 |
| 00:00, 1 Jan | **Midnight fireworks from the Castle, free to watch.** Written as a "where to watch" tip: Calton Hill fills early | Free |
| Fri 1 Jan | First Footin' free music trail | Free |
| Fri 1 Jan | Loony Dook, South Queensferry, dip at about 12:00 | Re-check against the official Hogmanay programme |

**Hidden and locals-only (all confirmed on organiser pages or dated 2026 press)**
| Date | Item | Price |
|---|---|---|
| 21–22 Nov | Support The Makers Christmas Market, Portobello Town Hall | Free |
| Sat 28 Nov | Makers market inside Lind & Lime gin distillery, Leith | Free |
| 28 Nov – 13 Dec | Leith Creative Trail, about 35 open studios | Free |
| 30 Nov – 15 Dec | **Seagull Trust free Santa canal cruises, Ratho** | Free, donations welcome |
| Thu 3 Dec | Young Makers Market (makers under 18), Portobello | Free |
| Sun 6 Dec | Christmas market plus Cinnamon Bun Fun Run, Portobello | Free |
| Sat 12 Dec | Christmas Laldie Ceilidh, Assembly Roxy | — |
| 29–31 Dec | Laldie Hogmanay ceilidhs, the indoor alternative to the street party | — |
| Tue 15 Dec | Recitals for Wrigglers baby Christmas concert, Palace of Holyroodhouse | £10 |
| 18–19 Dec | Carols by Candlelight, Stockbridge Parish Church | £10 |
| 19 Dec – 1 Jan | Holyrood Park ranger Christmas Amble (Historic Environment Scotland) | Free |
| 22 Nov, 12–13 Dec | Lauriston Castle centenary Christmas events | Mixed; re-check, the council pages returned 404 |

**The second tier is held back until an organiser page turns up.** These are whatsoninedinburgh-only listings:
- Steiner School market (21 Nov)
- WHALE Arts Winter Fayre (28 Nov)
- Summerhall Winter Market (5–6 Dec)
- Dean Church carol concert (3 Dec)
- Children's Come & Sing at St Mary's (12 Dec)
- Cramond Kirk fair (5 Dec)
- Neighbourhood tree switch-ons (no 2026 dates published yet)

A weekly recheck can add them as dates appear.

## How it's loaded (existing pipeline, no new app code)
1. A curated batch JSON, `scripts/out/festive-2026/batch.json`, using the `happenings` columns:
   - `slug`, `title`, `kind` (`event` or `festival`), `country_code` GB, `scope` city or venue, `city` Edinburgh
   - `starts_at` and `ends_at` in London time; `recurrence` `once`, or `dates` for multi-date items
   - `price_text`, `eligibility`, `venue_name`, `address`, `summary`
   - `source_name`, `source_url` (the confirming page), `booking_url`
   - `verified_at` set to the check time, `editorial_tag` `festive`, `approved: true`, `batch_id` `festive-2026-11-06`
2. Run every candidate through `scraper/identity.py` (`Catalogue` + `reconcile()`) against live and dormant happenings and events. Match → reuse or skip. Possible match → I review it by hand. `upsert_happenings.py` doesn't call this, so a small wrapper script in `scripts/out/festive-2026/` calls it.
3. `python scraper/upsert_happenings.py batch.json`, which writes to `happenings_staging`.
4. `node --env-file=.env.local scripts/promote-happenings.mjs --batch-id festive-2026-11-06`. This upserts on `slug` and geocodes through Mapbox.
5. Images: `scraper/photos_happenings_og.py` for og:images, with the category tile as fallback.
6. Apply the cleanups listed above: one Hogmanay duplicate made dormant, St Andrew's retired, and the geocode backfill via `scripts/geocode-happenings.mjs`.

The re-verification and batch-building are delegated to a Sonnet subagent, per the user's preference. I review the actual row list, not just counts, before anything is promoted.

## The post: "Where all of Edinburgh will be this festive season"
- **Format:** a save-worthy dated calendar, since saves and shares beat likes for list content. It's a carousel plus a reel cut of the same slides.
  - Slide 1 hook: "Where everyone in Edinburgh will be, date by date (till New Year)".
  - One slide per moment: big date, real venue photo (Wikimedia Commons, CC-credited), one line, price badge. "Locals only" tag on the hidden ones.
  - Last slide: "every date's on askfomo.com".
  - Pick about 8–10 of the strongest: Diwali fireworks, market opening, Seagull Santa cruises, Leith Creative Trail, Portobello makers, Santa Fun Run, Carols by Candlelight, Torchlight, Castle fireworks viewing tip, Loony Dook.
- **Image preview first.** A contact sheet of 3–4 rendered slides goes to the user for approval before the full set is rendered. That's the existing satori/next-og renderer pattern from `scripts/out/ig-*`.
- **Reel:** slides animated with the Mixkit SFX pipeline from `scripts/out/tiktok-01`. A human-on-camera green-screen version, with the user in front of the slides, stays optional.
- **Output:** `scripts/out/ig-festive-calendar/` with slides, `reel.mp4`, `caption.txt` (credits, #askfomo, "Fomo" casing) and `ad-plan.md`.
- **Timing:** post this weekend, before Diwali (15 Nov) and the market opening (14 Nov).

## Verification
- Every row has a `source_url` that confirms the 2026 date. I spot-open 5 at random after promoting.
- Query `happenings` with `editorial_tag=festive` and `status=live`. Check that the count matches the batch, no duplicates come up against existing slugs, and lat/lng is present.
- In the app, check that /whats-on "Coming up" and the map show the new rows. Use the dev server preview, plus one prod check after deploy.
- The user approves the slide preview before the full render. Every item in the post is confirmed live in Fomo first.
- After approval, save a dated copy to `docs/plans/2026-11-06-festive-calendar.md` and update the to-dos in `docs/README.md`.

## Writes that need the user's OK
Writes to prod Supabase (staging, promote, the dormant/retire flips). This plan's approval covers them. Nothing is posted to social media by me.
