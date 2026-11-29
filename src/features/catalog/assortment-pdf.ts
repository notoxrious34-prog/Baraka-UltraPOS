/**
 * Assortment PDF sheet builder (TASK-DSN-117 C1 — PDF).
 *
 * Pure function: assortment models + price mode in, standalone A4 HTML out.
 * Figures travel verbatim (quantities via `microsToQuantity`, money via
 * `formatMoney`); nothing is recomputed here. The caller dispatches the
 * HTML through the proven hidden-iframe pipeline (`printTicketDocument`,
 * DSN-083) — print to paper or Save-as-PDF, zero new dependencies.
 */

import { microsToQuantity } from "@/features/catalog/catalog-export";
import {
  resolveAssortPrice,
  type AssortModel,
  type AssortPriceMode,
} from "@/features/catalog/assortment-whatsapp";
import { formatMoney } from "@/lib/money";

/** Localised chrome strings (caller passes `t()` values for its locale). */
export interface AssortPdfStrings {
  title: string;
  color: string;
  size: string;
  qty: string;
  price: string;
  models: string;
  pieces: string;
  footer: string;
}

export interface AssortPdfOptions {
  locale: "ar-DZ" | "fr-DZ";
  dateStamp: string;
  priceMode: AssortPriceMode;
  strings: AssortPdfStrings;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** One printable row: color × size with quantity and optional tier price. */
export interface AssortPdfRow {
  color: string;
  size: string;
  qty: string;
  price: string | null;
}

function rowsForModel(
  model: AssortModel,
  priceMode: AssortPriceMode,
  moneyLocale: "ar-DZ" | "fr-DZ",
): { rows: AssortPdfRow[]; pieces: bigint } {
  const rows: AssortPdfRow[] = [];
  let pieces = 0n;
  const byColor = new Map<string, Map<string, { qty: bigint; price: string | null }>>();
  for (const cell of model.cells) {
    let qty: bigint;
    try {
      qty = BigInt(cell.onHandMicro === "" ? "0" : cell.onHandMicro);
    } catch {
      continue;
    }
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
  const colors = [...byColor.keys()].sort((a, b) => a.localeCompare(b, "fr"));
  for (const color of colors) {
    const sizes = byColor.get(color) as Map<string, { qty: bigint; price: string | null }>;
    const ordered = [...sizes.keys()].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
    for (const size of ordered) {
      const entry = sizes.get(size) as { qty: bigint; price: string | null };
      pieces += entry.qty;
      let price: string | null = null;
      if (entry.price !== null) {
        try {
          price = formatMoney(entry.price, moneyLocale);
        } catch {
          price = null;
        }
      }
      rows.push({
        color,
        size,
        qty: microsToQuantity(entry.qty.toString()),
        price,
      });
    }
  }
  return { rows, pieces };
}

/**
 * Build the standalone A4 assortment sheet. Models with zero availability
 * are omitted; unresolvable prices collapse the price cell (never a lie).
 * The price column appears only in priced modes.
 */
export function buildAssortmentHtml(models: AssortModel[], opts: AssortPdfOptions): string {
  const rtl = opts.locale === "ar-DZ";
  const priced = opts.priceMode !== "none";
  const sorted = [...models].sort((a, b) =>
    (rtl ? a.nameAr : a.nameFr).localeCompare(rtl ? b.nameAr : b.nameFr, "fr"),
  );
  let modelCount = 0;
  let pieceTotal = 0n;
  const sections: string[] = [];
  for (const model of sorted) {
    const { rows, pieces } = rowsForModel(model, opts.priceMode, opts.locale);
    if (rows.length === 0) {
      continue;
    }
    modelCount += 1;
    pieceTotal += pieces;
    const title = rtl ? model.nameAr : model.nameFr;
    const body = rows
      .map(
        (row) =>
          `<tr><td>${escapeHtml(row.color)}</td>` +
          `<td class="num"><bdi dir="ltr">${escapeHtml(row.size)}</bdi></td>` +
          `<td class="num"><bdi dir="ltr">${escapeHtml(row.qty)}</bdi></td>` +
          (priced
            ? `<td class="num"><bdi dir="ltr">${row.price === null ? "—" : escapeHtml(row.price)}</bdi></td>`
            : "") +
          `</tr>`,
      )
      .join("");
    sections.push(
      `<h2>${escapeHtml(title)}</h2>` +
        `<table><thead><tr><th>${escapeHtml(opts.strings.color)}</th>` +
        `<th class="num">${escapeHtml(opts.strings.size)}</th>` +
        `<th class="num">${escapeHtml(opts.strings.qty)}</th>` +
        (priced ? `<th class="num">${escapeHtml(opts.strings.price)}</th>` : "") +
        `</tr></thead><tbody>${body}</tbody></table>`,
    );
  }
  const style =
    `@page { size: A4 portrait; margin: 12mm; }` +
    `html,body { margin: 0; padding: 0; }` +
    `.sheet { font-family: Arial, sans-serif; color: #000; background: #fff; font-size: 10pt; }` +
    `.sheet h1 { text-align: center; font-size: 15pt; margin: 0 0 2mm; }` +
    `.sheet .meta { text-align: center; font-size: 9pt; margin-bottom: 4mm; }` +
    `.sheet h2 { font-size: 12pt; margin: 5mm 0 2mm; border-bottom: 1px solid #000; padding-bottom: 1mm; }` +
    `.sheet table { width: 100%; border-collapse: collapse; margin-bottom: 3mm; }` +
    `.sheet th, .sheet td { border: 1px solid #666; padding: 1.2mm 2mm; text-align: start; }` +
    `.sheet th.num, .sheet td.num { text-align: end; font-family: "Courier New", monospace; }` +
    `.sheet .totals { margin-top: 4mm; font-size: 11pt; font-weight: bold; }` +
    `.sheet .foot { text-align: center; font-size: 8pt; margin-top: 6mm; }`;
  return (
    `<!DOCTYPE html><html dir="${rtl ? "rtl" : "ltr"}" lang="${rtl ? "ar" : "fr"}"><head><meta charset="utf-8">` +
    `<title>assortment</title><style>${style}</style></head><body>` +
    `<div class="sheet"><h1>${escapeHtml(opts.strings.title)}</h1>` +
    `<div class="meta"><bdi dir="ltr">${escapeHtml(opts.dateStamp)}</bdi></div>` +
    sections.join("") +
    `<div class="totals">${escapeHtml(opts.strings.models)} : ${modelCount} — ${escapeHtml(opts.strings.pieces)} : ${microsToQuantity(pieceTotal.toString())}</div>` +
    `<div class="foot">${escapeHtml(opts.strings.footer)}</div></div></body></html>`
  );
}
