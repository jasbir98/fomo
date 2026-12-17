/**
 * PWA install plumbing, shared by InstallHint, InstallSheet, AppHeader and the
 * profile page. Safe to import anywhere: nothing here touches `window` until
 * `initInstallCapture()` runs (client only), and the server snapshot is a
 * constant, so it can sit behind useSyncExternalStore (see useInstallState).
 *
 * Why a module and not a component: Chrome fires `beforeinstallprompt` once,
 * shortly after load, and it's gone if nobody was listening. InstallCapture
 * (rendered from app/layout.tsx) imports this file, which attaches the
 * listener as the chunk evaluates, before AppShell or any page has mounted.
 */
import { track } from "@/lib/analytics/track";

export type InstallPlatform = "android" | "ios" | "ios-other-browser" | "in-app" | "desktop" | null;

export interface InstallState {
  /** null until the client has looked (and always null on the server). */
  platform: InstallPlatform;
  /** A native install prompt is stashed and `promptInstall()` will show it. */
  canPrompt: boolean;
  /** Running as an installed app (standalone display mode), or just installed. */
  installed: boolean;
}

/** Not yet in lib.dom.d.ts. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

/** Stable reference: useSyncExternalStore needs the same object every call. */
export const SERVER_INSTALL_STATE: InstallState = { platform: null, canPrompt: false, installed: false };

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let justInstalled = false;
let started = false;
let snapshot: InstallState = SERVER_INSTALL_STATE;
const listeners = new Set<() => void>();

