import { describe, expect, it } from "vitest";

describe("public entry", () => {
  it("can be imported", async () => {
    await expect(import("../src/index")).resolves.toBeDefined();
  });
});
