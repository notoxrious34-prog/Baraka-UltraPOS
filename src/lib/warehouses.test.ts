import { describe, expect, it } from "vitest";
import { displayWarehouseName } from "@/lib/warehouses";
import { t } from "@/lib/i18n";

describe("displayWarehouseName", () => {
  it("shows the Arabic seed name for the untouched DEP-01 in ar-DZ", () => {
    expect(displayWarehouseName("DEP-01", "Dépôt Principal", "ar-DZ")).toBe(
      t("ar-DZ", "wh.seedDepotPrincipal"),
    );
    expect(displayWarehouseName("DEP-01", "Dépôt Principal", "ar-DZ")).toBe(
      "المستودع الرئيسي",
    );
  });

  it("keeps the French seed name in fr-DZ", () => {
    expect(displayWarehouseName("DEP-01", "Dépôt Principal", "fr-DZ")).toBe(
      "Dépôt Principal",
    );
  });

  it("falls back to the stored name once the seed is renamed", () => {
    expect(displayWarehouseName("DEP-01", "Dépôt Annaba", "ar-DZ")).toBe(
      "Dépôt Annaba",
    );
  });

  it("never maps custom depots", () => {
    expect(displayWarehouseName("DEP-02", "Dépôt Principal", "ar-DZ")).toBe(
      "Dépôt Principal",
    );
  });
});
