/**
 * Quality-status registry invariants (TASK-DSN-118).
 *
 * Guards the About-tab verdict: score shape, gate-date shape, full
 * nine-module coverage, and at least one measured cell per module
 * (an all-unmeasured row is a registry lie).
 */

import { describe, expect, it } from "vitest";
import { QUALITY_STATUS } from "@/lib/quality-status";

describe("QUALITY_STATUS registry", () => {
  it("carries a score and a calendar gate date", () => {
    expect(QUALITY_STATUS.score).toMatch(/^\d+(\.\d+)?\/10$/);
    expect(QUALITY_STATUS.gateDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("covers the nine settings modules exactly once", () => {
    const modules = QUALITY_STATUS.modules.map((row) => row.module).sort();
    expect(modules).toEqual(
      [
        "caisse",
        "catalogue",
        "clients",
        "documents",
        "fournisseurs",
        "parametres",
        "rapports",
        "stock",
        "utilisateurs",
      ].sort(),
    );
  });

  it("marks at least one measured cell per module", () => {
    for (const row of QUALITY_STATUS.modules) {
      expect(
        row.frLight || row.frDark || row.arLight || row.arDark,
        `module ${row.module} has no measured cell`,
      ).toBe(true);
    }
  });
});
