/**
 * About tab (DSN-047): official brand showcase — golden logo, version,
 * offline-first trust credentials. Read-only; no session required.
 */

import type { ReactElement } from "react";
import { aboutVersionLine, t, type I18nKey } from "@/lib/i18n";
import type { Locale } from "@/types/pos";
import { QUALITY_STATUS, type QualityModule } from "@/lib/quality-status";
import barakaLogo from "@/assets/logo/baraka-logo.png";

const MODULE_KEYS: Record<QualityModule, I18nKey> = {
  caisse: "quality.modCaisse",
  catalogue: "quality.modCatalogue",
  stock: "quality.modStock",
  clients: "quality.modClients",
  documents: "quality.modDocuments",
  fournisseurs: "quality.modFournisseurs",
  rapports: "quality.modRapports",
  parametres: "quality.modParametres",
  utilisateurs: "quality.modUtilisateurs",
};

export function AboutTab({ locale }: { locale: Locale }): ReactElement {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-3 overflow-y-auto p-6 text-center">
      <img
        src={barakaLogo}
        alt="Baraka"
        className="h-32 w-32 select-none object-contain drop-shadow-md"
      />
      <h2 className="text-xl font-black">{t(locale, "app.title")}</h2>
      <p className="text-sm font-bold text-amber-700 dark:text-amber-300">
        {t(locale, "brand.tagline")}
      </p>
      <p className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
        {aboutVersionLine(locale)}
      </p>
      <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
        {t(locale, "about.offline")}
      </p>
      <p className="text-[11px] text-slate-400 dark:text-slate-500">
        {t(locale, "about.copyright")}
      </p>
      <section
        aria-label={t(locale, "quality.title")}
        className="w-full max-w-sm rounded-xl border border-slate-200 p-3 text-start dark:border-slate-700"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black">{t(locale, "quality.title")}</h3>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
            {QUALITY_STATUS.score}
          </span>
        </div>
        <p className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
          {t(locale, "quality.date")} {QUALITY_STATUS.gateDate} — {t(locale, "quality.pending")}{" "}
          {QUALITY_STATUS.pending}
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {QUALITY_STATUS.modules.map((row) => (
            <li
              key={row.module}
              className="flex items-center justify-between gap-2 text-[11px] font-bold"
            >
              <span>{t(locale, MODULE_KEYS[row.module])}</span>
              <span className="flex gap-1" aria-hidden="true">
                {[
                  { on: row.frLight, label: "FR☀" },
                  { on: row.frDark, label: "FR☾" },
                  { on: row.arLight, label: "AR☀" },
                  { on: row.arDark, label: "AR☾" },
                ].map((cell) => (
                  <span
                    key={cell.label}
                    className={
                      cell.on
                        ? "rounded bg-emerald-100 px-1 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                        : "rounded bg-slate-100 px-1 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                    }
                  >
                    {cell.on ? "✓" : "—"}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
