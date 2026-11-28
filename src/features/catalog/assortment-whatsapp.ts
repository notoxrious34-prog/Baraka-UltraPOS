/**
 * WhatsApp available-assortment builder (TASK-DSN-117 — WhatsApp, priceless).
 *
 * Pure function: matrix models with stock micros in, shareable text out.
 * The input types deliberately carry NO price field — a priceless message
 * cannot leak a selling price by construction (same invariant as the
 * BRK-126 prep sheet: quantities only, never money).
 */

import { microsToQuantity } from "@/features/catalog/catalog-export";

/** One in-stock matrix cell. Micros are base-unit (pièce) micros. */
export interface AssortCell {
  axis1Value: string;
  axis2Value: string;
  onHandMicro: string;
}

/** One variant model with its live cells. No price field by design. */
export interface AssortModel {
  nameFr: string;
  nameAr: string;
  axis1Name: string;
  axis2Name: string;
  brandLine?: string;
  cells: AssortCell[];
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
 */
export function buildAssortmentMessage(
  models: AssortModel[],
  locale: string,
  dateStamp: string,
): string {
  const arabic = locale.startsWith("ar");
  const lines: string[] = [];
  lines.push(arabic ? `*التشكيلة المتوفرة* (${dateStamp})` : `*Disponibilités* (${dateStamp})`);
  let modelCount = 0;
  let pieceTotal = 0n;
  const sorted = [...models].sort((a, b) =>
    (arabic ? a.nameAr : a.nameFr).localeCompare(arabic ? b.nameAr : b.nameFr, "fr"),
  );
  for (const model of sorted) {
    // Aggregate per (axis2, axis1); malformed/zero stock never surfaces.
    const byColor = new Map<string, Map<string, bigint>>();
    for (const cell of model.cells) {
      const qty = parseMicro(cell.onHandMicro);
      if (qty <= 0n) {
        continue;
      }
      let sizes = byColor.get(cell.axis2Value);
      if (sizes === undefined) {
        sizes = new Map<string, bigint>();
        byColor.set(cell.axis2Value, sizes);
      }
      sizes.set(cell.axis1Value, (sizes.get(cell.axis1Value) ?? 0n) + qty);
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
      const sizes = byColor.get(color) as Map<string, bigint>;
      const ordered = [...sizes.keys()].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
      const parts = ordered.map((size) => {
        const qty = sizes.get(size) as bigint;
        pieceTotal += qty;
        return `${size} (${microsToQuantity(qty.toString())})`;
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
