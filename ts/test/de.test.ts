import { describe, expect, it } from "vitest";

import { Nuan5Json } from "../src/nuan5json";

describe("deserialize", () => {
  it("deserialize array", () => {
    const input = "[null, true, false]";
    const test = [null, true, false];

    expect(Nuan5Json.deserialize(input)).toEqual(test);
  });

  it("deserialize array", () => {
    const input = "[  : 12   :3,45:true  , -38e17:    \"ass\"]";
    const test = new Map<number, any>([
      [12, 3],
      [45, true],
      [-38e17, "ass"],
    ]);

    expect(Nuan5Json.deserialize(input)).toEqual(test);
  });
});
