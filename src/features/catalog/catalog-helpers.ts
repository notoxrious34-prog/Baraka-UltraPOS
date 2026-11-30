/**
 * Pure catalog-hub logic (PROP-03 / TASK-BRK-144): margin math, KPI tallies,
 * filters, sorting, and the hub's shared types — extracted verbatim from
 * `CatalogModule.tsx` so the component file holds only the view + container.
 *
 * Everything here is side-effect free BigInt/string work; no React, no IPC.
 */

import type { CatalogProduct, Category } from "@/types/pos";

export interface MarginView {
  /** Signed margin in centimes (`sale - purchase`), canonical string. */
  amountCentimes: string;
  /** Margin percent with 2 decimals (`null` when purchase is zero). */
  pct: number | null;
}

/**
 * Margin from canonical centime strings using integer BigInt math only.
 * `pct` is truncated (never rounded) per integer division semantics.
 */
export function computeMargin(saleCentimes: string, purchaseCentimes: string): MarginView {
  const sale = BigInt(saleCentimes === "" ? "0" : saleCentimes);
  const purchase = BigInt(purchaseCentimes === "" ? "0" : purchaseCentimes);
  const amount = sale - purchase;
  if (purchase === 0n) {
    return { amountCentimes: amount.toString(), pct: null };
  }
  const pct = Number((amount * 10000n) / purchase) / 100;
  return { amountCentimes: amount.toString(), pct };
}

/** `25.5` -> `"+25.5%"`, `-10` -> `"-10%"`, `0` -> `"0%"`. Pure. */
export function formatMarginPct(pct: number): string {
  return `${pct > 0 ? "+" : ""}${String(pct)}%`;
}

/** Base unit preferred, first unit fallback, `null` when unit-less. Pure. */
export function baseUnitOf(product: CatalogProduct): CatalogProduct["units"][number] | null {
  return product.units.find((unit) => unit.is_base_unit) ?? product.units[0] ?? null;
}

/** Quick-filter tab for the KPI strip. */
export type CatalogFilter = "all" | "in_stock" | "out_of_stock" | "inactive";

/** Sortable hub column. */
export type SortField = "sku" | "name" | "price" | "margin" | "stock";

export type SortDirection = "asc" | "desc";

export interface CatalogSort {
  field: SortField;
  direction: SortDirection;
}

export interface CatalogKpis {
  total: number;
  inStock: number;
  outOfStock: number;
  inactive: number;
}

/** Stock micros as BigInt (`0n` when absent or malformed). Pure. */
export function stockOfBigint(
  product: CatalogProduct,
  stockLevels: Record<string, string>,
): bigint {
  try {
    return BigInt(stockLevels[product.product_id] ?? "0");
  } catch {
    return 0n;
  }
}

function bigintOrZero(raw: string): bigint {
  try {
    return BigInt(raw === "" ? "0" : raw);
  } catch {
    return 0n;
  }
}

/** KPI tallies over the loaded products (BigInt comparisons only). Pure. */
export function computeKpis(
  products: CatalogProduct[],
  stockLevels: Record<string, string>,
): CatalogKpis {
  let inStock = 0;
  let outOfStock = 0;
  let inactive = 0;
  for (const product of products) {
    if (!product.is_active) {
      inactive += 1;
      continue;
    }
    if (stockOfBigint(product, stockLevels) > 0n) {
      inStock += 1;
    } else {
      outOfStock += 1;
    }
  }
  return { total: products.length, inStock, outOfStock, inactive };
}

/** Row predicate for the active KPI filter. Pure. */
export function filterProducts(
  products: CatalogProduct[],
  stockLevels: Record<string, string>,
  filter: CatalogFilter,
): CatalogProduct[] {
  switch (filter) {
    case "in_stock":
      return products.filter(
        (row) => row.is_active && stockOfBigint(row, stockLevels) > 0n,
      );
    case "out_of_stock":
      return products.filter(
        (row) => row.is_active && stockOfBigint(row, stockLevels) <= 0n,
      );
    case "inactive":
      return products.filter((row) => !row.is_active);
    case "all":
    default:
      return [...products];
  }
}

/** Category filter over loaded products (`null` keeps every row). Pure. */
export function filterByCategory(
  products: CatalogProduct[],
  selectedCategoryId: string | null,
): CatalogProduct[] {
  if (selectedCategoryId === null) {
    return [...products];
  }
  return products.filter((row) => row.category_id === selectedCategoryId);
}

/** Per-category product tallies over the loaded rows. Pure. */
export function countProductsByCategory(products: CatalogProduct[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of products) {
    if (row.category_id === null) {
      continue;
    }
    counts[row.category_id] = (counts[row.category_id] ?? 0) + 1;
  }
  return counts;
}

/** Category lookup by id (`null` when unknown). Pure. */
export function categoryById(
  categories: Category[],
  categoryId: string | null,
): Category | null {
  if (categoryId === null) {
    return null;
  }
  return categories.find((row) => row.id === categoryId) ?? null;
}

/** Signed margin amount in centimes as BigInt (`0n` when unit-less). Pure. */
export function marginOfBigint(product: CatalogProduct): bigint {
  const base = baseUnitOf(product);
  if (base === null) {
    return 0n;
  }
  return bigintOrZero(base.sale_price_centimes) - bigintOrZero(base.purchase_price_centimes);
}

function compareField(
  field: SortField,
  a: CatalogProduct,
  b: CatalogProduct,
  stockLevels: Record<string, string>,
): number {
  switch (field) {
    case "sku":
      return a.sku.localeCompare(b.sku);
    case "name":
      return a.name_fr.localeCompare(b.name_fr);
    case "price": {
      const pa = bigintOrZero(baseUnitOf(a)?.sale_price_centimes ?? "0");
      const pb = bigintOrZero(baseUnitOf(b)?.sale_price_centimes ?? "0");
      return pa < pb ? -1 : pa > pb ? 1 : 0;
    }
    case "margin": {
      const ma = marginOfBigint(a);
      const mb = marginOfBigint(b);
      return ma < mb ? -1 : ma > mb ? 1 : 0;
    }
    case "stock": {
      const sa = stockOfBigint(a, stockLevels);
      const sb = stockOfBigint(b, stockLevels);
      return sa < sb ? -1 : sa > sb ? 1 : 0;
    }
  }
}

/** Sorted copy of the rows (`null` sort keeps load order). Pure. */
export function sortProducts(
  products: CatalogProduct[],
  stockLevels: Record<string, string>,
  sort: CatalogSort | null,
): CatalogProduct[] {
  const rows = [...products];
  if (sort === null) {
    return rows;
  }
  const sign = sort.direction === "asc" ? 1 : -1;
  rows.sort((a, b) => sign * compareField(sort.field, a, b, stockLevels));
  return rows;
}

/** Next sort state for a header click (toggle or fresh asc). Pure. */
export function nextSort(current: CatalogSort | null, field: SortField): CatalogSort {
  if (current !== null && current.field === field) {
    return { field, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { field, direction: "asc" };
}

export const SEARCH_LIMIT = 500;
export const SEARCH_DEBOUNCE_MS = 150;
