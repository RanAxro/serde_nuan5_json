import type { Schema, Infer, Serde, Primitive } from "./schema";
import {
  deserializeSchema,
  inspectSchema,
  missSchema,
  schemaDeserializeSymbol,
  schemaInspectSymbol,
  schemaMissSymbol,
  schemaSerializeSymbol,
  serializeSchema,
} from "./internal";
import { SerdeError, SerdeErrorCode, type Result, err, ok, map as mapResult } from "../error";
import type { Serializer, Serialize } from "../ser/ser";
import { SERIALIZE_ANY, SERIALIZE_STRING, SERIALIZE_DATE, SERIALIZE_REGEXP } from "../ser/impl";
import { Visitor, type Deserializer, type Deserialize, type MapAccess, type SeqAccess } from "../de/de";
import {
  OptionVisitor,
  ANY_VISITOR,
  BOOL_VISITOR,
  NUMBER_VISITOR,
  BIGINT_VISITOR,
  STRING_VISITOR,
  NONE_VISITOR,
  IGNORE_VALUE,
  DESERIALIZE_ANY,
  DESERIALIZE_STRING,
  DESERIALIZE_DATE,
  DESERIALIZE_REGEXP,
} from "../de/impl";

const schemaFieldKeysSymbol: unique symbol = Symbol("serde-nuan5-json.schema.field-keys");


export class AnySchema implements Schema<any>{
  _inferType!: any;

