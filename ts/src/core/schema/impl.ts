import type { Schema, Infer, Serde } from "./schema";
import { Serializer, type SerializeElement } from "../ser/ser";
import { SERIALIZE_STRING_ELEMENT, SERIALIZE_DATE_ELEMENT, SERIALIZE_REGEXP_ELEMENT } from "../ser/impl";
import { Deserializer, type DeserializeElement, Visitor, MapAccess, SeqAccess } from "../de/de";
import {
  OptionVisitor,
  ANY_VISITOR,
  BOOL_VISITOR,
  NUMBER_VISITOR,
  BIGINT_VISITOR,
  STRING_VISITOR,
  DESERIALIZE_STRING_ELEMENT,
  DESERIALIZE_DATE_ELEMENT,
  DESERIALIZE_REGEXP_ELEMENT,
} from "../de/impl";


class AnySchema implements Schema<any>{
  _inferType!: any;

  _serialize(serializer: Serializer, value: any): void{
    serializer.serializeAny(value);
  }

  _deserialize(deserializer: Deserializer): any{
    return deserializer.deserializeAny(ANY_VISITOR);
  }

  _miss(): any{
    return undefined;
  }

  serdeWith(serde: Serde<any>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class UnknownSchema implements Schema<unknown>{
  _inferType!: unknown;

  _serialize(serializer: Serializer, value: unknown): void{
    serializer.serializeAny(value);
  }

  _deserialize(deserializer: Deserializer): unknown{
    return deserializer.deserializeAny(ANY_VISITOR);
  }

  _miss(): unknown{
    return undefined;
  }

  serdeWith(serde: Serde<unknown>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class BoolSchema implements Schema<boolean>{
  _inferType!: boolean;

  _serialize(serializer: Serializer, value: boolean): void{
    serializer.serializeBool(value);
  }

  _deserialize(deserializer: Deserializer): boolean{
    return deserializer.deserializeBool(BOOL_VISITOR);
  }

  _miss(): boolean | undefined{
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

  serdeWith(serde: Serde<boolean>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class NumberSchema implements Schema<number>{
  _inferType!: number;
  
  _serialize(serializer: Serializer, value: number): void{
    serializer.serializeNumber(value);
  }

  _deserialize(deserializer: Deserializer): number{
    return deserializer.deserializeNumber(NUMBER_VISITOR);
  }

  _miss(): number | undefined{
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

  serdeWith(serde: Serde<number>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class BigintSchema implements Schema<bigint>{
  _inferType!: bigint;
  
  _serialize(serializer: Serializer, value: bigint): void{
    serializer.serializeBigint(value);
  }

  _deserialize(deserializer: Deserializer): bigint{
    return deserializer.deserializeBigint(BIGINT_VISITOR);
  }

  _miss(): bigint | undefined{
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

  serdeWith(serde: Serde<bigint>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class StringSchema implements Schema<string>{
  _inferType!: string;

  _serialize(serializer: Serializer, value: string): void{
    serializer.serializeString(value);
  }

  _deserialize(deserializer: Deserializer): string{
    return deserializer.deserializeString(STRING_VISITOR);
  }

  _miss(): string | undefined{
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

  serdeWith(serde: Serde<string>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class DateSchema implements Schema<Date>{
  _inferType!: Date;

  _serialize(serializer: Serializer, value: Date): void{
    return SERIALIZE_DATE_ELEMENT(serializer, value);
  }

  _deserialize(deserializer: Deserializer): Date{
    return DESERIALIZE_DATE_ELEMENT(deserializer);
  }

  _miss(): Date | undefined{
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

  serdeWith(serde: Serde<Date>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class RegExpSchema implements Schema<RegExp>{
  _inferType!: RegExp;

  _serialize(serializer: Serializer, value: RegExp): void{
    return SERIALIZE_REGEXP_ELEMENT(serializer, value);
  }

  _deserialize(deserializer: Deserializer): RegExp{
    return DESERIALIZE_REGEXP_ELEMENT(deserializer);
  }

  _miss(): RegExp | undefined{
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

  serdeWith(serde: Serde<RegExp>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class ArraySchema<T extends Schema> implements Schema<Infer<T>[]>{
  _inferType!: Infer<T>[];

  constructor(private item: T){}

  _serialize(serializer: Serializer, value: Infer<T>[]): void{
    const serializeSeq = serializer.serializeSeq(value.length);
    for(let i = 0; i < value.length; i++){
      if(!serializeSeq.inspect(value[i])) break;
    }
    for(let i = 0; i < value.length; i++){
      serializeSeq.serializeElement(value[i], this.item._serialize);
    }
    serializeSeq.end();
  }

  _deserialize(deserializer: Deserializer): Infer<T>[]{
    class ArrayVisitor extends Visitor<Infer<T>[]>{
      constructor(private item: T){
        super();
      }

      override visitSeq(seq: SeqAccess): Infer<T>[]{
        const array: Infer<T>[] = [];
        for(;;){
          const element = seq.nextElement<Infer<T>>(this.item._deserialize);
          if(element === undefined) break;
          array.push(element);
        }
        return array;
      }
    }

    return deserializer.deserializeSeq(new ArrayVisitor(this.item));
  }
  
  _miss(): Infer<T>[] | undefined{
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

  serdeWith(serde: Serde<Infer<T>[]>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class ObjectSchema<T extends Record<string, Schema>> implements Schema<{ [K in keyof T]: Infer<T[K]> }>{
  _inferType!: { [K in keyof T]: Infer<T[K]> };
  protected fieldRename: { [K in keyof T]?: string } = {};
  protected fieldAlias: { [K in keyof T]?: Set<string> } = {};
  // Deserialization accepts the names and their corresponding field names
  protected keyTable: Record<string, string> = {};
  protected isDenyUnknownFields: boolean = false;
  
  constructor(public shape: T){}

  _serialize(serializer: Serializer, value: { [K in keyof T]: Infer<T[K]> }): void{
    const keys = Object.keys(this.shape) as (keyof T)[];
    const serializeMap = serializer.serializeMap(keys.length);
    for(let i = 0; i < keys.length; i++){
      if(!serializeMap.inspect(keys[i], value[keys[i]!])) break;
    }
    for(let i = 0; i < keys.length; i++){
      const key = keys[i]!;
      const valueSchema = this.shape[key];
      if(valueSchema === undefined) continue;
      serializeMap.serializeEntry(
        String(this.fieldRename[key] ?? key), SERIALIZE_STRING_ELEMENT,
        value[key], valueSchema._serialize,
      );
    }
    serializeMap.end();
  }
  
  _deserialize(deserializer: Deserializer): { [K in keyof T]: Infer<T[K]> }{
    class ObjectVisitor extends Visitor<{ [K in keyof T]: Infer<T[K]> }>{
      constructor(public shape: T, public keyTable: Record<string, string>, public isDenyUnknownFields: boolean){
        super();
      }
      override visitMap(map: MapAccess): { [K in keyof T]: Infer<T[K]> }{
        const object: Record<string, unknown> = {};
        for(;;){
          const rawKey = map.nextKey(DESERIALIZE_STRING_ELEMENT);
          if(rawKey === undefined) break;
          const key = this.keyTable[rawKey] ?? rawKey;
          const valueSchema = this.shape[key];
          if(valueSchema === undefined){
            if(this.isDenyUnknownFields){
              throw Error("Unexcepted Field: " + key);
            }
            continue;
          }
          object[key] = map.nextValue(valueSchema._deserialize);
        }

        const keys = Object.keys(this.shape);
        for(let i = 0; i < keys.length; i++){
          const key = keys[i]!;
          if(object[key] !== undefined) continue;
          const valueSchema = this.shape[key]!;
          object[key] = valueSchema._miss();
        }

        return object as { [K in keyof T]: Infer<T[K]> };
      }
    }

    return deserializer.deserializeMap(new ObjectVisitor(this.shape, this.keyTable, this.isDenyUnknownFields));
  }

  /**
   * The renamed field names will be used during serialization and deserialization processes.
   */
  rename(value: { [K in keyof T]?: string }): ObjectSchema<T>{
    this.fieldRename = value;
    this.generateKeyTable();
    return this;
  }

  /**
   * Additional field names accepted during deserialization.
   */
  alias(value: { [K in keyof T]?: string[] }): ObjectSchema<T>{
    const fieldAlias: Record<string, Set<string>> = {};
    const keys = Object.keys(value);
    for(const key in keys){
      fieldAlias[key] = new Set(value[key]!);
    }
    this.fieldAlias = fieldAlias;
    this.generateKeyTable();
    return this;
  }
  
  /**
   * @param deny When this value is true, an error will be thrown when encountering unknown fields during deserialization.
   */
  denyUnknownFields(deny: boolean = true): ObjectSchema<T>{
    this.isDenyUnknownFields = deny;
    return this;
  }

  protected generateKeyTable(): void{
    const keyTable: Record<string, string> = {};
    const keys = Object.keys(this.shape);
    for(const key in keys){
      const alias = this.fieldAlias[key];
      const rename = this.fieldRename[key];
      if(alias !== undefined){
        for(const singleAlias of alias){
          keyTable[singleAlias] = key;
        }
      }
      if(rename !== undefined){
        keyTable[rename] = key;
      }
    }
  }
  
  _miss(): { [K in keyof T]: Infer<T[K]> } | undefined{
    return undefined;
  }

  optional(){
    return new OptionalSchema(this);
  }

  nullable(){
    return new NullableSchema(this);
  }

  default(value: { [K in keyof T]: Infer<T[K]> }){
    return new DefaultSchema(this, value);
  }

  serdeWith(serde: Serde<{ [K in keyof T]: Infer<T[K]> }>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class SetSchema<T extends Schema> implements Schema<Set<Infer<T>>>{
  _inferType!: Set<Infer<T>>;

  constructor(private item: T){}

  _serialize(serializer: Serializer, value: Set<Infer<T>>): void{
    const serializeSeq = serializer.serializeSeq(value.size);
    for(const element of value){
      if(!serializeSeq.inspect(element)) break;
    }
    for(const element of value){
      serializeSeq.serializeElement(element, this.item._serialize);
    }
    serializeSeq.end();
  }

  _deserialize(deserializer: Deserializer): Set<Infer<T>>{
    class SetVisitor extends Visitor<Set<Infer<T>>>{
      constructor(private item: T){
        super();
      }

      override visitSeq(seq: SeqAccess): Set<Infer<T>>{
        const set: Set<Infer<T>> = new Set();
        for(;;){
          const element = seq.nextElement<Infer<T>>(this.item._deserialize);
          if(element === undefined) break;
          set.add(element);
        }
        return set;
      }
    }

    return deserializer.deserializeSeq(new SetVisitor(this.item));
  }
  
  _miss(): Set<Infer<T>> | undefined{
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

  serdeWith(serde: Serde<Set<Infer<T>>>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}

class MapSchema<K extends Schema, V extends Schema> implements Schema<Map<Infer<K>, Infer<V>>>{
  _inferType!: Map<Infer<K>, Infer<V>>;

  constructor(private key: K, private value: V){}

  _serialize(serializer: Serializer, value: Map<Infer<K>, Infer<V>>): void{
    const serializeMap = serializer.serializeMap(value.size);
    for(const entry of value){
      if(!serializeMap.inspect(entry[0], entry[1])) break;
    }
    for(const entry of value){
      serializeMap.serializeEntry(
        entry[0], this.key._serialize,
        entry[1], this.value._serialize,
      );
    }
    serializeMap.end();
  }

  _deserialize(deserializer: Deserializer): Map<Infer<K>, Infer<V>>{
    class MapVisitor extends Visitor<Map<Infer<K>, Infer<V>>>{
      constructor(private key: K, private value: V){
        super();
      }

      override visitMap(map: MapAccess): Map<Infer<K>, Infer<V>>{
        const m: Map<Infer<K>, Infer<V>> = new Map();
        for(;;){
          const key = map.nextKey<Infer<K>>(this.key._deserialize);
          if(key === undefined) break;
          const value = map.nextValue<Infer<V>>(this.value._deserialize);
          m.set(key, value);
        }
        return m;
      }
    }

    return deserializer.deserializeMap(new MapVisitor(this.key, this.value));
  }
  
  _miss(): Map<Infer<K>, Infer<V>> | undefined{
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

  serdeWith(serde: Serde<Map<Infer<K>, Infer<V>>>){
    return new SerdeSchema(this, serde.ser, serde.de);
  }
}


class NullableSchema<T extends Schema> implements Schema<T["_inferType"] | null>{
  _inferType!: T["_inferType"] | null;

  constructor(private inner: T){}

  _serialize(serializer: Serializer, value: T["_inferType"] | null): void{
    if(value === null){
      serializer.serializeNone();
    }else{
      this.inner._serialize(serializer, value);
    }
  }

  _deserialize(deserializer: Deserializer): T["_inferType"] | null{
    return deserializer.deserializeOption(new OptionVisitor(this.inner._deserialize));
  }

  _miss(): T["_inferType"] | null | undefined{
    return undefined;
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: T["_inferType"] | null){
    return new DefaultSchema(this, value);
  }

  serdeWith(serde: Serde<T["_inferType"] | null>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}

class DefaultSchema<V, T extends Schema<V>> implements Schema<T["_inferType"]>{
  _inferType!: T["_inferType"];

  constructor(private inner: T, private value: V){}

  _serialize(serializer: Serializer, value: T["_inferType"]): void{
    this.inner._serialize(serializer, value);
  }

  _miss(): T["_inferType"] | undefined{
    return this.value;
  }

  _deserialize(deserializer: Deserializer): T["_inferType"]{
    return this.inner._deserialize(deserializer);
  }

  serdeWith(serde: Serde<T["_inferType"]>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}

class OptionalSchema<T extends Schema> implements Schema<T["_inferType"] | undefined>{
  _inferType!: T["_inferType"] | undefined;

  constructor(private inner: T){}

  _serialize(serializer: Serializer, value: T["_inferType"] | undefined): void{
    if(value === undefined){
      serializer.serializeNone();
    }else{
      this.inner._serialize(serializer, value);
    }
  }

  _deserialize(deserializer: Deserializer): T["_inferType"] | undefined{
    return deserializer.deserializeOption(new OptionVisitor(this.inner._deserialize));
  }

  _miss(): T["_inferType"] | undefined{
    return undefined;
  }

  serdeWith(serde: Serde<T["_inferType"] | undefined>){
    return new SerdeSchema<this>(this, serde.ser, serde.de);
  }
}

class SerdeSchema<T extends Schema> implements Schema<T["_inferType"]>{
  _inferType!: T["_inferType"];

  constructor(
    private inner: T,
    private serialize: SerializeElement<T["_inferType"]> | undefined,
    private deserialize: DeserializeElement<T["_inferType"]> | undefined,
  ){}

  _serialize(serializer: Serializer, value: T["_inferType"]): void{
    if(this.serialize === undefined){
      this.inner._serialize(serializer, value);
    }else{
      this.serialize(serializer, value);
    }
  }

  _deserialize(deserializer: Deserializer): T["_inferType"]{
    if(this.deserialize === undefined){
      return this.inner._deserialize(deserializer);
    }else{
      return this.deserialize(deserializer);
    }
  }

  _miss(): T["_inferType"] | undefined{
    return undefined;
  }

  optional(){
    return new OptionalSchema(this);
  }

  default(value: T["_inferType"]){
    return new DefaultSchema(this, value);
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
export function date(){
  return new DateSchema();
}
export function regExp(){
  return new RegExpSchema();
}
export function array<T extends Schema>(item: T){
  return new ArraySchema(item);
}
export function object<T extends Record<string, Schema>>(shape: T){
  return new ObjectSchema(shape);
}
export function set<T extends Schema>(item: T){
  return new SetSchema(item);
}
export function map<K extends Schema, V extends Schema>(key: K, value: V){
  return new MapSchema(key, value);
}
