/**
 * Série-fill input helpers (TASK-DSN-117 C2 — structural compose).
 *
 * Pure validation for the size-run → kit composition call: the operator
 * picks a model + second-axis value, enters pieces per first-axis size and
 * a série count; this module turns raw strings into the validated compose
 * input or a stable UI error key. No I/O, no floats — pieces are plain
 * integer counts (NOT money, NOT micros).
 */

export interface SerieSizeEntry {
  /** First-axis value (`M`, `L`, …). */
  axis1Value: string;
  /** Live on-hand micros for display (opaque here, summed upstream). */
  onHandMicro: string;
}

/** Validated size-run line for `ComposeSerieWire`. */
export interface SerieComposeLine {
  axis1_value: string;
  pieces: number;
}

/** Validated compose input (mirrors `ComposeSerieWire`). */
export interface SerieComposeInput {
  kit_id: string;
  model_id: string;
  axis2_value: string;
  lines: SerieComposeLine[];
  warehouse_id: string | null;
  serie_count: number;
}

/** Stable UI error keys (the panel maps them to `t()` strings). */
export type SerieInputError =
  | "serieNeedModel"
  | "serieNeedColor"
  | "serieNeedPieces"
  | "serieNeedKit"
  | "serieBadCount";

/** Distinct values of one axis in first-seen order. */
export function distinctAxisValues(
  rows: Array<{ axis1_value: string; axis2_value: string }>,
  axis: "axis1" | "axis2",
): string[] {
  const seen: string[] = [];
  for (const row of rows) {
    const value = axis === "axis1" ? row.axis1_value : row.axis2_value;
    if (!seen.includes(value)) {
      seen.push(value);
    }
  }
  return seen;
}

/** Parse a non-negative integer count (`""` = 0); `null` when malformed. */
export function parsePieces(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return 0;
  }
  if (!/^[0-9]+$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) {
    return null;
  }
  return value;
}

/**
 * Validate raw panel state into the compose input. At least one size must
 * carry a strictly positive piece count; the série count must be a
 * positive integer (capped at 9999); kit, model and color are required.
 */
export function buildSerieComposeInput(args: {
  kitId: string;
  modelId: string;
  axis2Value: string;
  piecesBySize: Record<string, string>;
  warehouseId: string | null;
  serieCountRaw: string;
}): { ok: true; input: SerieComposeInput } | { ok: false; error: SerieInputError } {
  if (args.modelId.trim() === "") {
    return { ok: false, error: "serieNeedModel" };
  }
  if (args.axis2Value.trim() === "") {
    return { ok: false, error: "serieNeedColor" };
  }
  if (args.kitId.trim() === "") {
    return { ok: false, error: "serieNeedKit" };
  }
  const countTrimmed = args.serieCountRaw.trim();
  if (!/^[0-9]+$/.test(countTrimmed)) {
    return { ok: false, error: "serieBadCount" };
  }
  const serieCount = Number(countTrimmed);
  if (!Number.isSafeInteger(serieCount) || serieCount < 1 || serieCount > 9999) {
    return { ok: false, error: "serieBadCount" };
  }
  const lines: SerieComposeLine[] = [];
  for (const [axis1Value, raw] of Object.entries(args.piecesBySize)) {
    const pieces = parsePieces(raw);
    if (pieces === null) {
      return { ok: false, error: "serieNeedPieces" };
    }
    if (pieces > 0) {
      lines.push({ axis1_value: axis1Value, pieces });
    }
  }
  if (lines.length === 0) {
    return { ok: false, error: "serieNeedPieces" };
  }
  return {
    ok: true,
    input: {
      kit_id: args.kitId.trim(),
      model_id: args.modelId.trim(),
      axis2_value: args.axis2Value.trim(),
      lines,
      warehouse_id: args.warehouseId,
      serie_count: serieCount,
    },
  };
}
