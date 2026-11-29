/**
 * Store setup checklist (TASK-BRK-137 / PROP-02, OBS-07): Square-style
 * onboarding card shown when the POS catalog is empty. Four steps —
 * depot, catalog, supplier, cash session — each done-state computed live,
 * each pending step one click away via the view switch.
 */

import { useEffect, type ReactElement } from "react";
import { t } from "@/lib/i18n";
import { usePosUiStore } from "@/stores/pos-ui-store";
import { useAppViewStore } from "@/stores/app-view-store";
import { useSessionStore } from "@/stores/session-store";
import { isCheckoutPermitted, useCashSessionStore } from "@/stores/cash-session-store";
import { useSupplierStore } from "@/stores/supplier-store";

export function StoreSetupChecklist(): ReactElement {
  const locale = usePosUiStore((state) => state.locale);
  const setView = useAppViewStore((state) => state.setView);
  const session = useSessionStore((state) => state.session);
  const warehouses = useSessionStore((state) => state.warehouses);
  const cashSession = useCashSessionStore((state) => state.session);
  const refreshCash = useCashSessionStore((state) => state.refresh);
  const loadWarehouses = useSessionStore((state) => state.loadWarehouses);
  const suppliers = useSupplierStore((state) => state.suppliers);
  const searchSuppliers = useSupplierStore((state) => state.search);

  const token = session?.token ?? null;
  useEffect(() => {
    if (token !== null) {
      void refreshCash();
    }
  }, [refreshCash, token]);
  useEffect(() => {
    if (warehouses.length === 0) {
      void loadWarehouses();
    }
  }, [warehouses.length, loadWarehouses]);
  useEffect(() => {
    if (token !== null) {
      void searchSuppliers(token, "");
    }
  }, [searchSuppliers, token]);

  const steps: Array<{ done: boolean; label: string; go: () => void }> = [
    {
      done: warehouses.length > 0,
      label: t(locale, "onb.stepDepot"),
      go: () => {
        setView("stock");
      },
    },
    {
      done: false,
      label: t(locale, "onb.stepCatalog"),
      go: () => {
        setView("catalog");
      },
    },
    {
      done: suppliers.length > 0,
      label: t(locale, "onb.stepSupplier"),
      go: () => {
        setView("suppliers");
      },
    },
    {
      done: isCheckoutPermitted(cashSession),
      label: t(locale, "onb.stepSession"),
      go: () => {
        setView("pos");
      },
    },
  ];

  return (
    <div className="mt-4 w-full max-w-md rounded-xl border border-accent-500/40 bg-amber-50 p-4 text-start dark:bg-amber-950/20">
      <p className="text-sm font-black">{t(locale, "onb.title")}</p>
      <p className="mb-2 text-xs font-bold text-slate-500">{t(locale, "onb.lead")}</p>
      <div className="flex flex-col gap-1">
        {steps.map((step, index) => (
          <button
            key={step.label}
            type="button"
            onClick={step.go}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/30"
          >
            <span
              aria-hidden="true"
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                step.done
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-300 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
              }`}
            >
              {step.done ? "✓" : `${index + 1}`}
            </span>
            <span className="flex-1">{step.label}</span>
            {!step.done && (
              <span className="rounded-md bg-accent-500 px-2 py-0.5 text-[11px] font-black text-slate-950">
                {t(locale, "onb.go")}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
