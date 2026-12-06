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
