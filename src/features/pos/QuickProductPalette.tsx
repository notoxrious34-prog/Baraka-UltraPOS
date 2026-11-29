/**
 * Quick-products palette (TASK-DSN-069, extended TASK-DSN-076).
 *
 * Up to 8 single-click / Alt+1..8 chips for barcode-less bulk items, mounted
 * inside the discovery column (CartPanel structurally unreachable). Bounded
 * height, no layout shift: `shrink-0`, two compact rows max, inner scroll only
 * on overflow. Empty slots render dashed; the last dispatched chip flashes.
 * When the palette is disabled the component renders nothing (the discovery
 * grid reclaims the vertical space); the gear button opens the slot
 * customization dialog.
 */

import { useEffect, useRef, type ReactElement } from "react";
import { usePosUiStore } from "@/stores/pos-ui-store";
import { useSessionStore } from "@/stores/session-store";
import {
  QUICK_SLOT_COUNT,
  useQuickProductsStore,
} from "@/stores/quick-products-store";
import { ipcSearchCatalog } from "@/lib/ipc";
import { t } from "@/lib/i18n";

const FLASH_MS = 600;

export function QuickProductPalette(): ReactElement | null {
  const locale = usePosUiStore((state) => state.locale);
  const enabled = useQuickProductsStore((state) => state.enabled);
  const slots = useQuickProductsStore((state) => state.slots);
  const hydrated = useQuickProductsStore((state) => state.hydrated);
  const lastFiredSlot = useQuickProductsStore((state) => state.lastFiredSlot);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // First-run seeding: stored config wins; otherwise the first catalog rows.
  useEffect(() => {
    if (hydrated) {
      return;
    }
    const token = useSessionStore.getState().getSessionToken();
    if (token === null) {
      useQuickProductsStore.getState().hydrate([]);
      return;
    }
    let cancelled = false;
    void ipcSearchCatalog(token, "", QUICK_SLOT_COUNT)
      .then((rows) => {
        if (!cancelled) {
          useQuickProductsStore.getState().hydrate(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          useQuickProductsStore.getState().hydrate([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  useEffect(() => {
    if (lastFiredSlot === null) {
      return;
    }
    if (flashTimer.current !== null) {
      clearTimeout(flashTimer.current);
    }
    flashTimer.current = setTimeout(() => {
      useQuickProductsStore.getState().clearFired();
    }, FLASH_MS);
    return () => {
      if (flashTimer.current !== null) {
        clearTimeout(flashTimer.current);
        flashTimer.current = null;
      }
    };
  }, [lastFiredSlot]);

  // Disabled palette renders nothing: the discovery grid below reclaims the
  // vertical space (no layout shift, no reserved height).
  if (!enabled) {
    return null;
  }

  return (
    <div
      role="toolbar"
      aria-label="Quick products"
      className="flex max-h-16 shrink-0 flex-wrap gap-1 overflow-y-auto"
    >
      {slots.map((product, index) => {
        const label =
          product === null
            ? t(locale, "pos.pinSlot")
            : locale === "ar-DZ"
              ? product.name_ar
              : product.name_fr;
        const fired = lastFiredSlot === index;
        const empty = product === null;
        return (
          <button
            key={index}
            type="button"
            onClick={() => {
              // OBS-08: an empty slot is an affordance, not a dead chip —
              // clicking it opens the pin picker already focused on this slot.
              if (empty) {
                useQuickProductsStore.getState().openSlotConfig(index);
                return;
              }
              useQuickProductsStore.getState().dispatchSlot(index);
            }}
            title={empty ? `Alt+${index + 1} · ${label}` : label}
            aria-label={`Alt+${index + 1} · ${label}`}
            className={`flex h-7 min-w-0 items-center gap-1 rounded-md border px-1.5 text-[11px] font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary-600/50 ${
              empty
                ? "border-dashed border-slate-400 text-slate-500 hover:border-primary-600 hover:bg-sky-50 hover:text-primary-700 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-sky-950/40 dark:hover:text-sky-200"
                : fired
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:border-primary-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-sky-950/40"
            }`}
          >
            <kbd className="rounded border border-line-default bg-surface-sunken px-1 py-0.5 font-mono text-[10px]">
              Alt+{index + 1}
            </kbd>
            <span className="max-w-24 truncate">{label}</span>
          </button>
        );
      })}
      <button
        key="quick-config"
        type="button"
        onClick={() => {
          useQuickProductsStore.getState().setConfigOpen(true);
        }}
        title={t(locale, "pos.customizeQuickProducts")}
        aria-label={t(locale, "pos.customizeQuickProducts")}
        className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 text-[11px] font-bold text-slate-700 outline-none transition-colors hover:border-primary-600 hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-primary-600/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-sky-950/40"
      >
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
        </svg>
      </button>
    </div>
  );
}
