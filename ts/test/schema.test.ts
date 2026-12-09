import { describe, expect, it, vi } from "vitest";

import { SerdeError, SerdeErrorCode } from "../src/core/error";
import { deserializeSchema } from "../src/core/schema/internal";
import {
  array,
  boolean,
  date,
  discriminatedUnion,
  enumOf,
  enumeration,
  literal,
  looseObject,
  map,
  none,
  number,
  object,
  record,
  set,
  strictObject,
  string,
  tagUnion,
  tuple,
  union,
} from "../src/core/schema/impl";
import { Nuan5JsonDeserializer } from "../src/de";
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

describe("optional schema", () => {
  const valueSchema = string().optional();

  it("converts null to undefined during deserialization", () => {
    expect(Nuan5Json.deserialize("null", valueSchema)).toBeUndefined();
    expect(Nuan5Json.deserialize("[null]", array(valueSchema))).toEqual([undefined]);
    expect(Nuan5Json.deserialize('{"value":null}', object({
      value: valueSchema,
    }))).toEqual({ value: undefined });
  });

  it("does not expose optional() on null or nullable schemas", () => {
    const nullSchema = none();
    const nullableSchema = string().nullable();

    // @ts-expect-error NullSchema does not support optional().
    expect(nullSchema.optional).toBeUndefined();
    // @ts-expect-error NullableSchema does not support optional().
    expect(nullableSchema.optional).toBeUndefined();
  });
});

describe("tag union schema", () => {
  const valueSchema = tagUnion({
    text: string(),
    count: number(),
    point: object({
      x: number(),
      y: number(),
    }),
  });

  it("serializes values as a single tagged object", () => {
    expect(Nuan5Json.serialize({ text: "hello" }, valueSchema)).toBe(
      '{"text":"hello"}',
    );
    expect(Nuan5Json.serialize({ count: 42 }, valueSchema)).toBe('{"count":42}');
    expect(Nuan5Json.serialize({ point: { x: 1, y: 2 } }, valueSchema)).toBe(
      '{"point":{"x":1,"y":2}}',
    );
  });

  it("selects the deserializer directly from the tag key", () => {
    const text: { text: string } | { count: number } | { point: { x: number, y: number } } =
      Nuan5Json.deserialize('{"text":"hello"}', valueSchema);
    const point: { text: string } | { count: number } | { point: { x: number, y: number } } =
      Nuan5Json.deserialize('{"point":{"x":1,"y":2}}', valueSchema);

    expect(text).toEqual({ text: "hello" });
    expect(point).toEqual({ point: { x: 1, y: 2 } });
  });

  it("rejects missing, unknown, multiple, and extra fields", () => {
    expect(Nuan5Json.tryDeserialize("{}", valueSchema)).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.NoMatchingUnionVariant },
    });
    expect(Nuan5Json.tryDeserialize('{"unknown":1}', valueSchema)).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.NoMatchingUnionVariant },
    });
    expect(
      Nuan5Json.tryDeserialize('{"text":"hello","extra":true}', valueSchema),
    ).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.UnexpectedField },
    });
    expect(() => Nuan5Json.serialize(
      { text: "hello", count: 1 } as never,
      valueSchema,
    )).toThrow(SerdeError);
  });
});

