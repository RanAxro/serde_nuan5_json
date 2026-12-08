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
import { Nuan5JsonSerdeError } from "./error";

export namespace Nuan5Json {
  export const COMPACTFORMATTER = new CompactFormatter();

  /**
   * @param {boolean} [pretty=false] Serialize as pretty JSON
   * @param {string} [indent="  "] Whitespace-only indentation used when serializing as pretty JSON
   * @param {number} [numberPrecision=14] Positive maximum significant digits retained when serializing numbers.
   *  Values greater than 16 disable precision reduction.
   * @param {InvalidNumberFeature} [invalidNumberFeature=InvalidNumberFeature.Deny]
   *  How to serialize NaN and Infinity.
   * @param {NumericMapFeature} [numericMapFeature=NumericMapFeature.OnlySparseArray]
   * @param {number} [sparseRatio=2] Non-negative integer. If `Array's valid length` > `The number of valid elements` * `sparseRatio`
   *  it will be serialized as an `SparseArray`.
   * @param {number} [sparseThreshold=10] Non-negative integer. When the maximum key value of NumericMap is less than or equal to sparseThreshold,
   *  it will be serialized as an array.
   */
  export interface SerializeOptions {
    pretty?: boolean;
    indent?: string;
    numericMapFeature?: NumericMapFeature;
    sparseRatio?: number;
    sparseThreshold?: number;
    numberPrecision?: number;
    invalidNumberFeature?: InvalidNumberFeature;
  }

  function isNonNegativeInteger(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value >= 0;
  }

  function isPositiveInteger(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value > 0;
  }

  function isWhitespaceOnly(value: unknown): value is string {
    return typeof value === "string" && /^\s*$/u.test(value);
  }

  function createSerializer(options: SerializeOptions): Result<Nuan5JsonSerializer, Error> {
    if (options.indent !== undefined && !isWhitespaceOnly(options.indent)) {
      return err(
        Nuan5JsonSerdeError.option("indent", "a string containing only whitespace characters"),
      );
    }
    if (options.sparseRatio !== undefined && !isNonNegativeInteger(options.sparseRatio)) {
      return err(Nuan5JsonSerdeError.option("sparseRatio", "a non-negative integer"));
    }
    if (options.sparseThreshold !== undefined && !isNonNegativeInteger(options.sparseThreshold)) {
      return err(Nuan5JsonSerdeError.option("sparseThreshold", "a non-negative integer"));
    }
    if (options.numberPrecision !== undefined && !isPositiveInteger(options.numberPrecision)) {
      return err(Nuan5JsonSerdeError.option("numberPrecision", "a positive integer"));
    }

    const formatter = options.pretty
      ? new PrettyFormatter(options.indent ?? "  ")
      : COMPACTFORMATTER;
    return ok(
      new Nuan5JsonSerializer(
        formatter,
        options.numberPrecision,
        options.numericMapFeature,
        options.sparseRatio,
        options.sparseThreshold,
        options.invalidNumberFeature,
      ),
    );
  }

  export function trySerializeAny(
    value: unknown,
    options: SerializeOptions = {},
  ): Result<string, Error> {
    const serializerResult = createSerializer(options);
    if (!serializerResult.ok) return serializerResult;
    const serializer = serializerResult.data;

    const r1 = serializer.serializeAny(value);
    if (!r1.ok) return err(r1.error);

    return ok(serializer.output);
  }

  export function serializeAny(value: unknown, options: SerializeOptions = {}): string {
    return unwarp(trySerializeAny(value, options));
  }

  export function trySerialize<T>(
    value: T,
    schema: Schema<T>,
    options: SerializeOptions = {},
  ): Result<string, Error> {
    const serializerResult = createSerializer(options);
    if (!serializerResult.ok) return serializerResult;
    const serializer = serializerResult.data;

    const r1 = serializeSchema(schema, serializer, value);
    if (!r1.ok) return err(r1.error);

    return ok(serializer.output);
  }

  export function serialize<T>(
    value: T,
    schema: Schema<T>,
    options: SerializeOptions = {},
  ): string {
    return unwarp(trySerialize(value, schema, options));
  }

  /**
   * Detects circular references in objects, arrays, Maps, and Sets.
   * Shared references without a cycle are not reported as circular.
   */
  export function detectCircularReferences(value: unknown): boolean {
    return detectCircularReferencesUtil(value);
  }

  /**
   * @param {number} [remainingDepth=128] Positive maximum allowed nesting depth
   * @param {boolean} [autoBigint=false] When using deserializeAny, integer numbers that are
   *  less than `Number.MIN_SAFE_INTEGER` or greater than `Number.MAX_SAFE_INTEGER` will be automatically converted to `bigint`
   * @param {boolean} [allowInvalidTails=false] Allow non-whitespace characters after the value
   * @param {boolean} [allowInfinity=false] Allow numbers that overflow to positive or negative infinity
   * @param {boolean} [allowInvalidNumber=false] Allow invalid number syntax such as leading zeros,
   *  hexadecimal numbers, NaN, and Infinity
   * @param {number} [sparseArrayMaxLength=1000] Non-negative maximum allowed length when deserializing `Object` or `NumericMap` into `Array`
   */
  export interface DeserializeOptions {
    remainingDepth?: number;
    autoBigint?: boolean;
    allowInvalidTails?: boolean;
    allowInfinity?: boolean;
    allowInvalidNumber?: boolean;
    sparseArrayMaxLength?: number;
  }