  private [schemaInspectSymbol](): boolean{
    return true;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: any): Result<void, Error>{
    return serializer.serializeAny(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<any, Error>{
    return deserializer.deserializeAny(ANY_VISITOR);
  }

  private [schemaMissSymbol](): any{
    return undefined;
  }

  serdeWith(serde: Serde<any>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class UnknownSchema implements Schema<unknown>{
  _inferType!: unknown;

  private [schemaInspectSymbol](): boolean{
    return true;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: unknown): Result<void, Error>{
    return serializer.serializeAny(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<unknown, Error>{
    return deserializer.deserializeAny(ANY_VISITOR);
  }

  private [schemaMissSymbol](): unknown{
    return undefined;
  }

  serdeWith(serde: Serde<unknown>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class BoolSchema implements Schema<boolean>{
  _inferType!: boolean;

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "boolean";
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: boolean): Result<void, Error>{
    return serializer.serializeBool(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<boolean, Error>{
    return deserializer.deserializeBool(BOOL_VISITOR);
  }

  private [schemaMissSymbol](): boolean | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: boolean = false){
    return new DefaultSchema(this, value);
  }

  invalid(value: boolean = false){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => boolean){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<boolean>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class NumberSchema implements Schema<number>{
  _inferType!: number;

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "number";
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: number): Result<void, Error>{
    return serializer.serializeNumber(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<number, Error>{
    return deserializer.deserializeNumber(NUMBER_VISITOR);
  }

  private [schemaMissSymbol](): number | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: number = 0){
    return new DefaultSchema(this, value);
  }

  invalid(value: number = 0){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => number){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<number>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class BigintSchema implements Schema<bigint>{
  _inferType!: bigint;

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "bigint";
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: bigint): Result<void, Error>{
    return serializer.serializeBigint(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<bigint, Error>{
    return deserializer.deserializeBigint(BIGINT_VISITOR);
  }

  private [schemaMissSymbol](): bigint | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: bigint = BigInt(0)){
    return new DefaultSchema(this, value);
  }

  invalid(value: bigint = BigInt(0)){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => bigint){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<bigint>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class StringSchema implements Schema<string>{
  _inferType!: string;

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "string";
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: string): Result<void, Error>{
    return serializer.serializeString(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<string, Error>{
    return deserializer.deserializeString(STRING_VISITOR);
  }

  private [schemaMissSymbol](): string | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: string = ""){
    return new DefaultSchema(this, value);
  }

  invalid(value: string = ""){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => string){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<string>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class DateSchema implements Schema<Date>{
  _inferType!: Date;

  private [schemaInspectSymbol](value: unknown): boolean{
    return value instanceof Date && !Number.isNaN(value.getTime());
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: Date): Result<void, Error>{
    return SERIALIZE_DATE(serializer, value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<Date, Error>{
    return DESERIALIZE_DATE(deserializer);
  }

  private [schemaMissSymbol](): Date | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Date){
    return new DefaultSchema(this, value);
  }

  invalid(value: Date){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Date){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Date>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class RegExpSchema implements Schema<RegExp>{
  _inferType!: RegExp;

  private [schemaInspectSymbol](value: unknown): boolean{
    return value instanceof RegExp;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: RegExp): Result<void, Error>{
    return SERIALIZE_REGEXP(serializer, value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<RegExp, Error>{
    return DESERIALIZE_REGEXP(deserializer);
  }

  private [schemaMissSymbol](): RegExp | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: RegExp){
    return new DefaultSchema(this, value);
  }

  invalid(value: RegExp){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => RegExp){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<RegExp>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class ArraySchema<T extends Schema> implements Schema<Infer<T>[]>{
  _inferType!: Infer<T>[];

  constructor(private item: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return Array.isArray(value) && value.every(element => inspectSchema(this.item, element));
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: Infer<T>[]): Result<void, Error>{
    const r1 = serializer.serializeSeq(value.length);
    if(!r1.ok) return err(r1.error);
    const inspector = r1.data;

    for(let i = 0; i < value.length; i++){
      if(!inspector.inspect(value[i])) break;
    }
    const serializeSeq = inspector.beginSerialize();
    for(let i = 0; i < value.length; i++){
      const r2 = serializeSeq.serializeElement(
        value[i],
        (ser, element) => serializeSchema(this.item, ser, element),
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeSeq.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<Infer<T>[], Error>{
    class ArrayVisitor extends Visitor<Infer<T>[]>{
      constructor(private item: T){
        super();
      }

      override visitSeq(seq: SeqAccess): Result<Infer<T>[], Error>{
        const array: Infer<T>[] = [];
        for(;;){
          const r1 = seq.nextElement<Infer<T>>(
            (de) => deserializeSchema(this.item, de),
          );
          if(!r1.ok) return err(r1.error);
          const nextElement = r1.data;

          if(!nextElement.hasElement) break;
          array.push(nextElement.element);
        }
        return ok(array);
      }
    }

    return deserializer.deserializeSeq(new ArrayVisitor(this.item));
  }

  private [schemaMissSymbol](): Infer<T>[] | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Infer<T>[] = []){
    return new DefaultSchema(this, value);
  }

  invalid(value: Infer<T>[] = []){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Infer<T>[]){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Infer<T>[]>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class TupleSchema<const T extends readonly Schema[]> implements Schema<{ -readonly [K in keyof T]: Infer<T[K]> }>{
  _inferType!: { -readonly [K in keyof T]: Infer<T[K]> };

  constructor(public readonly items: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return Array.isArray(value)
      && value.length === this.items.length
      && this.items.every((item, index) => inspectSchema(item, value[index]));
  }

  private [schemaSerializeSymbol](
    serializer: Serializer,
    value: { -readonly [K in keyof T]: Infer<T[K]> },
  ): Result<void, Error>{
    if(!inspectSchema(this, value)){
      return err(SerdeError.code(
        SerdeErrorCode.UnexpectedValue,
        "Expected Tuple value with " + this.items.length + " elements",
      ));
    }

    const r1 = serializer.serializeTuple(value.length);
    if(!r1.ok) return err(r1.error);
    const inspector = r1.data;

    for(let i = 0; i < this.items.length; i++){
      if(!inspector.inspect((value as readonly unknown[])[i])) break;
    }
    const serializeTuple = inspector.beginSerialize();
    for(let i = 0; i < this.items.length; i++){
      const item = this.items[i]!;
      const r2 = serializeTuple.serializeElement(
        (value as readonly unknown[])[i],
        (ser, element) => serializeSchema(item, ser, element as Infer<typeof item>),
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeTuple.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<{ -readonly [K in keyof T]: Infer<T[K]> }, Error>{
    type TupleValue = { -readonly [K in keyof T]: Infer<T[K]> };

    class TupleVisitor extends Visitor<TupleValue>{
      constructor(private items: T){
        super();
      }

      override visitSeq(seq: SeqAccess): Result<TupleValue, Error>{
        const value: unknown[] = [];
        for(let i = 0; i < this.items.length; i++){
          const item = this.items[i]!;
          const r1 = seq.nextElement(
            (de) => deserializeSchema(item, de),
          );
          if(!r1.ok) return err(r1.error);
          if(!r1.data.hasElement){
            return err(SerdeError.code(
              SerdeErrorCode.UnexpectedValue,
              "Expected Tuple with more than " + i + " elements",
            ));
          }
          value.push(r1.data.element);
        }

        const extra = seq.nextElement(IGNORE_VALUE);
        if(!extra.ok) return err(extra.error);
        if(extra.data.hasElement){
          return err(SerdeError.code(
            SerdeErrorCode.UnexpectedValue,
            "Expected Tuple with " + this.items.length + " elements",
          ));
        }
        return ok(value as TupleValue);
      }
    }

    return deserializer.deserializeSeq(new TupleVisitor(this.items));
  }

  private [schemaMissSymbol](): { -readonly [K in keyof T]: Infer<T[K]> } | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: { -readonly [K in keyof T]: Infer<T[K]> }){
    return new DefaultSchema<{ -readonly [K in keyof T]: Infer<T[K]> }, this>(this, value);
  }

  invalid(value: { -readonly [K in keyof T]: Infer<T[K]> }){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => { -readonly [K in keyof T]: Infer<T[K]> }){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<{ -readonly [K in keyof T]: Infer<T[K]> }>){
    return new SerdeSchema<TupleSchema<T>>(this, serde.ser, serde.de);
  }
}

type ObjectValue<T extends Record<string, Schema>> = { [K in keyof T]: Infer<T[K]> };
type LooseObjectValue<T extends Record<string, Schema>> = ObjectValue<T> & Record<string, unknown>;
type ObjectFieldRename<T extends Record<string, Schema>> = {
  readonly [K in keyof T]?: string;
};
type ObjectFieldAlias<T extends Record<string, Schema>> = {
  readonly [K in keyof T]?: readonly string[];
};
type MergeObjectShape<
  T extends Record<string, Schema>,
  U extends Record<string, Schema>,
> = {
  [K in keyof T | keyof U]:
    K extends keyof U ? U[K] :
    K extends keyof T ? T[K] :
    never;
};
type ExtendedObjectSchema<
  T extends Record<string, Schema>,
  U extends Record<string, Schema>,
> =
  | ObjectSchema<MergeObjectShape<T, U>>
  | LooseObjectSchema<MergeObjectShape<T, U>>
  | StrictObjectSchema<MergeObjectShape<T, U>>;

export abstract class BaseObjectSchema<T extends Record<string, Schema>, V> implements Schema<V>{
  _inferType!: V;
  public readonly shape: T;
  private readonly fieldRename: { readonly [K in keyof T]?: string };
  private readonly fieldAlias: { readonly [K in keyof T]?: readonly string[] };
  // Deserialization accepts the names and their corresponding field names
  private readonly keyTable: Readonly<Record<string, string>>;

  constructor(
    shape: T,
    fieldRename: { readonly [K in keyof T]?: string } = {},
    fieldAlias: { readonly [K in keyof T]?: readonly string[] } = {},
  ){
    this.shape = Object.freeze({ ...shape }) as T;
    this.fieldRename = Object.freeze({ ...fieldRename });

    const aliases: { [K in keyof T]?: readonly string[] } = {};
    for(const key of Object.keys(fieldAlias) as (keyof T)[]){
      const value = fieldAlias[key];
      if(value !== undefined){
        aliases[key] = Object.freeze([...value]);
      }
    }
    this.fieldAlias = Object.freeze(aliases);

    this.keyTable = generateObjectKeyTable(this.shape, this.fieldRename, this.fieldAlias);
    Object.freeze(this);
  }

  private [schemaInspectSymbol](value: unknown): boolean{
    if(value === null || typeof value !== "object" || Array.isArray(value)) return false;

    const record = value as Record<string, unknown>;
    const keys = Object.keys(this.shape);
    for(let i = 0; i < keys.length; i++){
      const key = keys[i]!;
      const valueSchema = this.getValueSchema(key);
      if(valueSchema === undefined || !inspectSchema(valueSchema, record[key])) return false;
    }
    return this.inspectUnknownFields(value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: V): Result<void, Error>{
    const unknownKeys = this.unknownSerializationKeys(value);
    if(!unknownKeys.ok) return err(unknownKeys.error);

    const keys = Object.keys(this.shape) as (keyof T)[];
    const r1 = serializer.serializeMap(keys.length + unknownKeys.data.length);
    if(!r1.ok) return err(r1.error);
    const inspector = r1.data;

    for(let i = 0; i < keys.length; i++){
      const key = keys[i]!;
      if(!inspector.inspect(
        this.fieldRename[key] ?? key,
        (value as Record<string, unknown>)[String(key)],
      )) break;
    }
    for(const key of unknownKeys.data){
      if(!inspector.inspect(key, (value as Record<string, unknown>)[key])) break;
    }

    const serializeMap = inspector.beginSerialize();
    for(let i = 0; i < keys.length; i++){
      const key = keys[i]!;
      const valueSchema = this.getValueSchema(String(key));
      if(valueSchema === undefined) continue;
      const r2 = serializeMap.serializeEntry(
        String(this.fieldRename[key] ?? key), SERIALIZE_STRING,
        (value as Record<string, unknown>)[String(key)],
        (ser, element) => serializeSchema(valueSchema, ser, element as Infer<typeof valueSchema>),
      );
      if(!r2.ok) return err(r2.error);
    }
    for(const key of unknownKeys.data){
      const r2 = serializeMap.serializeEntry(
        key, SERIALIZE_STRING,
        (value as Record<string, unknown>)[key], SERIALIZE_ANY,
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeMap.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<V, Error>{
    class ObjectVisitor extends Visitor<V>{
      constructor(
        private shape: T,
        private keyTable: Readonly<Record<string, string>>,
        private deserializeUnknownField: (
          map: MapAccess,
          object: Record<string, unknown>,
          rawKey: string,
        ) => Result<void, Error>,
      ){
        super();
      }

      override visitMap(map: MapAccess): Result<V, Error>{
        const object: Record<string, unknown> = {};
        for(;;){
          const r1 = map.nextKey(DESERIALIZE_STRING);
          if(!r1.ok) return err(r1.error);
          const rawKey = r1.data;

          if(!rawKey.hasElement) break;
          const key = this.keyTable[rawKey.element] ?? rawKey.element;
          const valueSchema = Object.hasOwn(this.shape, key)
            ? this.shape[key]
            : undefined;
          if(valueSchema === undefined){
            const r2 = this.deserializeUnknownField(map, object, rawKey.element);
            if(!r2.ok) return err(r2.error);
            continue;
          }
          const r2 = map.nextValue(
            (de) => deserializeSchema(valueSchema, de),
          );
          if(!r2.ok) return err(r2.error);
          const value = r2.data;

          setObjectProperty(object, key, value);
        }

        const keys = Object.keys(this.shape);
        for(let i = 0; i < keys.length; i++){
          const key = keys[i]!;
          const valueSchema = Object.hasOwn(this.shape, key)
            ? this.shape[key]
            : undefined;
          if(valueSchema === undefined) continue;
          if(!Object.hasOwn(object, key)){
            setObjectProperty(object, key, missSchema(valueSchema));
          }
          if(!inspectSchema(valueSchema, object[key])){
            return err(SerdeError.code(
              SerdeErrorCode.UnexpectedValue,
              "Invalid or missing field: " + key,
            ));
          }
        }

        return ok(object as V);
      }
    }

    return deserializer.deserializeMap(new ObjectVisitor(
      this.shape,
      this.keyTable,
      (map, object, rawKey) => this.deserializeUnknownField(map, object, rawKey),
    ));
  }

  /**
   * The renamed field names will be used during serialization and deserialization processes.
   */
  rename(value: { [K in keyof T]?: string }): this{
    return this.create({ ...this.fieldRename, ...value }, this.fieldAlias);
  }

  /**
   * Replaces all previously configured field names.
   */
  replaceRename(value: { [K in keyof T]?: string }): this{
    return this.create(value, this.fieldAlias);
  }

  /**
   * Additional field names accepted during deserialization.
   */
  alias(value: { [K in keyof T]?: readonly string[] }): this{
    return this.create(this.fieldRename, value);
  }

  /**
   * Converts this object schema to a strict object schema.
   */
  denyUnknownFields(): StrictObjectSchema<T>{
    return new StrictObjectSchema(this.shape, this.fieldRename, this.fieldAlias);
  }

  private [schemaMissSymbol](): V | undefined{
    return undefined;
  }

  optional(){
    return new OptionalSchema(this);
  }

  nullable(){
    return new NullableSchema(this);
  }

  default(value: V){
    return new DefaultSchema(this, value);
  }

  invalid(value: V){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => V){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<V>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }

  protected getValueSchema(key: string): Schema | undefined{
    return Object.hasOwn(this.shape, key) ? this.shape[key] : undefined;
  }

  protected getFieldRename(): ObjectFieldRename<T>{
    return this.fieldRename;
  }

  protected getFieldAlias(): ObjectFieldAlias<T>{
    return this.fieldAlias;
  }

  protected extendShape<const U extends Record<string, Schema>>(shape: U){
    type ExtendedShape = MergeObjectShape<T, U>;
    const extendedShape = { ...this.shape, ...shape } as ExtendedShape;

    return {
      shape: extendedShape,
      fieldRename: this.fieldRename as ObjectFieldRename<ExtendedShape>,
      fieldAlias: this.fieldAlias as ObjectFieldAlias<ExtendedShape>,
    };
  }

  private [schemaFieldKeysSymbol](field: string): readonly string[]{
    const rename = (this.fieldRename as Record<string, string | undefined>)[field];
    const aliases = (this.fieldAlias as Record<string, readonly string[] | undefined>)[field]
      ?? [];
    return rename === undefined ? [field, ...aliases] : [rename, ...aliases];
  }

  protected unknownValueKeys(value: unknown): string[]{
    if(value === null || typeof value !== "object" || Array.isArray(value)) return [];
    return Object.keys(value).filter(key => !Object.hasOwn(this.shape, key));
  }

  abstract extend<const U extends Record<string, Schema>>(
    shape: U,
  ): ExtendedObjectSchema<T, U>;

  protected abstract create(
    fieldRename: { readonly [K in keyof T]?: string },
    fieldAlias: { readonly [K in keyof T]?: readonly string[] },
  ): this;

  protected abstract inspectUnknownFields(value: unknown): boolean;

  protected abstract unknownSerializationKeys(value: V): Result<readonly string[], Error>;

  protected abstract deserializeUnknownField(
    map: MapAccess,
    object: Record<string, unknown>,
    rawKey: string,
  ): Result<void, Error>;
}

export class ObjectSchema<T extends Record<string, Schema>> extends BaseObjectSchema<T, ObjectValue<T>>{
  declare _inferType: { [K in keyof T]: Infer<T[K]> };

  /**
   * Creates a new object schema with the supplied fields added or replaced.
   */
  override extend<const U extends Record<string, Schema>>(shape: U){
    const extended = this.extendShape(shape);

    return new ObjectSchema<typeof extended.shape>(
      extended.shape,
      extended.fieldRename,
      extended.fieldAlias,
    );
  }

  protected override create(
    fieldRename: { readonly [K in keyof T]?: string },
    fieldAlias: { readonly [K in keyof T]?: readonly string[] },
  ): this{
    return new ObjectSchema(this.shape, fieldRename, fieldAlias) as this;
  }

  protected override inspectUnknownFields(): boolean{
    return true;
  }

  protected override unknownSerializationKeys(): Result<readonly string[], Error>{
    return ok([]);
  }

  protected override deserializeUnknownField(map: MapAccess): Result<void, Error>{
    return map.nextValue(IGNORE_VALUE);
  }
}

export class LooseObjectSchema<T extends Record<string, Schema>> extends BaseObjectSchema<T, LooseObjectValue<T>>{
  declare _inferType: { [K in keyof T]: Infer<T[K]> } & Record<string, unknown>;

  /**
   * Creates a new loose object schema with the supplied fields added or replaced.
   */
  override extend<const U extends Record<string, Schema>>(shape: U){
    const extended = this.extendShape(shape);

    return new LooseObjectSchema<typeof extended.shape>(
      extended.shape,
      extended.fieldRename,
      extended.fieldAlias,
    );
  }

  protected override create(
    fieldRename: { readonly [K in keyof T]?: string },
    fieldAlias: { readonly [K in keyof T]?: readonly string[] },
  ): this{
    return new LooseObjectSchema(this.shape, fieldRename, fieldAlias) as this;
  }

  protected override inspectUnknownFields(): boolean{
    return true;
  }

  protected override unknownSerializationKeys(value: LooseObjectValue<T>): Result<readonly string[], Error>{
    return ok(this.unknownValueKeys(value));
  }

  protected override deserializeUnknownField(
    map: MapAccess,
    object: Record<string, unknown>,
    rawKey: string,
  ): Result<void, Error>{
    const result = map.nextValue(DESERIALIZE_ANY);
    if(!result.ok) return err(result.error);

    setObjectProperty(object, rawKey, result.data);
    return ok(void 0);
  }
}

export class StrictObjectSchema<T extends Record<string, Schema>> extends BaseObjectSchema<T, ObjectValue<T>>{
  declare _inferType: { [K in keyof T]: Infer<T[K]> };

  /**
   * Creates a new strict object schema with the supplied fields added or replaced.
   */
  override extend<const U extends Record<string, Schema>>(shape: U){
    const extended = this.extendShape(shape);

    return new StrictObjectSchema<typeof extended.shape>(
      extended.shape,
      extended.fieldRename,
      extended.fieldAlias,
    );
  }

  protected override create(
    fieldRename: { readonly [K in keyof T]?: string },
    fieldAlias: { readonly [K in keyof T]?: readonly string[] },
  ): this{
    return new StrictObjectSchema(this.shape, fieldRename, fieldAlias) as this;
  }

  protected override inspectUnknownFields(value: unknown): boolean{
    return this.unknownValueKeys(value).length === 0;
  }

  protected override unknownSerializationKeys(value: ObjectValue<T>): Result<readonly string[], Error>{
    const key = this.unknownValueKeys(value)[0];
    if(key !== undefined){
      return err(SerdeError.code(
        SerdeErrorCode.UnexpectedField,
        "Unexpected Field: " + key,
      ));
    }
    return ok([]);
  }

  protected override deserializeUnknownField(
    _map: MapAccess,
    _object: Record<string, unknown>,
    rawKey: string,
  ): Result<void, Error>{
    return err(SerdeError.code(
      SerdeErrorCode.UnexpectedField,
      "Unexpected Field: " + rawKey,
    ));
  }
}

export class RecordSchema<V extends Schema> implements Schema<Record<string, Infer<V>>>{
  _inferType!: Record<string, Infer<V>>;

  constructor(private valueSchema: V){}

  private [schemaInspectSymbol](value: unknown): boolean{
    if(!isRecordObject(value)) return false;
    return Object.values(value).every(element => inspectSchema(this.valueSchema, element));
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: Record<string, Infer<V>>): Result<void, Error>{
    if(!inspectSchema(this, value)){
      return err(SerdeError.code(
        SerdeErrorCode.UnexpectedValue,
        "Expected Record value",
      ));
    }

    const entries = Object.entries(value);
    const r1 = serializer.serializeMap(entries.length);
    if(!r1.ok) return err(r1.error);
    const inspector = r1.data;

    for(const [key, element] of entries){
      if(!inspector.inspect(key, element)) break;
    }
    const serializeMap = inspector.beginSerialize();
    for(const [key, element] of entries){
      const r2 = serializeMap.serializeEntry(
        key,
        SERIALIZE_STRING,
        element,
        (ser, recordValue) => serializeSchema(this.valueSchema, ser, recordValue),
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeMap.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<Record<string, Infer<V>>, Error>{
    class RecordVisitor extends Visitor<Record<string, Infer<V>>>{
      constructor(private valueSchema: V){
        super();
      }

      override visitMap(map: MapAccess): Result<Record<string, Infer<V>>, Error>{
        const record: Record<string, Infer<V>> = {};
        for(;;){
          const r1 = map.nextKey(DESERIALIZE_STRING);
          if(!r1.ok) return err(r1.error);
          const key = r1.data;
          if(!key.hasElement) break;

          const r2 = map.nextValue(
            (de) => deserializeSchema(this.valueSchema, de),
          );
          if(!r2.ok) return err(r2.error);
          Object.defineProperty(record, key.element, {
            value: r2.data,
            writable: true,
            enumerable: true,
            configurable: true,
          });
        }
        return ok(record);
      }
    }

    return deserializer.deserializeMap(new RecordVisitor(this.valueSchema));
  }

  private [schemaMissSymbol](): Record<string, Infer<V>> | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Record<string, Infer<V>>){
    return new DefaultSchema<Record<string, Infer<V>>, this>(this, value);
  }

  invalid(value: Record<string, Infer<V>>){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Record<string, Infer<V>>){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Record<string, Infer<V>>>){
    return new SerdeSchema<RecordSchema<V>>(this, serde.ser, serde.de);
  }
}

export class SetSchema<T extends Schema> implements Schema<Set<Infer<T>>>{
  _inferType!: Set<Infer<T>>;

  constructor(private item: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    if(!(value instanceof Set)) return false;
    for(const element of value){
      if(!inspectSchema(this.item, element)) return false;
    }
    return true;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: Set<Infer<T>>): Result<void, Error>{
    const r1 = serializer.serializeSeq(value.size);
    if(!r1.ok) return err(r1.error);
    const inspector = r1.data;

    for(const element of value){
      if(!inspector.inspect(element)) break;
    }
    const serializeSeq = inspector.beginSerialize();
    for(const element of value){
      const r2 = serializeSeq.serializeElement(
        element,
        (ser, item) => serializeSchema(this.item, ser, item),
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeSeq.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<Set<Infer<T>>, Error>{
    class SetVisitor extends Visitor<Set<Infer<T>>>{
      constructor(private item: T){
        super();
      }

      override visitSeq(seq: SeqAccess): Result<Set<Infer<T>>, Error>{
        const set: Set<Infer<T>> = new Set();
        for(;;){
          const r1 = seq.nextElement<Infer<T>>(
            (de) => deserializeSchema(this.item, de),
          );
          if(!r1.ok) return err(r1.error);
          const nextElement = r1.data;

          if(!nextElement.hasElement) break;
          set.add(nextElement.element);
        }
        return ok(set);
      }
    }

    return deserializer.deserializeSeq(new SetVisitor(this.item));
  }

  private [schemaMissSymbol](): Set<Infer<T>> | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Set<Infer<T>> = new Set()){
    return new DefaultSchema(this, value);
  }

  invalid(value: Set<Infer<T>> = new Set()){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Set<Infer<T>>){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Set<Infer<T>>>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class MapSchema<K extends Schema, V extends Schema> implements Schema<Map<Infer<K>, Infer<V>>>{
  _inferType!: Map<Infer<K>, Infer<V>>;

  constructor(private key: K, private value: V){}

  private [schemaInspectSymbol](value: unknown): boolean{
    if(!(value instanceof Map)) return false;
    for(const [key, element] of value){
      if(!inspectSchema(this.key, key) || !inspectSchema(this.value, element)) return false;
    }
    return true;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: Map<Infer<K>, Infer<V>>): Result<void, Error>{
    const r1 = serializer.serializeMap(value.size);
    if(!r1.ok) return err(r1.error);
    const inspector = r1.data;

    for(const entry of value){
      if(!inspector.inspect(entry[0], entry[1])) break;
    }
    const serializeMap = inspector.beginSerialize();
    for(const entry of value){
      const r2 = serializeMap.serializeEntry(
        entry[0],
        (ser, key) => serializeSchema(this.key, ser, key),
        entry[1],
        (ser, element) => serializeSchema(this.value, ser, element),
      );
      if(!r2.ok) return err(r2.error);
    }
    return serializeMap.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<Map<Infer<K>, Infer<V>>, Error>{
    class MapVisitor extends Visitor<Map<Infer<K>, Infer<V>>>{
      constructor(private key: K, private value: V){
        super();
      }

      override visitMap(map: MapAccess): Result<Map<Infer<K>, Infer<V>>, Error>{
        const m: Map<Infer<K>, Infer<V>> = new Map();
        for(;;){
          const r1 = map.nextKey<Infer<K>>(
            (de) => deserializeSchema(this.key, de),
          );
          if(!r1.ok) return err(r1.error);
          const nextKey = r1.data;

          if(!nextKey.hasElement) break;
          const r2 = map.nextValue<Infer<V>>(
            (de) => deserializeSchema(this.value, de),
          );
          if(!r2.ok) return err(r2.error);
          const value = r2.data;

          m.set(nextKey.element, value);
        }
        return ok(m);
      }
    }

    return deserializer.deserializeMap(new MapVisitor(this.key, this.value));
  }

  private [schemaMissSymbol](): Map<Infer<K>, Infer<V>> | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Map<Infer<K>, Infer<V>> = new Map()){
    return new DefaultSchema(this, value);
  }

  invalid(value: Map<Infer<K>, Infer<V>> = new Map()){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Map<Infer<K>, Infer<V>>){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Map<Infer<K>, Infer<V>>>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class UnionSchema<T extends readonly Schema[]> implements Schema<Infer<T[number]>>{
  _inferType!: Infer<T[number]>;

  constructor(private variants: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return this.variants.some(variant => inspectSchema(variant, value));
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: Infer<T[number]>): Result<void, Error>{
    const variant = this.variants.find(schema => inspectSchema(schema, value));
    if(variant === undefined){
      return err(SerdeError.code(SerdeErrorCode.NoMatchingUnionVariant));
    }

    return serializeSchema(
      variant,
      serializer,
      value as Infer<typeof variant>,
    );
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<Infer<T[number]>, Error>{
    const record = deserializer.record();

    for(const variant of this.variants){
      const r1 = deserializeSchema(variant, deserializer);
      if(r1.ok && inspectSchema(variant, r1.data)){
        return ok(r1.data as Infer<T[number]>);
      }

      // Try the next variant from the same parser position.
      record.restore();
    }

    return err(SerdeError.code(SerdeErrorCode.NoMatchingUnionVariant));
  }

  private [schemaMissSymbol](): Infer<T[number]> | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Infer<T[number]>){
    return new DefaultSchema<Infer<T[number]>, this>(this, value);
  }

  invalid(value: Infer<T[number]>){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Infer<T[number]>){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Infer<T[number]>>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}


export type TagUnionValue<T extends Record<string, Schema>> = {
  [K in keyof T]: {
    [P in K]: T[P] extends ObjectSchema<infer V>
      ? { [Q in keyof V]: Infer<V[Q]> }
      : Infer<T[P]>
  }
}[keyof T];

/**
 * A union encoded as a single-entry object whose key selects the variant.
 */
export class TagUnionSchema<T extends Record<string, Schema>> implements Schema<TagUnionValue<T>>{
  _inferType!: TagUnionValue<T>;
  public readonly shape: T;

  constructor(shape: T){
    this.shape = Object.freeze({ ...shape });
  }

  private [schemaInspectSymbol](value: unknown): boolean{
    const tag = getTagUnionKey(this.shape, value);
    return tag !== undefined
      && inspectSchema(this.shape[tag], (value as Record<string, unknown>)[String(tag)]);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: TagUnionValue<T>): Result<void, Error>{
    const tag = getTagUnionKey(this.shape, value);
    if(tag === undefined){
      return err(SerdeError.code(
        SerdeErrorCode.NoMatchingUnionVariant,
        "Expected a single known union tag",
      ));
    }

    const valueSchema = this.shape[tag];
    const innerValue = (value as Record<string, unknown>)[String(tag)];
    if(!inspectSchema(valueSchema, innerValue)){
      return err(SerdeError.code(
        SerdeErrorCode.NoMatchingUnionVariant,
        "Invalid value for union tag: " + String(tag),
      ));
    }

    const r1 = serializer.serializeMap(1);
    if(!r1.ok) return err(r1.error);
    r1.data.inspect(String(tag), innerValue);

    const serializeMap = r1.data.beginSerialize();
    const r2 = serializeMap.serializeEntry(
      String(tag),
      SERIALIZE_STRING,
      innerValue,
      (ser, element) => serializeSchema(
        valueSchema,
        ser,
        element as Infer<typeof valueSchema>,
      ),
    );
    if(!r2.ok) return err(r2.error);
    return serializeMap.end();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<TagUnionValue<T>, Error>{
    class TagUnionVisitor extends Visitor<TagUnionValue<T>>{
      constructor(private shape: T){
        super();
      }

      override visitMap(map: MapAccess): Result<TagUnionValue<T>, Error>{
        const r1 = map.nextKey(DESERIALIZE_STRING);
        if(!r1.ok) return err(r1.error);
        if(!r1.data.hasElement){
          return err(SerdeError.code(
            SerdeErrorCode.NoMatchingUnionVariant,
            "Missing union tag",
          ));
        }

        const tag = r1.data.element;
        if(!Object.hasOwn(this.shape, tag)){
          return err(SerdeError.code(
            SerdeErrorCode.NoMatchingUnionVariant,
            "Unknown union tag: " + tag,
          ));
        }

        const valueSchema = this.shape[tag]!;
        const r2 = map.nextValue((de) => deserializeSchema(valueSchema, de));
        if(!r2.ok) return err(r2.error);

        const extra = map.nextKey(DESERIALIZE_STRING);
        if(!extra.ok) return err(extra.error);
        if(extra.data.hasElement){
          return err(SerdeError.code(
            SerdeErrorCode.UnexpectedField,
            "Unexpected field after union tag: " + extra.data.element,
          ));
        }

        const value: Record<string, unknown> = {};
        setObjectProperty(value, tag, r2.data);
        return ok(value as TagUnionValue<T>);
      }
    }

    return deserializer.deserializeMap(new TagUnionVisitor(this.shape));
  }

  private [schemaMissSymbol](): TagUnionValue<T> | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: TagUnionValue<T>){
    return new DefaultSchema<TagUnionValue<T>, this>(this, value);
  }

  invalid(value: TagUnionValue<T>){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => TagUnionValue<T>){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<TagUnionValue<T>>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}


/**
 * A union of object schemas routed by a literal discriminator field.
 */
type DiscriminatedUnionVariant = Schema<unknown> & {
  readonly shape: Record<string, Schema>;
};

function getObjectSchemaFieldKeys(
  schema: DiscriminatedUnionVariant,
  field: string,
): readonly string[]{
  return (schema as unknown as {
    [schemaFieldKeysSymbol](field: string): readonly string[];
  })[schemaFieldKeysSymbol](field);
}

export class DiscriminatedUnionSchema<
  T extends readonly DiscriminatedUnionVariant[],
> implements Schema<Infer<T[number]>>{
  _inferType!: Infer<T[number]>;
  private readonly variants: ReadonlyMap<Primitive, T[number]>;
  private readonly discriminatorKeys: ReadonlySet<string>;
  private readonly discriminatorKeysByVariant: ReadonlyMap<
    T[number],
    ReadonlySet<string>
  >;

  constructor(
    public readonly discriminator: string,
    variants: T,
  ){
    const table = new Map<Primitive, T[number]>();
    const discriminatorKeys = new Set<string>();
    const discriminatorKeysByVariant = new Map<T[number], ReadonlySet<string>>();
    for(const variant of variants){
      if(!Object.hasOwn(variant.shape, discriminator)){
        throw new TypeError(
          "Discriminator field \"" + discriminator + "\" is missing from a variant schema",
        );
      }

      const variantKeys = new Set(getObjectSchemaFieldKeys(variant, discriminator));
      for(const key of variantKeys){
        discriminatorKeys.add(key);
      }
      discriminatorKeysByVariant.set(variant, variantKeys);

      const value = getDiscriminatorLiteral(variant.shape[discriminator]!);
      if(table.has(value)){
        throw new TypeError(
          "Duplicate discriminator value in field \"" + discriminator + "\": " + String(value),
        );
      }
      table.set(value, variant);
    }

    if(table.size === 0){
      throw new TypeError("Discriminated union requires at least one variant");
    }
    this.variants = table;
    this.discriminatorKeys = discriminatorKeys;
    this.discriminatorKeysByVariant = discriminatorKeysByVariant;
  }

  private [schemaInspectSymbol](value: unknown): boolean{
    const variant = this.findVariant(value);
    return variant !== undefined && inspectSchema(variant, value);
  }

  private [schemaSerializeSymbol](
    serializer: Serializer,
    value: Infer<T[number]>,
  ): Result<void, Error>{
    const variant = this.findVariant(value);
    if(variant === undefined){
      return err(SerdeError.code(
        SerdeErrorCode.NoMatchingUnionVariant,
        "No variant matches discriminator field \"" + this.discriminator + "\"",
      ));
    }

    return serializeSchema(variant, serializer, value as Infer<typeof variant>);
  }

  private [schemaDeserializeSymbol](
    deserializer: Deserializer,
  ): Result<Infer<T[number]>, Error>{
    const record = deserializer.record();

    class DiscriminatorVisitor extends Visitor<T[number]>{
      constructor(
        private discriminator: string,
        private variants: ReadonlyMap<Primitive, T[number]>,
        private discriminatorKeys: ReadonlySet<string>,
        private discriminatorKeysByVariant: ReadonlyMap<
          T[number],
          ReadonlySet<string>
        >,
      ){
        super();
      }

      override visitMap(map: MapAccess): Result<T[number], Error>{
        let discriminatorValue: unknown;
        let discriminatorKey: string | undefined;

        for(;;){
          const key = map.nextKey(DESERIALIZE_STRING);
          if(!key.ok) return err(key.error);
          if(!key.data.hasElement) break;

          if(this.discriminatorKeys.has(key.data.element)){
            const value = map.nextValue((de) => de.deserializeAny(ANY_VISITOR));
            if(!value.ok) return err(value.error);
            if(discriminatorKey !== undefined){
              return err(SerdeError.code(
                SerdeErrorCode.UnexpectedField,
                "Duplicate discriminator field: " + this.discriminator,
              ));
            }
            discriminatorKey = key.data.element;
            discriminatorValue = value.data;
          }else{
            const ignored = map.nextValue(IGNORE_VALUE);
            if(!ignored.ok) return err(ignored.error);
          }
        }

        if(discriminatorKey === undefined){
          return err(SerdeError.code(
            SerdeErrorCode.NoMatchingUnionVariant,
            "Missing discriminator field: " + this.discriminator,
          ));
        }

        const variant = this.variants.get(discriminatorValue as Primitive);
        if(variant === undefined){
          return err(SerdeError.code(
            SerdeErrorCode.NoMatchingUnionVariant,
            "Unknown discriminator value: " + String(discriminatorValue),
          ));
        }
        const variantKeys = this.discriminatorKeysByVariant.get(variant);
        if(variantKeys === undefined || !variantKeys.has(discriminatorKey)){
          return err(SerdeError.code(
            SerdeErrorCode.NoMatchingUnionVariant,
            "Discriminator field \"" + discriminatorKey
              + "\" does not match the selected variant",
          ));
        }
        return ok(variant);
      }
    }

    const variant = deserializer.deserializeMap(
      new DiscriminatorVisitor(
        this.discriminator,
        this.variants,
        this.discriminatorKeys,
        this.discriminatorKeysByVariant,
      ),
    );
    if(!variant.ok) return variant;

    record.restore();
    return deserializeSchema(variant.data, deserializer);
  }

  private [schemaMissSymbol](): Infer<T[number]> | undefined{
    return undefined;
  }

  private findVariant(value: unknown): T[number] | undefined{
    if(!isRecordObject(value) || !Object.hasOwn(value, this.discriminator)){
      return undefined;
    }
    return this.variants.get(
      (value as Record<string, unknown>)[this.discriminator] as Primitive,
    );
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: Infer<T[number]>){
    return new DefaultSchema<Infer<T[number]>, this>(this, value);
  }

  invalid(value: Infer<T[number]>){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => Infer<T[number]>){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<Infer<T[number]>>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}


export class NullSchema implements Schema<null>{
  _inferType!: null;

  private [schemaInspectSymbol](value: unknown): boolean{
    return value === null;
  }

  private [schemaSerializeSymbol](serializer: Serializer): Result<void, Error>{
    return serializer.serializeNone();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<null, Error>{
    return deserializer.deserializeOption(NONE_VISITOR);
  }

  private [schemaMissSymbol](): null | undefined{
    return undefined;
  }

  default(){
    return new DefaultSchema(this, null);
  }

  invalid(){
    return new InvalidSchema(this, null);
  }

  error(cb: (value: unknown, error: Error) => null){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<null>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class UndefinedSchema implements Schema<undefined>{
  _inferType!: undefined;

  private [schemaInspectSymbol](value: unknown): boolean{
    return value === undefined;
  }

  private [schemaSerializeSymbol](serializer: Serializer): Result<void, Error>{
    return serializer.serializeNone();
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<undefined, Error>{
    return mapResult(deserializer.deserializeOption(NONE_VISITOR), (_) => undefined);
  }

  private [schemaMissSymbol](): undefined{
    return undefined;
  }

  default(){
    return new DefaultSchema(this, undefined);
  }

  invalid(){
    return new InvalidSchema(this, undefined);
  }

  error(cb: (value: unknown, error: Error) => undefined){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<undefined>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class BoolLiteralSchema<T extends boolean> implements Schema<T>{
  _inferType!: T;

  constructor(public readonly value: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "boolean" && value === this.value;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T): Result<void, Error>{
    return serializer.serializeBool(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T, Error>{
    const r1 = deserializer.deserializeBool(BOOL_VISITOR);
    if(!r1.ok) return err(r1.error);
    const bool = r1.data;

    if(bool === this.value) return ok(bool as T);
    return err(Error("Expected Boolean Literal: " + this.value + ", but: " + bool));
  }

  private [schemaMissSymbol](): T | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  invalid(value: T){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class NumberLiteralSchema<T extends number> implements Schema<T>{
  _inferType!: T;

  constructor(public readonly value: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "number" && value === this.value;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T): Result<void, Error>{
    return serializer.serializeNumber(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T, Error>{
    const r1 = deserializer.deserializeNumber(NUMBER_VISITOR);
    if(!r1.ok) return err(r1.error);
    const num = r1.data;

    if(num === this.value) return ok(num as T);
    return err(Error("Expected Number Literal: " + this.value + ", but: " + num));
  }

  private [schemaMissSymbol](): T | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  invalid(value: T){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export class StringLiteralSchema<T extends string> implements Schema<T>{
  _inferType!: T;

  constructor(public readonly value: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "string" && value === this.value;
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T): Result<void, Error>{
    return serializer.serializeString(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T, Error>{
    const r1 = deserializer.deserializeString(STRING_VISITOR);
    if(!r1.ok) return err(r1.error);
    const str = r1.data;

    if(str === this.value) return ok(str as T);
    return err(Error("Expected String Literal: " + this.value + ", but: " + str));
  }

  private [schemaMissSymbol](): T | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  invalid(value: T){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

export type NativeEnumObject = Record<string, string | number>;

/**
 * A schema backed by a TypeScript enum object.
 *
 * Numeric enum reverse mappings are ignored, so only declared enum values are considered valid.
 */
export class NativeEnumSchema<const T extends NativeEnumObject> implements Schema<T[keyof T]>{
  _inferType!: T[keyof T];
  private readonly values: ReadonlySet<string | number>;
  private readonly acceptsNumbers: boolean;
  private readonly acceptsStrings: boolean;

  constructor(public readonly enumObject: T){
    const values = new Set<string | number>();
    let acceptsNumbers = false;
    let acceptsStrings = false;
    for(const key of Object.keys(enumObject)){
      const value = enumObject[key];
      if(value === undefined) continue;

      // Numeric enums expose reverse mappings such as { 0: "Idle", Idle: 0 }.
      if(typeof value === "number" || !isReverseMappingKey(key)){
        values.add(value);
        if(typeof value === "number"){
          acceptsNumbers = true;
        }else{
          acceptsStrings = true;
        }
      }
    }
    this.values = values;
    this.acceptsNumbers = acceptsNumbers;
    this.acceptsStrings = acceptsStrings;
  }

  private [schemaInspectSymbol](value: unknown): boolean{
    return (typeof value === "string" || typeof value === "number")
      && this.values.has(value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T[keyof T]): Result<void, Error>{
    if(!inspectSchema(this, value)){
      return err(SerdeError.code(
        SerdeErrorCode.UnexpectedValue,
        "Expected Native Enum value, but: " + String(value),
      ));
    }

    if(typeof value === "number"){
      return serializer.serializeNumber(value);
    }
    return serializer.serializeString(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T[keyof T], Error>{
    if(this.acceptsNumbers){
      const record = deserializer.record();
      const result = deserializer.deserializeNumber(NUMBER_VISITOR);
      if(result.ok){
        if(inspectSchema(this, result.data)){
          return ok(result.data as T[keyof T]);
        }
        return err(SerdeError.code(
          SerdeErrorCode.UnexpectedValue,
          "Expected Native Enum value, but: " + result.data,
        ));
      }
      if(!isInvalidTypeError(result.error)) return err(result.error);
      record.restore();
    }

    if(this.acceptsStrings){
      const result = deserializer.deserializeString(STRING_VISITOR);
      if(result.ok){
        if(inspectSchema(this, result.data)){
          return ok(result.data as T[keyof T]);
        }
        return err(SerdeError.code(
          SerdeErrorCode.UnexpectedValue,
          "Expected Native Enum value, but: " + result.data,
        ));
      }
      if(!isInvalidTypeError(result.error)) return err(result.error);
    }

    return err(SerdeError.code(
      SerdeErrorCode.UnexpectedValue,
      "Expected Native Enum value",
    ));
  }

  private [schemaMissSymbol](): T[keyof T] | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: T[keyof T]){
    return new DefaultSchema<T[keyof T], this>(this, value);
  }

  invalid(value: T[keyof T]){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T[keyof T]){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T[keyof T]>){
    return new SerdeSchema<NativeEnumSchema<T>>(this, serde.ser, serde.de);
  }
}

/**
 * A schema backed by a fixed set of number values.
 *
 * When the input is declared `as const`, inference produces the union of its number literals.
 */
export class NumberEnumSchema<const T extends readonly number[]> implements Schema<T[number]>{
  _inferType!: T[number];
  private readonly enumValues: ReadonlySet<number>;

  constructor(public readonly values: T){
    this.enumValues = new Set(values);
  }

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "number" && this.enumValues.has(value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T[number]): Result<void, Error>{
    if(!inspectSchema(this, value)){
      return err(SerdeError.code(
        SerdeErrorCode.UnexpectedValue,
        "Expected Number Enum value, but: " + String(value),
      ));
    }
    return serializer.serializeNumber(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T[number], Error>{
    const result = deserializer.deserializeNumber(NUMBER_VISITOR);
    if(!result.ok) return err(result.error);
    if(inspectSchema(this, result.data)){
      return ok(result.data as T[number]);
    }
    return err(SerdeError.code(
      SerdeErrorCode.UnexpectedValue,
      "Expected Number Enum value, but: " + result.data,
    ));
  }

  private [schemaMissSymbol](): T[number] | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: T[number]){
    return new DefaultSchema<T[number], this>(this, value);
  }

  invalid(value: T[number]){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T[number]){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T[number]>){
    return new SerdeSchema<NumberEnumSchema<T>>(this, serde.ser, serde.de);
  }
}

/**
 * A schema backed by a fixed set of string values.
 *
 * When the input is declared `as const`, inference produces the union of its string literals.
 */
export class StringEnumSchema<const T extends readonly string[]> implements Schema<T[number]>{
  _inferType!: T[number];
  private readonly enumValues: ReadonlySet<string>;

  constructor(public readonly values: T){
    this.enumValues = new Set(values);
  }

  private [schemaInspectSymbol](value: unknown): boolean{
    return typeof value === "string" && this.enumValues.has(value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T[number]): Result<void, Error>{
    if(!inspectSchema(this, value)){
      return err(SerdeError.code(
        SerdeErrorCode.UnexpectedValue,
        "Expected String Enum value, but: " + String(value),
      ));
    }
    return serializer.serializeString(value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T[number], Error>{
    const result = deserializer.deserializeString(STRING_VISITOR);
    if(!result.ok) return err(result.error);
    if(inspectSchema(this, result.data)){
      return ok(result.data as T[number]);
    }
    return err(SerdeError.code(
      SerdeErrorCode.UnexpectedValue,
      "Expected String Enum value, but: " + result.data,
    ));
  }

  private [schemaMissSymbol](): T[number] | undefined{
    return undefined;
  }

  nullable(){
    return new NullableSchema(this);
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: T[number]){
    return new DefaultSchema<T[number], this>(this, value);
  }

  invalid(value: T[number]){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T[number]){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T[number]>){
    return new SerdeSchema<StringEnumSchema<T>>(this, serde.ser, serde.de);
  }
}


export class NullableSchema<T extends Schema> implements Schema<T["_inferType"] | null>{
  _inferType!: T["_inferType"] | null;

  constructor(private inner: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return value === null || inspectSchema(this.inner, value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T["_inferType"] | null): Result<void, Error>{
    if(value === null){
      return serializer.serializeNone();
    }else{
      return serializeSchema(this.inner, serializer, value);
    }
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T["_inferType"] | null, Error>{
    return deserializer.deserializeOption(new OptionVisitor(
      (de) => deserializeSchema(this.inner, de),
    ));
  }

  private [schemaMissSymbol](): T["_inferType"] | null | undefined{
    return undefined;
  }

  default(value: T["_inferType"] | null){
    return new DefaultSchema(this, value);
  }

  invalid(value: T["_inferType"] | null){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T["_inferType"] | null){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T["_inferType"] | null>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}

export class DefaultSchema<V, T extends Schema<V>> implements Schema<T["_inferType"]>{
  _inferType!: T["_inferType"];

  constructor(private inner: T, private value: V){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return inspectSchema(this.inner, value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T["_inferType"]): Result<void, Error>{
    return serializeSchema(this.inner, serializer, value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T["_inferType"], Error>{
    return deserializeSchema(this.inner, deserializer);
  }

  private [schemaMissSymbol](): T["_inferType"] | undefined{
    return cloneDefaultValue(this.value);
  }

  invalid(value: T["_inferType"]){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T["_inferType"]){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T["_inferType"]>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}

export class OptionalSchema<T extends Schema> implements Schema<T["_inferType"] | undefined>{
  _inferType!: T["_inferType"] | undefined;

  constructor(private inner: T){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return value === undefined || inspectSchema(this.inner, value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T["_inferType"] | undefined): Result<void, Error>{
    if(value === undefined){
      return serializer.serializeNone();
    }else{
      return serializeSchema(this.inner, serializer, value);
    }
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T["_inferType"] | undefined, Error>{
    return mapResult(
      deserializer.deserializeOption(new OptionVisitor(
        (de) => deserializeSchema(this.inner, de),
      )),
      (value) => value === null ? undefined : value,
    );
  }

  private [schemaMissSymbol](): T["_inferType"] | undefined{
    return undefined;
  }

  invalid(value: T["_inferType"] | undefined){
    return new InvalidSchema(this, value);
  }

  error(cb: (value: unknown, error: Error) => T["_inferType"] | undefined){
    return new ErrorSchema(this, cb);
  }

  serdeWith(serde: Serde<T["_inferType"] | undefined>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}

export class SerdeSchema<T extends Schema> implements Schema<T["_inferType"]>{
  _inferType!: T["_inferType"];

  constructor(
    private inner: T,
    private serialize: Serialize<T["_inferType"]> | undefined,
    private deserialize: Deserialize<T["_inferType"]> | undefined,
  ){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return inspectSchema(this.inner, value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T["_inferType"]): Result<void, Error>{
    if(this.serialize === undefined){
      return serializeSchema(this.inner, serializer, value);
    }else{
      return this.serialize(serializer, value);
    }
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T["_inferType"], Error>{
    if(this.deserialize === undefined){
      return deserializeSchema(this.inner, deserializer);
    }else{
      return this.deserialize(deserializer);
    }
  }

  private [schemaMissSymbol](): T["_inferType"] | undefined{
    return undefined;
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: T["_inferType"]){
    return new DefaultSchema(this, value);
  }
}

/**
 * When serializing and deserializing, if the target type does not match the specified type, the default value will be used instead.
 */
export class InvalidSchema<T extends Schema> implements Schema<T["_inferType"]>{
  _inferType!: T["_inferType"];

  constructor(private inner: T, public readonly value: T["_inferType"]){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return value === this.value || inspectSchema(this.inner, value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T["_inferType"]): Result<void, Error>{
    const record = serializer.record();

    const r1 = serializeSchema(this.inner, serializer, value);
    if(r1.ok) return r1;

    record.restore();
    return serializeSchema(this.inner, serializer, this.value);
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T["_inferType"], Error>{
    const record = deserializer.record();
    const r1 = deserializeSchema(this.inner, deserializer);
    if(r1.ok) return r1;

    record.restore();
    const r2 = deserializer.ignoreValue();
    if(!r2.ok) return err(r2.error);

    return ok(cloneDefaultValue(this.value));
  }

  private [schemaMissSymbol](): T["_inferType"] | undefined{
    return undefined;
  }
}

/**
 * During serialization and deserialization, if an error occurs, the default value of the callback will be used.
 */
export class ErrorSchema<T extends Schema> implements Schema<T["_inferType"]>{
  _inferType!: T["_inferType"];

  constructor(private inner: T, public readonly cb: (value: unknown, error: Error) => T["_inferType"]){}

  private [schemaInspectSymbol](value: unknown): boolean{
    return inspectSchema(this.inner, value);
  }

  private [schemaSerializeSymbol](serializer: Serializer, value: T["_inferType"]): Result<void, Error>{
    const record = serializer.record();

    const r1 = serializeSchema(this.inner, serializer, value);
    if(r1.ok) return r1;

    record.restore();
    return serializeSchema(this.inner, serializer, this.cb(value, r1.error));
  }

  private [schemaDeserializeSymbol](deserializer: Deserializer): Result<T["_inferType"], Error>{
    const record = deserializer.record();
    const r1 = deserializeSchema(this.inner, deserializer);
    if(r1.ok) return r1;

    record.restore();
    const r2 = deserializer.deserializeAny(ANY_VISITOR);
    if(!r2.ok) return err(r2.error);

    return ok(cloneDefaultValue(this.cb(r2.data, r1.error)));
  }

  private [schemaMissSymbol](): T["_inferType"] | undefined{
    return undefined;
  }
}


export function literal(literal: undefined): UndefinedSchema;
export function literal<T extends boolean>(literal: T): BoolLiteralSchema<T>;
export function literal<T extends number>(literal: T): NumberLiteralSchema<T>;
export function literal<T extends string>(literal: T): StringLiteralSchema<T>;
export function literal<T extends Primitive>(literal: T): Schema<T>;
export function literal(literal: Primitive){
  switch(typeof literal){
    case "undefined": return new UndefinedSchema();
    case "boolean": return new BoolLiteralSchema(literal);
    case "number": return new NumberLiteralSchema(literal);
    case "string": return new StringLiteralSchema(literal);
  }
}
export function any(){
  return new AnySchema();
}
export function unknown(){
  return new UnknownSchema();
}
export function boolean(){
  return new BoolSchema();
}
export function number(){
  return new NumberSchema();
}
export function bigint(){
  return new BigintSchema();
}
export function string(){
  return new StringSchema();
}
export function enumOf<const T extends NativeEnumObject>(enumObject: T){
  return new NativeEnumSchema(enumObject);
}
export function enumeration<const T extends readonly number[]>(values: T): NumberEnumSchema<T>;
export function enumeration<const T extends readonly string[]>(values: T): StringEnumSchema<T>;
export function enumeration(values: readonly number[] | readonly string[]){
  return typeof values[0] === "number"
    ? new NumberEnumSchema(values as readonly number[])
    : new StringEnumSchema(values as readonly string[]);
}
export function none(){
  return new NullSchema();
}
export function date(){
  return new DateSchema();
}
export function regExp(){
  return new RegExpSchema();
}
export function array<T extends Schema>(item: T){
  return new ArraySchema(item);
}
export function tuple<const T extends readonly Schema[]>(items: T){
  return new TupleSchema(items);
}
export function object<T extends Record<string, Schema>>(shape: T){
  return new ObjectSchema(shape);
}
export function looseObject<T extends Record<string, Schema>>(shape: T){
  return new LooseObjectSchema(shape);
}
export function strictObject<T extends Record<string, Schema>>(shape: T){
  return new StrictObjectSchema(shape);
}
export function record<V extends Schema>(value: V){
  return new RecordSchema(value);
}
export function set<T extends Schema>(item: T){
  return new SetSchema(item);
}
export function map<K extends Schema, V extends Schema>(key: K, value: V){
  return new MapSchema(key, value);
}
/**
 * Creates an untagged union. Variants are tried in declaration order.
 */
export function union<const T extends readonly [Schema, ...Schema[]]>(...variants: T){
  return new UnionSchema(variants);
}
/**
 * Creates a union encoded as `{ [tag]: value }`.
 */
export function tagUnion<T extends Record<string, Schema>>(shape: T){
  return new TagUnionSchema(shape);
}
/**
 * Creates a discriminated union whose discriminator field uses a literal schema.
 */
export function discriminatedUnion<
  const T extends readonly DiscriminatedUnionVariant[],
>(discriminator: string, variants: T){
  return new DiscriminatedUnionSchema(discriminator, variants);
}


function isReverseMappingKey(key: string): boolean{
  return key !== "" && !Number.isNaN(Number(key));
}

function isInvalidTypeError(error: Error): boolean{
  const typedError = error as Error & {
    expected?: unknown;
    unexpected?: unknown;
  };
  return typedError.expected !== undefined && typedError.unexpected !== undefined;
}

function isRecordObject(value: unknown): value is Record<string, unknown>{
  if(value === null || typeof value !== "object" || Array.isArray(value)){
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function getTagUnionKey<T extends Record<string, Schema>>(
  shape: T,
  value: unknown,
): keyof T | undefined{
  if(!isRecordObject(value)) return undefined;
  const keys = Object.keys(value);
  if(keys.length !== 1) return undefined;

  const tag = keys[0]!;
  return Object.hasOwn(shape, tag) ? tag as keyof T : undefined;
}

function getDiscriminatorLiteral(schema: Schema): Primitive{
  if(
    schema instanceof StringLiteralSchema
    || schema instanceof NumberLiteralSchema
    || schema instanceof BoolLiteralSchema
  ){
    return schema.value;
  }
  throw new TypeError("Discriminator field must use literal()");
}

function cloneDefaultValue<T>(value: T): T{
  return cloneDefaultValueWithSeen(value, new WeakMap());
}

function cloneDefaultValueWithSeen<T>(value: T, seen: WeakMap<object, unknown>): T{
  if(value === null || typeof value !== "object"){
    return value;
  }

  const existing = seen.get(value);
  if(existing !== undefined){
    return existing as T;
  }

  if(value instanceof Date){
    return new Date(value.getTime()) as T;
  }
  if(value instanceof RegExp){
    return new RegExp(value.source, value.flags) as T;
  }
  if(value instanceof Map){
    const clone = new Map();
    seen.set(value, clone);
    for(const [key, element] of value){
      clone.set(
        cloneDefaultValueWithSeen(key, seen),
        cloneDefaultValueWithSeen(element, seen),
      );
    }
    return clone as T;
  }
  if(value instanceof Set){
    const clone = new Set();
    seen.set(value, clone);
    for(const element of value){
      clone.add(cloneDefaultValueWithSeen(element, seen));
    }
    return clone as T;
  }
  if(Array.isArray(value)){
    const clone: unknown[] = new Array(value.length);
    seen.set(value, clone);
    for(const key of Reflect.ownKeys(value)){
      if(key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if("value" in descriptor){
        descriptor.value = cloneDefaultValueWithSeen(descriptor.value, seen);
      }
      Object.defineProperty(clone, key, descriptor);
    }
    return clone as T;
  }

  const prototype = Object.getPrototypeOf(value);
  if(prototype !== Object.prototype && prototype !== null){
    return value;
  }

  const clone = Object.create(prototype) as Record<PropertyKey, unknown>;
  seen.set(value, clone);
  for(const key of Reflect.ownKeys(value)){
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if("value" in descriptor){
      descriptor.value = cloneDefaultValueWithSeen(descriptor.value, seen);
    }
    Object.defineProperty(clone, key, descriptor);
  }
  return clone as T;
}

function setObjectProperty(object: Record<string, unknown>, key: string, value: unknown): void{
  Object.defineProperty(object, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });
}

function generateObjectKeyTable<T extends Record<string, Schema>>(
  shape: T,
  fieldRename: { readonly [K in keyof T]?: string },
  fieldAlias: { readonly [K in keyof T]?: readonly string[] },
): Readonly<Record<string, string>>{
  const keyTable = Object.create(null) as Record<string, string>;
  const addKey = (rawKey: string, field: string): void => {
    const existing = keyTable[rawKey];
    if(existing !== undefined && existing !== field){
      throw new Error(
        "Object Schema key conflict: " + JSON.stringify(rawKey)
        + " is used by fields " + JSON.stringify(existing)
        + " and " + JSON.stringify(field) + ".",
      );
    }
    keyTable[rawKey] = field;
  };

  for(const key of Object.keys(shape) as (keyof T)[]){
    addKey(String(key), String(key));
  }

  for(const key of Object.keys(shape) as (keyof T)[]){
    const aliases = fieldAlias[key];
    if(aliases !== undefined){
      for(const alias of aliases){
        addKey(alias, String(key));
      }
    }

    const rename = fieldRename[key];
    if(rename !== undefined){
      addKey(rename, String(key));
    }
  }
  return Object.freeze(keyTable);
}
