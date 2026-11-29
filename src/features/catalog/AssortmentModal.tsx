/**
 * WhatsApp assortment modal (TASK-DSN-117 — WhatsApp, priceless).
 *
 * Read-only flow: list variant models → pick → generate the share text
 * from live `catalog_matrix_view` stock → copy for WhatsApp or download
 * a `.txt` file. Prices never ride this screen: the builder input types
 * carry no price field (same priceless invariant as the BRK-126 sheet).
 */

import { useEffect, useState, type ReactElement } from "react";
import { t } from "@/lib/i18n";
import type { Locale } from "@/types/pos";
import { ipcMatrixModels, ipcMatrixView, type VariantModelWire } from "@/lib/ipc-catalog";
import {
  buildAssortmentMessage,
  type AssortModel,
  type AssortPriceMode,
} from "@/features/catalog/assortment-whatsapp";
import { buildAssortmentHtml } from "@/features/catalog/assortment-pdf";
import { SerieFillPanel } from "@/features/catalog/SerieFillPanel";
import { printTicketDocument } from "@/features/tickets/graphique-ticket";
import { downloadTextFile } from "@/features/catalog/desktop-download";

interface AssortmentModalProps {
  isOpen: boolean;
  token: string;
  locale: Locale;
  onClose: () => void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    const nav = navigator as Navigator & { clipboard?: { writeText(value: string): Promise<void> } };
    if (nav.clipboard !== undefined) {
      await nav.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path below.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "absolute";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const done = document.execCommand("copy");
    document.body.removeChild(area);
    return done;
  } catch {
    return false;
  }
}

