import { test } from "node:test";
import assert from "node:assert/strict";
import { isLowIntentFree } from "./free-any-time-rank";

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
