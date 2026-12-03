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
  abstract serializeSeq(len: number): SerializeSeq;
  /* @inline */
  abstract serializeMap(len: number): SerializeMap;
}

export abstract class SerializeSeq{
  abstract serializeElement(serializeElement: (serializer: Serializer) => void): void;
  abstract end(): void;
}

export abstract class SerializeMap{
  abstract serializeKey(serializeKey: (serializer: Serializer) => void): void;
  abstract serializeValue(serializeValue: (serializer: Serializer) => void): void;
  abstract serializeEntry(serializeKey: (serializer: Serializer) => void, serializeValue: (serializer: Serializer) => void): void;
  abstract end(): void;
}
