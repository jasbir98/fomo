import { test } from "node:test";
import assert from "node:assert/strict";
import { dealCardTitle, dealGroupSubtitle, dealSubtitle, stripVenuePrefix, type DealLabelFields } from "@/lib/happenings/deal-label";

function deal(over: Partial<DealLabelFields>): DealLabelFields {
  return {
    title: "Deal",
    venue_name: null,
    saving_label: null,
    saving_amount: null,
    currency: "GBP",
    is_free: false,
    eligibility: "anyone",
    ...over,
  };
}

test("stripVenuePrefix drops the venue run but never the whole text", () => {
  assert.equal(stripVenuePrefix("ASK Italian 30% Off Food", "ASK Italian Edinburgh"), "30% Off Food");
  assert.equal(stripVenuePrefix("Bar 50", "Bar 50"), "Bar 50");
  assert.equal(stripVenuePrefix("20% off", "Camera Obscura"), "20% off");
});

test("dealSubtitle: offer in plain words, venue stripped, who appended", () => {
  assert.equal(dealSubtitle(deal({ venue_name: "Zizzi", saving_label: "30% Off Food", eligibility: "student" })), "30% off food · Students");
  assert.equal(dealSubtitle(deal({ saving_label: "20% off", eligibility: "local_resident" })), "20% off · EH residents");
  assert.equal(dealSubtitle(deal({ saving_label: "10% discount on your first music lesson", eligibility: "local_resident" })), "10% off · EH residents");
  assert.equal(dealSubtitle(deal({ saving_label: "20%", eligibility: "student" })), "20% off · Students");
  assert.equal(dealSubtitle(deal({ saving_label: "Save up to 57%" })), "Up to 57% off");
  assert.equal(dealSubtitle(deal({ saving_label: "£20.00" })), "£20");
});

test("dealSubtitle: long clause falls back to the short badge; no repeated who", () => {
  assert.equal(
    dealSubtitle(deal({ saving_label: "One free child ticket with each full-paying adult", eligibility: "local_resident" })),
    "Kids free · EH residents"
  );
  assert.equal(dealSubtitle(deal({ saving_label: "10% Student Discount", eligibility: "student" })), "10% off · Students");
});

test("dealSubtitle: no saving data uses the title minus venue, else who, else null", () => {
  assert.equal(dealSubtitle(deal({ title: "Bar 50 Pizza for 2", venue_name: "Bar 50" })), "Pizza for 2");
  assert.equal(dealSubtitle(deal({ title: "Giants", venue_name: "Giants", eligibility: "over_60" })), "Over 60");
  assert.equal(dealSubtitle(deal({ title: "X", venue_name: "X" })), null);
});

test("dealGroupSubtitle: best offer, 'Up to' when offers differ, no badge echo", () => {
  const a = deal({ saving_label: "30% Off Food", saving_amount: 30 });
  const b = deal({ saving_label: "15% off drinks", saving_amount: 15 });
  assert.equal(dealGroupSubtitle([a, b]), "Up to 30% off");
  const c = deal({ saving_label: "20% off", eligibility: "local_resident" });
  const d = deal({ saving_label: "One free child ticket with each full-paying adult", eligibility: "local_resident" });
  assert.equal(dealGroupSubtitle([c, d]), "Up to 20% off · EH residents");
  assert.equal(dealGroupSubtitle([c, c]), "20% off · EH residents");
  assert.ok(!/deals/.test(dealGroupSubtitle([a, b]) ?? ""));
});

test("dealCardTitle prefers venue, then group fallback, then deal title", () => {
  assert.equal(dealCardTitle({ title: "T", venue_name: "V" }), "V");
  assert.equal(dealCardTitle({ title: "T", venue_name: null }, "P"), "P");
  assert.equal(dealCardTitle({ title: "T", venue_name: null }), "T");
});

test("venue-less deals: venue taken from 'at <venue>', subtitle never echoes the title", () => {
  const h = deal({ title: "EH Residents 20% off at 1802 Lounge & Grill", saving_label: "20% off food and drink", eligibility: "local_resident" });
  assert.equal(dealCardTitle(h), "1802 Lounge & Grill");
  assert.equal(dealSubtitle(h), "20% off food and drink · EH residents");
  const r = deal({ title: "Resident Day: Silver Sunday", eligibility: "local_resident" });
  assert.equal(dealCardTitle(r), "Resident Day: Silver Sunday");
  assert.equal(dealSubtitle(r), "EH residents");
});

