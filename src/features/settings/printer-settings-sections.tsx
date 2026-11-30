/**
 * Printer settings presentational sections (PROP-03 / TASK-BRK-144):
 * the numbered `Section` card and the `RoleGroup` routing group, extracted
 * verbatim from `PrinterSettingsTab.tsx` so the tab file holds only the
 * settings state + persistence wiring. No behaviour change.
 */

import type { ReactElement, ReactNode } from "react";
import { t } from "@/lib/i18n";
import type { Locale } from "@/types/pos";
import type { PrinterTransport } from "@/lib/ipc";
import { PrinterIcon, SettingsIcon } from "@/components/icons";

// TEMPORARY-DIAGNOSTIC (BRK-100 — remove in lock-in): label/note keys per mode.
export const PROBE_LABEL_KEYS = {
  normal: "settings.tsplProbeNormal",
  no_codepage: "settings.tsplProbeNoCodepage",
  ascii_only: "settings.tsplProbeAsciiOnly",
  font1_only: "settings.tsplProbeFont1Only",
} as const;

export const PROBE_NOTE_KEYS = {
  normal: "settings.tsplProbeNoteNormal",
  no_codepage: "settings.tsplProbeNoteNoCodepage",
  ascii_only: "settings.tsplProbeNoteAsciiOnly",
  font1_only: "settings.tsplProbeNoteFont1Only",
} as const;

// TASK-PRT-05: numbered section card — title + description + body.
export function Section({
  index,
  title,
  desc,
  children,
}: {
  index: string;
  title: string;
  desc: string;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex items-baseline gap-2">
        <span
          aria-hidden="true"
          className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-black tabular-nums dark:bg-slate-700"
        >
          {index}
        </span>
        <h2 className="text-sm font-black">{title}</h2>
      </div>
      <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{desc}</p>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

// BRK-113: one role routing group — arm toggle + primary/fallback queues.
export function RoleGroup({
  title,
  desc,
  arm,
  onArm,
  queue,
  onQueue,
  fallback,
  onFallback,
  disabled,
  armButton,
  inputClass,
  locale,
}: {
  title: string;
  desc: string;
  arm: PrinterTransport;
  onArm: (arm: PrinterTransport) => void;
  queue: string;
  onQueue: (value: string) => void;
  fallback: string;
  onFallback: (value: string) => void;
  disabled: boolean;
  armButton: (active: boolean) => string;
  inputClass: string;
  locale: Locale;
}): ReactElement {
  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <p className="text-sm font-black">{title}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{desc}</p>
      <div
        role="group"
        aria-label={title}
        className="mt-2 flex gap-1 rounded border border-slate-300 p-1 dark:border-slate-600"
      >
        <button
          type="button"
          aria-pressed={arm === "serial"}
          disabled={disabled}
          onClick={() => {
            onArm("serial");
          }}
          className={armButton(arm === "serial")}
        >
          <SettingsIcon className="h-4 w-4" />
          <span>{t(locale, "settings.printerTransportSerial")}</span>
        </button>
        <button
          type="button"
          aria-pressed={arm === "spooler"}
          disabled={disabled}
          onClick={() => {
            onArm("spooler");
          }}
          className={armButton(arm === "spooler")}
        >
          <PrinterIcon className="h-4 w-4" />
          <span>{t(locale, "settings.printerTransportSpooler")}</span>
        </button>
      </div>
      {arm === "spooler" ? (
        <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-bold">{t(locale, "settings.rolePrimaryQueue")}</span>
            <bdi dir="ltr" className="contents">
              <input
                className={`${inputClass} tabular-nums`}
                value={queue}
                disabled={disabled}
                placeholder={t(locale, "settings.printerQueuePlaceholder")}
                onChange={(event) => {
                  onQueue(event.target.value);
                }}
              />
            </bdi>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-bold">{t(locale, "settings.roleFallbackQueue")}</span>
            <bdi dir="ltr" className="contents">
              <input
                className={`${inputClass} tabular-nums`}
                value={fallback}
                disabled={disabled}
                placeholder="—"
                onChange={(event) => {
                  onFallback(event.target.value);
                }}
              />
            </bdi>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t(locale, "settings.roleFallbackHelp")}
            </span>
          </label>
        </div>
      ) : null}
    </div>
  );
}
