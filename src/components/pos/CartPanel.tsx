/**
 * Right active-sale panel (5/12): document switcher, credit HUD,
 * cart table, sticky totals.
 */

import type { ReactElement } from "react";
import { useEffect } from "react";
import { useCartStore } from "@/stores/cart-store";
import { usePosUiStore } from "@/stores/pos-ui-store";
import { usePrivacyShieldStore } from "@/stores/privacy-shield-store";
import { t } from "@/lib/i18n";
import type { DocType } from "@/types/pos";
import { CartTable } from "@/components/pos/CartTable";
import { CreditHud } from "@/components/pos/CreditHud";
import { TotalsFooter } from "@/components/pos/TotalsFooter";

const DOC_TYPES: DocType[] = ["TICKET", "FACTURE", "BL"];

export function CartPanel(): ReactElement {
  const locale = usePosUiStore((state) => state.locale);
  const docType = useCartStore((state) => state.docType);
  const setDocType = useCartStore((state) => state.setDocType);
  const shielded = usePrivacyShieldStore((state) => state.shielded);
  const toggleShield = usePrivacyShieldStore((state) => state.toggleShield);
  const activeModal = usePosUiStore((state) => state.activeModal);
  // BRK-127: no flip during payment — the lock freezes both directions
  // while the checkout modal owns the screen.
  const shieldLocked = activeModal === "checkout";
  const openModal = usePosUiStore((state) => state.openModal);
  const lineCount = useCartStore((state) => state.lines.length);

  // DSN-103 Cost/Margin Privacy Shield: Ctrl+H masks cost/margin figures
  // from counter eyes. Skipped while typing (inputs hold the keystroke).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!event.ctrlKey || event.key.toLowerCase() !== "h") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable === true) {
        return;
      }
      if (usePosUiStore.getState().activeModal === "checkout") {
        return;
      }
      event.preventDefault();
      toggleShield();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [toggleShield]);

  const docLabel = (doc: DocType): string => {
    if (doc === "TICKET") {
      return t(locale, "cart.docTicket");
    }
    if (doc === "FACTURE") {
      return t(locale, "cart.docFacture");
    }
    return t(locale, "cart.docBl");
  };

  return (
    <section className="col-span-5 flex min-h-0 flex-col gap-2">
      <div className="flex shrink-0 gap-1">
        {DOC_TYPES.map((doc) => (
          <button
            key={doc}
            type="button"
            onClick={() => {
              setDocType(doc);
            }}
            className={`flex-1 rounded-lg px-2 py-2 text-xs font-black ${
              docType === doc
                ? "bg-primary-600 text-white"
                : "bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {docLabel(doc)}
          </button>
        ))}
        <button
          key="privacy-shield"
          type="button"
          onClick={() => {
            toggleShield();
          }}
          disabled={shieldLocked}
          aria-pressed={shielded}
          title={shieldLocked ? t(locale, "cart.shieldLocked") : "Ctrl+H"}
          className={`shrink-0 rounded-lg px-2 py-2 text-xs font-black ${
            shielded
              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
              : "bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300"
          }`}
        >
          [H] {shielded ? t(locale, "cart.shieldActive") : t(locale, "cart.shieldInactive")}
        </button>
        <button
          key="prep-sheet"
          type="button"
          onClick={() => {
            openModal("prep-sheet");
          }}
          disabled={lineCount === 0}
          title={t(locale, "prep.title")}
          className="shrink-0 rounded-lg bg-amber-500 px-2 py-2 text-xs font-black text-slate-950 hover:bg-amber-600 disabled:opacity-40 dark:bg-amber-600 dark:hover:bg-amber-500"
        >
          {t(locale, "prep.title")}
        </button>
      </div>

      <CreditHud />

      <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <CartTable />
      </div>

      <TotalsFooter />
    </section>
  );
}
