// Run: npx tsx --test lib/happenings/deals-sections.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Happening, Occurrence } from "./types";
import type { DealCardData, DealsSection } from "./feed-types";
import type { DealWhatGroup, DealWhoGroup } from "./groups";
import { buildDealSections, countDeals, matchesDealSearch, type DealSections } from "./deals-sections";
import type { RankedDealItem } from "./venue-deals";

const at = new Date("2026-10-26T12:00:00Z"); // a Monday

function card(id: string, over: Partial<Happening> = {}, what: DealWhatGroup = "food_drink", who: DealWhoGroup | null = null): DealCardData {
  const happening = {
    id,
    title: `Deal ${id}`,
    kind: "deal",
    status: "live",
    venue_name: `Venue ${id}`,
    place_id: null,
    saving_label: "30% off",
    saving_amount: null,
    priority: 50,
    eligibility: who === "students" ? "student" : "anyone",
    starts_at: null,
    ends_at: null,
    recurrence: { type: "always" },
    ...over,
  } as unknown as Happening;
  const occurrence = { happeningId: id, dayDate: "2026-10-26", startsAt: null, endsAt: null, lastDayDate: "2026-10-26", seriesEndDayDate: null, exact: false } as Occurrence;
  return { kind: "happening", happening, occurrence, what, who } as unknown as DealCardData;
}

function ids(items: RankedDealItem[]): string[] {
  return items.flatMap((i) => (i.kind === "group" ? i.offers : [i.card]).map((c) => c.happening.id));
}
function everyId(s: DealSections): string[] {
  return [...ids(s.onToday), ...ids(s.bestValue), ...s.categories.flatMap((c) => ids(c.items))];
}

const MON = { type: "weekly", days: [1] } as Happening["recurrence"];
const TUE = { type: "weekly", days: [2] } as Happening["recurrence"];

function fixture(): DealsSection {
  const singles = [
    card("mon-a", { recurrence: MON, saving_label: "50% off" }, "food_drink", "students"),
    card("mon-b", { recurrence: MON, saving_label: "2 for 1" }, "culture", "students"),
    card("tue", { recurrence: TUE }, "food_drink"),
    card("q1", { quality_score: 90 }, "culture", "students"),
    card("q2", { quality_score: 80 }, "activities"),
    card("q3", { quality_score: 70 }, "food_drink", "students"),
    ...Array.from({ length: 8 }, (_, i) => card(`f${i}`, { saving_label: "20% off" }, "food_drink")),
  ];
  const g1 = card("g1", { place_id: "p1", venue_name: "Pear Tree", recurrence: MON }, "food_drink", "students");
  const g2 = card("g2", { place_id: "p1", venue_name: "Pear Tree", quality_score: 60 }, "food_drink", "students");
  return {
    venueGroups: [{ placeId: "p1", placeName: "Pear Tree", placeImageUrl: null, district: "Old Town", offers: [g1, g2] }],
    singles,
  };
}

test("every deal appears in exactly one section", () => {
  const s = buildDealSections(fixture(), { what: null, who: null, at });
  const all = everyId(s);
  assert.equal(new Set(all).size, all.length, `duplicates in ${all.join(",")}`);
  assert.equal(all.length, 16); // 14 singles + 2 group offers: nothing dropped
});

test("On today only holds deals running today; Best value excludes them and is capped", () => {
  const s = buildDealSections(fixture(), { what: null, who: null, at });
  assert.ok(ids(s.onToday).includes("mon-a"));
  assert.ok(!ids(s.onToday).includes("tue"), "Tuesday deal is not on today");
  const today = new Set(ids(s.onToday));
  for (const id of ids(s.bestValue)) assert.ok(!today.has(id));
  const scores = ids(s.bestValue).map((id) => ({ q1: 90, q2: 80, q3: 70, g2: 60 })[id as "q1"] ?? -1);
  assert.ok(scores.every((v) => v > 0), "only scored deals");
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a), "best score first");
  assert.ok(ids(s.bestValue).length <= 8);
});

test("the Who and What chips apply to every section", () => {
  const s = buildDealSections(fixture(), { what: null, who: "students", at });
  const students = new Set(["mon-a", "mon-b", "q1", "q3", "g1", "g2"]);
  for (const id of everyId(s)) assert.ok(students.has(id), `${id} is not a student deal`);
  const food = buildDealSections(fixture(), { what: "food_drink", who: null, at });
  for (const c of food.categories) assert.equal(c.what, "food_drink");
  assert.ok(!everyId(food).includes("mon-b"), "culture deal filtered out");
});

test("search narrows by venue, title or offer text and never duplicates", () => {
  const s = buildDealSections(fixture(), { what: null, who: null, query: "pear", at });
  assert.deepEqual([...everyId(s)].sort(), ["g1", "g2"]);
  const two = buildDealSections(fixture(), { what: null, who: null, query: "2 for 1", at });
  assert.deepEqual(everyId(two), ["mon-b"]);
  assert.equal(matchesDealSearch(card("x"), "   "), true);
  assert.equal(matchesDealSearch(card("x"), "zzz"), false);
});

test("countDeals: deals and distinct places", () => {
  const s = buildDealSections(fixture(), { what: null, who: null, query: "pear", at });
  const items = [...s.onToday, ...s.bestValue, ...s.categories.flatMap((c) => c.items)];
  assert.deepEqual(countDeals(items), { deals: 2, places: 1 });
});
