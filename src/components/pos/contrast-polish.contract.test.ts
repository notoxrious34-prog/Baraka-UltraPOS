/**
 * PROP-05 visual-polish contracts, wave 2 (TASK-BRK-140, OBS-06/08): no
 * informative text may sit in slate-400 on a light surface (measured
 * 2.56:1 on white — below WCAG AA 4.5:1). Light surfaces use slate-500
 * (measured 4.76:1); dark surfaces keep slate-400 via dark: variant.
 * Static source contracts — the repo pattern for UI wiring.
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

const MATRIX = src("components", "pos", "MatrixGridPanel.tsx");
const BACKUP = src("components", "pos", "modals", "BackupModal.tsx");
const RETURN = src("components", "pos", "modals", "ReturnModal.tsx");
const CART = src("components", "pos", "CartTable.tsx");
const DRAWER = src("features", "documents", "DocumentDetailDrawer.tsx");
const ABOUT = src("features", "settings", "AboutTab.tsx");

describe("PROP-05 header/price contrast (BRK-140)", () => {
  it("micro-headers use slate-500 on light, slate-400 on dark", () => {
    expect(MATRIX).toContain(
      '<th className="w-16 px-1 py-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">',
    );
    expect(BACKUP).toContain("uppercase text-slate-500 dark:text-slate-400");
    expect(RETURN).toContain("uppercase text-slate-500 dark:text-slate-400");
  });

  it("struck-through original prices keep AA contrast on light", () => {
    expect(CART).toContain('<s className="font-medium text-slate-500 dark:text-slate-400">');
    expect(DRAWER).toContain(
      '<s className="font-mono tabular-nums text-slate-500 dark:text-slate-400">',
    );
    expect(ABOUT).toContain("text-[11px] text-slate-500 dark:text-slate-400");
  });

  it("no bare slate-400 informative text survives in the touched files", () => {
    // WCAG 1.4.3 exempts inactive (disabled) controls — only live text counts.
    for (const surface of [MATRIX, BACKUP, RETURN, CART, DRAWER, ABOUT]) {
      for (const line of surface.split("\n")) {
        if (line.includes("text-slate-400") && !line.includes("dark:text-slate-400")) {
          if (/cursor-not-allowed|:disabled|aria-disabled/.test(line)) continue;
          throw new Error(`bare text-slate-400 without dark: variant: ${line.trim()}`);
        }
      }
    }
  });
});
