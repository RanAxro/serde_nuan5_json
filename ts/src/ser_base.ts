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
  abstract serializeDate(value: Date): void;
  /* @inline */
  abstract serializeSeq(len: number): SerializeSeq;
  /* @inline */
  abstract serializeMap(len: number): SerializeMap;
}

export abstract class SerializeSeq{
  abstract inspect(element: unknown): boolean;
  abstract serializeElement<T>(element: T, serializeElement: (serializer: Serializer, element: T) => void): void;
  abstract end(): void;
}

export abstract class SerializeMap{
  abstract inspect(key: unknown, value: unknown): boolean;
  abstract serializeEntry<K, V>(
    key: K, serializeKey: (serializer: Serializer, key: K) => void,
    value: V, serializeValue: (serializer: Serializer, value: V) => void,
  ): void;
  abstract end(): void;
}
