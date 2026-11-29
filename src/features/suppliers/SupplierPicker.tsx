/**
 * Searchable supplier picker (TASK-BRK-137 / PROP-02): replaces the raw
 * UUID paste field. Debounced directory search (175ms, ticket-guarded —
 * the DSN-067 pattern), result rows with name/phone/balance, and an inline
 * "+ Nouveau" quick-create that selects the saved supplier immediately.
 */

import { useEffect, useRef, useState, type ReactElement } from "react";
import { t } from "@/lib/i18n";
import { createDebouncedSearchRunner } from "@/lib/debounced-search";
import { usePosUiStore } from "@/stores/pos-ui-store";
import { useSupplierStore } from "@/stores/supplier-store";
import { SupplierFormModal } from "@/features/suppliers/SupplierFormModal";
import { formatMoney } from "@/lib/money";

export function SupplierPicker({ token }: { token: string }): ReactElement {
  const locale = usePosUiStore((state) => state.locale);
  const suppliers = useSupplierStore((state) => state.suppliers);
  const selected = useSupplierStore((state) => state.selected);
  const loading = useSupplierStore((state) => state.loading);
  const search = useSupplierStore((state) => state.search);
  const select = useSupplierStore((state) => state.select);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const searchRef = useRef<ReturnType<typeof createDebouncedSearchRunner> | null>(null);
  const mountedRef = useRef(false);
  if (searchRef.current === null) {
    const runner = createDebouncedSearchRunner({
      delayMs: 175,
      onSearch: (firedQuery) => {
        void search(token, firedQuery);
      },
    });
    searchRef.current = runner;
  }
  useEffect(() => {
    if (!mountedRef.current) {
      // First paint lists the whole directory at once (store contract).
      mountedRef.current = true;
      void search(token, "");
      return;
    }
    searchRef.current?.search(query);
  }, [query, search, token]);
  useEffect(
    () => () => {
      searchRef.current?.dispose();
    },
    [],
  );

  if (selected !== null) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
        <div className="min-w-0">
          <p className="truncate text-sm font-black">{selected.name}</p>
          <p className="font-mono text-[11px] text-slate-500">
            {selected.phone ?? "—"} · <bdi dir="ltr">{formatMoney(selected.currentBalanceCentimes, locale)}</bdi>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            select(null);
            setQuery("");
          }}
          className="shrink-0 rounded-md bg-slate-200 px-2 py-1 text-xs font-bold hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
        >
          {t(locale, "sup.clearSearch")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-bold text-slate-500">{t(locale, "sup.pickLead")}</label>
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              searchRef.current?.flush();
            } else if (event.key === "Escape") {
              searchRef.current?.reset();
              setQuery("");
            }
          }}
          placeholder={t(locale, "sup.pickSearch")}
          className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold outline-none focus:border-primary-600 dark:border-slate-700 dark:bg-slate-800"
        />
        <button
          type="button"
          onClick={() => {
            setCreating(true);
          }}
          className="h-9 shrink-0 rounded-lg bg-accent-500 px-3 text-xs font-black text-slate-950 hover:bg-amber-400"
        >
          {t(locale, "sup.pickNew")}
        </button>
      </div>
      {loading && <p className="text-xs font-bold">{t(locale, "cash.loading")}</p>}
      {suppliers.length > 0 ? (
        <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-lg border border-slate-200 p-1 dark:border-slate-700">
          {suppliers.map((supplier) => (
            <button
              key={supplier.id}
              type="button"
              onClick={() => {
                select(supplier);
              }}
              className="rounded-md px-2 py-1 text-start hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="block truncate text-xs font-black">{supplier.name}</span>
              <span className="font-mono text-[11px] text-slate-500">
                {supplier.phone ?? "—"} ·{" "}
                <bdi dir="ltr">{formatMoney(supplier.currentBalanceCentimes, locale)}</bdi>
              </span>
            </button>
          ))}
        </div>
      ) : (
        !loading && (
          <button
            type="button"
            onClick={() => {
              setCreating(true);
            }}
            className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-bold text-slate-500 hover:border-accent-500 hover:text-slate-800 dark:border-slate-700 dark:hover:text-slate-200"
          >
            {t(locale, "sup.pickNone")}
          </button>
        )
      )}
      {creating && (
        <SupplierFormModal
          token={token}
          initial={null}
          onClose={() => {
            setCreating(false);
          }}
          onSaved={(view) => {
            select(view);
            setCreating(false);
            setQuery("");
          }}
        />
      )}
    </div>
  );
}
