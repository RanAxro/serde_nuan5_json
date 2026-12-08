import { describe, expect, it } from "vitest";

import { SerdeError, SerdeErrorCode } from "../src/core/error";
import {
  array,
  date,
  enumOf,
  enumeration,
  looseObject,
  map,
  number,
  object,
  record,
  set,
  strictObject,
  string,
  tuple,
  union,
} from "../src/core/schema/impl";
import { Nuan5Json } from "../src/nuan5json";

enum NumericState {
  Idle,
  Running = 5,
}

enum StringState {
  Idle = "idle",
  Running = "running",
}

enum MixedState {
  None = 0,
  Named = "named",
}


describe("schema internals", () => {
  it("does not expose internal operations by name", () => {
    const schema = number();

    // @ts-expect-error Internal schema operations are not part of the public API.
    expect(schema._inspect).toBeUndefined();
    // @ts-expect-error Internal schema operations are not part of the public API.
    expect(schema._serialize).toBeUndefined();
    // @ts-expect-error Internal schema operations are not part of the public API.
    expect(schema._deserialize).toBeUndefined();
    // @ts-expect-error Internal schema operations are not part of the public API.
    expect(schema._miss).toBeUndefined();
  });
});


describe("union schema", () => {
  const valueSchema = union(number(), date(), string());

  it("serializes using the matching variant", () => {
    expect(Nuan5Json.serialize(42, valueSchema)).toBe("42");
    expect(Nuan5Json.serialize(new Date("2024-01-02T03:04:05.000Z"), valueSchema)).toBe(
      '"2024-01-02T03:04:05.000Z"',
    );
    expect(Nuan5Json.serialize("hello", valueSchema)).toBe('"hello"');
  });

  it("deserializes numbers, dates, and ordinary strings", () => {
    expect(Nuan5Json.deserialize("42", valueSchema)).toBe(42);
    expect(Nuan5Json.deserialize('"2024-01-02T03:04:05.000Z"', valueSchema)).toEqual(
      new Date("2024-01-02T03:04:05.000Z"),
    );
    expect(Nuan5Json.deserialize('"hello"', valueSchema)).toBe("hello");
  });

  it("rejects values that match no variant during serialization", () => {
    expect(() => Nuan5Json.serialize(true as never, valueSchema)).toThrow(
      SerdeError.code(SerdeErrorCode.NoMatchingUnionVariant),
    );
  });

  it("uses core errors for unknown object fields", () => {
    const emptyObjectSchema = object({}).denyUnknownFields();
    let error: unknown;

    try{
      Nuan5Json.deserialize('{"extra":1}', emptyObjectSchema);
    }catch(caught){
      error = caught;
    }

    expect(error).toBeInstanceOf(SerdeError);
    expect(error).toMatchObject({ code: SerdeErrorCode.UnexpectedField });
  });
});

describe("native enum schema", () => {
  it("serializes and deserializes numeric enums without exposing reverse mappings", () => {
    const schema = enumOf(NumericState);

    expect(Nuan5Json.serialize(NumericState.Running, schema)).toBe("5");
    expect(Nuan5Json.deserialize("0", schema)).toBe(NumericState.Idle);
    expect(() => Nuan5Json.deserialize('"Idle"', schema)).toThrow(SerdeError);
  });

  it("supports string and mixed enums", () => {
    const stringSchema = enumOf(StringState);
    const mixedSchema = enumOf(MixedState);

    expect(Nuan5Json.serialize(StringState.Running, stringSchema)).toBe('"running"');
    expect(Nuan5Json.deserialize('"idle"', stringSchema)).toBe(StringState.Idle);
    expect(Nuan5Json.serialize(MixedState.None, mixedSchema)).toBe("0");
    expect(Nuan5Json.deserialize('"named"', mixedSchema)).toBe(MixedState.Named);
  });

  it("rejects values that are not part of the enum", () => {
    const schema = enumOf(NumericState);
    const result = Nuan5Json.tryDeserialize("3", schema);

    expect(result.ok).toBe(false);
    if(!result.ok){
      expect(result.error).toBeInstanceOf(SerdeError);
      expect(result.error).toMatchObject({ code: SerdeErrorCode.UnexpectedValue });
    }
    expect(() => Nuan5Json.serialize(3 as NumericState, schema)).toThrow(SerdeError);
  });
});

