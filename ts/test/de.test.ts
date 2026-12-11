import { describe, expect, it } from "vitest";

import { Nuan5Json } from "../src/nuan5json";
import { Nuan5JsonDeserializer } from "../src/de";
import { array, bigint, date, literal, map, number, regExp, string } from "../src/core/schema/impl";
import { SerdeError, SerdeErrorCode } from "../src/core/error";
import { Nuan5JsonSerdeErrorCode } from "../src/error";

function ignoreValue(input: string){
  const deserializer = new Nuan5JsonDeserializer(input);
  const result = deserializer.ignoreValue();
  if(!result.ok) return result;
  return deserializer.end();
}

describe("deserialize", () => {
  it("deserialize array", () => {
    const input = "[null, true, false]";
    const test = [null, true, false];

    expect(Nuan5Json.deserializeAny(input)).toEqual(test);
  });

  it("distinguishes absent sequence entries from undefined values", () => {
    expect(
      Nuan5Json.deserialize("[null]", array(literal(undefined))),
    ).toEqual([undefined]);
  });

  it("deserialize numeric map", () => {
    const input = '[  : 12   :3,45:true  , -38e17:    "ass"]';
    const test = {
      "12": 3,
      "45": true,
      "-3800000000000000000": "ass",
    };

    expect(Nuan5Json.deserializeAny(input)).toEqual(test);
  });

  it("deserialize object", () => {
    const input = '{"left": 1, "right": 2}';
    const test = {
      left: 1,
      right: 2,
    };

    expect(Nuan5Json.deserializeAny(input)).toEqual(test);
  });

  it("automatically converts integers outside the safe range to bigint", () => {
    const input = [
      Number.MIN_SAFE_INTEGER,
      -9007199254740992,
      Number.MAX_SAFE_INTEGER,
      9007199254740992,
      "-123456789012345678901234567890",
    ].join(",");

    expect(Nuan5Json.deserializeAny(`[${input}]`, { autoBigint: true })).toEqual([
      Number.MIN_SAFE_INTEGER,
      -9007199254740992n,
      Number.MAX_SAFE_INTEGER,
      9007199254740992n,
      -123456789012345678901234567890n,
    ]);
  });

  it("applies autoBigint to nested values", () => {
    const input = '{"big": 9007199254740993, "nested": [18014398509481984]}';

    expect(Nuan5Json.deserializeAny(input, { autoBigint: true })).toEqual({
      big: 9007199254740993n,
      nested: [18014398509481984n],
    });
  });

  it("parses complete number text with Number semantics", () => {
    const options = { autoBigint: false, allowInfinity: true };
    const longFiniteNumber = `1${"0".repeat(400)}e-200`;
    const cases = [
      "36583256965690547",
      "7.78567670721096341232e14",
      "0e400",
      "1e+2",
      longFiniteNumber,
    ];

    for (const input of cases) {
      const expected = Number(input);
      expect(Nuan5Json.deserializeAny(input, options)).toBe(expected);
      expect(Nuan5Json.deserialize(input, number(), options)).toBe(expected);
    }
    expect(Nuan5Json.tryDeserialize("1.", number(), options).ok).toBe(false);
    expect(Nuan5Json.tryDeserializeAny("+1206", options).ok).toBe(false);
    expect(Nuan5Json.tryDeserialize("+1206", number(), options).ok).toBe(false);
  });

  it("rejects malformed number text", () => {
    for (const input of ["--1", "-+1", "1e+", "1.2.3"]) {
      const result = Nuan5Json.tryDeserializeAny(input, {
        autoBigint: false,
        allowInfinity: true,
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toMatchObject({
          code: Nuan5JsonSerdeErrorCode.InvalidNumber,
        });
      }
    }
  });

  it("rejects decimal numbers with leading zeros", () => {
    for (const input of ["00", "01", "001206", "00.1", "000e1", "-01"]){
      const anyResult = Nuan5Json.tryDeserializeAny(input);
      const numberResult = Nuan5Json.tryDeserialize(input, number());

      for(const result of [anyResult, numberResult]){
        expect(result.ok).toBe(false);
        if(!result.ok){
          expect(result.error).toMatchObject({
            code: Nuan5JsonSerdeErrorCode.InvalidNumber,
          });
        }
      }
    }

    expect(Nuan5Json.deserializeAny("0")).toBe(0);
    expect(Nuan5Json.deserializeAny("0.1")).toBe(0.1);
    expect(Nuan5Json.deserializeAny("0e1")).toBe(0);
  });

  it("allows invalid number syntax when configured", () => {
    const options = { allowInvalidNumber: true, allowInvalidTails: false };
    const cases: Array<[string, number]> = [
      ["+1206", 1206],
      ["001206", 1206],
      ["0x4B6", 1206],
      ["0x78.6", 120.375],
      ["0x25Bp1", 1206],
      ["0x3ACP-3", 117.5],
      ["NaN", NaN],
      ["+NaN", NaN],
      ["-NaN", NaN],
      ["nan", NaN],
      ["Infinity", Infinity],
      ["+Inf", Infinity],
      ["-Infinity", -Infinity],
      ["inFINitY", Infinity],
    ];

    for (const [input, expected] of cases) {
      const anyResult = Nuan5Json.deserializeAny(input, options);
      const numberResult = Nuan5Json.deserialize(input, number(), options);

      if (Number.isNaN(expected)) {
        expect(anyResult).toBeNaN();
        expect(numberResult).toBeNaN();
      } else {
        expect(anyResult).toBe(expected);
        expect(numberResult).toBe(expected);
      }
    }

    expect(
      Nuan5Json.deserializeAny("[+1,001,0x4B6,NaN,Infinity,-Inf]", options),
    ).toEqual([1, 1, 1206, NaN, Infinity, -Infinity]);
    expect(
      Nuan5Json.deserialize(
        '{"+1":"a","0x2":"b","NaN":"c","-Inf":"d"}',
        map(number(), string()),
        options,
      ),
    ).toEqual(new Map<number, string>([
      [1, "a"],
      [2, "b"],
      [NaN, "c"],
      [-Infinity, "d"],
    ]));
  });

  it("rejects invalid number syntax by default", () => {
    for (const input of ["+1206", "001206", "0x4B6", "NaN", "Infinity"]){
      const anyResult = Nuan5Json.tryDeserializeAny(input, { allowInvalidTails: false });
      const numberResult = Nuan5Json.tryDeserialize(input, number(), { allowInvalidTails: false });

      for (const result of [anyResult, numberResult]){
        expect(result.ok).toBe(false);
        if(!result.ok){
          expect(result.error).toMatchObject({
            code: Nuan5JsonSerdeErrorCode.InvalidNumber,
          });
        }
      }
    }
  });

  it("decodes escaped strings and unicode surrogate pairs", () => {
    const input = '"line\\nquote\\"slash\\\\solidus\\/\\u4e2d\\uD83D\\uDE00"';

    expect(Nuan5Json.deserializeAny(input)).toBe('line\nquote"slash\\solidus/中😀');
    expect(Nuan5Json.deserializeAny('{"a\\nb":1}')).toEqual({ "a\nb": 1 });
  });

  it("rejects invalid string escapes and unescaped control characters", () => {
    const invalidEscape = Nuan5Json.tryDeserializeAny('"\\x"');
    const controlCharacter = Nuan5Json.tryDeserializeAny('"line\nbreak"');

    expect(invalidEscape.ok).toBe(false);
    expect(controlCharacter.ok).toBe(false);
    if (!invalidEscape.ok) {
      expect(invalidEscape.error).toMatchObject({
        code: Nuan5JsonSerdeErrorCode.InvalidEscape,
      });
    }
    if (!controlCharacter.ok) {
      expect(controlCharacter.error).toMatchObject({
        code: Nuan5JsonSerdeErrorCode.ControlCharacterWhileParsingString,
      });
    }
  });

  it("deserializes bigint zero", () => {
    expect(Nuan5Json.deserialize("0", bigint())).toBe(0n);
  });

  it("preserves reserved property names", () => {
    const value = Nuan5Json.deserializeAny(
      '{"__proto__":{"polluted":true},"constructor":1}',
    ) as Record<string, unknown>;

    expect(Object.hasOwn(value, "__proto__")).toBe(true);
    expect(Object.hasOwn(value, "constructor")).toBe(true);
    expect(value["__proto__"]).toEqual({ polluted: true });
    expect(value["constructor"]).toBe(1);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
    expect(value["polluted"]).toBeUndefined();
  });

  it("rejects non-positive depths as invalid options", () => {
    for (const remainingDepth of [0, -1]) {
      const result = Nuan5Json.tryDeserializeAny("[]", { remainingDepth });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toMatchObject({
          code: Nuan5JsonSerdeErrorCode.InvalidOption,
        });
      }
    }
  });

  it("deserializes negative number and bigint object keys", () => {
    const numberSchema = map(number(), string());
    const bigintSchema = map(bigint(), string());
    const numberText = Nuan5Json.serialize(new Map([[-1, "number"]]), numberSchema);
    const bigintText = Nuan5Json.serialize(new Map([[-1n, "bigint"]]), bigintSchema);

    expect(numberText).toBe('{"-1":"number"}');
    expect(bigintText).toBe('{"-1":"bigint"}');
    expect(Nuan5Json.deserialize(numberText, numberSchema)).toEqual(new Map([[-1, "number"]]));
    expect(Nuan5Json.deserialize(bigintText, bigintSchema)).toEqual(new Map([[-1n, "bigint"]]));
  });

  it("skips null placeholders in compact sparse arrays", () => {
    const schema = map(number(), string());
    const input = new Map([
      [2, "v2"],
      [6, "v6"],
    ]);
    const text = Nuan5Json.serialize(input, schema);

    expect(text).toBe('[null,"v2",null,null,null,"v6"]');
    expect(Nuan5Json.deserialize(text, schema)).toEqual(input);
    expect(Nuan5Json.deserialize("[null]", schema)).toEqual(new Map());
  });

  it("rejects number overflow by default", () => {
    for (const input of ["1e400", "-1e400"]) {
      const anyResult = Nuan5Json.tryDeserializeAny(input);
      const numberResult = Nuan5Json.tryDeserialize(input, number());

      for (const result of [anyResult, numberResult]) {
        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.error).toMatchObject({
            code: Nuan5JsonSerdeErrorCode.NumberOutOfRange,
          });
        }
      }
    }
  });

  it("allows overflowing numbers when allowInfinity is enabled", () => {
    expect(Nuan5Json.deserializeAny("1e400", { allowInfinity: true })).toBe(Infinity);
    expect(Nuan5Json.deserializeAny("-1e400", { allowInfinity: true })).toBe(-Infinity);
    expect(Nuan5Json.deserialize("1e400", number(), { allowInfinity: true })).toBe(Infinity);
  });

  it("keeps autoBigint independent from the infinity range check", () => {
    const input = "9".repeat(400);

    expect(Nuan5Json.deserializeAny(input, { autoBigint: true })).toBe(BigInt(input));
  });

  it("returns errors for invalid Date and RegExp values", () => {
    const results = [
      Nuan5Json.tryDeserialize('"not-a-date"', date()),
      Nuan5Json.tryDeserialize("8640000000000001", date()),
      Nuan5Json.tryDeserialize('"("', regExp()),
      Nuan5Json.tryDeserialize('{"source":"a","flags":"z"}', regExp()),
    ];

    for (const result of results) {
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBeInstanceOf(SerdeError);
        expect(result.error).toMatchObject({
          code: SerdeErrorCode.UnexpectedValue,
        });
      }
    }
  });

  it("ignores unused RegExp fields and sequence entries", () => {
    expect(Nuan5Json.deserialize(
      '{"source":"a","flags":"g","extra":{"nested":[1,2]}}',
      regExp(),
    )).toEqual(/a/g);
    expect(Nuan5Json.deserialize(
      '["a","g",{"ignored":true},[1,2]]',
      regExp(),
    )).toEqual(/a/g);
  });

  it("ignores nested values according to the Rust implementation", () => {
    const inputs = [
      "null",
      "true",
      "false",
      "-12.5e+2",
      '"\\uD800"',
      '[1,{"x":[true,null]},[:1:{"a":2},2:[3]]]',
      '{"a":[:1:[2,3]],"b":"text"}',
    ];

    for(const input of inputs){
      expect(ignoreValue(input)).toEqual({ ok: true, data: undefined });
    }
  });

  it("rejects malformed values while ignoring", () => {
    const cases: Array<[string, Nuan5JsonSerdeErrorCode]> = [
      ["1.", Nuan5JsonSerdeErrorCode.InvalidNumber],
      ["01", Nuan5JsonSerdeErrorCode.InvalidNumber],
      ["[1 2]", Nuan5JsonSerdeErrorCode.ExpectedArrayCommaOrEnd],
      ['{"a" 1}', Nuan5JsonSerdeErrorCode.ExpectedColon],
      ['{"a":1,}', Nuan5JsonSerdeErrorCode.KeyMustBeAStringOrANumber],
      ["[:1:2,]", Nuan5JsonSerdeErrorCode.TrailingComma],
      ["[", Nuan5JsonSerdeErrorCode.EofWhileParsingArray],
      ['"line\nbreak"', Nuan5JsonSerdeErrorCode.ControlCharacterWhileParsingString],
      ['"\\x"', Nuan5JsonSerdeErrorCode.InvalidEscape],
    ];

    for(const [input, code] of cases){
      const result = ignoreValue(input);
      expect(result.ok).toBe(false);
      if(!result.ok){
        expect(result.error).toMatchObject({ code });
      }
    }
  });
});
