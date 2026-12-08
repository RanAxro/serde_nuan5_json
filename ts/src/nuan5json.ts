import {
  CompactFormatter,
  InvalidNumberFeature,
  NumericMapFeature,
  Nuan5JsonSerializer,
  PrettyFormatter,
} from "./ser";
import { Nuan5JsonDeserializer } from "./de";
import { ANY_VISITOR } from "./core/de/impl";
import type { Schema } from "./core/schema/schema";
import { deserializeSchema, serializeSchema } from "./core/schema/internal";
import { err, ok, unwarp, type Result } from "./core/error";
import { detectCircularReferences as detectCircularReferencesUtil } from "./utils/detect_circular_references";
import { assert } from "./utils/assert";


export namespace Nuan5Json{
  export const COMPACTFORMATTER = new CompactFormatter();

  /**
   * @param {boolean} [pretty=false] Serialize as pretty JSON
   * @param {string} [indent="  "] If the used indentation is serialized as pretty JSON
   * @param {number} [numberPrecision=14] Maximum significant digits retained when serializing numbers.
   * @param {InvalidNumberFeature} [invalidNumberFeature=InvalidNumberFeature.Deny]
   *  How to serialize NaN and Infinity.
   * @param {NumericMapFeature} [numericMapFeature=NumericMapFeature.OnlySparseArray] 
   * @param {number} [sparseRatio=2] if `Array's valid length` > `The number of valid elements` * `sparseRatio`
   *  it will be serialized as an `SparseArray`.
   * @param {number} [sparseThreshold=10] When the maximum key value of NumericMap is less than or equal to sparseThreshold,
   *  it will be serialized as an array.
   */
  export interface SerializeOptions{
    pretty?: boolean;
    indent?: string;
    numericMapFeature?: NumericMapFeature;
    sparseRatio?: number;
    sparseThreshold?: number;
    numberPrecision?: number;
    invalidNumberFeature?: InvalidNumberFeature;
  }

  export function trySerializeAny(value: unknown, options: SerializeOptions = {}): Result<string, Error>{
    const formatter = options.pretty
      ? new PrettyFormatter(options.indent ?? "  ")
      : COMPACTFORMATTER;
    const serializer = new Nuan5JsonSerializer(
      formatter,
      options.numberPrecision,
      options.numericMapFeature,
      options.sparseRatio,
      options.sparseThreshold,
      options.invalidNumberFeature,
    );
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
    const serializer = new Nuan5JsonSerializer(
      formatter,
      options.numberPrecision,
      options.numericMapFeature,
      options.sparseRatio,
      options.sparseThreshold,
      options.invalidNumberFeature,
    );
    const r1 = serializeSchema(schema, serializer, value);
    if(!r1.ok) return err(r1.error);

    return ok(serializer.output);
  }

  export function serialize<T>(value: T, schema: Schema<T>, options: SerializeOptions = {}): string{
    return unwarp(trySerialize(value, schema, options));
  }

  /**
   * Detects circular references in objects, arrays, Maps, and Sets.
   * Shared references without a cycle are not reported as circular.
   */
  export function detectCircularReferences(value: unknown): boolean{
    return detectCircularReferencesUtil(value);
  }

  /**
   * @param {number} [remainingDepth=128] The maximum allowed nesting depth
   * @param {boolean} [autoBigint=false] When using deserializeAny, integer numbers that are
   *  less than `Number.MIN_SAFE_INTEGER` or greater than `Number.MAX_SAFE_INTEGER` will be automatically converted to `bigint`
   * @param {boolean} [allowInvalidTails=true] Allow non-whitespace characters after the value
   * @param {boolean} [allowInfinity=false] Allow numbers that overflow to positive or negative infinity
   * @param {boolean} [allowInvalidNumber=false] Allow invalid number syntax such as leading zeros,
   *  hexadecimal numbers, NaN, and Infinity
   * @param {boolean} [sparseArrayMaxLength=1000] The maximum allowed length when deserializing `Object` or `NumericMap` into `Array`
   */
  export interface DeserializeOptions{
    remainingDepth?: number;
    autoBigint?: boolean;
    allowInvalidTails?: boolean;
    allowInfinity?: boolean;
    allowInvalidNumber?: boolean;
    sparseArrayMaxLength?: number;
  }

  export function tryDeserializeAny(value: string, options: DeserializeOptions = {}): Result<unknown, Error>{
    const de = new Nuan5JsonDeserializer(
      value,
      options.remainingDepth,
      options.autoBigint,
      options.allowInvalidTails,
      options.allowInfinity,
      options.allowInvalidNumber,
      options.sparseArrayMaxLength,
    );
    const valueResult = de.deserializeAny(ANY_VISITOR);
    if(!valueResult.ok) return valueResult;

    const endResult = de.end();
    if(!endResult.ok) return endResult;
    return valueResult;
  }

  export function deserializeAny(value: string, options: DeserializeOptions = {}): unknown{
    return unwarp(tryDeserializeAny(value, options));
  }

  export function tryDeserialize<T>(value: string, schema: Schema<T>, options: DeserializeOptions = {}): Result<T, Error>{
    const de = new Nuan5JsonDeserializer(
      value,
      options.remainingDepth,
      options.autoBigint,
      options.allowInvalidTails,
      options.allowInfinity,
      options.allowInvalidNumber,
      options.sparseArrayMaxLength,
    );
    const valueResult = deserializeSchema(schema, de);
    if(!valueResult.ok) return valueResult;

    const endResult = de.end();
    if(!endResult.ok) return endResult;
    return valueResult;
  }

  export function deserialize<T>(value: string, schema: Schema<T>, options: DeserializeOptions = {}): T{
    return unwarp(tryDeserialize(value, schema, options));
  }
}
