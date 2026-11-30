/**
 * PROP-05 wave 3 (TASK-BRK-143): OBS-05 (no false "0 produits" during the
 * first catalog read), OBS-06 (explicit confirmation before opening a cash
 * session with a 0,00 DZD float), OBS-08 (empty Alt+N chips are affordances
 * that open the pin picker on that slot). Static source contracts.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error — @types/node is not installed (no new deps authorized).
import { readFileSync } from "node:fs";
// @ts-expect-error — see above.
import { join } from "node:path";

declare const process: { cwd(): string };

function src(...parts: Array<string>): string {
  return readFileSync(join(process.cwd(), "src", ...parts), "utf8");
}

const CATALOG = src("features", "catalog", "CatalogModule.tsx");
const OPEN_MODAL = src("components", "pos", "modals", "OpenCashSessionModal.tsx");
const PALETTE = src("features", "pos", "QuickProductPalette.tsx");
const CONFIG = src("features", "pos", "QuickProductsConfigModal.tsx");
const STORE = src("stores", "quick-products-store.ts");
// PROP-03/BRK-144: dictionaries live in ./i18n/fr.ts + ./i18n/ar.ts now —
const I18N = src("lib", "i18n", "fr.ts") + src("lib", "i18n", "ar.ts");

describe("OBS-05 — catalog count never flashes a false zero (BRK-143)", () => {
  it("renders a loading label instead of 0 produits on the first read", () => {
    expect(CATALOG).toContain("loading && products.length === 0 && totalCount === null");
    expect(CATALOG).toContain('t(locale, "cat.productsLoading")');
    expect(I18N).toContain('"cat.productsLoading": "Chargement du catalogue…"');
    expect(I18N).toContain('"cat.productsLoading": "جارٍ تحميل الكتالوج…"');
  });
});

describe("OBS-06 — zero opening float demands confirmation (BRK-143)", () => {
  it("gates the confirm button on an explicit acknowledgement", () => {
    expect(OPEN_MODAL).toContain("const [zeroAcknowledged, setZeroAcknowledged]");
    expect(OPEN_MODAL).toContain("(!zeroFloat || zeroAcknowledged)");
    expect(OPEN_MODAL).toContain("type=\"checkbox\"");
    expect(OPEN_MODAL).toContain('t(locale, "cash.zeroFloatConfirm")');
  });

  it("the zero check is exact BigInt centimes, never a float compare", () => {
    expect(OPEN_MODAL).toContain('BigInt(parseMoneyToCentimes(amountText)) === 0n');
    expect(OPEN_MODAL).not.toContain("parseFloat");
  });

  it("both locales carry the confirmation sentence", () => {
    expect(I18N).toContain('"cash.zeroFloatConfirm"');
    expect(I18N).toContain("fond de caisse à 0,00 DZD");
    expect(I18N).toContain("0,00 د.ج");
  });
});

describe("OBS-08 — empty Alt+N chips open the pin picker (BRK-143)", () => {
  it("empty chips are no longer disabled dead ends", () => {
    expect(PALETTE).not.toContain("disabled={product === null}");
    expect(PALETTE).toContain("openSlotConfig(index)");
    expect(PALETTE).toContain('t(locale, "pos.pinSlot")');
  });

  it("the store exposes slot-focused opening and clears it on close", () => {
    expect(STORE).toContain("openSlotConfig: (slotIndex: number) => void;");
    expect(STORE).toContain("set({ isConfigOpen: true, configSlot: slotIndex })");
    expect(STORE).toContain("{ isConfigOpen: false, configSlot: null }");
  });

  it("the dialog opens already focused on the clicked slot", () => {
    expect(CONFIG).toContain("state.configSlot");
    expect(CONFIG).toContain("setPendingSlot(configSlot)");
  });

  it("the pin hint exists in both locales", () => {
    expect(I18N).toContain('"pos.pinSlot": "+ Épingler"');
    expect(I18N).toContain('"pos.pinSlot": "+ تثبيت"');
  });
});
