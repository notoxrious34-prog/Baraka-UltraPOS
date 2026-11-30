/**
 * PROP-02 regression contracts (TASK-BRK-137, OBS-01/02/07): the raw UUID
 * paste field is gone from every purchase surface, replaced by the
 * searchable SupplierPicker; document actions are disabled when the
 * directory is empty; the setup checklist is mounted in the POS empty
 * state. Static source contracts — the repo pattern for UI wiring.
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

const ORDER = src("features", "purchases", "PurchaseOrderFormScreen.tsx");
const RECEIVE = src("features", "purchases", "GoodsReceiptFormScreen.tsx");
const INVOICE = src("features", "purchases", "SupplierInvoiceFormScreen.tsx");
const PAYMENT = src("features", "purchases", "RecordSupplierPaymentModal.tsx");
const PICKER = src("features", "suppliers", "SupplierPicker.tsx");
const LIST = src("features", "suppliers", "SupplierListScreen.tsx");
const DISCOVERY = src("components", "pos", "ProductDiscovery.tsx");
const CHECKLIST = src("components", "pos", "StoreSetupChecklist.tsx");
// PROP-03/BRK-144: dictionaries live in ./i18n/fr.ts + ./i18n/ar.ts now —
const I18N = src("lib", "i18n", "fr.ts") + src("lib", "i18n", "ar.ts");

describe("PROP-02 supplier picker (BRK-137)", () => {
  it("purchase forms and payment modal use the picker, never the paste field", () => {
    for (const surface of [ORDER, RECEIVE, INVOICE, PAYMENT]) {
      expect(surface).toContain("SupplierPicker");
      expect(surface).not.toContain("pasted");
      expect(surface).not.toContain("sup.idLabel");
    }
  });

  it("the picker searches debounced, shows balances, and quick-creates", () => {
    expect(PICKER).toContain("createDebouncedSearchRunner");
    expect(PICKER).toContain("delayMs: 175");
    expect(PICKER).toContain("SupplierFormModal");
    expect(PICKER).toContain("currentBalanceCentimes");
    expect(PICKER).toContain("sup.pickNone");
  });

  it("document actions are disabled with guidance when the directory is empty", () => {
    expect(LIST).toContain("directoryEmpty");
    expect(LIST).toContain("sup.needFirst");
    for (const key of ["pur.order", "pur.receive", "pur.invoice"] as const) {
      const at = LIST.indexOf(`"${key}"`);
      expect(at).toBeGreaterThan(-1);
      expect(LIST.slice(at, at + 400)).toContain("!directoryEmpty");
    }
  });

  it("the setup checklist is mounted in the POS empty-catalog branch", () => {
    expect(DISCOVERY).toContain("<StoreSetupChecklist />");
    expect(CHECKLIST).toContain("onb.stepDepot");
    expect(CHECKLIST).toContain("onb.stepSession");
    expect(CHECKLIST).toContain("isCheckoutPermitted");
    expect(CHECKLIST).toContain('setView("suppliers")');
  });

  it("new keys exist in both locales", () => {
    for (const key of [
      "sup.pickSearch",
      "sup.pickNew",
      "sup.pickNone",
      "sup.pickLead",
      "sup.needFirst",
      "onb.title",
      "onb.stepDepot",
      "onb.stepSession",
      "onb.go",
    ] as const) {
      expect(I18N).toContain(`"${key}"`);
    }
  });
});
