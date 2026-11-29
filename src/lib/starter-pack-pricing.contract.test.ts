/**
 * PROP-06 (TASK-BRK-142, OBS-09) contract: the Algerian wholesale/retail
 * reality — nobody prices a hardware article at 542,86 DZD. Every TTC sale
 * price in the 300-row starter pack is a cash-clean whole-dinar figure
 * (multiple of 5,00 DZD, zero centimes) and still respects the pack's own
 * declared margin band (15%..40%).
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error — @types/node is not installed (no new deps authorized).
import { readFileSync } from "node:fs";
// @ts-expect-error — see above.
import { join } from "node:path";
import { STARTER_PACK_SIZE } from "@/lib/starter-pack";

declare const process: { cwd(): string };

const CSV = readFileSync(
  join(process.cwd(), "src", "assets", "fixtures", "quincaillerie_starter_300.csv"),
  "utf8",
);
const ROWS: string[][] = CSV.split("\n")
  .slice(1)
  .filter((line: string) => line.trim() !== "")
  .map((line: string) => line.split(";"));

describe("PROP-06 cash-clean pack pricing (BRK-142)", () => {
  it("ships exactly 300 priced rows", () => {
    expect(ROWS).toHaveLength(STARTER_PACK_SIZE);
  });

  it("every TTC sale price is a whole 5-dinar figure with zero centimes", () => {
    const offending = ROWS.filter((cols) => {
      const centimes = Math.round(Number(cols[5]) * 100);
      return !Number.isFinite(centimes) || centimes % 500 !== 0;
    }).map((cols) => `${cols[0]}=${cols[5]}`);
    expect(offending).toEqual([]);
  });

  it("the margin band (15%..40%) still holds after cleansing", () => {
    const offending = ROWS.filter((cols) => {
      const purchase = Math.round(Number(cols[4]) * 100);
      const sale = Math.round(Number(cols[5]) * 100);
      const margin = (sale - purchase) / sale;
      return margin < 0.15 || margin > 0.4;
    }).map((cols) => `${cols[0]}=${cols[5]}/${cols[4]}`);
    expect(offending).toEqual([]);
  });

  it("no fractional-centime price survives anywhere in the pack", () => {
    // The pre-PROP-06 artefact: 1214,29 DZD (HT 1 020,41 + TVA 19%).
    expect(CSV).not.toContain("1214.29");
    expect(CSV).not.toContain("2571.43");
    expect(CSV).not.toContain("3529.41");
  });
});
