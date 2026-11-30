/**
 * PROP-03 (TASK-BRK-144) contract: the i18n monolith is split into
 * per-locale modules behind a thin barrel, and the three bloated components
 * are thinned by verbatim extraction — with zero public-API or behaviour
 * change.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error — @types/node is not installed (no new deps authorized).
import { readFileSync } from "node:fs";
// @ts-expect-error — see above.
import { join } from "node:path";
import { aboutVersionLine, t, translateBackendError } from "@/lib/i18n";
import type { I18nKey } from "@/lib/i18n";
import { ar } from "@/lib/i18n/ar";
import { fr } from "@/lib/i18n/fr";
import { computeMargin } from "@/features/catalog/CatalogModule";
import { buildPaymentWires } from "@/components/pos/modals/checkout-helpers";

declare const process: { cwd(): string };

function src(...parts: Array<string>): string {
  return readFileSync(join(process.cwd(), "src", ...parts), "utf8");
}

function lineCount(...parts: Array<string>): number {
  return src(...parts).split("\n").length;
}

describe("BRK-144 — i18n barrel preserves 100% of the public API", () => {
  it("exposes the exact original four public names", () => {
    expect(typeof t).toBe("function");
    expect(typeof aboutVersionLine).toBe("function");
    expect(typeof translateBackendError).toBe("function");
    const key: I18nKey = "app.title";
    expect(t("fr-DZ", key)).toBeTruthy();
  });

  it("barrel delegates to the per-locale modules and stays thin", () => {
    const barrel = src("lib", "i18n.ts");
    expect(barrel).toContain('from "./i18n/fr"');
    expect(barrel).toContain('from "./i18n/ar"');
    expect(barrel).toContain("export type { I18nKey }");
    expect(lineCount("lib", "i18n.ts")).toBeLessThanOrEqual(70);
  });

  it("fr.ts owns the canonical key set, ar.ts mirrors it key-for-key", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(fr).sort());
    expect(Object.keys(fr).length).toBeGreaterThan(1400);
    // Spot-check both locales resolve real catalogue entries.
    expect(t("fr-DZ", "app.title")).toBe(fr["app.title"]);
    expect(t("ar-DZ", "app.title")).toBe(ar["app.title"]);
    expect(t("fr-DZ", "cash.zeroFloatConfirm")).toContain("0,00 DZD");
  });
});

describe("BRK-144 — components thinned by verbatim extraction", () => {
  it("CatalogModule keeps its public helpers via re-export (same behaviour)", () => {
    const module = src("features", "catalog", "CatalogModule.tsx");
    expect(module).toContain('from "./catalog-helpers"');
    expect(module).not.toContain("export function computeMargin");
    expect(module).not.toContain("function compareField(");
    expect(lineCount("features", "catalog", "CatalogModule.tsx")).toBeLessThanOrEqual(1000);
    // The re-exported helper still computes identical BigInt math.
    expect(computeMargin("121500", "85000")).toEqual({
      amountCentimes: "36500",
      pct: 42.94,
    });
  });

  it("PrinterSettingsTab renders from extracted sections", () => {
    const tab = src("features", "settings", "PrinterSettingsTab.tsx");
    expect(tab).toContain('from "./printer-settings-sections"');
    expect(tab).not.toContain("function Section({");
    expect(tab).not.toContain("function RoleGroup({");
    expect(lineCount("features", "settings", "PrinterSettingsTab.tsx")).toBeLessThanOrEqual(930);
  });

  it("CheckoutModal builds wires from extracted helpers (same shapes)", () => {
    const modal = src("components", "pos", "modals", "CheckoutModal.tsx");
    expect(modal).toContain('from "./checkout-helpers"');
    expect(modal).not.toContain("function buildLineWires(");
    expect(modal).not.toContain("function ticketStrings(");
    expect(lineCount("components", "pos", "modals", "CheckoutModal.tsx")).toBeLessThanOrEqual(830);
    expect(buildPaymentWires("100", "0", "0", "0")).toEqual([
      { payment_method: "CASH", amount_centimes: "100" },
    ]);
  });
});
