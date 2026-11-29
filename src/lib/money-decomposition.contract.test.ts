/**
 * BRK-141 decomposition contract: the six local `fmtAmount(centimes: string)`
 * twins are collapsed into money.formatMoneySafe. Static source contracts —
 * the repo pattern for UI wiring.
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

const MONEY = src("lib", "money.ts");
const SURFACES = [
  src("components", "pos", "ParkedSalesModal.tsx"),
  src("features", "customers", "CustomerDossierPane.tsx"),
  src("features", "customers", "CustomerListPane.tsx"),
  src("features", "customers", "CustomerStatementTable.tsx"),
  src("features", "documents", "DocumentDetailDrawer.tsx"),
  src("features", "documents", "DocumentTable.tsx"),
];

describe("BRK-141 fmtAmount decomposition", () => {
  it("money.ts owns the single safe formatter", () => {
    expect(MONEY).toContain("export function formatMoneySafe(");
    expect(MONEY).toContain('return "…";');
  });

  it("no local fmtAmount(centimes: string) twin survives", () => {
    for (const surface of SURFACES) {
      expect(surface).not.toContain("function fmtAmount(centimes: string");
      expect(surface).not.toContain("fmtAmount(");
    }
  });

  it("every collapsed surface imports the shared helper", () => {
    for (const surface of SURFACES) {
      expect(surface).toContain("formatMoneySafe");
      expect(surface).toContain('from "@/lib/money"');
    }
  });
});
