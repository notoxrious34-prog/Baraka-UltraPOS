/**
 * WhatsApp available-assortment builder (TASK-DSN-117 — WhatsApp, priceless).
 *
 * Pure function: matrix models with stock micros in, shareable text out.
 * The input types deliberately carry NO price field — a priceless message
 * cannot leak a selling price by construction (same invariant as the
 * BRK-126 prep sheet: quantities only, never money).
 */

import { microsToQuantity } from "@/features/catalog/catalog-export";
import { formatMoney } from "@/lib/money";

/** Price mode for the assortment message (DSN-117 C1). `none` keeps the
 * v1 priceless invariant byte-identical; `wholesale` / `super_gros` append
 * the tier price per size, resolved through the domain ladder. */
export type AssortPriceMode = "none" | "wholesale" | "super_gros";

/** One in-stock matrix cell. Micros are base-unit (pièce) micros. Price
 * fields are optional: absent in v1 callers, carried in C1 callers. A
 * priceless message never consults them (mode `none` short-circuits). */
export interface AssortCell {
  axis1Value: string;
  axis2Value: string;
  onHandMicro: string;
  /** Sale (retail) centimes — final fallback rung, mirror of the cart tier ladder. */
  salePriceCentimes?: string | null;
  /** Wholesale (artisan/gros) centimes. */
  wholesalePriceCentimes?: string | null;
  /** Bulk super-gros centimes. */
  superGrosPriceCentimes?: string | null;
}

/** One variant model with its live cells. Prices ride the cells only when
 * the caller selects a priced mode; mode `none` never consults them. */
export interface AssortModel {
  nameFr: string;
  nameAr: string;
  axis1Name: string;
  axis2Name: string;
  brandLine?: string;
  cells: AssortCell[];
}

/**
 * Resolve the display price for one cell under a price mode. Mirrors the
 * cart tier ladder (`lineTierPriceCentimes`): a rung wins only when it
 * parses to a strictly positive integer; otherwise the next rung down
 * applies, ending at the sale price. Returns `null` for mode `none` or
 * when no rung resolves (the size prints without a price, never a lie).
 * Garbage-safe: unparseable strings fall through, never throw.
 */
export function resolveAssortPrice(cell: AssortCell, mode: AssortPriceMode): string | null {
  if (mode === "none") {
    return null;
  }
  const candidates =
    mode === "super_gros"
      ? [cell.superGrosPriceCentimes, cell.wholesalePriceCentimes]
      : [cell.wholesalePriceCentimes];
  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined) {
      continue;
    }
    try {
      if (BigInt(candidate) > 0n) {
        return candidate;
      }
    } catch {
      continue;
    }
  }
  return cell.salePriceCentimes ?? null;
}

function parseMicro(raw: string): bigint {
  try {
    const value = BigInt(raw === "" ? "0" : raw);
    return value > 0n ? value : 0n;
  } catch {
    return 0n;
  }
}

/**
 * Build the WhatsApp share text for the given models. Only cells with
 * strictly positive stock are advertised; models with zero availability
 * are omitted. Quantities are Latin-digit pieces (`microsToQuantity`).
 * `dateStamp` is caller-provided (`YYYY-MM-DD`) to keep this pure.
 * `priceMode` defaults to `none` (v1 priceless output, byte-identical);
 * priced modes append the resolved tier price per size
 * (`formatMoney`, never a float).
 */
export function buildAssortmentMessage(
  models: AssortModel[],
  locale: string,
  dateStamp: string,
  priceMode: AssortPriceMode = "none",
): string {
  const arabic = locale.startsWith("ar");
  const moneyLocale = arabic ? "ar-DZ" : "fr-DZ";
  const lines: string[] = [];
  lines.push(arabic ? `*التشكيلة المتوفرة* (${dateStamp})` : `*Disponibilités* (${dateStamp})`);
  let modelCount = 0;
  let pieceTotal = 0n;
  const sorted = [...models].sort((a, b) =>
    (arabic ? a.nameAr : a.nameFr).localeCompare(arabic ? b.nameAr : b.nameFr, "fr"),
  );
  for (const model of sorted) {
    // Aggregate per (axis2, axis1); malformed/zero stock never surfaces.
    // Priced modes keep the first resolved price per size (cells for one
    // size share the product price; the ladder already resolved it).
    const byColor = new Map<string, Map<string, { qty: bigint; price: string | null }>>();
    for (const cell of model.cells) {
      const qty = parseMicro(cell.onHandMicro);
      if (qty <= 0n) {
        continue;
      }
      let sizes = byColor.get(cell.axis2Value);
      if (sizes === undefined) {
        sizes = new Map<string, { qty: bigint; price: string | null }>();
        byColor.set(cell.axis2Value, sizes);
      }
      const prev = sizes.get(cell.axis1Value);
      sizes.set(cell.axis1Value, {
        qty: (prev?.qty ?? 0n) + qty,
        price: prev?.price ?? resolveAssortPrice(cell, priceMode),
      });
    }
    if (byColor.size === 0) {
      continue;
    }
    modelCount += 1;
    const title = arabic ? model.nameAr : model.nameFr;
    lines.push("");
    lines.push(`*${title}*`);
    const colors = [...byColor.keys()].sort((a, b) => a.localeCompare(b, "fr"));
    for (const color of colors) {
      const sizes = byColor.get(color) as Map<string, { qty: bigint; price: string | null }>;
      const ordered = [...sizes.keys()].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
      const parts = ordered.map((size) => {
        const entry = sizes.get(size) as { qty: bigint; price: string | null };
        pieceTotal += entry.qty;
        const base = `${size} (${microsToQuantity(entry.qty.toString())})`;
        if (entry.price === null) {
          return base;
        }
        let priced = base;
        try {
          priced = `${base} — ${formatMoney(entry.price, moneyLocale)}`;
        } catch {
          // Unformattable price: print the size without a price, never a lie.
        }
        return priced;
      });
      lines.push(arabic ? `— ${color}: ${parts.join(" ")}` : `— ${color} : ${parts.join(" ")}`);
    }
  }
  lines.push("");
  lines.push(
    arabic
      ? `الموديلات: ${modelCount} — القطع: ${microsToQuantity(pieceTotal.toString())}`
      : `Modèles : ${modelCount} — Pièces : ${microsToQuantity(pieceTotal.toString())}`,
  );
  return lines.join("\n");
}
