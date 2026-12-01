import { describe, expect, it } from "vitest";

import { serialize } from "../src/ser";
import { SerDeError, SerDeErrorCode } from "../src/error";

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
    expect(serialize(input)).toBe(expected);
  });

  it("serializes a positive-integer Map as an IdMap with numeric keys", () => {
    const input = new Map<number, string>([
      [22, "v2"],
      [4, "v6"],
    ]);

    expect(serialize(input)).toBe('[:22:"v2",4:"v6"]');
  });

  it("serializes IdMap as Array", () => {
    const input = new Map<number, string>([
      [6, "v6"],
      [2, "v2"],
    ]);

    expect(serialize(input)).toBe('[null,"v2",null,null,null,"v6"]');
  });

  it("serializes a Map with other keys as an object", () => {
    const input = new Map<string, number>([
      ["hp", 100],
      ["mp", 50],
    ]);

    expect(serialize(input)).toBe('{"hp":100,"mp":50}');
  });

  it("pretty-prints with a configurable indentation", () => {
    expect(serialize([1, 2], { pretty: true, indent: "\t" })).toBe("[\n\t1,\n\t2\n]");
  });

  it("rejects unsupported Map keys", () => {
    const input = new Map<unknown, string>([[true, "invalid"]]);

    expect(() => serialize(input)).toThrow(SerDeError.code(SerDeErrorCode.KeyMustBeAStringOrANumber));
  });
});
