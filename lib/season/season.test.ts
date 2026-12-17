// Run: npx tsx --test lib/season/*.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeMoment, momentBySlug, nextMoment } from "./active";
import { bucketFor, matchesMoment, seasonSections } from "./match";
import type { FeedCardData } from "../happenings/feed-types";

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const slug = (iso: string) => activeMoment(d(iso))?.slug ?? null;

function ev(over: Record<string, unknown>): FeedCardData {
  return {
    kind: "event",
    event: {
      id: String(over.id ?? over.name),
      provider: "x",
      provider_event_id: "x",
      name: "x",
      description: null,
      category: null,
      image_url: null,
      ticket_url: null,
      starts_at: "2026-12-19T19:00:00+00:00",
      ends_at: null,
      is_free: null,
      price_from: null,
      ...over,
    },
  } as unknown as FeedCardData;
}

function hap(over: Record<string, unknown>): FeedCardData {
  const h = {
    id: String(over.id ?? over.title),
    title: "x",
    summary: null,
    kind: "activity",
    category: null,
    editorial_tag: null,
    saving_label: null,
    saving_amount: null,
    is_free: null,
    eligibility: "anyone",
    starts_at: null,
    ends_at: null,
    recurrence: { type: "always" },
    status: "live",
    price_text: null,
    ...over,
  };
  return { kind: "happening", happening: h, occurrence: {} } as unknown as FeedCardData;
}

const christmas = momentBySlug("christmas-2026")!;
const hogmanay = momentBySlug("hogmanay-2026")!;
const skint = momentBySlug("skint-january-2027")!;
const NOW = d("2026-12-17");

test("activeMoment across the calendar", () => {
  assert.equal(slug("2026-11-23"), null);
  assert.equal(slug("2026-11-24"), "christmas-2026");
  assert.equal(slug("2026-12-17"), "christmas-2026");
  assert.equal(slug("2026-12-26"), "christmas-2026"); // both active, Christmas ends first
  assert.equal(slug("2026-12-27"), "hogmanay-2026");
  assert.equal(slug("2027-01-01"), "hogmanay-2026");
  assert.equal(slug("2027-01-02"), "skint-january-2027");
  assert.equal(slug("2027-01-10"), "skint-january-2027");
  assert.equal(slug("2027-01-20"), "burns-night-2027"); // beats Skint January
  assert.equal(slug("2027-01-26"), "skint-january-2027");
  assert.equal(slug("2027-02-02"), "lunar-new-year-2027"); // both ahead; lunar starts soonest
  assert.equal(slug("2027-02-07"), "lunar-new-year-2027");
  assert.equal(slug("2027-02-09"), "pancake-day-2027");
  assert.equal(slug("2027-02-10"), "valentines-2027");
  assert.equal(slug("2027-03-05"), "mothers-day-2027");
  assert.equal(slug("2027-03-10"), "st-patricks-2027");
  assert.equal(slug("2027-03-30"), "easter-2027");
  assert.equal(slug("2027-04-06"), null);
});

test("momentBySlug and nextMoment", () => {
  assert.equal(momentBySlug("nope"), null);
  assert.equal(momentBySlug("easter-2027")?.name, "Easter 2027");
  assert.equal(nextMoment(NOW)?.slug, "hogmanay-2026");
  assert.equal(nextMoment(d("2027-04-10")), null);
});

test("keyword false positives are excluded", () => {
  const photo = ev({ name: "Natural Light Portrait Photography", description: "Learn to use natural light in portraits." });
  const outlander = ev({ name: "Outlander Filming Locations Day Tour from Edinburgh", description: "Includes a Christmas market stop." });
  const party = ev({ name: "Christmas Party Bookings - Buzz Bingo" });
  const office = ev({ name: "Festive Friday Office Party!" });
  const net = ev({ name: "Christmas networking breakfast" });
  const summer = ev({ name: "Summer Christmas in July night" });
  for (const c of [photo, outlander, party, office, net, summer]) {
    assert.equal(matchesMoment(c, christmas, NOW), false);
  }
  assert.equal(matchesMoment(ev({ name: "Christmas Carol Service" }), christmas, NOW), true);
  assert.equal(matchesMoment(ev({ name: "Photography class: natural light" }), christmas, NOW), false);
});

test("loose words in a long description alone do not match", () => {
  const sermon = ev({ name: "Evening talk", description: "As we approach the festive season we will discuss..." });
  assert.equal(matchesMoment(sermon, christmas, NOW), false);
  const santa = ev({ name: "Family morning", description: "Meet Santa in his grotto." });
  assert.equal(matchesMoment(santa, christmas, NOW), true);
});

test("date window applies to dated cards", () => {
  const before = ev({ name: "Christmas Fair", starts_at: "2026-12-10T10:00:00+00:00" });
  const after = ev({ name: "Christmas Fair", starts_at: "2026-12-28T10:00:00+00:00" });
  const spans = ev({ name: "Christmas Market", starts_at: "2026-11-14T00:00:00+00:00", ends_at: "2027-01-03T23:59:59+00:00" });
  assert.equal(matchesMoment(before, christmas, NOW), false);
  assert.equal(matchesMoment(after, christmas, NOW), false);
  assert.equal(matchesMoment(spans, christmas, NOW), true);
  // A market ending 3 Jan has no Hogmanay keyword.
  assert.equal(matchesMoment(spans, hogmanay, d("2026-12-27")), false);
});

