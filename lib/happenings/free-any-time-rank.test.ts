import { test } from "node:test";
import assert from "node:assert/strict";
import { isLowIntentFree, rankFreeAnyTime } from "./free-any-time-rank";
import type { FreeAnyTimeItem } from "@/lib/happenings/feed-types";

test("drops low-intent place categories", () => {
  assert.equal(isLowIntentFree({ name: "Dalry Cemetery", placeCategory: "cemetery" }), true);
  assert.equal(isLowIntentFree({ name: "Stockbridge Library", placeCategory: "library" }), true);
  assert.equal(isLowIntentFree({ name: "Old Parish", placeCategory: "church" }), true);
  assert.equal(isLowIntentFree({ name: "Raeburn Place", placeCategory: "Shopping Street" }), true);
  assert.equal(isLowIntentFree({ name: "Rose Street", placeCategory: "street" }), true);
});

test("drops low-intent names", () => {
  assert.equal(isLowIntentFree({ name: "Newington Cemetery" }), true);
  assert.equal(isLowIntentFree({ name: "140 Marchmont Road (J.K. Rowling blue plaque)" }), true);
  assert.equal(isLowIntentFree({ name: "James Connolly plaque, Cowgate" }), true);
  assert.equal(isLowIntentFree({ name: "Canonmills Bridge and former mill building" }), true);
  assert.equal(isLowIntentFree({ name: "Stock Bridge" }), true);
  assert.equal(isLowIntentFree({ name: "Circus Lane" }), true);
  assert.equal(isLowIntentFree({ name: "Cowgate street" }), true);
  assert.equal(isLowIntentFree({ name: "St Stephen Street" }), true);
  assert.equal(isLowIntentFree({ name: "Edinburgh Napier Professorial Lecture Series" }), true);
  assert.equal(isLowIntentFree({ name: "Edinburgh Futures Institute Free Public Lectures" }), true);
});

test("drops lectures and public talks by description", () => {
  assert.equal(
    isLowIntentFree({
      name: "Beth Simone Noveck: Civic University",
      description: "Free public conversation at Edinburgh Futures Institute with Beth Simone Noveck",
    }),
    true
  );
});

test("drops niche entitlements and group-only tours", () => {
  assert.equal(isLowIntentFree({ name: "Edinburgh Trams Free Travel Over 60s" }), true);
  assert.equal(isLowIntentFree({ name: "Filmhouse Free Carer Ticket" }), true);
  assert.equal(isLowIntentFree({ name: "Free Greyfriars Kirkyard tour for local groups" }), true);
  assert.equal(isLowIntentFree({ name: "National Galleries Free Entry for Under-18s" }), true);
});

test("keeps parks, walks, viewpoints, museums, markets, free tours and broadly useful free things", () => {
  for (const name of [
    "Bruntsfield Links",
    "Blackford Hill",
    "Dean Village & Water of Leith Walkway",
    "Warriston Path",
    "Union Canal towpath",
    "Grassmarket square and Covenanters' monument",
    "Grassmarket Historic Trail",
    "Edinburgh Farmers' Market",
    "Talbot Rice Gallery",
    "National Museum of Scotland Free Entry",
    "Edinburgh Free Walking Tour of the Old Town",
    "Free Bus Travel for Under-22s in Scotland",
  ]) {
    assert.equal(isLowIntentFree({ name }), false, name);
  }
  assert.equal(isLowIntentFree({ name: "Portobello Beach", placeCategory: "beach" }), false);
});

test("isLowIntentFree keeps landmark churches and kirkyards, still drops group-only tours", () => {
  assert.equal(isLowIntentFree({ name: "St Giles' Cathedral", placeCategory: "church" }), false);
  assert.equal(isLowIntentFree({ name: "Greyfriars Kirkyard", placeCategory: "cemetery" }), false);
  assert.equal(isLowIntentFree({ name: "Old Calton Burial Ground", placeCategory: "cemetery" }), false);
  assert.equal(isLowIntentFree({ name: "Free Greyfriars Kirkyard tour for local groups" }), true);
  assert.equal(isLowIntentFree({ name: "Newington Cemetery", placeCategory: "cemetery" }), true);
});

function row(name: string, typeLabel: string | null, category: FreeAnyTimeItem["category"] = null, description: string | null = null): FreeAnyTimeItem {
  return { kind: "place", id: name, name, description, imageUrl: null, locationLine: null, category, district: null, typeLabel };
}

test("rankFreeAnyTime leads with headline museums, galleries, parks and walks", () => {
  const ranked = rankFreeAnyTime([
    row("Free Bus Travel for Under-22s in Scotland", "Other", "other"),
    row("Pub Quiz & Karaoke at a&o Edinburgh", "Nightlife", "nightlife"),
    row("Free glass of prosecco at Slug and Lettuce", "Food & drink", "food"),
    row("Edinburgh Farmers' Market", "Market"),
    row("National Museum of Scotland Free Entry", "Museum", "museum"),
    row("Inverleith Park", "Park"),
    row("Edinburgh Free Walking Tour of the Old Town", "Tours", "tours", "A two-hour, pay-what-you-think-it's-worth Old Town walking tour"),
    row("Portobello Beach and Promenade", "Viewpoint"),
  ]);
  const names = ranked.map((r) => r.name);
  // Headline free things come before the travel pass, the drinks promo and the market.
  assert.deepEqual(names.slice(0, 3), ["National Museum of Scotland Free Entry", "Inverleith Park", "Portobello Beach and Promenade"]);
  assert.ok(names.indexOf("Free glass of prosecco at Slug and Lettuce") > names.indexOf("Edinburgh Farmers' Market"));
  assert.ok(names.indexOf("Pub Quiz & Karaoke at a&o Edinburgh") > names.indexOf("Edinburgh Farmers' Market"));
  assert.ok(names.indexOf("Free Bus Travel for Under-22s in Scotland") > names.indexOf("Edinburgh Farmers' Market"));
  // Tip-based tour keeps its existing penalty: below everything genuinely free.
  assert.equal(names.at(-1), "Edinburgh Free Walking Tour of the Old Town");
});

test("rankFreeAnyTime keeps input order inside a tier and drops one-off dated rows", () => {
  const ranked = rankFreeAnyTime([
    row("Blackford Hill", "Viewpoint"),
    row("Dean Village & Water of Leith Walkway", "Viewpoint"),
    row("Festival talk 12 August", "Other"),
  ]);
  assert.deepEqual(ranked.map((r) => r.name), ["Blackford Hill", "Dean Village & Water of Leith Walkway"]);
});
