import { describe, expect, it } from "vitest";

import { Nuan5Json } from "../src/nuan5json";

describe("deserialize", () => {
  it("deserialize array", () => {
    const input = "[null, true, false]";
    const test = [null, true, false];

    expect(Nuan5Json.deserializeAny(input)).toEqual(test);
  });

  it("deserialize array", () => {
    const input = "[  : 12   :3,45:true  , -38e17:    \"ass\"]";
    const test = new Map<number, any>([
      [12, 3],
      [45, true],
      [-38e17, "ass"],
    ]);

    expect(Nuan5Json.deserializeAny(input)).toEqual(test);
  });

  it("deserialize object", () => {
    const input = '{"left": 1, "right": 2}';
    const test = new Map<string, any>([
      ["left", 1],
      ["right", 2],
    ]);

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

    expect(Nuan5Json.deserializeAny(input, { autoBigint: true })).toEqual(
      new Map<unknown, unknown>([
        ["big", 9007199254740993n],
        ["nested", [18014398509481984n]],
      ]),
    );
  });
});
