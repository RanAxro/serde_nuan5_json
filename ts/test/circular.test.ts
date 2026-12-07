import { describe, expect, it } from "vitest";

import { Nuan5Json } from "../src/nuan5json";
import { detectCircularReferences } from "../src/utils/detect_circular_references";

describe("detectCircularReferences", () => {
  it("returns false for primitive and shared non-circular references", () => {
    const shared = { value: 1 };

    expect(detectCircularReferences(null)).toBe(false);
    expect(detectCircularReferences("value")).toBe(false);
    expect(detectCircularReferences({ left: shared, right: shared })).toBe(false);
  });

  it("detects object, array, Map, and Set cycles", () => {
    const object: Record<string, unknown> = {};
    const array: unknown[] = [];
    const map = new Map<string, unknown>();
    const set = new Set<unknown>();

    object["self"] = object;
    array.push(array);
    map.set("self", map);
    set.add(set);

    expect(detectCircularReferences(object)).toBe(true);
    expect(detectCircularReferences(array)).toBe(true);
    expect(detectCircularReferences(map)).toBe(true);
    expect(detectCircularReferences(set)).toBe(true);
  });

  it("detects indirect cycles through Map keys and values", () => {
    const root: Record<string, unknown> = {};
    const map = new Map<unknown, unknown>();
    const key: Record<string, unknown> = {};

    root["map"] = map;
    map.set(key, root);
    key["root"] = root;

    expect(detectCircularReferences(root)).toBe(true);
  });

  it("detects cycles returned by enumerable getters", () => {
    const value: Record<string, unknown> = {};
    Object.defineProperty(value, "self", {
      enumerable: true,
      get: () => value,
    });

    expect(detectCircularReferences(value)).toBe(true);
  });

  it("is exposed through Nuan5Json", () => {
    const value: Record<string, unknown> = {};
    value["self"] = value;

    expect(Nuan5Json.detectCircularReferences(value)).toBe(true);
    expect(Nuan5Json.detectCircularReferences({ value: 1 })).toBe(false);
  });
});