  export interface OptionsPreset {
    readonly serialize: Readonly<SerializeOptions>;
    readonly deserialize: Readonly<DeserializeOptions>;
  }

  /**
   * Configuration matching the documented Infinity Nikki defaults.
   */
  export const INFINITY_NIKKI_PRESET: OptionsPreset = Object.freeze({
    serialize: Object.freeze({
      pretty: false,
      indent: "  ",
      numberPrecision: 14,
      numericMapFeature: NumericMapFeature.OnlySparseArray,
      sparseRatio: 2,
      sparseThreshold: 10,
      invalidNumberFeature: InvalidNumberFeature.Deny,
    }),
    deserialize: Object.freeze({
      remainingDepth: 1000,
      autoBigint: false,
      allowInvalidTails: false,
      allowInfinity: false,
      allowInvalidNumber: false,
      sparseArrayMaxLength: 1000,
    }),
  });

  /**
   * Strict, conventional JSON behavior without nuan5json extensions.
   */
  export const STANDARD_JSON_PRESET: OptionsPreset = Object.freeze({
    serialize: Object.freeze({
      pretty: false,
      indent: "  ",
      numberPrecision: 17,
      numericMapFeature: NumericMapFeature.None,
      sparseRatio: 0,
      sparseThreshold: 0,
      invalidNumberFeature: InvalidNumberFeature.Deny,
    }),
    deserialize: Object.freeze({
      remainingDepth: 128,
      autoBigint: false,
      allowInvalidTails: false,
      allowInfinity: false,
      allowInvalidNumber: false,
      sparseArrayMaxLength: 0,
    }),
  });

  /**
   * Prefer lossless numeric and special-value handling over compact output.
   */
  export const PRESERVE_INFORMATION_PRESET: OptionsPreset = Object.freeze({
    serialize: Object.freeze({
      pretty: false,
      indent: "  ",
      numberPrecision: 17,
      numericMapFeature: NumericMapFeature.All,
      sparseRatio: 2,
      sparseThreshold: 0,
      invalidNumberFeature: InvalidNumberFeature.AsLiteral,
    }),
    deserialize: Object.freeze({
      remainingDepth: 1000,
      autoBigint: true,
      allowInvalidTails: true,
      allowInfinity: true,
      allowInvalidNumber: true,
      sparseArrayMaxLength: 1000,
    }),
  });

  export const presets = Object.freeze({
    infinityNikki: INFINITY_NIKKI_PRESET,
    standardJson: STANDARD_JSON_PRESET,
    preserveInformation: PRESERVE_INFORMATION_PRESET,
  });

  function createDeserializer(
    value: string,
    options: DeserializeOptions,
  ): Result<Nuan5JsonDeserializer, Error> {
    if (options.remainingDepth !== undefined && !isPositiveInteger(options.remainingDepth)) {
      return err(Nuan5JsonSerdeError.option("remainingDepth", "a positive integer"));
    }
    if (
      options.sparseArrayMaxLength !== undefined &&
      !isNonNegativeInteger(options.sparseArrayMaxLength)
    ) {
      return err(Nuan5JsonSerdeError.option("sparseArrayMaxLength", "a non-negative integer"));
    }

    return ok(
      new Nuan5JsonDeserializer(
        value,
        options.remainingDepth,
        options.autoBigint,
        options.allowInvalidTails,
        options.allowInfinity,
        options.allowInvalidNumber,
        options.sparseArrayMaxLength,
      ),
    );
  }

  export function tryDeserializeAny(
    value: string,
    options: DeserializeOptions = {},
  ): Result<unknown, Error> {
    const deserializerResult = createDeserializer(value, options);
    if (!deserializerResult.ok) return deserializerResult;
    const de = deserializerResult.data;

    const valueResult = de.deserializeAny(ANY_VISITOR);
    if (!valueResult.ok) return valueResult;

    const endResult = de.end();
    if (!endResult.ok) return endResult;
    return valueResult;
  }

  export function deserializeAny(value: string, options: DeserializeOptions = {}): unknown {
    return unwarp(tryDeserializeAny(value, options));
  }

  export function tryDeserialize<T>(
    value: string,
    schema: Schema<T>,
    options: DeserializeOptions = {},
  ): Result<T, Error> {
    const deserializerResult = createDeserializer(value, options);
    if (!deserializerResult.ok) return deserializerResult;
    const de = deserializerResult.data;

    const valueResult = deserializeSchema(schema, de);
    if (!valueResult.ok) return valueResult;

    const endResult = de.end();
    if (!endResult.ok) return endResult;
    return valueResult;
  }

  export function deserialize<T>(
    value: string,
    schema: Schema<T>,
    options: DeserializeOptions = {},
  ): T {
    return unwarp(tryDeserialize(value, schema, options));
  }
}