function isStandalone(): boolean {
  try {
    return (
      window.matchMedia?.("(display-mode: standalone)").matches === true ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

function detectPlatform(): InstallPlatform {
  const ua = navigator.userAgent;
  // In-app browsers first: they can't install anything, whatever the OS.
  if (/Instagram|FBAN|FBAV|TikTok|musical_ly|Snapchat/i.test(ua)) return "in-app";
  // iPadOS 13+ reports as a Mac; touch points give it away.
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS) {
    // Chrome/Firefox/Edge/Opera on iOS all ride WebKit but can't add to Home Screen.
    return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "ios-other-browser" : "ios";
  }
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function compute(): InstallState {
  const next: InstallState = {
    platform: detectPlatform(),
    canPrompt: deferredPrompt !== null,
    installed: justInstalled || isStandalone(),
  };
  const prev = snapshot;
  return prev.platform === next.platform && prev.canPrompt === next.canPrompt && prev.installed === next.installed
    ? prev
    : next;
}

function emit() {
  const next = compute();
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((l) => l());
}

/** Idempotent. Attaches the window listeners once; no-op on the server. */
export function initInstallCapture(): void {
  if (typeof window === "undefined" || started) return;
  started = true;

  window.addEventListener("beforeinstallprompt", (e) => {
    // Suppress the mini-infobar; we offer the prompt from our own UI.
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    justInstalled = true;
    emit();
  });
  try {
    window.matchMedia?.("(display-mode: standalone)").addEventListener?.("change", emit);
  } catch {
    // Old Safari: no MediaQueryList.addEventListener. Standalone is read at load anyway.
  }

  snapshot = compute();
}

export function getInstallState(): InstallState {
  if (typeof window === "undefined") return SERVER_INSTALL_STATE;
  initInstallCapture();
  return snapshot;
}

export function subscribeInstall(cb: () => void): () => void {
  initInstallCapture();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Shows the browser's own install dialog. Must be called from a click handler
 * (the browser requires a user gesture). The event is one-shot, so it's spent
 * whatever the outcome.
 */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = deferredPrompt;
  if (!event) return "unavailable";
  deferredPrompt = null;
  emit();
  const platform = snapshot.platform ?? "unknown";
  track("install_prompted", { platform });
  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === "accepted") track("install_accepted", { platform });
    return choice.outcome;
  } catch {
    // Prompt already consumed, or dismissed via OS chrome.
    return "dismissed";
  }
}

/* ---------- Nag rules shared by InstallHint and the AppHeader "Get the app" chip ---------- */

const DAY_MS = 24 * 60 * 60 * 1000;

export const INSTALL_DISMISSED_AT_KEY = "fomo:install-dismissed-at";
export const INSTALL_SHOWN_COUNT_KEY = "fomo:install-shown-count";
/** sessionStorage flag: this tab session already counted a hint show. */
const INSTALL_SHOWN_SESSION_KEY = "fomo:install-shown-session";
/** Browser sessions seen on this device (localStorage), bumped once per tab session. */
export const SESSION_COUNT_KEY = "fomo:session-count";
const SESSION_COUNTED_KEY = "fomo:session-counted";
/** Fired in this tab when the hint is dismissed or spent, so the header chip re-reads storage. */
export const INSTALL_DISMISSED_EVENT = "fomo:install-dismissed";

/** Hint shows across all sessions, ever. One show per tab session counts. */
export const INSTALL_HINT_MAX_SHOWS = 2;
/** Sessions before the hint can appear without the visitor having saved something. */
export const INSTALL_HINT_MIN_SESSIONS = 3;
/** Sessions before the header chip appears at all: a first session never sees it. */
export const INSTALL_CHIP_MIN_SESSIONS = 2;
/** After a dismiss (or an install press), hint and chip both stay away this long. */
export const INSTALL_DISMISS_COOLDOWN_MS = 30 * DAY_MS;

export function readStoredInt(key: string): number {
  try {
    const n = parseInt(localStorage.getItem(key) ?? "0", 10);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function readStoredStr(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStoredStr(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private window / blocked storage: worst case we ask again next visit.
  }
}

/** Counts this browser session once (sessionStorage survives reloads, not a new tab or a later visit) and returns the running total. Idempotent: InstallHint and AppHeader both call it. */
export function countSession(): number {
  try {
    if (sessionStorage.getItem(SESSION_COUNTED_KEY) === "1") return readStoredInt(SESSION_COUNT_KEY);
    const next = readStoredInt(SESSION_COUNT_KEY) + 1;
    localStorage.setItem(SESSION_COUNT_KEY, String(next));
    sessionStorage.setItem(SESSION_COUNTED_KEY, "1");
    return next;
  } catch {
    // Blocked storage: treat as a first visit, so the hint waits for a save.
    return 1;
  }
}

/** Dismissed (or install-pressed) within the cooldown. */
export function isInstallDismissedRecently(now: number = Date.now()): boolean {
  const at = readStoredStr(INSTALL_DISMISSED_AT_KEY);
  return at !== null && now - Number(at) < INSTALL_DISMISS_COOLDOWN_MS;
}

/** Records a dismiss, or an install press (which spends the hint too), and tells mounted listeners. */
export function markInstallDismissed(now: number = Date.now()): void {
  writeStoredStr(INSTALL_DISMISSED_AT_KEY, String(now));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(INSTALL_DISMISSED_EVENT));
}

/** Whether this tab session has already counted a hint show. */
export function hintShownThisSession(): boolean {
  try {
    return sessionStorage.getItem(INSTALL_SHOWN_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

/** Counts one hint show per tab session. Returns true only for the call that counted it. */
export function recordHintShown(): boolean {
  if (hintShownThisSession()) return false;
  try {
    sessionStorage.setItem(INSTALL_SHOWN_SESSION_KEY, "1");
  } catch {
    // Blocked sessionStorage: still count it once for this mount.
  }
  writeStoredStr(INSTALL_SHOWN_COUNT_KEY, String(readStoredInt(INSTALL_SHOWN_COUNT_KEY) + 1));
  return true;
}

/** Pure: may the header "Get the app" chip show? Hidden in a first session and during the dismiss cooldown. */
export function shouldOfferInstallChip(sessionCount: number, dismissedRecently: boolean): boolean {
  return sessionCount >= INSTALL_CHIP_MIN_SESSIONS && !dismissedRecently;
}

export interface InstallHintHistory {
  sessionCount: number;
  /** Saved something on this device or account. */
  saved: boolean;
  /** Stored hint show count (sessions, not mounts). */
  shownTotal: number;
  shownThisSession: boolean;
  dismissedRecently: boolean;
}

/** Pure: the storage-backed half of the hint gate. Live page state (platform, consent, engagement, route) is checked by the component. */
export function shouldOfferInstallHint(h: InstallHintHistory): boolean {
  if (h.dismissedRecently) return false;
  // A show already counted this session may repeat after a reload; a new session stops at the cap.
  if (h.shownTotal >= INSTALL_HINT_MAX_SHOWS && !h.shownThisSession) return false;
  return h.saved || h.sessionCount >= INSTALL_HINT_MIN_SESSIONS;
}

// Attach as soon as the chunk evaluates (client only), before any component mounts.
initInstallCapture();