export function AssortmentModal(props: AssortmentModalProps): ReactElement | null {
  const { isOpen, token, locale } = props;
  const [models, setModels] = useState<VariantModelWire[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  /** Price mode (DSN-117 C1): `none` reproduces the v1 priceless message. */
  const [priceMode, setPriceMode] = useState<AssortPriceMode>("none");
  const [lastAssort, setLastAssort] = useState<AssortModel[] | null>(null);
  /** Active tab (DSN-117 C2): message flow or structural série-fill. */
  const [tab, setTab] = useState<"message" | "serie">("message");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setMessage(null);
    setNote(null);
    setFailed(false);
    setLastAssort(null);
    setLoading(true);
    let cancelled = false;
    ipcMatrixModels(token)
      .then((rows) => {
        if (!cancelled) {
          setModels(rows);
          setSelected(rows.map((row) => row.model_id));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setModels([]);
          setSelected([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, token]);

  if (!isOpen) {
    return null;
  }

  const toggle = (modelId: string): void => {
    setSelected((current) =>
      current.includes(modelId) ? current.filter((id) => id !== modelId) : [...current, modelId],
    );
    setMessage(null);
    setNote(null);
    setLastAssort(null);
  };

  const pickMode = (mode: AssortPriceMode): void => {
    setPriceMode(mode);
    setMessage(null);
    setNote(null);
    setLastAssort(null);
  };

  const generate = (): void => {
    if (generating || selected.length === 0) {
      if (selected.length === 0) {
        setNote(t(locale, "cat.assortNoSelection"));
      }
      return;
    }
    setGenerating(true);
    setNote(null);
    const stamp = new Date().toISOString().slice(0, 10);
    void (async () => {
      try {
        const picked = models.filter((row) => selected.includes(row.model_id));
        const views = await Promise.all(picked.map(async (row) => ipcMatrixView(token, row.model_id)));
        const assort: AssortModel[] = picked.map((row, index) => ({
          nameFr: row.name_fr,
          nameAr: row.name_ar,
          axis1Name: row.axis1_name,
          axis2Name: row.axis2_name,
          cells: (views[index] ?? []).map((cell) => ({
            axis1Value: cell.axis1_value,
            axis2Value: cell.axis2_value,
            onHandMicro: cell.on_hand_micro,
            salePriceCentimes: cell.sale_price_centimes,
            wholesalePriceCentimes: cell.default_unit?.wholesale_price_centimes ?? null,
            superGrosPriceCentimes: cell.default_unit?.super_gros_price_centimes ?? null,
          })),
        }));
        setLastAssort(assort);
        setMessage(buildAssortmentMessage(assort, locale, stamp, priceMode));
      } catch {
        setFailed(true);
      } finally {
        setGenerating(false);
      }
    })();
  };

  const copy = (): void => {
    if (message === null) {
      return;
    }
    void copyToClipboard(message).then((done) => {
      setNote(t(locale, done ? "cat.assortCopied" : "cat.assortCopyFailed"));
    });
  };

  const download = (): void => {
    if (message === null) {
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const outcome = downloadTextFile(message, `${t(locale, "cat.assortFilename")}-${stamp}.txt`, "text/plain;charset=utf-8");
    setNote(outcome.ok ? outcome.filename : t(locale, "cat.assortCopyFailed"));
  };

  /** Dispatch the A4 sheet through the hidden-iframe pipeline (DSN-083):
   * paper print or Save-as-PDF, zero new dependencies. */
  const printPdf = (): void => {
    if (lastAssort === null) {
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const html = buildAssortmentHtml(lastAssort, {
      locale,
      dateStamp: stamp,
      priceMode,
      strings: {
        title: t(locale, "cat.assortDocTitle"),
        color: t(locale, "cat.assortTableColor"),
        size: t(locale, "cat.assortTableSize"),
        qty: t(locale, "cat.assortTableQty"),
        price: t(locale, "cat.assortTablePrice"),
        models: t(locale, "cat.assortModels"),
        pieces: t(locale, "cat.assortPieces"),
        footer: t(locale, "cat.assortDocFooter"),
      },
    });
    printTicketDocument(html);
    setNote(t(locale, "cat.assortPdf"));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(locale, priceMode === "none" ? "cat.assortTitle" : "cat.assortTitlePriced")}
        className="flex max-h-full w-full max-w-2xl flex-col gap-3 overflow-hidden rounded-xl bg-white p-4 dark:bg-slate-900"
      >
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <h2 className="flex-1 text-sm font-black">{t(locale, priceMode === "none" ? "cat.assortTitle" : "cat.assortTitlePriced")}</h2>
          <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
            {priceMode === "none"
              ? t(locale, "cat.assortPricelessNote")
              : t(locale, priceMode === "wholesale" ? "cat.assortPriceWholesale" : "cat.assortPriceSuperGros")}
          </span>
          <button
            type="button"
            onClick={props.onClose}
            aria-label={t(locale, "cat.assortClose")}
            className="h-10 rounded-lg bg-slate-200 px-3 text-sm font-black hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            ✕
          </button>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2" role="tablist" aria-label="assort-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "message"}
            onClick={() => {
              setTab("message");
            }}
            className={
              tab === "message"
                ? "h-9 rounded-lg bg-primary-600 px-3 text-xs font-black text-white"
                : "h-9 rounded-lg bg-slate-200 px-3 text-xs font-black hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
            }
          >
            {t(locale, "cat.assortGenerate")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "serie"}
            onClick={() => {
              setTab("serie");
            }}
            className={
              tab === "serie"
                ? "h-9 rounded-lg bg-primary-600 px-3 text-xs font-black text-white"
                : "h-9 rounded-lg bg-slate-200 px-3 text-xs font-black hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
            }
          >
            {t(locale, "cat.serieTab")}
          </button>
        </div>
        {tab === "serie" ? (
          <SerieFillPanel token={token} locale={locale} models={models} />
        ) : (
          <>
        <div className="flex shrink-0 flex-wrap items-center gap-2" role="radiogroup" aria-label="price-mode">
          {(["none", "wholesale", "super_gros"] as AssortPriceMode[]).map((mode) => {
            const active = priceMode === mode;
            const label =
              mode === "none"
                ? t(locale, "cat.assortPriceNone")
                : t(locale, mode === "wholesale" ? "cat.assortPriceWholesale" : "cat.assortPriceSuperGros");
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  pickMode(mode);
                }}
                className={
                  active
                    ? "h-9 rounded-lg bg-primary-600 px-3 text-xs font-black text-white"
                    : "h-9 rounded-lg bg-slate-200 px-3 text-xs font-black hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
                }
              >
                {label}
              </button>
            );
          })}
        </div>
        {loading ? (
          <p className="text-xs font-bold">{t(locale, "cat.assortLoad")}</p>
        ) : models.length === 0 ? (
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {t(locale, "cat.assortEmptyModels")}
          </p>
        ) : (
          <fieldset className="min-h-0 shrink overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
            <legend className="px-1 text-xs font-black opacity-70">{t(locale, "cat.assortSelect")}</legend>
            {models.map((row) => (
              <label key={row.model_id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={selected.includes(row.model_id)}
                  onChange={() => {
                    toggle(row.model_id);
                  }}
                  className="h-4 w-4"
                />
                <span className="min-w-0 flex-1 truncate">
                  {locale === "ar-DZ" ? row.name_ar : row.name_fr}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {failed && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-bold text-red-700 dark:bg-red-900/30 dark:text-red-200">
            INTERNAL_ERROR
          </p>
        )}
        {message !== null && (
          <pre className="min-h-24 max-h-64 shrink overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-100 p-3 font-mono text-xs leading-relaxed dark:bg-slate-800">
            {message}
          </pre>
        )}
        {note !== null && (
          <p role="status" className="text-xs font-black text-emerald-700 dark:text-emerald-300">
            {"✓ "}
            {note}
          </p>
        )}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || models.length === 0 || generating}
            onClick={generate}
            className="h-10 flex-1 rounded-lg bg-primary-600 px-4 text-sm font-black text-white hover:bg-primary-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? t(locale, "cat.assortGenerating") : t(locale, "cat.assortGenerate")}
          </button>
          <button
            type="button"
            disabled={message === null}
            onClick={copy}
            className="h-10 rounded-lg bg-slate-200 px-4 text-sm font-black hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            {t(locale, "cat.assortCopy")}
          </button>
          <button
            type="button"
            disabled={message === null}
            onClick={download}
            className="h-10 rounded-lg bg-slate-200 px-4 text-sm font-black hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            {t(locale, "cat.assortDownload")}
          </button>
          <button
            type="button"
            disabled={lastAssort === null}
            onClick={printPdf}
            className="h-10 rounded-lg bg-slate-200 px-4 text-sm font-black hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            {t(locale, "cat.assortPdf")}
          </button>
        </div>
          </>
        )}
      </div>
    </div>
  );
}
