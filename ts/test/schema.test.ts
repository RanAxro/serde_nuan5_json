import { describe, expect, it } from "vitest";

import type { Schema } from "../src/core/schema/schema";
import { SerdeError, SerdeErrorCode } from "../src/core/error";
import { date, number, object, string, union } from "../src/core/schema/impl";
import { Nuan5JsonDeserializer } from "../src/de";
import { Nuan5Json } from "../src/nuan5json";
import { Nuan5JsonSerializer } from "../src/ser";

function serialize<T>(schema: Schema<T>, value: T): string{
  const serializer = new Nuan5JsonSerializer(Nuan5Json.COMPACTFORMATTER);
  schema._serialize(serializer, value);
  return serializer.output;
}

function deserialize<T>(schema: Schema<T>, input: string): T{
  return schema._deserialize(new Nuan5JsonDeserializer(input));
}

describe("union schema", () => {
  const valueSchema = union(number(), date(), string());

  it("serializes using the matching variant", () => {
    expect(serialize(valueSchema, 42)).toBe("42");
    expect(serialize(valueSchema, new Date("2024-01-02T03:04:05.000Z"))).toBe(
      '"2024-01-02T03:04:05.000Z"',
    );
    expect(serialize(valueSchema, "hello")).toBe('"hello"');
  });

  it("deserializes numbers, dates, and ordinary strings", () => {
    expect(deserialize(valueSchema, "42")).toBe(42);
    expect(deserialize(valueSchema, '"2024-01-02T03:04:05.000Z"')).toEqual(
      new Date("2024-01-02T03:04:05.000Z"),
    );
    expect(deserialize(valueSchema, '"hello"')).toBe("hello");
  });

  it("rejects values that match no variant during serialization", () => {
    expect(() => serialize(valueSchema, true as never)).toThrow(
      SerdeError.code(SerdeErrorCode.NoMatchingUnionVariant),
    );
  });

  it("uses core errors for unknown object fields", () => {
    const emptyObjectSchema = object({}).denyUnknownFields();
    let error: unknown;

    try{
      deserialize(emptyObjectSchema, '{"extra":1}');
    }catch(caught){
      error = caught;
    }

    expect(error).toBeInstanceOf(SerdeError);
    expect(error).toMatchObject({ code: SerdeErrorCode.UnexpectedField });
  });
});
