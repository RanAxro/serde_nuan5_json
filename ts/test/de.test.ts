import { describe, expect, it } from "vitest";

import { nuan5jsonDecode } from "../src/de";

describe("deserialize", () => {
  it("deserialize array", () => {
    const input = "[null, true, false]";
    const test = [null, true, false];

    expect(nuan5jsonDecode(input)).toEqual(test);
  });
});
