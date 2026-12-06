import { NumericMapFeature, PrettyFormatter, CompactFormatter, Nuan5JsonSerializer } from "./ser";
import { Nuan5JsonDeserializer } from "./de";
import { ANY_VISITOR } from "./core/de/impl";
import type { Schema } from "./core/schema/schema";
import { err, ok, unwarp, type Result } from "./core/error";

export namespace Nuan5Json{
  export const COMPACTFORMATTER = new CompactFormatter();

  export interface SerializeOptions{
    pretty?: boolean;
    indent?: string;
    numericMapFeature?: NumericMapFeature;
    sparseThreshold?: number;
  }

  export function trySerializeAny(value: unknown, options: SerializeOptions = {}): Result<string, Error>{
    const formatter = options.pretty
      ? new PrettyFormatter(options.indent ?? "  ")
      : COMPACTFORMATTER;
    const serializer = new Nuan5JsonSerializer(formatter, options.numericMapFeature, options.sparseThreshold);
    const r1 = serializer.serializeAny(value);
    if(!r1.ok) return err(r1.error);

    return ok(serializer.output);
  }

  export function serializeAny(value: unknown, options: SerializeOptions = {}): string{
    return unwarp(trySerializeAny(value, options));
  }

  export function trySerialize<T>(value: T, schema: Schema<T>, options: SerializeOptions = {}): Result<string, Error>{
    const formatter = options.pretty
      ? new PrettyFormatter(options.indent ?? "  ")
      : COMPACTFORMATTER;
    const serializer = new Nuan5JsonSerializer(formatter, options.numericMapFeature, options.sparseThreshold);
    const r1 = schema._serialize(serializer, value);
    if(!r1.ok) return err(r1.error);

    return ok(serializer.output);
  }

  export function serialize<T>(value: T, schema: Schema<T>, options: SerializeOptions = {}): string{
    return unwarp(trySerialize(value, schema, options));
  }

  /**
   * @param {number} [remainingDepth=128] The maximum allowed nesting depth
   * @param {boolean} [autoBigint=false] When using deserializeAny, integer numbers that are
   *  less than `Number.MIN_SAFE_INTEGER` or greater than `Number.MAX_SAFE_INTEGER` will be automatically converted to `bigint`.
   */
  export interface DeserializeOptions{
    remainingDepth?: number;
    autoBigint?: boolean;
  }

  export function tryDeserializeAny(value: string, options: DeserializeOptions = {}): Result<unknown, Error>{
    const de = new Nuan5JsonDeserializer(value, options.remainingDepth, options.autoBigint);
    return de.deserializeAny(ANY_VISITOR);
  }

  export function deserializeAny(value: string, options: DeserializeOptions = {}): unknown{
    return unwarp(tryDeserializeAny(value, options));
  }

  export function tryDeserialize<T>(value: string, schema: Schema<T>, options: DeserializeOptions = {}): Result<T, Error>{
    const de = new Nuan5JsonDeserializer(value, options.remainingDepth, options.autoBigint);
    return schema._deserialize(de);
  }

  export function deserialize<T>(value: string, schema: Schema<T>, options: DeserializeOptions = {}): T{
    return unwarp(tryDeserialize(value, schema, options));
  }
}