// --- /deals row copy -------------------------------------------------------
import { dealOfferLine, dealWhenHowLine, weekdaysLabel, type DealOfferFields } from "@/lib/happenings/deal-label";

function offer(over: Partial<DealOfferFields>): DealOfferFields {
  return { ...deal({}), summary: null, price_text: null, ...over };
}

const NOW = new Date("2026-12-28T12:00:00Z");

test("dealOfferLine: student 50% off names what it covers, without the venue or weekday", () => {
  const h = offer({
    title: "Bread Meats Bread Monday Madness 50% off",
    venue_name: "Bread Meats Bread",
    saving_label: "50% off",
    summary: "50% off selected meals at Bread Meats Bread every Monday for students.",
    eligibility: "student",
  });
  assert.equal(dealOfferLine(h), "50% off selected meals");
});

test("dealOfferLine: 2 for 1 keeps its 'on' object", () => {
  const h = offer({
    venue_name: "The Pear Tree",
    saving_label: "2 for 1",
    summary: "Students who flash their uni ID at The Pear Tree get 2 for 1 on all mains from Monday to Thursday.",
  });
  assert.equal(dealOfferLine(h), "2 for 1 on all mains");
});

test("dealOfferLine: voucher shows its own title and price, not the percentage", () => {
  const h = offer({
    title: "The Blackbird 3 small plates for two",
    venue_name: "The Blackbird",
    saving_label: "Save up to 55%",
    price_text: "£19",
  });
  assert.equal(dealOfferLine(h), "3 small plates for two · £19");
});

test("dealOfferLine: only a saving_label; price already in the title isn't repeated; nothing -> null", () => {
  assert.equal(dealOfferLine(offer({ venue_name: "Vue", saving_label: "20% off food and drink" })), "20% off food and drink");
  assert.equal(
    dealOfferLine(offer({ title: "Royal Durbar £30 voucher for £19", venue_name: "Royal Durbar", saving_label: "Save up to 37%", price_text: "£19" })),
    "£30 voucher for £19"
  );
  assert.equal(dealOfferLine(offer({ title: "Vue", venue_name: "Vue" })), null);
});

test("weekdaysLabel: ranges, singles, lists", () => {
  assert.equal(weekdaysLabel([1, 2, 3, 4]), "Mon–Thu");
  assert.equal(weekdaysLabel([1]), "Mondays");
  assert.equal(weekdaysLabel([1, 3]), "Mon, Wed");
  assert.equal(weekdaysLabel([1, 2, 3, 4, 5, 6, 0]), "Every day");
  assert.equal(weekdaysLabel([0, 1, 2]), "Mon, Tue, Sun");
  assert.equal(weekdaysLabel([]), null);
});

test("dealWhenHowLine: student Mon–Thu with ID proof", () => {
  const line = dealWhenHowLine(
    { recurrence: { type: "weekly", days: [1, 2, 3, 4] }, eligibility_note: "when you flash your uni ID", redemption_note: null, starts_at: null },
    NOW
  );
  assert.equal(line, "Mon–Thu · Flash your uni ID");
  const long = dealWhenHowLine(
    { recurrence: { type: "weekly", days: [1] }, eligibility_note: "Bring a valid matriculation card or student ID to the till when ordering", redemption_note: null, starts_at: null },
    NOW
  );
  assert.equal(long, "Mondays · Show student ID");
});

test("dealWhenHowLine: itison voucher valid from a future date; past start is silent", () => {
  const base = { recurrence: { type: "once" as const }, eligibility_note: null, redemption_note: "Online bookings only; book by Wed 24 Mar 2027" };
  assert.equal(dealWhenHowLine({ ...base, starts_at: "2027-01-02T00:00:00+00:00" }, NOW), "Online bookings only · Valid from 2 Jan");
  assert.equal(dealWhenHowLine({ ...base, starts_at: "2026-12-01T00:00:00+00:00" }, NOW), "Online bookings only");
});

test("dealWhenHowLine: a deal with nothing to say gives null", () => {
  assert.equal(dealWhenHowLine({ recurrence: { type: "always" }, eligibility_note: null, redemption_note: null, starts_at: null }, NOW), null);
});

test("dealOfferLine: '50% Student Discount off Pizzas' doesn't say off twice", () => {
  assert.equal(dealOfferLine(offer({ title: "Papajohns 50% Off Pizzas for Students", saving_label: "50% Student Discount off Pizzas" })), "50% off pizzas");
});
