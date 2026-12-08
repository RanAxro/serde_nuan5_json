import type { Deserializer } from "../de/de";
import type { Result } from "../error";
import type { Serializer } from "../ser/ser";
import type { Schema } from "./schema";


export const schemaInspectSymbol: unique symbol = Symbol("serde-nuan5-json.schema.inspect");
export const schemaSerializeSymbol: unique symbol = Symbol("serde-nuan5-json.schema.serialize");
export const schemaDeserializeSymbol: unique symbol = Symbol("serde-nuan5-json.schema.deserialize");
export const schemaMissSymbol: unique symbol = Symbol("serde-nuan5-json.schema.miss");

interface InternalSchema<TInfer>{
  [schemaInspectSymbol](value: unknown): boolean;
  [schemaSerializeSymbol](serializer: Serializer, value: TInfer): Result<void, Error>;
  [schemaDeserializeSymbol](deserializer: Deserializer): Result<TInfer, Error>;
  [schemaMissSymbol](): TInfer | undefined;
}

export function inspectSchema<T extends Schema>(schema: T, value: unknown): boolean{
  return (schema as unknown as InternalSchema<T["_inferType"]>)[schemaInspectSymbol](value);
}

export function serializeSchema<T extends Schema>(
  schema: T,
  serializer: Serializer,
  value: T["_inferType"],
): Result<void, Error>{
  return (schema as unknown as InternalSchema<T["_inferType"]>)[schemaSerializeSymbol](
    serializer,
    value,
  );
}

export function deserializeSchema<T extends Schema>(
  schema: T,
  deserializer: Deserializer,
): Result<T["_inferType"], Error>{
  return (schema as unknown as InternalSchema<T["_inferType"]>)[schemaDeserializeSymbol](deserializer);
}

export function missSchema<T extends Schema>(schema: T): T["_inferType"] | undefined{
  return (schema as unknown as InternalSchema<T["_inferType"]>)[schemaMissSymbol]();
}
