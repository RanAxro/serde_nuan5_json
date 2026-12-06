import type { Result } from "../error";


export abstract class Serializer{
  abstract record(): SerializerRecord;

  abstract serializeAny(value: any): Result<void, Error>;
  /* @inline */
  abstract serializeBool(value: boolean): Result<void, Error>;
  /* @inline */
  abstract serializeNumber(value: number): Result<void, Error>;
  /* @inline */
  abstract serializeBigint(value: bigint): Result<void, Error>;
  /* @inline */
  abstract serializeString(value: string): Result<void, Error>;
  /* @inline */
  abstract serializeNone(): Result<void, Error>;
  /* @inline */
  abstract serializeSymbol(value: symbol): Result<void, Error>;
  /* @inline */
  abstract serializeSeq(len: number): Result<SerializeSeq, Error>;
  /* @inline */
  abstract serializeMap(len: number): Result<SerializeMap, Error>;
}

export abstract class SerializerRecord{
  abstract restore(): void;
}

export type Serialize<T> = (serializer: Serializer, element: T) => Result<void, Error>;

export abstract class SerializeSeq{
  abstract inspect(element: unknown): boolean;
  abstract serializeElement<T>(element: T, serializeElement: Serialize<T>): Result<void, Error>;
  abstract end(): Result<void, Error>;
}

export abstract class SerializeMap{
  abstract inspect(key: unknown, value: unknown): boolean;
  abstract serializeEntry<K, V>(
    key: K, serializeKey: Serialize<K>,
    value: V, serializeValue: Serialize<V>,
  ): Result<void, Error>;
  abstract end(): Result<void, Error>;
}
