import { t } from "@/lib/i18n";
import type { Locale } from "@/types/pos";

/**
 * Localized depot display name (TASK-AUD-062/V4).
 *
 * The seeded DEP-01 row carries a French-only name (`Dépôt Principal`,
 * immutable migration 0012). In the Arabic UI the untouched seed maps to
 * its Arabic equivalent; anything renamed — or any custom depot — always
 * shows its stored name, so an operator rename can never be masked.
 */
export function displayWarehouseName(
  code: string,
  name: string,
  locale: Locale,
): string {
  if (
    locale === "ar-DZ" &&
    code === "DEP-01" &&
    name === "Dépôt Principal"
  ) {
    return t(locale, "wh.seedDepotPrincipal");
  }
  return name;
}
