# Deals page: say the deal, show who it's for (planned 28–30 Dec 2026)

**Status, 28 Dec:** items 1 to 5 built on branch `deals-redesign`. "On today" is named "Today's picks", because `todaysDeals` also rotates in good always-on deals. One-deal rows keep the save button. Live data: 131 deals at 114 places; with Student, 34 at 32.

## Context
On 17 Dec the user asked whether the deals page should be redesigned to make deals easier to find. Skint January and the student push (from about 12 Jan) depend on deals, so the page needs to work by 2 Jan.

### What PostHog says (60 days to 17 Dec, askfomo.com, bots excluded)
Fomo runs cookieless, so person counts are daily hashes and slightly over-count. All numbers are small.

| | Count |
|---|---|
| Site visitors | 872 |
| Visited `/deals` | **28 (3%)**, 79 pageviews |
| Used a filter on `/deals` | 6 of 28 (21%): 12 "who" changes, 9 "what" changes |
| Opened a deal on `/deals` | 8 of 28 (29%), 26 opens |
| Clicked out to a venue from `/deals` | **0** |
| Opened a deal from Home's "Today's deals" strip | 8 people, 12 opens: as many as the whole deals page |

What this means:
1. **Few people reach `/deals`.** Home's deals strip already gets as many deal opens as the page itself, so making deals visible where people already are matters more than polishing the page.
2. **People look for the filter.** One in five visitors used the filters even though they're hidden behind a button, so the "who" filter belongs on the page.
3. **Nobody acted on a deal.** Zero outbound clicks. Rows say "50% off · Students · 1 deal" without saying what the deal is, when it runs or what proof you need, so there's nothing to act on.

This is a focused change, about one day, not a rebuild.

## Changes

### 1. Who and what as chips on the page, not in a sheet
Files: `app/(shell)/deals/DealsClient.tsx`, `components/happenings/DealFilters.tsx`, `lib/happenings/groups.ts`.
- Row 1, "Who": **Everyone** · Student · Under 26 · EH postcode · Over 60 · Families. Pick one; Everyone is the default and replaces today's "deselect means all".
- Row 2, "What": All · Food & drink · Culture · Activities · Sports · Wellness.
- Both rows stick under the header on phones and stay in the sidebar on desktop.
- **Pre-select "Who"** from the Home chips (`usePrefs`/`useEffectiveWho`) when the URL has no `?who=`, and say so: "Showing student deals · Change".
- Keep `?who=` and `?what=` in the URL, so links from posts and creators open pre-filtered (e.g. `/deals?who=students`).
- The count reads "N deals at M places", so it matches what's shown.

### 2. Sections instead of one flat list
- **On today:** weekday deals running today (Wednesday cinema, Thursday quiz) and deals in their last 2 days. Reuse `todaysDeals` (`lib/happenings/today-deals.ts`), which already finds these for Home.
- **Best value:** the 0–100 value score from the daily pipeline (`quality_score`), top 8.
- **Everything else by category,** collapsed after 5 per category with "Show N more".
- With a "Who" chip selected, every section shows only deals you qualify for.

### 3. Rows that say the deal
Files: `components/happenings/VenueDealCard.tsx`, `lib/happenings/deal-label.ts`.
- Line 1: venue and area ("Bread Meats Bread · Old Town").
- Line 2: **the offer in plain words**: the first clause of the summary, or `saving_label` plus `price_text` ("50% off burgers").
- Line 3: when and how: weekdays from `recurrence` ("Mon–Thu"), proof from `eligibility_note`/`redemption_note` ("show student ID"), and "Valid from 4 Jan" for itison vouchers (an open to-do).
- A "You qualify" badge when the selected or saved "Who" matches.
- Venues with 2 or more deals keep the expand, but the best deal's line shows without expanding.
- The outbound "Get deal" button sits on the row when there's one deal, so acting on it is one tap.

### 4. Search
- A search box above the chips filters by venue, food or deal text, on the client, over the loaded list. No new API.

### 5. Deals where people already are (no new page)
- Home's "Today's deals" strip gets a "See all student deals →" link that uses the visitor's "Who" (falling back to "See all deals").
- The season strip and `/season/...` "Locals and students pay less" bucket links to `/deals?who=…`.

### Measurement
- Existing events: `filter_used` (add `source: "chip" | "prefs"`), `card_opened` (`surface: "deals"`, add `section`), `outbound_clicked`.
- New event: `deals_search_used` with the query length only, never the text.
- Check on 31 Jan, as part of the shutdown review. The targets are directional, given the sample size:
  - Share of `/deals` visitors who open a deal: up from 29%, to 40% or more.
  - Share who click out to a venue: up from 0%, to 10% or more.
  - `/deals` visitors: up from 3% of site visitors, helped by the links in item 5 and creators' `?who=` links.

## Order and cut list
Build 28–30 Dec, live by 2 Jan.
- Order: 1 → 3 → 2 → 5 → 4.
- Cut first: search (4), then the "Best value" section (keep "On today" and the categories).

## Not doing
- No new deals backend, ranking model or data. The pipeline's value score and `todaysDeals` already exist.
- No map view; Explore has one.
