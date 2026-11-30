/**
 * PROP-04 version-drift guard (TASK-BRK-138, OBS-04): the About screen must
 * always show the real release version. package.json is the single source;
 * vite.config.ts injects it as __APP_VERSION__; tauri.conf.json must agree.
 */
import { describe, expect, it, vi } from "vitest";
// @ts-expect-error — @types/node is not installed (no new deps authorized).
import { readFileSync } from "node:fs";
// @ts-expect-error — see above.
import { join } from "node:path";
import { aboutVersionLine, t } from "@/lib/i18n";
import pkg from "../../package.json";

declare const process: { cwd(): string };

const VITE_CONFIG = readFileSync(join(process.cwd(), "vite.config.ts"), "utf8");
// PROP-03/BRK-144: dictionaries live in ./i18n/fr.ts + ./i18n/ar.ts now —
const I18N_SRC =
  readFileSync(join(process.cwd(), "src", "lib", "i18n", "fr.ts"), "utf8") +
  readFileSync(join(process.cwd(), "src", "lib", "i18n", "ar.ts"), "utf8");
const TAURI_CONF = JSON.parse(
  readFileSync(join(process.cwd(), "src-tauri", "tauri.conf.json"), "utf8"),
) as { version: string };

describe("PROP-04 unified version (BRK-138)", () => {
  it("package.json and tauri.conf.json agree on one version", () => {
    expect(TAURI_CONF.version).toBe(pkg.version as string);
  });

  it("no hardcoded version survives in the i18n dictionaries", () => {
    expect(I18N_SRC).not.toMatch(/about\.version": "[^"]*1\.0\.0/);
    expect(I18N_SRC).toContain('"about.version": "Version {version}');
    expect(I18N_SRC).toContain('"about.version": "الإصدار {version}');
  });

  it("vite injects the version from package.json", () => {
    expect(VITE_CONFIG).toContain("__APP_VERSION__");
    expect(VITE_CONFIG).toContain("package.json");
  });

  it("the About line renders the injected version in both locales", () => {
    // Vitest runs through vite.config.ts, so the real define is live here.
    const version = pkg.version as string;
    expect(aboutVersionLine("fr-DZ")).toBe(t("fr-DZ", "about.version").replace("{version}", version));
    expect(aboutVersionLine("ar-DZ")).toBe(t("ar-DZ", "about.version").replace("{version}", version));
    expect(aboutVersionLine("fr-DZ")).toContain(version);
    expect(aboutVersionLine("ar-DZ")).toContain(version);
    expect(aboutVersionLine("fr-DZ")).not.toContain("{version}");
  });

  it("falls back to an explicit dev marker without the define", () => {
    vi.stubGlobal("__APP_VERSION__", undefined);
    try {
      const line = aboutVersionLine("fr-DZ");
      expect(line).toContain("0.0.0-dev");
      expect(line).not.toContain("{version}");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