test("always-on cards match on keywords, recurring on window", () => {
  assert.equal(matchesMoment(hap({ title: "Christmas lights trail", recurrence: { type: "always" } }), christmas, NOW), true);
  assert.equal(matchesMoment(hap({ title: "Pub quiz", recurrence: { type: "always" } }), christmas, NOW), false);
  const weeklyOver = hap({ title: "Christmas craft club", recurrence: { type: "weekly", days: [1], until: "2026-12-01" } });
  assert.equal(matchesMoment(weeklyOver, christmas, NOW), false);
  const weekly = hap({ title: "Christmas craft club", recurrence: { type: "weekly", days: [1] } });
  assert.equal(matchesMoment(weekly, christmas, NOW), true);
});

test("includeIds and excludeIds override", () => {
  const m = { ...christmas, includeIds: ["a"], excludeIds: ["b"] };
  assert.equal(matchesMoment(ev({ id: "a", name: "Mystery night" }), m, NOW), true);
  assert.equal(matchesMoment(ev({ id: "b", name: "Christmas Carol Service" }), m, NOW), false);
});

test("skint january is price based", () => {
  const n = d("2027-01-05");
  const dt = "2027-01-12T19:00:00+00:00";
  assert.equal(matchesMoment(ev({ name: "Comedy", starts_at: dt, is_free: true }), skint, n), true);
  assert.equal(matchesMoment(ev({ name: "Comedy", starts_at: dt, price_from: 5 }), skint, n), true);
  assert.equal(matchesMoment(ev({ name: "Comedy", starts_at: dt, price_from: 5.5 }), skint, n), false);
  assert.equal(matchesMoment(ev({ name: "Comedy", starts_at: dt }), skint, n), false); // unpriced
  assert.equal(matchesMoment(hap({ title: "Student night", eligibility: "student" }), skint, n), true);
  assert.equal(matchesMoment(hap({ title: "Under 26 night", eligibility: "under_26" }), skint, n), true);
  assert.equal(matchesMoment(hap({ title: "Resident perk", eligibility: "local_resident", price_text: "£20" }), skint, n), false);
});

test("hogmanay keywords", () => {
  const n = d("2026-12-27");
  const day = "2026-12-31T20:00:00+00:00";
  for (const name of ["Hogmanay Party", "NYE at the Volley", "New Year's Eve Party", "Torchlight Procession", "First Footin' Walk", "Loony Dook", "Sprogmanay", "Ceilidh countdown"]) {
    assert.equal(matchesMoment(ev({ name, starts_at: day }), hogmanay, n), true, name);
  }
  assert.equal(matchesMoment(ev({ name: "Old Skool Bingo NYE Liverpool", starts_at: day }), hogmanay, n), false);
  assert.equal(matchesMoment(ev({ name: "Hogmanay Party", starts_at: "2026-12-30T20:00:00+00:00" }), christmas, n), false);
});

test("bucketFor and its precedence", () => {
  assert.equal(bucketFor(ev({ name: "Carol Concert", price_from: 40 })), "carols"); // carols beat price
  assert.equal(bucketFor(ev({ name: "A Christmas Carol", price_from: 40 })), "big"); // the play is not a carol service
  assert.equal(bucketFor(ev({ name: "Skate", is_free: true })), "free");
  assert.equal(bucketFor(ev({ name: "Skate", price_from: 0 })), "free");
  assert.equal(bucketFor(ev({ name: "Skate", price_from: 8.5 })), "under10");
  assert.equal(bucketFor(ev({ name: "Show", price_from: 18 })), "mid");
  assert.equal(bucketFor(ev({ name: "Gala", price_from: 79 })), "big");
  assert.equal(bucketFor(ev({ name: "Mystery" })), "unpriced");
  assert.equal(
    bucketFor(hap({ title: "Student rides", eligibility: "student", saving_label: "20% off" })),
    "locals",
  );
  // Restricted eligibility without a saving is not "locals".
  assert.equal(bucketFor(hap({ title: "Members night", eligibility: "student" })), "unpriced");
  assert.equal(bucketFor(hap({ title: "EH rides", eligibility: "local_resident", saving_label: "20% off", price_text: "£10" })), "under10");
  assert.equal(bucketFor(hap({ title: "Pantomime", price_text: "From £22" })), "mid");
});

test("unpriced never lands in free or under10", () => {
  const cards = [ev({ name: "Christmas Mystery A" }), ev({ name: "Christmas Mystery B", price_from: null, is_free: null })];
  const r = seasonSections(cards, christmas, NOW);
  assert.deepEqual(r.buckets.map((b) => b.key), ["unpriced"]);
});

test("seasonSections dedupes, sorts and counts", () => {
  const cards = [
    ev({ id: "1", name: "Christmas Market", price_from: 6 }),
    ev({ id: "1", name: "Christmas Market", price_from: 6 }), // same id
    ev({ id: "2", name: "Christmas  Market!", price_from: 6 }), // same title + date
    ev({ id: "3", name: "Christmas Skate", price_from: 3, starts_at: "2026-12-20T10:00:00+00:00" }),
    ev({ id: "4", name: "Christmas Fireworks", is_free: true, starts_at: "2026-12-22T10:00:00+00:00" }),
    ev({ id: "5", name: "Christmas Gala", price_from: 90 }),
    ev({ id: "6", name: "Pub Quiz", is_free: true }),
  ];
  const r = seasonSections(cards, christmas, NOW);
  assert.equal(r.total, 4);
  assert.deepEqual(r.buckets.map((b) => [b.key, b.count]), [["free", 1], ["under10", 2], ["big", 1]]);
  const u10 = r.buckets.find((b) => b.key === "under10")!;
  assert.deepEqual(u10.entries.map((e) => e.id), ["3", "1"]); // £3 before £6
});
