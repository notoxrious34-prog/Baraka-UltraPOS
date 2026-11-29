/**
 * WhatsApp assortment builder tests (TASK-DSN-117 — WhatsApp, priceless).
 *
 * The builder is pure: matrix models + stock micros in, shareable text out.
 * Prices can never leak — the input types carry no price field at all.
 */

import { describe, expect, it } from "vitest";
import {
  buildAssortmentMessage,
  resolveAssortPrice,
  type AssortCell,
  type AssortModel,
} from "@/features/catalog/assortment-whatsapp";

const MODEL: AssortModel = {
  nameFr: "Slater M123",
  nameAr: "سليتر M123",
  axis1Name: "Taille",
  axis2Name: "Couleur",
  cells: [
    { axis1Value: "M", axis2Value: "Noir", onHandMicro: "120000" },
    { axis1Value: "L", axis2Value: "Noir", onHandMicro: "80000" },
    { axis1Value: "XL", axis2Value: "Noir", onHandMicro: "0" },
    { axis1Value: "M", axis2Value: "Blanc", onHandMicro: "30000" },
  ],
};

describe("buildAssortmentMessage (FR)", () => {
  it("groups available sizes under each color with piece quantities", () => {
    const text = buildAssortmentMessage([MODEL], "fr-DZ", "2026-11-28");
    expect(text).toContain("Slater M123");
    expect(text).toContain("Noir");
    expect(text).toContain("M (12)");
    expect(text).toContain("L (8)");
    expect(text).toContain("M (3)");
    expect(text).toContain("2026-11-28");
  });

  it("drops zero-stock cells instead of advertising them", () => {
    const text = buildAssortmentMessage([MODEL], "fr-DZ", "2026-11-28");
    expect(text).not.toContain("XL");
  });

  it("omits models with no availability at all", () => {
    const empty: AssortModel = { ...MODEL, nameFr: "Vide", cells: [] };
    const text = buildAssortmentMessage([empty], "fr-DZ", "2026-11-28");
    expect(text).not.toContain("Vide");
    expect(text).toContain("0");
  });

  it("never carries a price token", () => {
    const text = buildAssortmentMessage([MODEL], "fr-DZ", "2026-11-28");
    for (const token of ["DZD", "DA", "دج", "Prix", "prix", "12400", "12.00"]) {
      expect(text).not.toContain(token);
    }
  });
});

describe("buildAssortmentMessage (AR)", () => {
  it("uses Arabic model names and labels", () => {
    const text = buildAssortmentMessage([MODEL], "ar-DZ", "2026-11-28");
    expect(text).toContain("سليتر M123");
    expect(text).toContain("الموديلات");
  });
});

describe("buildAssortmentMessage totals", () => {
  it("sums pieces across colors in the footer", () => {
    const text = buildAssortmentMessage([MODEL], "fr-DZ", "2026-11-28");
    // 12 + 8 + 3 = 23 pieces across 1 model.
    expect(text).toContain("23");
  });

  it("ignores malformed micro strings instead of crashing", () => {
    const broken: AssortModel = {
      ...MODEL,
      cells: [{ axis1Value: "M", axis2Value: "Noir", onHandMicro: "abc" }],
    };
    const text = buildAssortmentMessage([broken], "fr-DZ", "2026-11-28");
    expect(text).toContain("0");
  });
});

const PRICED: AssortCell = {
  axis1Value: "M",
  axis2Value: "Noir",
  onHandMicro: "120000",
  salePriceCentimes: "15000",
  wholesalePriceCentimes: "12000",
  superGrosPriceCentimes: "10000",
};

describe("resolveAssortPrice (C1 ladder parity)", () => {
  it("returns null in priceless mode without consulting prices", () => {
    expect(resolveAssortPrice(PRICED, "none")).toBeNull();
  });

  it("prefers wholesale over sale, super-gros over wholesale", () => {
    expect(resolveAssortPrice(PRICED, "wholesale")).toBe("12000");
    expect(resolveAssortPrice(PRICED, "super_gros")).toBe("10000");
  });

  it("falls down the ladder on missing or non-positive rungs", () => {
    const noBulk: AssortCell = { ...PRICED, superGrosPriceCentimes: null };
    expect(resolveAssortPrice(noBulk, "super_gros")).toBe("12000");
    const noTrade: AssortCell = {
      ...PRICED,
      superGrosPriceCentimes: "0",
      wholesalePriceCentimes: "0",
    };
    expect(resolveAssortPrice(noTrade, "super_gros")).toBe("15000");
    expect(resolveAssortPrice(noTrade, "wholesale")).toBe("15000");
  });

  it("treats garbage rungs as absent and never throws", () => {
    const garbage: AssortCell = {
      ...PRICED,
      wholesalePriceCentimes: "abc",
      superGrosPriceCentimes: "",
    };
    expect(resolveAssortPrice(garbage, "wholesale")).toBe("15000");
    expect(resolveAssortPrice(garbage, "super_gros")).toBe("15000");
    const bare: AssortCell = {
      axis1Value: "M",
      axis2Value: "Noir",
      onHandMicro: "120000",
    };
    expect(resolveAssortPrice(bare, "wholesale")).toBeNull();
    expect(resolveAssortPrice(bare, "none")).toBeNull();
  });
});

describe("buildAssortmentMessage priced modes (C1)", () => {
  const pricedModel: AssortModel = {
    nameFr: "Slater M123",
    nameAr: "سليتر M123",
    axis1Name: "Taille",
    axis2Name: "Couleur",
    cells: [
      { ...PRICED },
      { ...PRICED, axis1Value: "L", onHandMicro: "80000" },
      { ...PRICED, axis1Value: "XL", onHandMicro: "0" },
    ],
  };

  it("appends the wholesale price per size in wholesale mode", () => {
    const text = buildAssortmentMessage([pricedModel], "fr-DZ", "2026-11-28", "wholesale");
    expect(text).toContain("M (12) — 120,00 DZD");
    expect(text).toContain("L (8) — 120,00 DZD");
    expect(text).not.toContain("XL");
  });

  it("appends the bulk price in super-gros mode and Arabic money in AR", () => {
    const text = buildAssortmentMessage([pricedModel], "ar-DZ", "2026-11-28", "super_gros");
    expect(text).toContain("100,00 د.ج");
  });

  it("prints the size without a price when no rung resolves", () => {
    const noprice: AssortModel = {
      ...pricedModel,
      cells: [{ axis1Value: "M", axis2Value: "Noir", onHandMicro: "120000" }],
    };
    const text = buildAssortmentMessage([noprice], "fr-DZ", "2026-11-28", "wholesale");
    expect(text).toContain("M (12)");
    expect(text).not.toContain("DZD");
  });
});
