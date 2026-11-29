/**
 * CI contrast gate (TASK-BRK-133 — WCAG AA, deterministic).
 *
 * Every text/background pair the UI actually renders must clear 4.5:1.
 * Ratios are computed locally (WCAG relative luminance, no dependency);
 * values mirror `tailwind.config.js` + `src/index.css` tokens, cross-checked
 * against the AUD-062 round-6 measurements (2.15 / 9.39 / 12.08 / 7.34).
 * The one known-bad pair (white on amber-500, ex-V6) is pinned as a
 * regression tripwire: it must NEVER clear AA — promoting it means the
 * palette changed and this file must be re-baselined explicitly.
 */

import { describe, expect, it } from "vitest";

function channelToLinear(value: number): number {
  const srgb = value / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = channelToLinear(parseInt(clean.slice(0, 2), 16));
  const g = channelToLinear(parseInt(clean.slice(2, 4), 16));
  const b = channelToLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

interface TextPair {
  name: string;
  fg: string;
  bg: string;
}

/** Light-mode text pairs rendered by the app (tokens verbatim). */
const LIGHT_PAIRS: TextPair[] = [
  { name: "ink-primary on canvas", fg: "#0f172a", bg: "#f8fafc" },
  { name: "ink-secondary on canvas", fg: "#334155", bg: "#f8fafc" },
  { name: "ink-muted on canvas", fg: "#64748b", bg: "#f8fafc" },
  { name: "ink-inverse on slate-950 badge", fg: "#f8fafc", bg: "#020617" },
  { name: "slate-950 on amber-500 (V6 fix)", fg: "#020617", bg: "#f59e0b" },
  { name: "slate-950 on amber-400 (sandbox)", fg: "#020617", bg: "#fbbf24" },
  { name: "white on primary-600 (primary CTA)", fg: "#ffffff", bg: "#1E6091" },
  { name: "success fg on bg", fg: "#16803c", bg: "#dcfce7" },
  { name: "warning fg on bg", fg: "#b45309", bg: "#fef3c7" },
  { name: "danger fg on bg", fg: "#c62828", bg: "#fee2e2" },
  { name: "info fg on bg", fg: "#1d4ed8", bg: "#dbeafe" },
];

/** Dark-mode text pairs rendered by the app (tokens verbatim). */
const DARK_PAIRS: TextPair[] = [
  { name: "dark ink-primary on canvas", fg: "#f1f5f9", bg: "#0b1120" },
  { name: "dark ink-secondary on canvas", fg: "#94a3b8", bg: "#0b1120" },
  { name: "dark ink-inverse badge", fg: "#0f172a", bg: "#f8fafc" },
  { name: "dark success fg on bg", fg: "#4ade80", bg: "#14321f" },
  { name: "dark warning fg on bg", fg: "#fbbf24", bg: "#3a2a0a" },
  { name: "dark danger fg on bg", fg: "#f87171", bg: "#3b1414" },
  { name: "dark info fg on bg", fg: "#60a5fa", bg: "#0f2744" },
  { name: "dark slate-950 on amber-500", fg: "#020617", bg: "#f59e0b" },
  { name: "dark slate-950 on amber-400", fg: "#020617", bg: "#fbbf24" },
];

describe("contrast gate (BRK-133, WCAG AA 4.5:1)", () => {
  for (const pair of [...LIGHT_PAIRS, ...DARK_PAIRS]) {
    it(`${pair.name} clears AA (${pair.fg} on ${pair.bg})`, () => {
      expect(contrastRatio(pair.fg, pair.bg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("white on amber-500 stays below AA (ex-V6 tripwire, never reintroduce)", () => {
    expect(contrastRatio("#ffffff", "#f59e0b")).toBeLessThan(4.5);
  });
});
