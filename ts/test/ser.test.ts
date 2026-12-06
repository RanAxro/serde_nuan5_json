import { describe, expect, it } from "vitest";

import { Nuan5Json } from "../src/nuan5json";
import { Nuan5JsonSerdeError, Nuan5JsonSerdeErrorCode } from "../src/error";

describe("serialize", () => {
  it.each([
    { name: "boolean", input: true, expected: "true" },
    { name: "number", input: 42.5, expected: "42.5" },
    { name: "bigint", input: 9_007_199_254_740_993n, expected: "9007199254740993" },
    { name: "string", input: "hello", expected: '"hello"' },
    { name: "null", input: null, expected: "null" },
    { name: "undefined", input: undefined, expected: "null" },
    { name: "non-finite number", input: Number.NaN, expected: "null" },
    { name: "array", input: [1, "two", false, null], expected: '[1,"two",false,null]' },
  ])("serializes $name", ({ input, expected }) => {
    expect(Nuan5Json.serializeAny(input)).toBe(expected);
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

  it("serializes a Map with other keys as an object", () => {
    const input = new Map<string, number>([
      ["hp", 100],
      ["mp", 50],
    ]);

    expect(Nuan5Json.serializeAny(input)).toBe('{"hp":100,"mp":50}');
  });

  it("pretty-prints with a configurable indentation", () => {
    expect(Nuan5Json.serializeAny([1, 2], { pretty: true, indent: "\t" })).toBe("[\n\t1,\n\t2\n]");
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
});