describe("discriminated union schema", () => {
  const circle = object({
    type: literal("circle"),
    radius: number(),
    metadata: object({
      label: string(),
    }).optional(),
  });
  const square = object({
    type: literal("square"),
    side: number(),
  });
  const valueSchema = discriminatedUnion("type", [circle, square]);

  it("routes serialization using the discriminator value", () => {
    expect(Nuan5Json.serialize({
      type: "circle",
      radius: 2,
      metadata: { label: "primary" },
    }, valueSchema)).toBe(
      '{"type":"circle","radius":2,"metadata":{"label":"primary"}}',
    );
    expect(Nuan5Json.serialize({ type: "square", side: 3 }, valueSchema)).toBe(
      '{"type":"square","side":3}',
    );
  });

  it("scans for a discriminator appearing after other fields, then restores", () => {
    const value: {
      type: "circle";
      radius: number;
      metadata: { label: string } | undefined;
    } | {
      type: "square";
      side: number;
    } = Nuan5Json.deserialize(
      '{"metadata":{"label":"primary"},"radius":2,"type":"circle"}',
      valueSchema,
    );

    expect(value).toEqual({
      type: "circle",
      radius: 2,
      metadata: { label: "primary" },
    });
  });

  it("finds renamed and aliased discriminator fields during deserialization", () => {
    const renamedCircle = object({
      type: literal("circle"),
      radius: number(),
    })
      .rename({ type: "kind" })
      .alias({ type: ["shapeType"] });
    const renamedSquare = object({
      type: literal("square"),
      side: number(),
    })
      .rename({ type: "kind" })
      .alias({ type: ["shapeType"] });
    const schema = discriminatedUnion("type", [renamedCircle, renamedSquare]);

    expect(Nuan5Json.deserialize(
      '{"radius":2,"kind":"circle"}',
      schema,
    )).toEqual({
      type: "circle",
      radius: 2,
    });
    expect(Nuan5Json.deserialize(
      '{"side":3,"shapeType":"square"}',
      schema,
    )).toEqual({
      type: "square",
      side: 3,
    });
    expect(Nuan5Json.serialize({ type: "circle", radius: 2 }, schema)).toBe(
      '{"kind":"circle","radius":2}',
    );
    expect(Nuan5Json.tryDeserialize(
      '{"type":"circle","radius":2}',
      schema,
    )).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.NoMatchingUnionVariant },
    });
  });

  it("rejects ambiguous renamed discriminator fields", () => {
    const schema = discriminatedUnion("type", [
      object({ type: literal("circle") })
        .rename({ type: "kind" })
        .alias({ type: ["shapeType"] }),
      object({ type: literal("square") })
        .rename({ type: "kind" })
        .alias({ type: ["shapeType"] }),
    ]);

    expect(Nuan5Json.tryDeserialize(
      '{"kind":"circle","shapeType":"circle"}',
      schema,
    )).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.UnexpectedField },
    });
  });

  it("rejects missing and unknown discriminator values", () => {
    expect(Nuan5Json.tryDeserialize('{"radius":2}', valueSchema)).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.NoMatchingUnionVariant },
    });
    expect(
      Nuan5Json.tryDeserialize('{"type":"triangle","side":3}', valueSchema),
    ).toMatchObject({
      ok: false,
      error: { code: SerdeErrorCode.NoMatchingUnionVariant },
    });
    expect(() => Nuan5Json.serialize(
      { type: "triangle" } as never,
      valueSchema,
    )).toThrow(SerdeError);
  });

  it("validates literal discriminator schemas and duplicate values", () => {
    expect(() => discriminatedUnion("as", [
      object({ a: literal("pe") }),
    ])).toThrow(/missing/i);
    expect(() => discriminatedUnion("type", [
      object({ type: string() }),
    ])).toThrow(/literal/i);
    expect(() => discriminatedUnion("type", [
      object({ type: literal("same") }),
      object({ type: literal("same") }),
    ])).toThrow(/duplicate/i);
    expect(() => discriminatedUnion("type", [])).toThrow(/at least one/i);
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

  it("uses specialized deserializers for homogeneous native enums", () => {
    const numberDeserializer = new Nuan5JsonDeserializer("5");
    const numberSpy = vi.spyOn(numberDeserializer, "deserializeNumber");
    const numberAnySpy = vi.spyOn(numberDeserializer, "deserializeAny");

    expect(deserializeSchema(enumOf(NumericState), numberDeserializer)).toEqual({
      ok: true,
      data: NumericState.Running,
    });
    expect(numberSpy).toHaveBeenCalledOnce();
    expect(numberAnySpy).not.toHaveBeenCalled();

    const stringDeserializer = new Nuan5JsonDeserializer('"idle"');
    const stringSpy = vi.spyOn(stringDeserializer, "deserializeString");
    const stringAnySpy = vi.spyOn(stringDeserializer, "deserializeAny");

    expect(deserializeSchema(enumOf(StringState), stringDeserializer)).toEqual({
      ok: true,
      data: StringState.Idle,
    });
    expect(stringSpy).toHaveBeenCalledOnce();
    expect(stringAnySpy).not.toHaveBeenCalled();

    const mixedDeserializer = new Nuan5JsonDeserializer('"named"');
    const mixedStringSpy = vi.spyOn(mixedDeserializer, "deserializeString");
    const mixedAnySpy = vi.spyOn(mixedDeserializer, "deserializeAny");

    expect(deserializeSchema(enumOf(MixedState), mixedDeserializer)).toEqual({
      ok: true,
      data: MixedState.Named,
    });
    expect(mixedStringSpy).toHaveBeenCalledOnce();
    expect(mixedAnySpy).not.toHaveBeenCalled();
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

  it("serializes and deserializes number values", () => {
    const numberSchema = enumeration([1, 2, 3] as const);

    expect(Nuan5Json.serialize(2, numberSchema)).toBe("2");

    const value: 1 | 2 | 3 = Nuan5Json.deserialize("3", numberSchema);
    expect(value).toBe(3);
  });

  it("uses specialized deserializers for each enum value type", () => {
    const numberSchema = enumeration([1, 2, 3] as const);
    const numberDeserializer = new Nuan5JsonDeserializer("2");
    const numberSpy = vi.spyOn(numberDeserializer, "deserializeNumber");
    const numberAnySpy = vi.spyOn(numberDeserializer, "deserializeAny");

    expect(deserializeSchema(numberSchema, numberDeserializer)).toEqual({
      ok: true,
      data: 2,
    });
    expect(numberSpy).toHaveBeenCalledOnce();
    expect(numberAnySpy).not.toHaveBeenCalled();

    const stringDeserializer = new Nuan5JsonDeserializer('"running"');
    const stringSpy = vi.spyOn(stringDeserializer, "deserializeString");
    const stringAnySpy = vi.spyOn(stringDeserializer, "deserializeAny");

    expect(deserializeSchema(valueSchema, stringDeserializer)).toEqual({
      ok: true,
      data: "running",
    });
    expect(stringSpy).toHaveBeenCalledOnce();
    expect(stringAnySpy).not.toHaveBeenCalled();
  });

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

  it("merges successive renames while allowing individual entries to be overwritten", () => {
    const source = object({
      id: number(),
      name: string(),
    });
    const renamed = source
      .rename({ id: "ID" })
      .rename({ name: "nickname" });

    expect(Nuan5Json.serialize({ id: 1, name: "Ran" }, renamed)).toBe(
      '{"ID":1,"nickname":"Ran"}',
    );
    expect(Nuan5Json.serialize(
      { id: 1, name: "Ran" },
      renamed.rename({ name: "displayName" }),
    )).toBe('{"ID":1,"displayName":"Ran"}');
    expect(Nuan5Json.serialize({ id: 1, name: "Ran" }, source)).toBe(
      '{"id":1,"name":"Ran"}',
    );
  });

  it("replaces all configured renames with replaceRename", () => {
    const source = object({
      id: number(),
      name: string(),
    })
      .rename({ id: "ID" })
      .alias({ id: ["identifier"] });
    const replaced = source.replaceRename({ name: "displayName" });

    expect(Nuan5Json.serialize({ id: 1, name: "Ran" }, replaced)).toBe(
      '{"id":1,"displayName":"Ran"}',
    );
    expect(
      Nuan5Json.deserialize('{"identifier":1,"displayName":"Ran"}', replaced),
    ).toEqual({ id: 1, name: "Ran" });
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

  it("extends object schemas without mutating the source", () => {
    const base = object({
      id: number(),
      value: string(),
    });
    const extended = base.extend({
      value: number(),
      active: boolean(),
    });
    const value: {
      id: number;
      value: number;
      active: boolean;
    } = Nuan5Json.deserialize('{"id":1,"value":2,"active":true}', extended);

    expect(value).toEqual({ id: 1, value: 2, active: true });
    expect(Nuan5Json.serialize(value, extended)).toBe(
      '{"id":1,"value":2,"active":true}',
    );
    expect(Object.hasOwn(base.shape, "active")).toBe(false);
    expect(Object.hasOwn(base.shape, "value")).toBe(true);
    expect(Object.hasOwn(extended.shape, "active")).toBe(true);
    expect(Object.isFrozen(extended)).toBe(true);
  });

  it("preserves renames and aliases when extending", () => {
    const extended = object({
      id: number(),
    })
      .rename({ id: "ID" })
      .alias({ id: ["identifier"] })
      .extend({
        name: string(),
      });

    expect(Nuan5Json.serialize({ id: 1, name: "Ran" }, extended)).toBe(
      '{"ID":1,"name":"Ran"}',
    );
    expect(Nuan5Json.deserialize('{"identifier":1,"name":"Ran"}', extended)).toEqual({
      id: 1,
      name: "Ran",
    });
  });

  it("rejects extensions that conflict with existing field keys", () => {
    const base = object({
      id: number(),
    }).rename({ id: "name" });

    expect(() => base.extend({ name: string() })).toThrow(/key conflict/i);
  });

  it("extends loose object schemas while preserving unknown fields", () => {
    const base = looseObject({
      id: number(),
    }).rename({ id: "ID" });
    const extended = base.extend({
      name: string(),
    });
    const value: {
      id: number;
      name: string;
      [key: string]: unknown;
    } = Nuan5Json.deserialize(
      '{"ID":1,"name":"Ran","extra":true}',
      extended,
    );

    expect(value).toEqual({
      id: 1,
      name: "Ran",
      extra: true,
    });
    expect(Nuan5Json.serialize(value, extended)).toBe(
      '{"ID":1,"name":"Ran","extra":true}',
    );
    expect(Object.hasOwn(base.shape, "name")).toBe(false);
  });

  it("extends strict object schemas while rejecting unknown fields", () => {
    const extended = strictObject({
      id: number(),
    })
      .alias({ id: ["ID"] })
      .extend({
        name: string(),
      });
    const value: {
      id: number;
      name: string;
    } = Nuan5Json.deserialize('{"ID":1,"name":"Ran"}', extended);

    expect(value).toEqual({ id: 1, name: "Ran" });
    expect(
      Nuan5Json.tryDeserialize('{"ID":1,"name":"Ran","extra":true}', extended).ok,
    ).toBe(false);
  });

  it("extends strict schemas created with denyUnknownFields", () => {
    const extended = object({
      id: number(),
    })
      .denyUnknownFields()
      .extend({
        name: string(),
      });

    expect(Nuan5Json.deserialize('{"id":1,"name":"Ran"}', extended)).toEqual({
      id: 1,
      name: "Ran",
    });
    expect(
      Nuan5Json.tryDeserialize('{"id":1,"name":"Ran","extra":true}', extended).ok,
    ).toBe(false);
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
