import { describe, expect, it } from "vitest";

import { nuan5jsonDecode } from "../src/de";

describe("deserialize", () => {
  it("deserialize array", () => {
    const input = "[null, true, false]";
    const test = [null, true, false];

    expect(nuan5jsonDecode(input)).toEqual(test);
  });

  it("deserialize array", () => {
    const input = "[  : 12   :3,45:true  , -38e17:    \"ass\"]";
    const test = new Map<number, any>([
      [12, 3],
      [45, true],
      [-38e17, "ass"],
    ]);

    expect(nuan5jsonDecode(input)).toEqual(test);
  });
});