describe("enumeration schema", () => {
  const valueSchema = enumeration(["idle", "running", "stopped"] as const);

  it("serializes and deserializes string values", () => {
    expect(Nuan5Json.serialize("running", valueSchema)).toBe('"running"');

    const value: "idle" | "running" | "stopped" = Nuan5Json.deserialize(
      '"idle"',
      valueSchema,
    );
    expect(value).toBe("idle");
  });

  it("rejects values outside the enumeration", () => {
    const result = Nuan5Json.tryDeserialize('"unknown"', valueSchema);

    expect(result.ok).toBe(false);
    if(!result.ok){
      expect(result.error).toBeInstanceOf(SerdeError);
      expect(result.error).toMatchObject({ code: SerdeErrorCode.UnexpectedValue });
    }
    expect(() => Nuan5Json.serialize("unknown" as "idle", valueSchema)).toThrow(SerdeError);
  });

  it("supports optional and default values", () => {
    const schema = object({
      status: valueSchema.default("idle"),
      note: valueSchema.optional(),
    });

    expect(Nuan5Json.deserialize("{}", schema)).toEqual({
      status: "idle",
      note: undefined,
    });
  });
});

describe("tuple schema", () => {
  const valueSchema = tuple([string(), number(), enumeration(["fixed", "flexible"] as const)]);

  it("serializes and deserializes heterogeneous tuple values", () => {
    expect(Nuan5Json.serialize(["name", 3, "fixed"], valueSchema)).toBe(
      '["name",3,"fixed"]',
    );

    const value: [string, number, "fixed" | "flexible"] = Nuan5Json.deserialize(
      '["name",3,"flexible"]',
      valueSchema,
    );
    expect(value).toEqual(["name", 3, "flexible"]);
  });

  it("rejects tuples with missing or extra elements", () => {
    const missing = Nuan5Json.tryDeserialize('["name",3]', valueSchema);
    const extra = Nuan5Json.tryDeserialize('["name",3,"fixed",true]', valueSchema);

    expect(missing.ok).toBe(false);
    expect(extra.ok).toBe(false);
    if(!missing.ok){
      expect(missing.error).toMatchObject({ code: SerdeErrorCode.UnexpectedValue });
    }
    if(!extra.ok){
      expect(extra.error).toMatchObject({ code: SerdeErrorCode.UnexpectedValue });
    }
    expect(() => Nuan5Json.serialize(["name", 3] as never, valueSchema)).toThrow(SerdeError);
  });
});

describe("record schema", () => {
  const valueSchema = record(number());

  it("serializes and deserializes records with string keys", () => {
    expect(Nuan5Json.serialize({ left: 1, right: 2 }, valueSchema)).toBe(
      '{"left":1,"right":2}',
    );

    const value: Record<string, number> = Nuan5Json.deserialize(
      '{"left":1,"right":2}',
      valueSchema,
    );
    expect(value).toEqual({ left: 1, right: 2 });
  });

  it("supports schemas with internal state as values", () => {
    const schema = record(enumeration(["idle", "running"] as const));
    const value = Nuan5Json.deserialize('{"a":"idle","b":"running"}', schema);

    expect(value).toEqual({ a: "idle", b: "running" });
    expect(Nuan5Json.serialize({ a: "idle", b: "running" }, schema)).toBe(
      '{"a":"idle","b":"running"}',
    );
  });

  it("handles special property names without prototype pollution", () => {
    const value = Nuan5Json.deserialize('{"__proto__":1}', valueSchema);

    expect(Object.hasOwn(value, "__proto__")).toBe(true);
    expect(value["__proto__"]).toBe(1);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
  });

  it("rejects non-record values", () => {
    expect(() => Nuan5Json.serialize([] as never, valueSchema)).toThrow(SerdeError);
    expect(Nuan5Json.tryDeserialize('{"a":"invalid"}', valueSchema).ok).toBe(false);
  });
});

describe("object schema", () => {
  const valueSchema = object({
    required: string(),
    optional: string().optional(),
    defaulted: number().default(42),
  });

  it("rejects objects missing required fields", () => {
    const result = Nuan5Json.tryDeserialize("{}", valueSchema);

    expect(result.ok).toBe(false);
    if(!result.ok){
      expect(result.error).toBeInstanceOf(SerdeError);
      expect(result.error).toMatchObject({ code: SerdeErrorCode.UnexpectedValue });
    }
  });

  it("applies optional and default fields when they are missing", () => {
    expect(Nuan5Json.deserialize('{"required":"value"}', valueSchema)).toEqual({
      required: "value",
      optional: undefined,
      defaulted: 42,
    });
  });

  it("creates new schemas for renames, aliases, and strict unknown field checks", () => {
    const source = object({
      id: number(),
      name: string(),
    });
    const renames = { name: "nickname" };
    const aliases = ["ID"];
    const renamed = source.rename(renames);
    const aliased = renamed.alias({ id: aliases });
    const strict = aliased.denyUnknownFields();

    renames.name = "displayName";
    aliases[0] = "identifier";

    expect(renamed).not.toBe(source);
    expect(aliased).not.toBe(renamed);
    expect(strict).not.toBe(aliased);
    expect(Object.isFrozen(source)).toBe(true);

    expect(Nuan5Json.serialize({ id: 1, name: "Ran" }, source)).toBe(
      '{"id":1,"name":"Ran"}',
    );
    expect(Nuan5Json.serialize({ id: 1, name: "Ran" }, strict)).toBe(
      '{"id":1,"nickname":"Ran"}',
    );
    expect(Nuan5Json.deserialize('{"ID":1,"nickname":"Ran"}', strict)).toEqual({
      id: 1,
      name: "Ran",
    });

    expect(
      Nuan5Json.tryDeserialize('{"ID":1,"nickname":"Ran","extra":true}', strict).ok,
    ).toBe(false);
    expect(Nuan5Json.tryDeserialize('{"ID":1,"name":"Ran"}', source).ok).toBe(false);
  });

  it("throws when rename or alias keys conflict", () => {
    const shape = {
      id: number(),
      name: string(),
    };

    expect(() => object(shape).rename({ id: "name" })).toThrow(/key conflict/i);
    expect(() => object(shape).alias({ id: ["name"] })).toThrow(/key conflict/i);
    expect(() => object(shape).rename({ id: "key", name: "key" })).toThrow(
      /key conflict/i,
    );
  });
});

