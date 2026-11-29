/**
 * Assortment PDF sheet tests (TASK-DSN-117 C1 — PDF).
 *
 * The builder is pure: models + price mode + strings in, A4 HTML out.
 * Figures travel verbatim; unresolvable prices collapse the cell, and
 * the price column exists only in priced modes.
 */

import { describe, expect, it } from "vitest";
import { buildAssortmentHtml, type AssortPdfStrings } from "@/features/catalog/assortment-pdf";
import type { AssortModel } from "@/features/catalog/assortment-whatsapp";

const STRINGS: AssortPdfStrings = {
  title: "Assortiment disponible",
  color: "Couleur",
  size: "Taille",
  qty: "Qté",
  price: "Prix",
  models: "Modèles",
  pieces: "Pièces",
  footer: "Stock en direct.",
};

const MODEL: AssortModel = {
  nameFr: "Slater M123",
  nameAr: "سليتر M123",
  axis1Name: "Taille",
  axis2Name: "Couleur",
  cells: [
    {
      axis1Value: "M",
      axis2Value: "Noir",
      onHandMicro: "120000",
      salePriceCentimes: "15000",
      wholesalePriceCentimes: "12000",
      superGrosPriceCentimes: "10000",
    },
    {
      axis1Value: "L",
      axis2Value: "Noir",
      onHandMicro: "80000",
      salePriceCentimes: "15000",
      wholesalePriceCentimes: "12000",
      superGrosPriceCentimes: "10000",
    },
    { axis1Value: "XL", axis2Value: "Noir", onHandMicro: "0" },
  ],
};

describe("buildAssortmentHtml (FR, priceless)", () => {
  const html = buildAssortmentHtml([MODEL], {
    locale: "fr-DZ",
    dateStamp: "2026-11-29",
    priceMode: "none",
    strings: STRINGS,
  });

  it("renders an A4 sheet with the model table and totals", () => {
    expect(html).toContain("A4 portrait");
    expect(html).toContain("Slater M123");
    expect(html).toContain("Noir");
    expect(html).toContain("2026-11-29");
    expect(html).toContain("Modèles");
  });

  it("omits the price column entirely in priceless mode", () => {
    expect(html).not.toContain("Prix");
    expect(html).not.toContain("DZD");
  });

  it("drops zero-stock sizes", () => {
    expect(html).not.toContain("XL");
  });
});

describe("buildAssortmentHtml (FR, wholesale)", () => {
  const html = buildAssortmentHtml([MODEL], {
    locale: "fr-DZ",
    dateStamp: "2026-11-29",
    priceMode: "wholesale",
    strings: STRINGS,
  });

  it("shows the price column with verbatim tier money", () => {
    expect(html).toContain("Prix");
    expect(html).toContain("120,00 DZD");
  });
});

describe("buildAssortmentHtml (AR)", () => {
  const html = buildAssortmentHtml([MODEL], {
    locale: "ar-DZ",
    dateStamp: "2026-11-29",
    priceMode: "super_gros",
    strings: { ...STRINGS, title: "التشكيلة المتوفرة" },
  });

  it("renders rtl with Arabic names and bulk money", () => {
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("سليتر M123");
    expect(html).toContain("100,00 د.ج");
  });
});

describe("buildAssortmentHtml safety", () => {
  it("escapes markup in names and collapses unresolvable prices", () => {
    const evil: AssortModel = {
      ...MODEL,
      nameFr: "<script>alert(1)</script>",
      cells: [{ axis1Value: "M", axis2Value: "Noir", onHandMicro: "120000" }],
    };
    const html = buildAssortmentHtml([evil], {
      locale: "fr-DZ",
      dateStamp: "2026-11-29",
      priceMode: "wholesale",
      strings: STRINGS,
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("—");
  });

  it("omits models with no availability at all", () => {
    const empty: AssortModel = { ...MODEL, nameFr: "Vide", cells: [] };
    const html = buildAssortmentHtml([empty], {
      locale: "fr-DZ",
      dateStamp: "2026-11-29",
      priceMode: "none",
      strings: STRINGS,
    });
    expect(html).not.toContain("Vide");
  });
});
