import { describe, expect, it } from "vitest";

import { SerdeError, SerdeErrorCode } from "../src/core/error";
import {
  date,
  enumOf,
  enumeration,
  number,
  object,
  record,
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
});
