/**
 * PROP-05 visual-polish contracts, wave 1 (TASK-BRK-139, OBS-03): one
 * instant format everywhere (datetime.formatInstant, DSN-107), bidi-safe
 * dates, and explicitly labelled Documents filter dimensions. Static
 * source contracts — the repo pattern for UI wiring.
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

const TABLE = src("features", "documents", "DocumentTable.tsx");
const DRAWER = src("features", "documents", "DocumentDetailDrawer.tsx");
const FILTER = src("features", "documents", "DocumentFilterBar.tsx");
const STOCK = src("features", "stock", "StockMovementHistoryPane.tsx");
const STATEMENT = src("features", "customers", "CustomerStatementTable.tsx");
const UPDATE = src("features", "settings", "UpdateCenterTab.tsx");
const DATETIME = src("lib", "datetime.ts");
// PROP-03/BRK-144: dictionaries live in ./i18n/fr.ts + ./i18n/ar.ts now —
const I18N = src("lib", "i18n", "fr.ts") + src("lib", "i18n", "ar.ts");

describe("PROP-05 unified instants + labelled filters (BRK-139)", () => {
  it("screen lists share the single formatInstant source", () => {
    for (const surface of [TABLE, STOCK, STATEMENT, UPDATE]) {
      expect(surface).toContain("formatInstant(");
      expect(surface).toContain('from "@/lib/datetime"');
    }
    expect(DATETIME).toContain("export function formatInstant");
  });

  it("no divergent local instant formatter survives", () => {
    for (const surface of [TABLE, STOCK, STATEMENT]) {
      expect(surface).not.toContain("function fmtDate");
    }
    expect(TABLE).not.toContain("getFullYear");
    expect(STOCK).not.toContain("getFullYear");
    expect(STATEMENT).not.toContain("toLocaleString");
    expect(UPDATE).not.toContain("toLocaleDateString");
    expect(UPDATE).not.toContain("hourCycle");
  });

  it("dates render bidi-safe", () => {
    expect(TABLE).toContain("<bdi dir=\"ltr\">{formatInstant(row.created_at, locale)}</bdi>");
    expect(STOCK).toContain("<bdi dir=\"ltr\">{formatInstant(");
    expect(STATEMENT).toContain("<bdi dir=\"ltr\">{formatInstant(");
    expect(DRAWER).toContain("<bdi dir=\"ltr\">{formatInstant(document.created_at, locale)}</bdi>");
  });

  it("the Documents filter dimensions are explicitly labelled", () => {
    expect(FILTER).toContain("documents.filterType");
    expect(FILTER).toContain("<label");
    expect(FILTER).toContain("documents.colStatus");
    expect(I18N).toContain('"documents.filterType": "Type :"');
    expect(I18N).toContain('"documents.filterType": "النوع:"');
  });
});
