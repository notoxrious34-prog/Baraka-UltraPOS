/**
 * Quality-status registry (TASK-DSN-118 — continuous visual verdict).
 *
 * Static, auditable snapshot of the last live visual gate (AUD-062,
 * 2026-11-28, 9.2/10) per settings module × locale × theme. The About tab
 * renders this — no filesystem reads in the browser. Update the matrix
 * when a new live round measures more cells; never mark a cell measured
 * without a screenshot/evidence behind it.
 */

export type QualityModule =
  | "caisse"
  | "catalogue"
  | "stock"
  | "clients"
  | "documents"
  | "fournisseurs"
  | "rapports"
  | "parametres"
  | "utilisateurs";

export interface QualityModuleRow {
  module: QualityModule;
  frLight: boolean;
  frDark: boolean;
  arLight: boolean;
  arDark: boolean;
}

export interface QualityStatus {
  /** Last live score, display string (`9.2/10`). */
  score: string;
  /** Gate date (`YYYY-MM-DD`). */
  gateDate: string;
  /** Open items count (§5 of the audit report). */
  pending: number;
  modules: QualityModuleRow[];
}

export const QUALITY_STATUS: QualityStatus = {
  score: "9.2/10",
  gateDate: "2026-11-28",
  pending: 5,
  modules: [
    { module: "caisse", frLight: true, frDark: false, arLight: true, arDark: true },
    { module: "catalogue", frLight: true, frDark: false, arLight: true, arDark: false },
    { module: "stock", frLight: true, frDark: false, arLight: true, arDark: true },
    { module: "clients", frLight: true, frDark: false, arLight: false, arDark: false },
    { module: "documents", frLight: true, frDark: false, arLight: false, arDark: false },
    { module: "fournisseurs", frLight: true, frDark: false, arLight: false, arDark: true },
    { module: "rapports", frLight: true, frDark: false, arLight: false, arDark: true },
    { module: "parametres", frLight: true, frDark: false, arLight: true, arDark: false },
    { module: "utilisateurs", frLight: true, frDark: false, arLight: false, arDark: false },
  ],
};
