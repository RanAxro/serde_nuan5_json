import { describe, expect, it } from "vitest";

import { SerdeError, SerdeErrorCode } from "../src/core/error";
import { date, number, object, string, union } from "../src/core/schema/impl";
import { Nuan5Json } from "../src/nuan5json";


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