describe("default values", () => {
  it("clones collection defaults for every deserialized value", () => {
    const schema = object({
      array: array(number()).default([1, 2]),
      set: set(number()).default(new Set([1, 2])),
      map: map(string(), number()).default(new Map([["value", 1]])),
    });

    const first = Nuan5Json.deserialize("{}", schema);
    const second = Nuan5Json.deserialize("{}", schema);

    expect(first.array).not.toBe(second.array);
    expect(first.set).not.toBe(second.set);
    expect(first.map).not.toBe(second.map);

    first.array.push(3);
    first.set.add(3);
    first.map.set("second", 2);

    expect(second.array).toEqual([1, 2]);
    expect(second.set).toEqual(new Set([1, 2]));
    expect(second.map).toEqual(new Map([["value", 1]]));
  });
});

describe("object unknown field strategies", () => {
  const shape = {
    id: number(),
    name: string(),
  };

  it("ignores and consumes unknown fields", () => {
    const schema = object(shape);

    expect(
      Nuan5Json.deserialize('{"id":1,"name":"Ran","extra":true}', schema),
    ).toEqual({
      id: 1,
      name: "Ran",
    });
    expect(
      Nuan5Json.serialize({ id: 1, name: "Ran", extra: true } as never, schema),
    ).toBe('{"id":1,"name":"Ran"}');
  });

  it("preserves unknown fields with a loose object schema", () => {
    const schema = looseObject(shape);

    expect(
      Nuan5Json.deserialize('{"id":1,"name":"Ran","extra":true}', schema),
    ).toEqual({
      id: 1,
      name: "Ran",
      extra: true,
    });
    expect(Nuan5Json.serialize({ id: 1, name: "Ran", extra: true }, schema)).toBe(
      '{"id":1,"name":"Ran","extra":true}',
    );

    const value = Nuan5Json.deserialize(
      '{"id":1,"name":"Ran","__proto__":true}',
      schema,
    );
    expect(Object.hasOwn(value, "__proto__")).toBe(true);
    expect(value["__proto__"]).toBe(true);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
  });

  it("rejects unknown fields with a strict object schema", () => {
    const schema = strictObject(shape);
    const result = Nuan5Json.tryDeserialize(
      '{"id":1,"name":"Ran","extra":true}',
      schema,
    );

    expect(result.ok).toBe(false);
    if(!result.ok){
      expect(result.error).toMatchObject({ code: SerdeErrorCode.UnexpectedField });
    }
    expect(() => Nuan5Json.serialize(
      { id: 1, name: "Ran", extra: true } as never,
      schema,
    )).toThrow(SerdeError);
  });

  it("supports immutable rename and alias chains on each object schema", () => {
    const looseSchema = looseObject(shape)
      .rename({ name: "nickname" })
      .alias({ id: ["ID"] });
    const strictSchema = strictObject(shape)
      .rename({ name: "nickname" })
      .alias({ id: ["ID"] });

    expect(
      Nuan5Json.deserialize('{"ID":1,"nickname":"Ran","extra":true}', looseSchema),
    ).toEqual({
      id: 1,
      name: "Ran",
      extra: true,
    });
    expect(Nuan5Json.deserialize('{"ID":1,"nickname":"Ran"}', strictSchema)).toEqual({
      id: 1,
      name: "Ran",
    });
    expect(
      Nuan5Json.tryDeserialize(
        '{"ID":1,"nickname":"Ran","extra":true}',
        strictSchema,
      ).ok,
    ).toBe(false);
  });
});
