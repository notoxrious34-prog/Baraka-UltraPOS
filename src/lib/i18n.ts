/**
 * Minimal typed bilingual dictionary (fr-DZ default, ar-DZ).
 * Both locales share identical keys, enforced by the type system.
 *
 * PROP-03 / TASK-BRK-144: this module is now a thin barrel. The catalogues
 * live in ./i18n/fr.ts and ./i18n/ar.ts; every public export and type is
 * preserved verbatim so no importing file changes.
 */
import type { Locale } from "@/types/pos";
import { fr, frErrors } from "./i18n/fr";
import type { I18nKey } from "./i18n/fr";
import { ar, arErrors } from "./i18n/ar";

export type { I18nKey };

const dictionaries: Record<Locale, Record<I18nKey, string>> = {
  "fr-DZ": { ...fr },
  "ar-DZ": ar,
};

/** Translate a UI key for the active locale. */
export function t(locale: Locale, key: I18nKey): string {
  return dictionaries[locale][key];
}

/**
 * About-screen version line (TASK-BRK-138 / PROP-04). The version is
 * injected at build time from package.json (`__APP_VERSION__`) — never
 * hardcoded here again. Falls back to a dev marker when the define is
 * absent (e.g. a test runner ignoring vite.config.ts).
 */
export function aboutVersionLine(locale: Locale): string {
  const injected: unknown =
    typeof __APP_VERSION__ === "string" && __APP_VERSION__ !== ""
      ? __APP_VERSION__
      : "0.0.0-dev";
  return t(locale, "about.version").replace("{version}", String(injected));
}

/**
 * Translate a backend wire error code. Handles `ACCOUNT_LOCKED:<secs>`.
 * Unknown codes fall back to INTERNAL_ERROR (never leaks raw text).
 */
export function translateBackendError(raw: unknown, locale: Locale): string {
  const table = locale === "ar-DZ" ? arErrors : frErrors;
  const fallback = table["INTERNAL_ERROR"] ?? "Error";
  if (typeof raw !== "string") {
    return fallback;
  }
  const code = raw.trim();
  if (code.startsWith("ACCOUNT_LOCKED:")) {
    const seconds = code.slice("ACCOUNT_LOCKED:".length).trim();
    const template = table["ACCOUNT_LOCKED"] ?? fallback;
    return template.replace("{seconds}", seconds === "" ? "…" : seconds);
  }
  return table[code] ?? fallback;
}
