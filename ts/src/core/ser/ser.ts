export abstract class Serializer{
  abstract serializeAny(value: any): void;
  /* @inline */
  abstract serializeBool(value: boolean): void;
  /* @inline */
  abstract serializeNumber(value: number): void;
  /* @inline */
  abstract serializeBigint(value: bigint): void;
  /* @inline */
  abstract serializeString(value: string): void;
  /* @inline */
  abstract serializeNone(): void;
  /* @inline */
  abstract serializeSymbol(value: symbol): void;
  /* @inline */
  abstract serializeSeq(len: number): SerializeSeq;
  /* @inline */
  abstract serializeMap(len: number): SerializeMap;
}

export type SerializeElement<T> = (serializer: Serializer, element: T) => void;

export abstract class SerializeSeq{
  abstract inspect(element: unknown): boolean;
  abstract serializeElement<T>(element: T, serializeElement: SerializeElement<T>): void;
  abstract end(): void;
}

export abstract class SerializeMap{
  abstract inspect(key: unknown, value: unknown): boolean;
  abstract serializeEntry<K, V>(
    key: K, serializeKey: SerializeElement<K>,
    value: V, serializeValue: SerializeElement<V>,
  ): void;
  abstract end(): void;
}
