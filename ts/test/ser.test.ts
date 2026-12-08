import { describe, expect, it } from "vitest";

import { Nuan5Json } from "../src/nuan5json";
import { Nuan5JsonSerdeError, Nuan5JsonSerdeErrorCode } from "../src/error";
import { number, regExp } from "../src/core/schema/impl";
import {
  InvalidNumberFeature,
  NumericMapFeature,
  Nuan5JsonSerializer,
  PrettyFormatter,
} from "../src/ser";

describe("serialize", () => {
  it.each([
    { name: "boolean", input: true, expected: "true" },
    { name: "number", input: 42.5, expected: "42.5" },
    { name: "bigint", input: 9_007_199_254_740_993n, expected: "9007199254740993" },
    { name: "string", input: "hello", expected: '"hello"' },
    { name: "null", input: null, expected: "null" },
    { name: "undefined", input: undefined, expected: "null" },
    { name: "array", input: [1, "two", false, null], expected: '[1,"two",false,null]' },
  ])("serializes $name", ({ input, expected }) => {
    expect(Nuan5Json.serializeAny(input)).toBe(expected);
  });

  it("rounds finite numbers to the configured significant digits", () => {
    expect(Nuan5Json.serializeAny(0.1 + 0.2)).toBe("0.3");
    expect(Nuan5Json.serializeAny(1.23456, { numberPrecision: 4 })).toBe("1.235");
    expect(Nuan5Json.serializeAny(999.9, { numberPrecision: 3 })).toBe("1000");
    expect(Nuan5Json.serializeAny(0.1 + 0.2, { numberPrecision: 17 })).toBe(
      "0.30000000000000004",
    );
    expect(Nuan5Json.serializeAny(Number.MAX_VALUE, { numberPrecision: 14 })).toBe(
      "1.7976931348623e+308",
    );
    expect(Nuan5Json.serialize(123.456, number(), { numberPrecision: 3 })).toBe("123");
  });

  it("applies numberPrecision to numeric map keys", () => {
    const input = new Map<number, string>([[1.23456, "value"]]);

    expect(Nuan5Json.serializeAny(input, { numberPrecision: 3 })).toBe(
      '{"1.23":"value"}',
    );
    expect(
      Nuan5Json.serializeAny(input, {
        numberPrecision: 3,
        numericMapFeature: NumericMapFeature.All,
      }),
    ).toBe('[:1.23:"value"]');
  });

  it("rejects NaN and Infinity by default", () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      const result = Nuan5Json.trySerializeAny(value);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toMatchObject({
          code: Nuan5JsonSerdeErrorCode.InvalidNumber,
        });
      }
    }
  });

  it("serializes NaN and Infinity as null when configured", () => {
    expect(
      Nuan5Json.serializeAny([NaN, Infinity, -Infinity], {
        invalidNumberFeature: InvalidNumberFeature.AsNull,
      }),
    ).toBe("[null,null,null]");
  });

  it("serializes NaN and Infinity as literals when configured", () => {
    const options = { invalidNumberFeature: InvalidNumberFeature.AsLiteral };
    const output = Nuan5Json.serializeAny(
      { nan: NaN, positive: Infinity, negative: -Infinity },
      options,
    );

    expect(output).toBe('{"nan":NaN,"positive":Infinity,"negative":-Infinity}');
    expect(Nuan5Json.serialize(NaN, number(), options)).toBe("NaN");
    expect(Nuan5Json.deserializeAny(output, { allowInvalidNumber: true })).toEqual({
      nan: NaN,
      positive: Infinity,
      negative: -Infinity,
    });
  });

  it("serializes a positive-integer Map as an NumericMap with numeric keys", () => {
    const input = new Map<number, string>([
      [22, "v2"],
      [4, "v6"],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('[:22:"v2",4:"v6"]');
  });

  it("serializes NumericMap as Array", () => {
    const input = new Map<number, string>([
      [6, "v6"],
      [2, "v2"],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('[null,"v2",null,null,null,"v6"]');
  });

  it("does not serialize sparse maps containing null as arrays", () => {
    const input = new Map<number, string | null>([
      [1, "v1"],
      [2, null],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('[:1:"v1",2:null]');
  });

  it("ignores undefined values when choosing a sparse array", () => {
    const input = new Map<number, string | undefined>([
      [22, undefined],
      [2, "v2"],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('[null,"v2"]');
  });

  it("serializes a Map with other keys as an object", () => {
    const input = new Map<string, number>([
      ["hp", 100],
      ["mp", 50],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('{"hp":100,"mp":50}');
  });

  it("serialize Array as SpraseArray", () => {
    const input = new Array(100);
    input[0] = "v1";
    input[50] = "v51";

    expect(Nuan5Json.serializeAny(input)).toBe('[:1:"v1",51:"v51"]');
  });

  it("keeps sparse arrays within the threshold as arrays", () => {
    const input = new Array(100);
    input[2] = "v3";

    expect(Nuan5Json.serializeAny(input)).toBe("[null,null,\"v3\"]");
  });

  it("serialize Array", () => {
    const input = new Array(100).fill("v");

    expect(Nuan5Json.serializeAny(input)).toBe(JSON.stringify(input));
  });

  it("preserves map values when serializing as an array", () => {
    const input = new Map<number, string>([
      [2, "v2"],
      [1, "v1"],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('["v1","v2"]');
  });

  it("serialize Hole Array", () => {
    const input = new Array(100);

    expect(Nuan5Json.serializeAny(input)).toBe("{}");
  });

  it("pretty-prints with a configurable indentation", () => {
    expect(Nuan5Json.serializeAny([1, 2], { pretty: true, indent: "\t" })).toBe("[\n\t1,\n\t2\n]");
  });

  it("serializes empty maps and objects with both delimiters", () => {
    expect(Nuan5Json.serializeAny({})).toBe("{}");
    expect(Nuan5Json.serializeAny(new Map())).toBe("{}");
    expect(Nuan5Json.serializeAny({}, { pretty: true })).toBe("{}");
  });

  it("escapes strings and map keys", () => {
    const value = '"\\\b\f\n\r\t\u0000\u001f';

    expect(Nuan5Json.serializeAny(value)).toBe(JSON.stringify(value));
    expect(Nuan5Json.serializeAny({ [value]: value })).toBe(
      `{${JSON.stringify(value)}:${JSON.stringify(value)}}`,
    );
  });

  it("does not escape characters that are valid in strings", () => {
    expect(Nuan5Json.serializeAny("中文 / 😀")).toBe('"中文 / 😀"');
  });

  it("rejects unsupported Map keys", () => {
    const input = new Map<unknown, string>([[true, "invalid"]]);

    expect(() => Nuan5Json.serializeAny(input)).toThrow(Nuan5JsonSerdeError.code(Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber));
  });

  it("round-trips RegExp source and flags", () => {
    const input = /ab+/gi;
    const output = Nuan5Json.serialize(input, regExp());
    const value = Nuan5Json.deserialize(output, regExp());

    expect(output).toBe('{"source":"ab+","flags":"gi"}');
    expect(value.source).toBe(input.source);
    expect(value.flags).toBe(input.flags);
  });

  it("dispatches Date, RegExp, and symbol values from serializeAny", () => {
    expect(Nuan5Json.serializeAny(new Date("2024-01-02T03:04:05.000Z"))).toBe(
      '"2024-01-02T03:04:05.000Z"',
    );
    expect(Nuan5Json.serializeAny(/ab+/gi)).toBe(
      '{"source":"ab+","flags":"gi"}',
    );
    expect(Nuan5Json.serializeAny(Symbol("value"))).toBe("null");
  });

  it("restores PrettyFormatter state with a serializer record", () => {
    const serializer = new Nuan5JsonSerializer(new PrettyFormatter());
    const record = serializer.record();

    expect(serializer.serializeSeq(1).ok).toBe(true);
    record.restore();

    expect(serializer.output).toBe("");
    expect(serializer.serializeAny(["ok"]).ok).toBe(true);
    expect(serializer.output).toBe('[\n  "ok"\n]');
  });
});
