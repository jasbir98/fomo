import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  countSession,
  INSTALL_DISMISSED_AT_KEY,
  INSTALL_DISMISS_COOLDOWN_MS,
  INSTALL_SHOWN_COUNT_KEY,
  isInstallDismissedRecently,
  recordHintShown,
  shouldOfferInstallChip,
  shouldOfferInstallHint,
  type InstallHintHistory,
} from "./install-prompt";

// Minimal in-memory Storage so the storage helpers run under node.
class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}

beforeEach(() => {
  Object.assign(globalThis, { localStorage: new MemStorage(), sessionStorage: new MemStorage() });
});

const base: InstallHintHistory = {
  sessionCount: 1,
  saved: false,
  shownTotal: 0,
  shownThisSession: false,
  dismissedRecently: false,
};

test("hint: first visit without a save never shows", () => {
  assert.equal(shouldOfferInstallHint(base), false);
});

test("hint: second session alone is not enough (needs 3)", () => {
  assert.equal(shouldOfferInstallHint({ ...base, sessionCount: 2 }), false);
});

test("hint: third session shows", () => {
  assert.equal(shouldOfferInstallHint({ ...base, sessionCount: 3 }), true);
});

test("hint: a save shows even on a first session", () => {
  assert.equal(shouldOfferInstallHint({ ...base, saved: true }), true);
});

test("hint: stops after 2 shows in earlier sessions", () => {
  assert.equal(shouldOfferInstallHint({ ...base, sessionCount: 9, shownTotal: 2 }), false);
});

test("hint: a show already counted this session may repeat after a reload", () => {
  assert.equal(shouldOfferInstallHint({ ...base, sessionCount: 9, shownTotal: 2, shownThisSession: true }), true);
});

test("hint: dismissed within cooldown blocks it", () => {
  assert.equal(shouldOfferInstallHint({ ...base, sessionCount: 9, dismissedRecently: true }), false);
});

test("chip: hidden in a first session, shown from the second", () => {
  assert.equal(shouldOfferInstallChip(1, false), false);
  assert.equal(shouldOfferInstallChip(2, false), true);
});

test("chip: hidden during the dismiss cooldown", () => {
  assert.equal(shouldOfferInstallChip(5, true), false);
});

test("dismiss cooldown is 30 days", () => {
  assert.equal(INSTALL_DISMISS_COOLDOWN_MS, 30 * 24 * 60 * 60 * 1000);
  const now = Date.UTC(2026, 0, 1);
  localStorage.setItem(INSTALL_DISMISSED_AT_KEY, String(now - 29 * 86400000));
  assert.equal(isInstallDismissedRecently(now), true);
  localStorage.setItem(INSTALL_DISMISSED_AT_KEY, String(now - 31 * 86400000));
  assert.equal(isInstallDismissedRecently(now), false);
});

test("countSession counts once per tab session", () => {
  assert.equal(countSession(), 1);
  assert.equal(countSession(), 1);
  sessionStorage.clear(); // new tab, same device
  assert.equal(countSession(), 2);
});

test("recordHintShown counts once per tab session, however many mounts", () => {
  assert.equal(recordHintShown(), true);
  assert.equal(recordHintShown(), false);
  assert.equal(recordHintShown(), false);
  assert.equal(localStorage.getItem(INSTALL_SHOWN_COUNT_KEY), "1");
  sessionStorage.clear();
  assert.equal(recordHintShown(), true);
  assert.equal(localStorage.getItem(INSTALL_SHOWN_COUNT_KEY), "2");
});
