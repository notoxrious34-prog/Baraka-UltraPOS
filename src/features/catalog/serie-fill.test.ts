/**
 * Série-fill input tests (TASK-DSN-117 C2).
 *
 * Pure validation: raw panel strings in, validated compose input or a
 * stable UI error key out. No I/O here.
 */

import { describe, expect, it } from "vitest";
import {
  buildSerieComposeInput,
  distinctAxisValues,
  parsePieces,
} from "@/features/catalog/serie-fill";

describe("distinctAxisValues", () => {
  it("returns first-seen order without duplicates", () => {
    const rows = [
      { axis1_value: "M", axis2_value: "Noir" },
      { axis1_value: "L", axis2_value: "Noir" },
      { axis1_value: "M", axis2_value: "Blanc" },
    ];
    expect(distinctAxisValues(rows, "axis1")).toEqual(["M", "L"]);
    expect(distinctAxisValues(rows, "axis2")).toEqual(["Noir", "Blanc"]);
  });
});

describe("parsePieces", () => {
  it("treats blank as zero and rejects non-integers", () => {
    expect(parsePieces("")).toBe(0);
    expect(parsePieces("4")).toBe(4);
    expect(parsePieces("2.5")).toBeNull();
    expect(parsePieces("-1")).toBeNull();
    expect(parsePieces("abc")).toBeNull();
  });
});

describe("buildSerieComposeInput", () => {
  const base = {
    kitId: "kit-1",
    modelId: "model-1",
    axis2Value: "Noir",
    piecesBySize: { M: "2", L: "4", XL: "0" },
    warehouseId: "dep-1",
    serieCountRaw: "3",
  };

  it("accepts a valid size run and drops zero sizes", () => {
    const result = buildSerieComposeInput(base);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.lines).toEqual([
        { axis1_value: "M", pieces: 2 },
        { axis1_value: "L", pieces: 4 },
      ]);
      expect(result.input.serie_count).toBe(3);
      expect(result.input.warehouse_id).toBe("dep-1");
    }
  });

  it("rejects missing kit, model, color, pieces and bad counts", () => {
    expect(buildSerieComposeInput({ ...base, kitId: " " })).toEqual({
      ok: false,
      error: "serieNeedKit",
    });
    expect(buildSerieComposeInput({ ...base, modelId: "" })).toEqual({
      ok: false,
      error: "serieNeedModel",
    });
    expect(buildSerieComposeInput({ ...base, axis2Value: "" })).toEqual({
      ok: false,
      error: "serieNeedColor",
    });
    expect(buildSerieComposeInput({ ...base, piecesBySize: { M: "0" } })).toEqual({
      ok: false,
      error: "serieNeedPieces",
    });
    expect(buildSerieComposeInput({ ...base, piecesBySize: { M: "x" } })).toEqual({
      ok: false,
      error: "serieNeedPieces",
    });
    expect(buildSerieComposeInput({ ...base, serieCountRaw: "0" })).toEqual({
      ok: false,
      error: "serieBadCount",
    });
    expect(buildSerieComposeInput({ ...base, serieCountRaw: "10000" })).toEqual({
      ok: false,
      error: "serieBadCount",
    });
  });
});
