import { describe, expect, it } from "vitest";

import { number } from "../src/core/schema/impl";
import { Nuan5JsonSerdeError, Nuan5JsonSerdeErrorCode } from "../src/error";
import { Nuan5Json } from "../src/nuan5json";
import { InvalidNumberFeature, NumericMapFeature } from "../src/ser";

describe("Nuan5Json options", () => {
  it.each([
    ["sparseRatio", -1],
    ["sparseRatio", 1.5],
    ["sparseRatio", NaN],
    ["sparseRatio", Infinity],
    ["sparseThreshold", -1],
    ["sparseThreshold", 1.5],
    ["sparseThreshold", NaN],
    ["sparseThreshold", Infinity],
    ["numberPrecision", 0],
    ["numberPrecision", -1],
    ["numberPrecision", 1.5],
    ["numberPrecision", NaN],
    ["numberPrecision", Infinity],
  ] as const)("rejects invalid serialize option %s=%s", (name, value) => {
    const result = Nuan5Json.trySerializeAny(1, { [name]: value });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBeInstanceOf(Nuan5JsonSerdeError);
      expect(result.error).toMatchObject({
        code: Nuan5JsonSerdeErrorCode.InvalidOption,
      });
      expect(result.error.message).toContain(name);
    }
  });

  it.each(["value", " 4", "\u0000", 1])("rejects non-whitespace indent %j", (indent) => {
    const result = Nuan5Json.trySerializeAny([1], {
      pretty: true,
      indent: indent as string,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBeInstanceOf(Nuan5JsonSerdeError);
      expect(result.error).toMatchObject({
        code: Nuan5JsonSerdeErrorCode.InvalidOption,
      });
      expect(result.error.message).toContain("indent");
    }
  });

  it.each(["", " \t", "\t\n\r", "\u00a0\u3000"])("accepts whitespace-only indent %j", (indent) => {
    const result = Nuan5Json.trySerializeAny([1], {
      pretty: true,
      indent,
    });

    expect(result.ok).toBe(true);
  });

  it.each([
    ["remainingDepth", 0],
    ["remainingDepth", -1],
    ["remainingDepth", 1.5],
    ["remainingDepth", NaN],
    ["remainingDepth", Infinity],
    ["sparseArrayMaxLength", -1],
    ["sparseArrayMaxLength", 1.5],
    ["sparseArrayMaxLength", NaN],
    ["sparseArrayMaxLength", Infinity],
  ] as const)("rejects invalid deserialize option %s=%s", (name, value) => {
    const result = Nuan5Json.tryDeserializeAny("1", { [name]: value });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBeInstanceOf(Nuan5JsonSerdeError);
      expect(result.error).toMatchObject({
        code: Nuan5JsonSerdeErrorCode.InvalidOption,
      });
      expect(result.error.message).toContain(name);
    }
  });

  it("accepts valid boundary option values", () => {
    expect(
      Nuan5Json.serializeAny(1, {
        sparseRatio: 0,
        sparseThreshold: 0,
        numberPrecision: 1,
      }),
    ).toBe("1");
    expect(
      Nuan5Json.deserializeAny("1", {
        remainingDepth: 1,
        sparseArrayMaxLength: 0,
      }),
    ).toBe(1);
    expect(Nuan5Json.trySerialize(1, number(), { numberPrecision: 1 }).ok).toBe(true);
    expect(Nuan5Json.tryDeserialize("1", number(), { remainingDepth: 1 }).ok).toBe(true);
  });

  it("does not round numbers when numberPrecision is greater than 16", () => {
    const value = 0.1 + 0.2;

    expect(Nuan5Json.serializeAny(value, { numberPrecision: 17 })).toBe("0.30000000000000004");
    expect(Nuan5Json.serializeAny(value, { numberPrecision: 100 })).toBe("0.30000000000000004");
  });

  it("throws the option error through the non-try API", () => {
    expect(() => Nuan5Json.serializeAny(1, { numberPrecision: 0 })).toThrow(Nuan5JsonSerdeError);
  });

  it("provides the three built-in option presets", () => {
    expect(Nuan5Json.presets.infinityNikki).toEqual({
      serialize: {
        pretty: false,
        indent: "  ",
        numberPrecision: 14,
        numericMapFeature: NumericMapFeature.OnlySparseArray,
        sparseRatio: 2,
        sparseThreshold: 10,
        invalidNumberFeature: InvalidNumberFeature.Deny,
      },
      deserialize: {
        remainingDepth: 1000,
        autoBigint: false,
        allowInvalidTails: true,
        allowInfinity: false,
        allowInvalidNumber: false,
        sparseArrayMaxLength: 1000,
      },
    });
    expect(Nuan5Json.presets.standardJson).toEqual({
      serialize: {
        pretty: false,
        indent: "  ",
        numberPrecision: 17,
        numericMapFeature: NumericMapFeature.None,
        sparseRatio: 0,
        sparseThreshold: 0,
        invalidNumberFeature: InvalidNumberFeature.Deny,
      },
      deserialize: {
        remainingDepth: 128,
        autoBigint: false,
        allowInvalidTails: false,
        allowInfinity: false,
        allowInvalidNumber: false,
        sparseArrayMaxLength: 0,
      },
    });
    expect(Nuan5Json.presets.preserveInformation).toEqual({
      serialize: {
        pretty: false,
        indent: "  ",
        numberPrecision: 17,
        numericMapFeature: NumericMapFeature.All,
        sparseRatio: 2,
        sparseThreshold: 0,
        invalidNumberFeature: InvalidNumberFeature.AsLiteral,
      },
      deserialize: {
        remainingDepth: 1000,
        autoBigint: true,
        allowInvalidTails: false,
        allowInfinity: true,
        allowInvalidNumber: true,
        sparseArrayMaxLength: 1000,
      },
    });

    expect(Object.isFrozen(Nuan5Json.presets)).toBe(true);
    expect(Object.isFrozen(Nuan5Json.presets.infinityNikki)).toBe(true);
    expect(Object.isFrozen(Nuan5Json.presets.infinityNikki.serialize)).toBe(true);
    expect(Object.isFrozen(Nuan5Json.presets.infinityNikki.deserialize)).toBe(true);
  });

  it("applies the preset behavior", () => {
    expect(
      Nuan5Json.serializeAny(new Map([[1.5, "value"]]), {
        ...Nuan5Json.presets.standardJson.serialize,
      }),
    ).toBe('{"1.5":"value"}');
    expect(
      Nuan5Json.serializeAny(new Map([[1.5, "value"]]), {
        ...Nuan5Json.presets.preserveInformation.serialize,
      }),
    ).toBe('[:1.5:"value"]');
    expect(
      Nuan5Json.deserializeAny(
        "9007199254740993",
        Nuan5Json.presets.preserveInformation.deserialize,
      ),
    ).toBe(9007199254740993n);
    expect(
      Nuan5Json.serializeAny([NaN], {
        ...Nuan5Json.presets.preserveInformation.serialize,
      }),
    ).toBe("[NaN]");
  });
});
