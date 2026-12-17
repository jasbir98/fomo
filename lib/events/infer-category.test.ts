// Run: npx tsx --test lib/events/infer-category.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { inferEventCategory } from "./infer-category";

test("names from real scraped events", () => {
  assert.equal(inferEventCategory("Winter Solstice Sound Bath Meditation", null, null), "wellness");
  assert.equal(inferEventCategory("Christmas Pop Bingo", null, null), "nightlife");
  assert.equal(inferEventCategory("Enamel Christmas Decorations Class", null, null), "arts");
  assert.equal(inferEventCategory("Family Pantomime - Puss in Boots", null, null), "family");
  assert.equal(inferEventCategory("Leith Wine Club: Christmas Wines!", null, null), "food");
  assert.equal(inferEventCategory("Carols @ 6", null, null), "music");
  assert.equal(inferEventCategory("Edinburgh Connections Christmas Networking Drinks 2026", null, null), null);
});

test("wellness wins over music for sound baths", () => {
  assert.equal(inferEventCategory("Sound Bath with live harp", null, null), "wellness");
});

test("family wins over arts for panto and kids classes", () => {
  assert.equal(inferEventCategory("Kids Pottery Workshop", null, null), "family");
  assert.equal(inferEventCategory("Panto at the Theatre", null, null), "family");
});

test("word boundaries: substrings do not match", () => {
  assert.equal(inferEventCategory("Ginger Beer Festival Tasting", null, null), "food");
  assert.equal(inferEventCategory("Gingerbread Making", null, null), null);
  assert.equal(inferEventCategory("Djembe drumming circle", null, null), null);
  assert.equal(inferEventCategory("Playing it safe talk", null, null), null);
});

test("matches on description and venue when the name is bland", () => {
  assert.equal(inferEventCategory("Thursday Night", "A stand-up set from local acts.", null), "comedy");
  assert.equal(inferEventCategory("Friday Session", null, "The Jazz Bar"), "music");
});

test("arts beats outdoors for a park-named theatre", () => {
  assert.equal(inferEventCategory("A Midsummer Night's Dream", null, "Park Theatre"), "arts");
});

test("tours, cinema, sports, outdoors", () => {
  assert.equal(inferEventCategory("Old Town Ghost Tour", null, null), "tours");
  assert.equal(inferEventCategory("Outdoor Film Screening", null, null), "cinema");
  assert.equal(inferEventCategory("Hibs vs Hearts Match Day", null, null), "sports");
  assert.equal(inferEventCategory("Morning Forage in Holyrood Park", null, null), "outdoors");
});

test("networking and dating listings are never categorised", () => {
  assert.equal(inferEventCategory("BNI TGI Edinburgh - Business Networking", "Run by a team of members.", null), null);
  assert.equal(inferEventCategory("Apero Friendly Meetups in Edinburgh", null, null), null);
  assert.equal(inferEventCategory("The Social Chapter - Book Club", null, null), "arts");
});

test("'Class of' is not arts; dram is whisky", () => {
  assert.equal(inferEventCategory("Class of '79 with Special Guests The Gimme Gimme Gimmes", null, null), null);
  assert.equal(inferEventCategory("A Dram Before Christmas With The Glenturret", null, null), "food");
});

test("returns null for empty or unmatched input", () => {
  assert.equal(inferEventCategory(null, null, null), null);
  assert.equal(inferEventCategory("", "", ""), null);
  assert.equal(inferEventCategory("Annual General Meeting", null, null), null);
});
