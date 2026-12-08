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
  abstract serializeSeq(len: number): Result<SeqInspector, Error>;
  /* @inline */
  abstract serializeTuple(len: number): Result<TupleInspector, Error>;
  /* @inline */
  abstract serializeMap(len: number): Result<MapInspector, Error>;
}

export abstract class SerializerRecord{
  abstract restore(): void;
}

export type Serialize<T> = (serializer: Serializer, element: T) => Result<void, Error>;

export abstract class SeqInspector{
  abstract inspect(element: unknown): boolean;
  abstract beginSerialize(): SerializeSeq;
}

export abstract class TupleInspector{
  abstract inspect(element: unknown): boolean;
  abstract beginSerialize(): SerializeTuple;
}

export abstract class MapInspector{
  abstract inspect(key: unknown, value: unknown): boolean;
  abstract beginSerialize(): SerializeMap;
}

export abstract class SerializeSeq{
  abstract serializeElement<T>(element: T, serializeElement: Serialize<T>): Result<void, Error>;
  abstract end(): Result<void, Error>;
}

export abstract class SerializeTuple{
  abstract serializeElement<T>(element: T, serializeElement: Serialize<T>): Result<void, Error>;
  abstract end(): Result<void, Error>;
}

export abstract class SerializeMap{
  abstract serializeEntry<K, V>(
    key: K, serializeKey: Serialize<K>,
    value: V, serializeValue: Serialize<V>,
  ): Result<void, Error>;
  abstract end(): Result<void, Error>;
}
