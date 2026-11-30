/**
 * Checkout wire builders + amount guards (PROP-03 / TASK-BRK-144): extracted
 * verbatim from `CheckoutModal.tsx` so the modal file holds only the F12
 * flow (preview, tender state, commit, print). No behaviour change.
 *
 * The backend `sales_preview_totals` kernel stays the single source of every
 * displayed total — these helpers only shape cart/tender lines onto the wire
 * and parse typed amounts, never compute totals.
 */

import { t } from "@/lib/i18n";
import { parseMoneyToCentimes } from "@/lib/money";
import type {
  CheckoutLineWire,
  CheckoutPaymentWire,
} from "@/lib/ipc";
import type { CartLine, Locale } from "@/types/pos";
import type { TicketPrintStrings } from "@/features/tickets/graphique-ticket";

/** Localised ticket chrome (FR/AR via the document language). */
export function ticketStrings(locale: Locale): TicketPrintStrings {
  return {
    title: t(locale, "ticket.title"),
    reprintMark: t(locale, "ticket.reprintMark"),
    designation: t(locale, "ticket.designation"),
    cashier: t(locale, "ticket.cashier"),
    qty: t(locale, "ticket.qty"),
    price: t(locale, "ticket.price"),
    total: t(locale, "ticket.total"),
    subtotal: t(locale, "ticket.subtotal"),
    discountTotal: t(locale, "ticket.discountTotal"),
    tva: t(locale, "ticket.tva"),
    grandTotal: t(locale, "ticket.grandTotal"),
    paid: t(locale, "ticket.paid"),
    change: t(locale, "ticket.change"),
    payment: t(locale, "ticket.payment"),
    footer: t(locale, "ticket.footer"),
    depot: t(locale, "ticket.depot"),
    discountBadge: t(locale, "ticket.discountBadge"),
    article: t(locale, "ticket.article"),
    qtyPrice: t(locale, "ticket.qtyPrice"),
    ancienSolde: t(locale, "ticket.ancienSolde"),
    montantDocument: t(locale, "ticket.montantDocument"),
    versement: t(locale, "ticket.versement"),
    nouveauSolde: t(locale, "ticket.nouveauSolde"),
  };
}

export function toCentimes(text: string): string {
  if (text.trim() === "") {
    return "0";
  }
  try {
    return parseMoneyToCentimes(text);
  } catch {
    return "0";
  }
}

export function isValidAmount(text: string): boolean {
  if (text.trim() === "") {
    return true;
  }
  try {
    parseMoneyToCentimes(text);
    return true;
  } catch {
    return false;
  }
}

export function ttcToDisplay(ttcCentimes: string): string {
  try {
    const whole = BigInt(ttcCentimes) / 100n;
    return whole.toString();
  } catch {
    return "0";
  }
}

/** Cart lines on the wire (identical shape for preview and commit).
 * `line_discount_centimes` travels AS the typed per-unit F5 amount
 * (BRK-096: the edge, kernel, and storage all read it per unit) — mapped
 * through verbatim here, never reinterpreted. */
export function buildLineWires(lines: CartLine[]): CheckoutLineWire[] {
  return lines.map((line) => {
    const unit = line.units[line.unitIndex];
    return {
      product_id: line.productId,
      unit_id: unit !== undefined ? unit.unitId : "",
      quantity_micro: line.quantityMicro,
      unit_price_centimes: null,
      line_discount_centimes: line.lineDiscountCentimes,
    };
  });
}

/** Tender lines on the wire (identical shape for preview and commit). */
export function buildPaymentWires(
  cash: string,
  credit: string,
  cheque: string,
  card: string,
): CheckoutPaymentWire[] {
  const payments: CheckoutPaymentWire[] = [];
  if (cash !== "0") {
    payments.push({ payment_method: "CASH", amount_centimes: cash });
  }
  if (credit !== "0") {
    payments.push({ payment_method: "CREDIT", amount_centimes: credit });
  }
  if (cheque !== "0") {
    payments.push({ payment_method: "CHEQUE", amount_centimes: cheque });
  }
  if (card !== "0") {
    payments.push({ payment_method: "CARD", amount_centimes: card });
  }
  return payments;
}
