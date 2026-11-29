/**
 * Série-fill panel (TASK-DSN-117 C2 — structural compose).
 *
 * Second tab of the assortment modal: pick one variant model + color,
 * enter pieces per size and a série count, pick the kit header product,
 * then compose atomically (`catalog_compose_serie`). The active depot
 * rides along for the availability report when one is selected; without
 * a depot the compose is structural-only (backend contract). Shortfalls
 * render with required vs on-hand micros — never money here.
 */

import { useEffect, useState, type ReactElement } from "react";
import { t, translateBackendError } from "@/lib/i18n";
import type { Locale } from "@/types/pos";
import {
  ipcComposeSerie,
  ipcMatrixView,
  ipcSearchCatalog,
  type ComposeSerieResult,
  type VariantMatrixRowWire,
  type VariantModelWire,
} from "@/lib/ipc-catalog";
import { microsToQuantity } from "@/features/catalog/catalog-export";
import { buildSerieComposeInput, distinctAxisValues } from "@/features/catalog/serie-fill";
import { useSessionStore } from "@/stores/session-store";

interface KitPick {
  id: string;
  label: string;
}

interface SerieFillPanelProps {
  token: string;
  locale: Locale;
  models: VariantModelWire[];
}

export function SerieFillPanel(props: SerieFillPanelProps): ReactElement {
  const { token, locale, models } = props;
  const warehouse = useSessionStore((state) => state.warehouse);
  const [modelId, setModelId] = useState("");
  const [rows, setRows] = useState<VariantMatrixRowWire[]>([]);
  const [loadingView, setLoadingView] = useState(false);
  const [color, setColor] = useState("");
  const [pieces, setPieces] = useState<Record<string, string>>({});
  const [serieCount, setSerieCount] = useState("1");
  const [kitQuery, setKitQuery] = useState("");
  const [kits, setKits] = useState<KitPick[]>([]);
  const [kitId, setKitId] = useState("");
  const [kitLabel, setKitLabel] = useState("");
  const [searching, setSearching] = useState(false);
  const [composing, setComposing] = useState(false);
  const [result, setResult] = useState<ComposeSerieResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load the 2D grid when the model changes; reset the color/size state.
  useEffect(() => {
    if (modelId === "") {
      setRows([]);
      setColor("");
      setPieces({});
      return;
    }
    setLoadingView(true);
    setError(null);
    setResult(null);
    let cancelled = false;
    ipcMatrixView(token, modelId)
      .then((view) => {
        if (!cancelled) {
          setRows(view);
          setColor("");
          setPieces({});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRows([]);
          setError("INTERNAL_ERROR");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingView(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [modelId, token]);

  const colors = distinctAxisValues(rows, "axis2");
  const sizes = distinctAxisValues(
    rows.filter((row) => color === "" || row.axis2_value === color),
    "axis1",
  );

  const onHandFor = (axis1: string): string => {
    let total = 0n;
    for (const row of rows) {
      if (row.axis1_value !== axis1) {
        continue;
      }
      if (color !== "" && row.axis2_value !== color) {
        continue;
      }
      try {
        const micro = BigInt(row.on_hand_micro === "" ? "0" : row.on_hand_micro);
        if (micro > 0n) {
          total += micro;
        }
      } catch {
        continue;
      }
    }
    return microsToQuantity(total.toString());
  };

  const searchKits = (): void => {
    if (searching || kitQuery.trim() === "") {
      return;
    }
    setSearching(true);
    setError(null);
    ipcSearchCatalog(token, kitQuery.trim(), 20, false)
      .then((products) => {
        setKits(
          products
            .filter((product) => product.is_kit)
            .map((product) => ({
              id: product.product_id,
              label: `${product.sku} — ${locale === "ar-DZ" ? product.name_ar : product.name_fr}`,
            })),
        );
      })
      .catch(() => {
        setKits([]);
        setError("INTERNAL_ERROR");
      })
      .finally(() => {
        setSearching(false);
      });
  };

  const compose = (): void => {
    if (composing) {
      return;
    }
    const validated = buildSerieComposeInput({
      kitId,
      modelId,
      axis2Value: color,
      piecesBySize: pieces,
      warehouseId: warehouse?.id ?? null,
      serieCountRaw: serieCount,
    });
    if (!validated.ok) {
      const key =
        validated.error === "serieNeedModel"
          ? "cat.serieNeedModel"
          : validated.error === "serieNeedColor"
            ? "cat.serieNeedColor"
            : validated.error === "serieNeedKit"
              ? "cat.serieNeedKit"
              : validated.error === "serieBadCount"
                ? "cat.serieBadCount"
                : "cat.serieNeedPieces";
      setError(t(locale, key));
      return;
    }
    setComposing(true);
    setError(null);
    setResult(null);
    ipcComposeSerie(token, {
      kit_id: validated.input.kit_id,
      model_id: validated.input.model_id,
      axis2_value: validated.input.axis2_value,
      lines: validated.input.lines.map((line) => ({
        axis1_value: line.axis1_value,
        pieces: line.pieces,
      })),
      warehouse_id: validated.input.warehouse_id,
      serie_count: validated.input.serie_count,
    })
      .then((outcome) => {
        setResult(outcome);
      })
      .catch((failure: unknown) => {
        setError(translateBackendError(typeof failure === "string" ? failure : "INTERNAL_ERROR", locale));
      })
      .finally(() => {
        setComposing(false);
      });
  };

  return (
    <div className="flex min-h-0 shrink flex-col gap-2 overflow-y-auto">
      <label className="flex flex-col gap-1 text-xs font-black">
        {t(locale, "cat.serieModel")}
        <select
          value={modelId}
          onChange={(event) => {
            setModelId(event.target.value);
          }}
          className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-800"
        >
          <option value="">—</option>
          {models.map((row) => (
            <option key={row.model_id} value={row.model_id}>
              {locale === "ar-DZ" ? row.name_ar : row.name_fr}
            </option>
          ))}
        </select>
      </label>
      {loadingView && <p className="text-xs font-bold">{t(locale, "cat.assortLoad")}</p>}
      {modelId !== "" && colors.length > 0 && (
        <label className="flex flex-col gap-1 text-xs font-black">
          {t(locale, "cat.serieColor")}
          <select
            value={color}
            onChange={(event) => {
              setColor(event.target.value);
              setPieces({});
              setResult(null);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-800"
          >
            <option value="">—</option>
            {colors.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      )}
      {sizes.length > 0 && (
        <fieldset className="rounded-lg border border-slate-200 p-2 dark:border-slate-700">
          <legend className="px-1 text-xs font-black opacity-70">{t(locale, "cat.seriePieces")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {sizes.map((size) => (
              <label key={size} className="flex flex-col gap-1 text-xs font-bold">
                <span>
                  {size} <span className="opacity-60">({onHandFor(size)})</span>
                </span>
                <input
                  value={pieces[size] ?? ""}
                  inputMode="numeric"
                  onChange={(event) => {
                    const next = event.target.value;
                    setPieces((current) => ({ ...current, [size]: next }));
                    setResult(null);
                  }}
                  placeholder="0"
                  className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-800"
                />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-black">
          {t(locale, "cat.serieCount")}
          <input
            value={serieCount}
            inputMode="numeric"
            onChange={(event) => {
              setSerieCount(event.target.value);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-800"
          />
        </label>
        <div className="flex flex-col gap-1 text-xs font-black">
          {t(locale, "cat.serieWarehouse")}
          <span className="flex h-10 items-center rounded-lg bg-slate-100 px-2 text-sm dark:bg-slate-800">
            {warehouse !== null ? `${warehouse.code} — ${warehouse.name}` : "—"}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-1 text-xs font-black">
        {t(locale, "cat.serieKit")}
        {kitLabel !== "" && (
          <p className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
            {kitLabel}
          </p>
        )}
        <div className="flex gap-2">
          <input
            value={kitQuery}
            onChange={(event) => {
              setKitQuery(event.target.value);
            }}
            placeholder={t(locale, "cat.serieKitSearch")}
            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold dark:border-slate-600 dark:bg-slate-800"
          />
          <button
            type="button"
            disabled={searching || kitQuery.trim() === ""}
            onClick={searchKits}
            className="h-10 shrink-0 rounded-lg bg-slate-200 px-3 text-sm font-black hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            {t(locale, "cat.serieKitGo")}
          </button>
        </div>
        {kits.length > 0 && (
          <div className="flex max-h-32 flex-col gap-1 overflow-y-auto rounded-lg border border-slate-200 p-1 dark:border-slate-700">
            {kits.map((kit) => (
              <button
                key={kit.id}
                type="button"
                onClick={() => {
                  setKitId(kit.id);
                  setKitLabel(kit.label);
                  setKits([]);
                  setResult(null);
                }}
                className="rounded-md px-2 py-1.5 text-start text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {kit.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {error !== null && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-bold text-red-700 dark:bg-red-900/30 dark:text-red-200">
          {error}
        </p>
      )}
      {result !== null && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100">
          <p>
            {t(locale, "cat.serieComponents")} : {result.component_count} — {t(locale, "cat.serieTotalPieces")} :{" "}
            {result.total_pieces}
          </p>
          {result.shortfalls.length > 0 ? (
            <ul className="mt-1 flex flex-col gap-1">
              {result.shortfalls.map((gap) => (
                <li key={gap.product_id}>
                  {t(locale, "cat.serieShortfall")} : {gap.sku} — {t(locale, "cat.serieRequired")} :{" "}
                  {microsToQuantity(gap.required_micro)} — {t(locale, "cat.serieOnHand")} :{" "}
                  {microsToQuantity(gap.on_hand_micro)}
                </li>
              ))}
            </ul>
          ) : (
            <p>{t(locale, "cat.serieNoShortfall")}</p>
          )}
        </div>
      )}
      <button
        type="button"
        disabled={composing || modelId === ""}
        onClick={compose}
        className="h-10 shrink-0 rounded-lg bg-primary-600 px-4 text-sm font-black text-white hover:bg-primary-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {composing ? t(locale, "cat.serieComposing") : t(locale, "cat.serieCompose")}
      </button>
    </div>
  );
}
